import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { normalizePhone } from "@/lib/consultation-rules";
import { resolveSupabasePublicEnv } from "@/lib/rbac";

const GENERIC_ERROR = "رقم الجوال أو كلمة المرور غير صحيحة.";

// Public sign-in by Yemeni mobile number: resolves the account email server-side
// (never returned to the client) and authenticates with a non-admin auth client.
export const phoneSignIn = createServerFn({ method: "POST" })
  .inputValidator((input: { phone: string; password: string }) => input)
  .handler(async ({ data }) => {
    const phone = normalizePhone(String(data?.phone ?? ""));
    const password = String(data?.password ?? "");
    if (!/^7\d{8}$/.test(phone) || password.length < 6) throw new Error(GENERIC_ERROR);

    const { url, anonKey: key } = resolveSupabasePublicEnv();
    if (!url || !key) {
      throw new Error("خدمة تسجيل الدخول غير مهيأة على الخادم.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("phone", phone)
      .maybeSingle();
    if (!profile) throw new Error(GENERIC_ERROR);
    const { data: userData, error: userError } = await supabaseAdmin.auth.admin.getUserById(
      profile.id,
    );
    const email = userError ? null : userData.user?.email;
    if (!email) throw new Error(GENERIC_ERROR);

    // Separate non-admin client for sign-in so the service role identity is untouched.
    const authClient = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
      global: {
        fetch: (input, init) => {
          const h = new Headers(init?.headers);
          if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`)
            h.delete("Authorization");
          h.set("apikey", key);
          return fetch(input, { ...init, headers: h });
        },
      },
    });
    const { data: signIn, error } = await authClient.auth.signInWithPassword({ email, password });
    if (error || !signIn.session) throw new Error(GENERIC_ERROR);
    return {
      access_token: signIn.session.access_token,
      refresh_token: signIn.session.refresh_token,
    };
  });

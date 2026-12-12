import { createClient } from "@supabase/supabase-js";

/** يتحقق من رمز الدخول في ترويسة Authorization ويعيد معرّف المستخدم أو null بأسلوب محمول عبر أي استضافة. */
export async function getRequestUserId(request: Request): Promise<string | null> {
  const header = request.headers.get("authorization") || "";
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  if (!token) return null;

  const procEnv = typeof process !== "undefined" && process.env ? process.env : {};
  const metaEnv =
    typeof import.meta !== "undefined" && import.meta.env
      ? (import.meta.env as Record<string, string | undefined>)
      : {};

  const url = (
    procEnv["SUPABASE_URL"] ||
    procEnv["VITE_SUPABASE_URL"] ||
    procEnv["NEXT_PUBLIC_SUPABASE_URL"] ||
    metaEnv["VITE_SUPABASE_URL"] ||
    ""
  ).trim();

  const key = (
    procEnv["SUPABASE_PUBLISHABLE_KEY"] ||
    procEnv["VITE_SUPABASE_PUBLISHABLE_KEY"] ||
    procEnv["VITE_SUPABASE_ANON_KEY"] ||
    procEnv["SUPABASE_ANON_KEY"] ||
    metaEnv["VITE_SUPABASE_PUBLISHABLE_KEY"] ||
    procEnv["SUPABASE_SERVICE_ROLE_KEY"] ||
    procEnv["SUPABASE_SERVICE_KEY"] ||
    ""
  ).trim();

  if (!url || !key) return null;
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.getUser(token);
  return error || !data?.user ? null : data.user.id;
}

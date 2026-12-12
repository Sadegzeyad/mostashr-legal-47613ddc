import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

// Self-healing guard: service requests reference profiles, so make sure the signed-in user has one.
// Never throws; the database trigger is the primary guarantee.
export async function ensureOwnProfile(user: Pick<User, "id" | "email" | "user_metadata">): Promise<void> {
  try {
    const { data } = await supabase.from("profiles").select("id").eq("id", user.id).maybeSingle();
    if (data) return;
    const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
    const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
    await supabase.from("profiles").upsert(
      {
        id: user.id,
        email: user.email ?? null,
        full_name: text(meta["full_name"]) ?? text(meta["name"]),
        phone: text(meta["phone"]),
        avatar_url: text(meta["avatar_url"]),
      },
      { onConflict: "id", ignoreDuplicates: true },
    );
  } catch {
    // ignore: the insert that follows reports any real failure
  }
}

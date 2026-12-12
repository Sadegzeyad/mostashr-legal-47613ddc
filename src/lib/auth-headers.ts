import { supabase } from "@/integrations/supabase/client";

/** ترويسات JSON مع رمز دخول المستخدم الحالي لنقاط الخادم المحمية. */
export async function authJsonHeaders(): Promise<Record<string, string>> {
  try {
    const sessionRes = await supabase?.auth?.getSession?.();
    const token = sessionRes?.data?.session?.access_token;
    return token
      ? { "Content-Type": "application/json", Authorization: `Bearer ${token}` }
      : { "Content-Type": "application/json" };
  } catch {
    return { "Content-Type": "application/json" };
  }
}

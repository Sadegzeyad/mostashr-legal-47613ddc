import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export type EnterpriseRoleCode = "admin" | "lawyer" | "staff" | "client" | "user";

export function resolveSupabasePublicEnv(): { url: string; anonKey: string } {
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
  const anonKey = (
    procEnv["SUPABASE_PUBLISHABLE_KEY"] ||
    procEnv["VITE_SUPABASE_PUBLISHABLE_KEY"] ||
    procEnv["VITE_SUPABASE_ANON_KEY"] ||
    procEnv["SUPABASE_ANON_KEY"] ||
    metaEnv["VITE_SUPABASE_PUBLISHABLE_KEY"] ||
    ""
  ).trim();

  return { url, anonKey };
}

export function getPlatformBaseUrl(): string {
  const procEnv = typeof process !== "undefined" && process.env ? process.env : {};
  const metaEnv =
    typeof import.meta !== "undefined" && import.meta.env
      ? (import.meta.env as Record<string, string | undefined>)
      : {};

  const configured = (procEnv["SITE_URL"] || metaEnv["VITE_SITE_URL"] || "").trim();
  if (configured) return configured.replace(/\/+$/, "");

  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, "");
  }
  return "";
}

/**
 * يسترجع جميع الأدوار النشطة للمستخدم من الجدول المؤسسي (user_role_assignments + roles)
 * مع التوافق العكسي مع جدول user_roles القديم.
 */
export async function getUserEnterpriseRoles(
  client: SupabaseClient<Database>,
  userId: string,
): Promise<EnterpriseRoleCode[]> {
  if (!userId) return [];
  const rolesSet = new Set<EnterpriseRoleCode>();
  const nowIso = new Date().toISOString();

  const [legacyRes, assignmentsRes] = await Promise.all([
    client.from("user_roles").select("role").eq("user_id", userId),
    client
      .from("user_role_assignments")
      .select("expires_at, roles!inner(code)")
      .eq("user_id", userId),
  ]);

  if (Array.isArray(legacyRes.data)) {
    for (const row of legacyRes.data) {
      if (row.role === "admin" || row.role === "user") {
        rolesSet.add(row.role);
      }
    }
  }

  if (Array.isArray(assignmentsRes.data)) {
    for (const row of assignmentsRes.data as Array<{
      expires_at: string | null;
      roles?: { code?: string } | Array<{ code?: string }> | null;
    }>) {
      if (row.expires_at && row.expires_at <= nowIso) continue;
      const roleObj = Array.isArray(row.roles) ? row.roles[0] : row.roles;
      const code = roleObj?.code;
      if (
        code === "admin" ||
        code === "lawyer" ||
        code === "staff" ||
        code === "client" ||
        code === "user"
      ) {
        rolesSet.add(code);
      }
    }
  }

  return Array.from(rolesSet);
}

/**
 * يتحقق من امتلاك المستخدم صلاحية الإدارة عبر has_role أو user_roles أو user_role_assignments.
 */
export async function checkUserIsAdmin(
  client: SupabaseClient<Database>,
  userId: string,
): Promise<boolean> {
  if (!userId) return false;

  try {
    const rpcRes = await client.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });
    if (rpcRes.data === true) return true;
  } catch {
    // يواصل الفحص المباشر
  }

  const roles = await getUserEnterpriseRoles(client, userId);
  return roles.includes("admin");
}

export async function checkUserHasStaffAccess(
  client: SupabaseClient<Database>,
  userId: string,
): Promise<{ isAdmin: boolean; isLawyer: boolean; isStaff: boolean; roles: EnterpriseRoleCode[] }> {
  const roles = await getUserEnterpriseRoles(client, userId);
  const isAdmin = roles.includes("admin") || (await checkUserIsAdmin(client, userId));
  return {
    isAdmin,
    isLawyer: roles.includes("lawyer"),
    isStaff: roles.includes("staff"),
    roles: isAdmin && !roles.includes("admin") ? ["admin", ...roles] : roles,
  };
}

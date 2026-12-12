import { createFileRoute } from "@tanstack/react-router";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/integrations/supabase/types";
import { checkUserIsAdmin } from "@/lib/rbac";
import {
  BACKUP_TABLE_MAP,
  PROTECTED_ADMIN_TABLES,
  RESET_GROUP_DEFINITIONS,
  RESET_TABLE_LABELS,
  validateResetRequestPayload,
  type BackupTableName,
  type ImportConflictMode,
  type ResetGroupId,
  type ResetTableResult,
} from "@/lib/database-backup";
import { pickImportColumns } from "@/lib/import-columns";
import { STATIC_CARDS, STATIC_SECTIONS } from "@/lib/static-catalog";
import { buildStaticCalculatorRows } from "@/lib/approved-calculators";

function jsonResponse(payload: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function resolveSupabaseEnv() {
  const supabaseUrl = (
    process.env["SUPABASE_URL"] ||
    process.env["VITE_SUPABASE_URL"] ||
    process.env["NEXT_PUBLIC_SUPABASE_URL"] ||
    (import.meta.env["VITE_SUPABASE_URL"] as string | undefined) ||
    ""
  ).trim();
  const supabaseKey = (
    process.env["SUPABASE_PUBLISHABLE_KEY"] ||
    process.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ||
    process.env["VITE_SUPABASE_ANON_KEY"] ||
    process.env["SUPABASE_ANON_KEY"] ||
    (import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined) ||
    ""
  ).trim();
  const serviceRoleKey = (
    process.env["SUPABASE_SERVICE_ROLE_KEY"] ||
    process.env["SUPABASE_SERVICE_KEY"] ||
    ""
  ).trim();
  return { supabaseUrl, supabaseKey, serviceRoleKey };
}

export interface VerifiedAdminCaller {
  userId: string;
  email?: string;
  isAdmin: boolean;
  hasServiceRole: boolean;
  writeClient: SupabaseClient<Database>;
}

async function verifyAdminCaller(
  request: Request,
): Promise<
  { ok: true; caller: VerifiedAdminCaller } | { ok: false; status: number; error: string }
> {
  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) {
    return { ok: false, status: 401, error: "يجب تسجيل الدخول بحساب أدمن لتنفيذ هذه العملية." };
  }

  const { supabaseUrl, supabaseKey, serviceRoleKey } = resolveSupabaseEnv();
  if (!supabaseUrl || !supabaseKey) {
    return { ok: false, status: 500, error: "إعدادات المصادقة على الخادم غير مكتملة." };
  }

  const scopedClient = createClient<Database>(supabaseUrl, supabaseKey, {
    global: {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const { data: userRes, error: userErr } = await scopedClient.auth.getUser(token);
  if (userErr || !userRes?.user) {
    return { ok: false, status: 401, error: "انتهت صلاحية الجلسة؛ يرجى إعادة تسجيل الدخول." };
  }

  const userId = userRes.user.id;
  const hasServiceRole = Boolean(serviceRoleKey);
  const writeClient = hasServiceRole
    ? createClient<Database>(supabaseUrl, serviceRoleKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      })
    : scopedClient;

  const isAdmin = await checkUserIsAdmin(scopedClient, userId);
  if (!isAdmin) {
    return {
      ok: false,
      status: 403,
      error: "هذه العملية مقتصرة على مديري المنصة (الأدمن) فقط.",
    };
  }

  return {
    ok: true,
    caller: {
      userId,
      email: userRes.user.email,
      isAdmin: true,
      hasServiceRole,
      writeClient,
    },
  };
}

const EXPORT_PAGE_SIZE = 1000;
const EXPORT_MAX_PAGES = 100;
const IMPORT_BATCH_SIZE = 100;
const MAX_IMPORT_ROWS_PER_REQUEST = 10000;

export async function handleAdminTableExport(params: {
  caller: { userId: string; isAdmin: boolean };
  writeClient: SupabaseClient<Database>;
  tables: unknown;
}): Promise<
  | {
      ok: true;
      tablesData: Record<string, Record<string, unknown>[]>;
      errors: string[];
    }
  | { ok: false; httpStatus: number; error: string }
> {
  if (!params.caller.isAdmin) {
    return { ok: false, httpStatus: 403, error: "هذه العملية مقتصرة على الأدمن فقط." };
  }

  if (!Array.isArray(params.tables) || params.tables.length === 0) {
    return { ok: false, httpStatus: 400, error: "يرجى تحديد جدول واحد على الأقل للتصدير." };
  }

  const allowedTables: BackupTableName[] = [];
  for (const rawName of params.tables) {
    if (typeof rawName !== "string" || !BACKUP_TABLE_MAP.has(rawName)) {
      return {
        ok: false,
        httpStatus: 400,
        error: `اسم الجدول غير مسموح به للتصدير (${String(rawName)}).`,
      };
    }
    const name = rawName as BackupTableName;
    if (!allowedTables.includes(name)) {
      allowedTables.push(name);
    }
  }

  const tablesData: Record<string, Record<string, unknown>[]> = {};
  const errors: string[] = [];

  for (const tableName of allowedTables) {
    const allRows: Record<string, unknown>[] = [];
    try {
      for (let page = 0; page < EXPORT_MAX_PAGES; page++) {
        const from = page * EXPORT_PAGE_SIZE;
        const to = from + EXPORT_PAGE_SIZE - 1;
        const { data, error } = await params.writeClient
          .from(tableName as never)
          .select("*")
          .range(from, to);

        if (error) {
          errors.push(`${tableName}: ${error.message}`);
          break;
        }
        const batch = (data as Record<string, unknown>[] | null) ?? [];
        allRows.push(...batch);
        if (batch.length < EXPORT_PAGE_SIZE) {
          break;
        }
      }
    } catch (err) {
      errors.push(`${tableName}: ${err instanceof Error ? err.message : "خطأ غير متوقع"}`);
    }
    tablesData[tableName] = allRows;
  }

  return { ok: true, tablesData, errors };
}

export async function handleAdminTableImport(params: {
  caller: { userId: string; isAdmin: boolean };
  writeClient: SupabaseClient<Database>;
  table: unknown;
  rows: unknown;
  mode: unknown;
}): Promise<
  | {
      ok: true;
      table: BackupTableName;
      attempted: number;
      imported: number;
      error?: string;
    }
  | { ok: false; httpStatus: number; error: string }
> {
  if (!params.caller.isAdmin) {
    return { ok: false, httpStatus: 403, error: "هذه العملية مقتصرة على الأدمن فقط." };
  }

  if (typeof params.table !== "string" || !BACKUP_TABLE_MAP.has(params.table)) {
    return { ok: false, httpStatus: 400, error: "اسم الجدول المطلوب استيراده غير مدعوم." };
  }

  const def = BACKUP_TABLE_MAP.get(params.table)!;
  const mode: ImportConflictMode = params.mode === "insert_ignore" ? "insert_ignore" : "upsert";

  if (!Array.isArray(params.rows)) {
    return { ok: false, httpStatus: 400, error: "بيانات السجلات يجب أن تكون مصفوفة صالحة." };
  }

  if (params.rows.length > MAX_IMPORT_ROWS_PER_REQUEST) {
    return {
      ok: false,
      httpStatus: 400,
      error: `يتجاوز عدد السجلات الحد الأقصى المسموح به للطلب الواحد (${MAX_IMPORT_ROWS_PER_REQUEST}).`,
    };
  }

  const cleanRows = params.rows
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === "object" && !Array.isArray(item),
    )
    .map((row) => pickImportColumns(def.name, row))
    .filter((row) => Object.keys(row).length > 0);

  // التحقق من وجود المعرّفات المرجعية قبل الاستيراد لمنع فشل قيود المفاتيح الأجنبية على القواعد الجديدة
  if (cleanRows.length > 0 && (def.name === "requests" || def.name === "deed_audits")) {
    const fkCol = def.name === "requests" ? "user_id" : "assigned_lawyer_id";
    const refTable = def.name === "requests" ? "profiles" : "lawyers";
    const refIds = Array.from(
      new Set(
        cleanRows
          .map((r) => r[fkCol])
          .filter((v): v is string => typeof v === "string" && v.trim().length > 0),
      ),
    );
    if (refIds.length > 0) {
      const existingIds = new Set<string>();
      for (let i = 0; i < refIds.length; i += IMPORT_BATCH_SIZE) {
        const idBatch = refIds.slice(i, i + IMPORT_BATCH_SIZE);
        const { data: foundRows, error: lookupErr } = await params.writeClient
          .from(refTable as never)
          .select("id")
          .in("id", idBatch);
        if (lookupErr) {
          existingIds.clear();
          break;
        }
        for (const row of (foundRows as Array<{ id?: string }> | null) ?? []) {
          if (row.id) existingIds.add(row.id);
        }
      }
      if (existingIds.size < refIds.length) {
        for (const row of cleanRows) {
          const val = row[fkCol];
          if (typeof val === "string" && val.trim() && !existingIds.has(val)) {
            row[fkCol] = null;
          }
        }
      }
    }
  }

  let imported = 0;
  let tableError: string | undefined;

  for (let offset = 0; offset < cleanRows.length; offset += IMPORT_BATCH_SIZE) {
    const chunk = cleanRows.slice(offset, offset + IMPORT_BATCH_SIZE);
    try {
      const { error } = await params.writeClient.from(def.name as never).upsert(chunk as never, {
        onConflict: def.conflictKey,
        ignoreDuplicates: mode === "insert_ignore",
      });
      if (error) {
        tableError = error.message;
        break;
      }
      imported += chunk.length;
    } catch (err) {
      tableError = err instanceof Error ? err.message : "تعذر كتابة السجلات في قاعدة البيانات.";
      break;
    }
  }

  try {
    await params.writeClient.from("audit_log").insert({
      action: "database_import",
      target_type: def.name,
      user_id: params.caller.userId,
      after: {
        table: def.name,
        mode,
        attempted: cleanRows.length,
        imported,
        error: tableError ?? null,
      } as Json,
      reason: `استيراد بيانات جدول ${def.label} من لوحة التحكم`,
    });
  } catch {
    // عدم تعطيل الاستيراد بسبب تعذّر تسجيل سجل التدقيق
  }

  return {
    ok: true,
    table: def.name,
    attempted: cleanRows.length,
    imported,
    error: tableError,
  };
}

async function deleteAllRowsFromTable(
  writeClient: SupabaseClient<Database>,
  tableName: string,
): Promise<{ deleted: number; error?: string }> {
  // حماية قطعية: لا يجوز مطلقاً حذف جدول صلاحيات الأدمن
  if ((PROTECTED_ADMIN_TABLES as readonly string[]).includes(tableName)) {
    return { deleted: 0, error: "جدول محمي (user_roles) لا يمكن تفريغه." };
  }

  const filterCol =
    tableName === "app_settings" ? "key" : tableName === "lawsuit_drafts" ? "request_id" : "id";
  const { count, error } = await writeClient
    .from(tableName as never)
    .delete({ count: "exact" })
    .not(filterCol, "is", null);

  if (error) {
    return { deleted: 0, error: error.message };
  }
  return { deleted: typeof count === "number" ? count : 0 };
}

async function deleteNonAdminProfilesAndAuthUsers(params: {
  writeClient: SupabaseClient<Database>;
  hasServiceRole: boolean;
  protectedAdminIds: Set<string>;
}): Promise<{
  deletedProfiles: number;
  deletedAuthUsers: number;
  error?: string;
  warnings: string[];
}> {
  const { writeClient, hasServiceRole, protectedAdminIds } = params;
  const warnings: string[] = [];
  let deletedProfiles = 0;
  let deletedAuthUsers = 0;
  let profileError: string | undefined;

  // 1. جمع معرّفات الملفات الشخصية غير الإدارية وحذفها بدفعات آمنة مع استثناء كل معرّفات الأدمن
  const nonAdminProfileIds: string[] = [];
  for (let page = 0; page < EXPORT_MAX_PAGES; page++) {
    const from = page * EXPORT_PAGE_SIZE;
    const to = from + EXPORT_PAGE_SIZE - 1;
    const { data, error } = await writeClient.from("profiles").select("id").range(from, to);

    if (error) {
      profileError = error.message;
      break;
    }

    const rows = (data as { id: string }[] | null) ?? [];
    for (const row of rows) {
      if (row.id && !protectedAdminIds.has(row.id)) {
        nonAdminProfileIds.push(row.id);
      }
    }
    if (rows.length < EXPORT_PAGE_SIZE) {
      break;
    }
  }

  if (!profileError && nonAdminProfileIds.length > 0) {
    for (let offset = 0; offset < nonAdminProfileIds.length; offset += IMPORT_BATCH_SIZE) {
      const safeBatch = nonAdminProfileIds
        .slice(offset, offset + IMPORT_BATCH_SIZE)
        .filter((id) => !protectedAdminIds.has(id));
      if (safeBatch.length === 0) continue;

      const { count, error } = await writeClient
        .from("profiles")
        .delete({ count: "exact" })
        .in("id", safeBatch);

      if (error) {
        profileError = error.message;
        break;
      }
      deletedProfiles += typeof count === "number" ? count : safeBatch.length;
    }
  }

  // 2. حذف حسابات المصادقة (auth.users) لغير الأدمن عبر واجهة الخادم الإدارية مع استثناء كل حسابات الأدمن
  const authAdmin = (
    writeClient.auth as unknown as {
      admin?: {
        listUsers?: (opts: { page: number; perPage: number }) => Promise<{
          data?: { users?: { id: string }[] } | null;
          error?: { message: string } | null;
        }>;
        deleteUser?: (id: string) => Promise<{ error?: { message: string } | null }>;
      };
    }
  )?.admin;

  if (hasServiceRole && authAdmin?.listUsers && authAdmin?.deleteUser) {
    const nonAdminAuthIds: string[] = [];
    let authListFailed = false;

    for (let page = 1; page <= 50; page++) {
      const { data, error } = await authAdmin.listUsers({ page, perPage: 200 });
      if (error) {
        warnings.push(`تعذّر قراءة قائمة حسابات المصادقة بالكامل: ${error.message}`);
        authListFailed = true;
        break;
      }
      const users = data?.users ?? [];
      for (const user of users) {
        if (user.id && !protectedAdminIds.has(user.id)) {
          nonAdminAuthIds.push(user.id);
        }
      }
      if (users.length < 200) {
        break;
      }
    }

    if (!authListFailed) {
      let authDeleteErrors = 0;
      for (const uid of nonAdminAuthIds) {
        // تحقق مزدوج قبل كل عملية حذف حساب
        if (protectedAdminIds.has(uid)) continue;
        try {
          const { error } = await authAdmin.deleteUser(uid);
          if (error) {
            authDeleteErrors += 1;
          } else {
            deletedAuthUsers += 1;
          }
        } catch {
          authDeleteErrors += 1;
        }
      }
      if (authDeleteErrors > 0) {
        warnings.push(
          `تعذّر حذف ${authDeleteErrors} حساب مصادقة (قد ترتبط بسجلات في مجموعات لم يتم اختيارها للتهيئة).`,
        );
      }
    }
  } else {
    warnings.push(
      "تم تفريغ ملفات المستخدمين غير الأدمن في جدول profiles؛ أما الحذف النهائي من نظام المصادقة (auth.users) فيتطلب تفعيل مفتاح الخدمة على الخادم.",
    );
  }

  return {
    deletedProfiles,
    deletedAuthUsers,
    error: profileError,
    warnings,
  };
}

export async function handleAdminDatabaseReset(params: {
  caller: { userId: string; isAdmin: boolean };
  writeClient: SupabaseClient<Database>;
  hasServiceRole: boolean;
  groups: unknown;
  confirmationPhrase: unknown;
  reseedCatalog?: unknown;
}): Promise<
  | {
      ok: true;
      results: ResetTableResult[];
      totalDeletedRows: number;
      deletedAuthUsers: number;
      preservedAdminCount: number;
      reseededCatalog: boolean;
      warnings: string[];
    }
  | { ok: false; httpStatus: number; error: string }
> {
  if (!params.caller.isAdmin) {
    return {
      ok: false,
      httpStatus: 403,
      error: "هذه العملية مقتصرة على مديري المنصة (الأدمن) فقط.",
    };
  }

  const validated = validateResetRequestPayload({
    groups: params.groups,
    confirmationPhrase: params.confirmationPhrase,
    reseedCatalog: params.reseedCatalog,
  });

  if (!validated.ok) {
    return { ok: false, httpStatus: 400, error: validated.error };
  }

  const { groups, reseedCatalog } = validated.data;

  // 1. بناء مجموعة معرّفات الأدمن المحمية دائماً (كل من له دور admin في user_roles + المنفّذ الحالي)
  const { data: adminRoles, error: adminRolesErr } = await params.writeClient
    .from("user_roles")
    .select("user_id")
    .eq("role", "admin");

  if (adminRolesErr) {
    return {
      ok: false,
      httpStatus: 500,
      error: "تعذّر جلب قائمة حسابات الأدمن المحمية؛ تم إيقاف التهيئة تلقائياً لحماية النظام.",
    };
  }

  const protectedAdminIds = new Set<string>([params.caller.userId]);
  for (const row of (adminRoles as { user_id: string }[] | null) ?? []) {
    if (row.user_id) {
      protectedAdminIds.add(row.user_id);
    }
  }

  // ترتيب تنفيذ المجموعات بترتيب التبعيات الآمن دائماً مهما كان ترتيبها في الطلب
  const orderedGroups = RESET_GROUP_DEFINITIONS.filter((g) =>
    groups.includes(g.id as ResetGroupId),
  );

  const results: ResetTableResult[] = [];
  const warnings: string[] = [];
  let deletedAuthUsers = 0;
  let reseededCatalog = false;

  for (const group of orderedGroups) {
    if (group.id === "non_admin_users") {
      const userReset = await deleteNonAdminProfilesAndAuthUsers({
        writeClient: params.writeClient,
        hasServiceRole: params.hasServiceRole,
        protectedAdminIds,
      });
      deletedAuthUsers = userReset.deletedAuthUsers;
      warnings.push(...userReset.warnings);
      results.push({
        table: "profiles",
        label: RESET_TABLE_LABELS["profiles"] ?? "ملفات المستخدمين غير الأدمن",
        deleted: userReset.deletedProfiles,
        error: userReset.error,
      });
      continue;
    }

    for (const tableName of group.tables) {
      const outcome = await deleteAllRowsFromTable(params.writeClient, tableName);
      results.push({
        table: tableName,
        label: RESET_TABLE_LABELS[tableName] ?? tableName,
        deleted: outcome.deleted,
        error: outcome.error,
      });
    }

    if (group.id === "catalog_settings" && reseedCatalog) {
      try {
        const { error: secErr } = await params.writeClient
          .from("sections")
          .upsert(STATIC_SECTIONS as never, { onConflict: "id" });
        const { error: cardErr } = await params.writeClient
          .from("cards")
          .upsert(STATIC_CARDS as never, { onConflict: "id" });
        const { error: calcErr } = await params.writeClient
          .from("calculators")
          .upsert(buildStaticCalculatorRows() as never, { onConflict: "id" });
        if (!secErr && !cardErr && !calcErr) {
          reseededCatalog = true;
        } else {
          warnings.push(
            "تعذّرت إعادة تهيئة الأقسام أو البطاقات أو الحاسبات الافتراضية تلقائياً بعد المسح.",
          );
        }
      } catch {
        warnings.push(
          "تعذّرت إعادة تهيئة الأقسام أو البطاقات أو الحاسبات الافتراضية تلقائياً بعد المسح.",
        );
      }
    }
  }

  const totalDeletedRows = results.reduce((sum, r) => sum + r.deleted, 0);

  // توثيق عملية التهيئة في سجل التدقيق (حتى لو تم اختيار تفريغ السجل القديم، يبقى هذا القيد شاهداً)
  try {
    await params.writeClient.from("audit_log").insert({
      action: "database_reset",
      target_type: "database",
      user_id: params.caller.userId,
      after: {
        groups: orderedGroups.map((g) => g.id),
        total_deleted_rows: totalDeletedRows,
        deleted_auth_users: deletedAuthUsers,
        preserved_admin_count: protectedAdminIds.size,
        reseeded_catalog: reseededCatalog,
      } as Json,
      reason: "تهيئة قاعدة البيانات من لوحة التحكم مع الحماية الدائمة لبيانات وحسابات الأدمن",
    });
  } catch {
    // لا نُفشل استجابة التهيئة إذا تعذّر إدراج سجل التدقيق
  }

  return {
    ok: true,
    results,
    totalDeletedRows,
    deletedAuthUsers,
    preservedAdminCount: protectedAdminIds.size,
    reseededCatalog,
    warnings,
  };
}

export const Route = createFileRoute("/api/admin-database")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const authRes = await verifyAdminCaller(request);
          if (!authRes.ok) {
            return jsonResponse({ ok: false, error: authRes.error }, authRes.status);
          }

          let rawBody: unknown;
          try {
            rawBody = await request.json();
          } catch {
            return jsonResponse({ ok: false, error: "صيغة الطلب يجب أن تكون JSON صالحة." }, 400);
          }

          if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
            return jsonResponse({ ok: false, error: "محتوى الطلب غير صالح." }, 400);
          }

          const body = rawBody as Record<string, unknown>;
          const action = body["action"];

          if (action === "export") {
            const res = await handleAdminTableExport({
              caller: { userId: authRes.caller.userId, isAdmin: authRes.caller.isAdmin },
              writeClient: authRes.caller.writeClient,
              tables: body["tables"],
            });
            if (!res.ok) {
              return jsonResponse({ ok: false, error: res.error }, res.httpStatus);
            }
            return jsonResponse({
              ok: true,
              tablesData: res.tablesData,
              errors: res.errors,
            });
          }

          if (action === "import") {
            const res = await handleAdminTableImport({
              caller: { userId: authRes.caller.userId, isAdmin: authRes.caller.isAdmin },
              writeClient: authRes.caller.writeClient,
              table: body["table"],
              rows: body["rows"],
              mode: body["mode"],
            });
            if (!res.ok) {
              return jsonResponse({ ok: false, error: res.error }, res.httpStatus);
            }
            return jsonResponse({
              ok: true,
              table: res.table,
              attempted: res.attempted,
              imported: res.imported,
              error: res.error,
            });
          }

          if (action === "reset") {
            const res = await handleAdminDatabaseReset({
              caller: { userId: authRes.caller.userId, isAdmin: authRes.caller.isAdmin },
              writeClient: authRes.caller.writeClient,
              hasServiceRole: authRes.caller.hasServiceRole,
              groups: body["groups"],
              confirmationPhrase: body["confirmationPhrase"],
              reseedCatalog: body["reseedCatalog"],
            });
            if (!res.ok) {
              return jsonResponse({ ok: false, error: res.error }, res.httpStatus);
            }
            return jsonResponse({
              ok: true,
              results: res.results,
              totalDeletedRows: res.totalDeletedRows,
              deletedAuthUsers: res.deletedAuthUsers,
              preservedAdminCount: res.preservedAdminCount,
              reseededCatalog: res.reseededCatalog,
              warnings: res.warnings,
            });
          }

          return jsonResponse(
            { ok: false, error: "نوع العملية غير مدعوم (export / import / reset)." },
            400,
          );
        } catch {
          return jsonResponse(
            { ok: false, error: "حدث خطأ غير متوقع أثناء تنفيذ عملية إدارة قاعدة البيانات." },
            500,
          );
        }
      },
    },
  },
});

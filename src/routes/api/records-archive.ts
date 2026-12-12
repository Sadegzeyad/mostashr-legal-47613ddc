import { createFileRoute } from "@tanstack/react-router";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/integrations/supabase/types";
import { checkUserIsAdmin } from "@/lib/rbac";
import {
  ARCHIVED_STATUS,
  buildServiceRequestArchiveDetails,
  validateArchivePayload,
  type ArchivableRecordType,
  type RecordArchiveAction,
} from "@/lib/record-archive";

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
  const supabaseUrl =
    process.env["SUPABASE_URL"] ||
    (import.meta.env["VITE_SUPABASE_URL"] as string | undefined) ||
    "";
  const supabaseKey =
    process.env["SUPABASE_PUBLISHABLE_KEY"] ||
    (import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined) ||
    "";
  const serviceRoleKey = process.env["SUPABASE_SERVICE_ROLE_KEY"] || "";
  return { supabaseUrl, supabaseKey, serviceRoleKey };
}

interface VerifiedCaller {
  userId: string;
  isAdmin: boolean;
  scopedClient: SupabaseClient<Database>;
  writeClient: SupabaseClient<Database>;
}

async function verifyAuthenticatedCaller(
  request: Request,
): Promise<{ ok: true; caller: VerifiedCaller } | { ok: false; status: number; error: string }> {
  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) {
    return { ok: false, status: 401, error: "يجب تسجيل الدخول أولاً لتنفيذ هذه العملية." };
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
  const writeClient = serviceRoleKey
    ? createClient<Database>(supabaseUrl, serviceRoleKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      })
    : scopedClient;

  const isAdmin = await checkUserIsAdmin(scopedClient, userId);

  return {
    ok: true,
    caller: {
      userId,
      isAdmin,
      scopedClient,
      writeClient,
    },
  };
}

export async function handleArchiveMutation(params: {
  caller: { userId: string; isAdmin: boolean };
  writeClient: SupabaseClient<Database>;
  recordType: ArchivableRecordType;
  id: string;
  action: RecordArchiveAction;
}): Promise<{ ok: true; status: string } | { ok: false; httpStatus: number; error: string }> {
  const { caller, writeClient, recordType, id, action } = params;

  if (action === "restore" && !caller.isAdmin) {
    return {
      ok: false,
      httpStatus: 403,
      error: "استعادة السجلات من الأرشيف مقتصرة على إدارة المنصة فقط.",
    };
  }

  const nowIso = new Date().toISOString();
  const actorRole: "admin" | "user" = caller.isAdmin ? "admin" : "user";

  if (recordType === "consultation") {
    const { data: row, error: fetchErr } = await writeClient
      .from("consultations")
      .select("id, user_id, status")
      .eq("id", id)
      .maybeSingle();

    if (fetchErr) {
      return { ok: false, httpStatus: 500, error: "تعذّر الوصول إلى سجل الاستشارة." };
    }
    if (!row) {
      return { ok: false, httpStatus: 404, error: "لم يتم العثور على الاستشارة المطلوبة." };
    }
    if (!caller.isAdmin && row.user_id !== caller.userId) {
      return { ok: false, httpStatus: 403, error: "لا تملك صلاحية تعديل أو حذف هذه الاستشارة." };
    }

    const nextStatus = action === "archive" ? ARCHIVED_STATUS : "new";
    const { error: updateErr } = await writeClient
      .from("consultations")
      .update({ status: nextStatus, updated_at: nowIso })
      .eq("id", id);

    if (updateErr) {
      return { ok: false, httpStatus: 500, error: "تعذّر تحديث حالة أرشفة الاستشارة." };
    }

    try {
      await writeClient.from("audit_log").insert({
        action: action === "archive" ? "record_archived" : "record_restored",
        target_type: "consultation",
        target_id: id,
        user_id: caller.userId,
        before: { status: row.status } as Json,
        after: { status: nextStatus, actor_role: actorRole } as Json,
        reason:
          action === "archive"
            ? caller.isAdmin
              ? "أرشفة الاستشارة وإخفاؤها بواسطة الإدارة"
              : "إلغاء وأرشفة الاستشارة بواسطة المستخدم"
            : "استعادة الاستشارة من الأرشيف بواسطة الإدارة",
      });
    } catch {
      // عدم تعطيل نجاح الأرشفة إذا تعذّر تسجيل سجل التدقيق
    }

    return { ok: true, status: nextStatus };
  }

  if (recordType === "deed_audit") {
    const { data: row, error: fetchErr } = await writeClient
      .from("deed_audits")
      .select("id, user_id, audit_status")
      .eq("id", id)
      .maybeSingle();

    if (fetchErr) {
      return { ok: false, httpStatus: 500, error: "تعذّر الوصول إلى طلب فحص البصيرة." };
    }
    if (!row) {
      return { ok: false, httpStatus: 404, error: "لم يتم العثور على طلب فحص البصيرة المطلوب." };
    }
    if (!caller.isAdmin && row.user_id !== caller.userId) {
      return { ok: false, httpStatus: 403, error: "لا تملك صلاحية تعديل أو حذف هذا الطلب." };
    }

    const nextStatus = action === "archive" ? ARCHIVED_STATUS : "pending_verification";
    const { error: updateErr } = await writeClient
      .from("deed_audits")
      .update({ audit_status: nextStatus, updated_at: nowIso })
      .eq("id", id);

    if (updateErr) {
      return { ok: false, httpStatus: 500, error: "تعذّر تحديث حالة أرشفة طلب فحص البصيرة." };
    }

    try {
      await writeClient.from("audit_log").insert({
        action: action === "archive" ? "record_archived" : "record_restored",
        target_type: "deed_audit",
        target_id: id,
        user_id: caller.userId,
        before: { audit_status: row.audit_status } as Json,
        after: { audit_status: nextStatus, actor_role: actorRole } as Json,
        reason:
          action === "archive"
            ? caller.isAdmin
              ? "أرشفة طلب فحص البصيرة بواسطة الإدارة"
              : "إلغاء وأرشفة طلب فحص البصيرة بواسطة المستخدم"
            : "استعادة طلب فحص البصيرة من الأرشيف بواسطة الإدارة",
      });
    } catch {
      // ignore audit log errors
    }

    return { ok: true, status: nextStatus };
  }

  const { data: row, error: fetchErr } = await writeClient
    .from("requests")
    .select("id, user_id, status, details")
    .eq("id", id)
    .maybeSingle();

  if (fetchErr) {
    return { ok: false, httpStatus: 500, error: "تعذّر الوصول إلى طلب الخدمة." };
  }
  if (!row) {
    return { ok: false, httpStatus: 404, error: "لم يتم العثور على طلب الخدمة المطلوب." };
  }
  if (!caller.isAdmin && row.user_id !== caller.userId) {
    return { ok: false, httpStatus: 403, error: "لا تملك صلاحية تعديل أو حذف هذا الطلب." };
  }

  const { details, nextStatus } = buildServiceRequestArchiveDetails(
    row.details,
    action,
    actorRole,
    row.status,
    nowIso,
  );

  const { error: updateErr } = await writeClient
    .from("requests")
    .update({ status: nextStatus, details, updated_at: nowIso })
    .eq("id", id);

  if (updateErr) {
    return { ok: false, httpStatus: 500, error: "تعذّر تحديث حالة أرشفة طلب الخدمة." };
  }

  try {
    await writeClient.from("audit_log").insert({
      action: action === "archive" ? "record_archived" : "record_restored",
      target_type: "service_request",
      target_id: id,
      user_id: caller.userId,
      before: { status: row.status } as Json,
      after: { status: nextStatus, archived: action === "archive", actor_role: actorRole } as Json,
      reason:
        action === "archive"
          ? caller.isAdmin
            ? "أرشفة طلب الخدمة وإخفاؤه بواسطة الإدارة"
            : "إلغاء وأرشفة طلب الخدمة بواسطة المستخدم"
          : "استعادة طلب الخدمة من الأرشيف بواسطة الإدارة",
    });
  } catch {
    // ignore audit log errors
  }

  return { ok: true, status: action === "archive" ? ARCHIVED_STATUS : nextStatus };
}

export const Route = createFileRoute("/api/records-archive")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const authRes = await verifyAuthenticatedCaller(request);
          if (!authRes.ok) {
            return jsonResponse({ ok: false, error: authRes.error }, authRes.status);
          }

          let rawBody: unknown;
          try {
            rawBody = await request.json();
          } catch {
            return jsonResponse({ ok: false, error: "صيغة الطلب يجب أن تكون JSON صالحة." }, 400);
          }

          const validated = validateArchivePayload(rawBody);
          if (!validated.ok) {
            return jsonResponse({ ok: false, error: validated.error }, 400);
          }

          const mutation = await handleArchiveMutation({
            caller: {
              userId: authRes.caller.userId,
              isAdmin: authRes.caller.isAdmin,
            },
            writeClient: authRes.caller.writeClient,
            recordType: validated.data.recordType,
            id: validated.data.id,
            action: validated.data.action,
          });

          if (!mutation.ok) {
            return jsonResponse({ ok: false, error: mutation.error }, mutation.httpStatus);
          }

          return jsonResponse({
            ok: true,
            id: validated.data.id,
            recordType: validated.data.recordType,
            action: validated.data.action,
            status: mutation.status,
          });
        } catch {
          return jsonResponse(
            { ok: false, error: "حدث خطأ غير متوقع أثناء معالجة طلب الأرشفة." },
            500,
          );
        }
      },
    },
  },
});

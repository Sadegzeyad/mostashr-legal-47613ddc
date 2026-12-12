import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

export type ArchivableRecordType = "consultation" | "deed_audit" | "service_request";
export type RecordArchiveAction = "archive" | "restore";

export const ARCHIVED_STATUS = "archived" as const;

const ALLOWED_RECORD_TYPES = new Set<ArchivableRecordType>([
  "consultation",
  "deed_audit",
  "service_request",
]);

const ALLOWED_ACTIONS = new Set<RecordArchiveAction>(["archive", "restore"]);

const VALID_SERVICE_REQUEST_STATUSES = new Set(["new", "in_progress", "done", "cancelled"]);

export interface ArchivePayload {
  recordType: ArchivableRecordType;
  id: string;
  action: RecordArchiveAction;
}

export interface ArchiveResult {
  ok: true;
  id: string;
  recordType: ArchivableRecordType;
  action: RecordArchiveAction;
  status: string;
}

export function isConsultationArchived(
  row: { status?: string | null } | null | undefined,
): boolean {
  return row?.status === ARCHIVED_STATUS;
}

export function isDeedAuditArchived(
  row: { audit_status?: string | null } | null | undefined,
): boolean {
  return row?.audit_status === ARCHIVED_STATUS;
}

export function isServiceRequestArchived(
  row: { status?: string | null; details?: unknown } | null | undefined,
): boolean {
  if (!row) return false;
  if (row.status === ARCHIVED_STATUS) return true;
  if (row.details && typeof row.details === "object" && !Array.isArray(row.details)) {
    return (row.details as Record<string, unknown>).archived === true;
  }
  return false;
}

export function validateArchivePayload(
  raw: unknown,
): { ok: true; data: ArchivePayload } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "بيانات الطلب غير صالحة." };
  }

  const obj = raw as Record<string, unknown>;
  const recordType = typeof obj.recordType === "string" ? obj.recordType.trim() : "";
  const id = typeof obj.id === "string" ? obj.id.trim() : "";
  const action = typeof obj.action === "string" ? obj.action.trim() : "archive";

  if (!ALLOWED_RECORD_TYPES.has(recordType as ArchivableRecordType)) {
    return { ok: false, error: "نوع السجل المطلوب غير مدعوم." };
  }

  if (!ALLOWED_ACTIONS.has(action as RecordArchiveAction)) {
    return { ok: false, error: "نوع العملية المطلوبة غير صالح." };
  }

  if (!id || id.length < 2 || id.length > 128 || /[\s"'`;]/.test(id)) {
    return { ok: false, error: "معرّف السجل غير صالح." };
  }

  return {
    ok: true,
    data: {
      recordType: recordType as ArchivableRecordType,
      id,
      action: action as RecordArchiveAction,
    },
  };
}

export function buildServiceRequestArchiveDetails(
  existingDetails: unknown,
  action: RecordArchiveAction,
  actorRole: "admin" | "user",
  previousStatus: string | null | undefined,
  nowIso = new Date().toISOString(),
): { details: Json; nextStatus: string } {
  const baseObj: Record<string, unknown> =
    existingDetails && typeof existingDetails === "object" && !Array.isArray(existingDetails)
      ? { ...(existingDetails as Record<string, unknown>) }
      : {};

  if (action === "archive") {
    const safePrev =
      previousStatus &&
      previousStatus !== ARCHIVED_STATUS &&
      VALID_SERVICE_REQUEST_STATUSES.has(previousStatus)
        ? previousStatus
        : "new";

    return {
      nextStatus: "cancelled",
      details: {
        ...baseObj,
        archived: true,
        archived_at: nowIso,
        archived_by: actorRole,
        previous_status:
          typeof baseObj.previous_status === "string" ? baseObj.previous_status : safePrev,
      } as Json,
    };
  }

  const storedPrev =
    typeof baseObj.previous_status === "string" &&
    VALID_SERVICE_REQUEST_STATUSES.has(baseObj.previous_status)
      ? baseObj.previous_status
      : "new";

  return {
    nextStatus: storedPrev,
    details: {
      ...baseObj,
      archived: false,
      restored_at: nowIso,
      restored_by: actorRole,
    } as Json,
  };
}

export function clearLocalDeedAuditCache(id: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(`deed_audit_cache_${id}`);
    if (window.localStorage.getItem("pending_deed_audit_id") === id) {
      window.localStorage.removeItem("pending_deed_audit_id");
    }
  } catch {
    // ignore storage access errors
  }
}

async function fallbackDirectArchive(params: {
  recordType: ArchivableRecordType;
  id: string;
  action: RecordArchiveAction;
  actorRole: "admin" | "user";
  userId?: string;
  existingDetails?: unknown;
  previousStatus?: string | null;
}): Promise<ArchiveResult> {
  if (params.action === "restore" && params.actorRole !== "admin") {
    throw new Error("استعادة السجلات من الأرشيف مقتصرة على إدارة المنصة فقط.");
  }
  if (params.actorRole !== "admin" && !params.userId) {
    throw new Error("يجب تسجيل الدخول أولاً لتنفيذ هذه العملية.");
  }

  const nowIso = new Date().toISOString();

  if (params.recordType === "consultation") {
    const nextStatus = params.action === "archive" ? ARCHIVED_STATUS : "new";
    let query = supabase
      .from("consultations")
      .update({ status: nextStatus, updated_at: nowIso })
      .eq("id", params.id);
    if (params.actorRole !== "admin" && params.userId) {
      query = query.eq("user_id", params.userId);
    }
    const { error } = await query;
    if (error) throw new Error(error.message || "تعذّر تحديث حالة الاستشارة.");
    return {
      ok: true,
      id: params.id,
      recordType: params.recordType,
      action: params.action,
      status: nextStatus,
    };
  }

  if (params.recordType === "deed_audit") {
    const nextStatus = params.action === "archive" ? ARCHIVED_STATUS : "pending_verification";
    let query = supabase
      .from("deed_audits")
      .update({ audit_status: nextStatus, updated_at: nowIso })
      .eq("id", params.id);
    if (params.actorRole !== "admin" && params.userId) {
      query = query.eq("user_id", params.userId);
    }
    const { error } = await query;
    if (error) throw new Error(error.message || "تعذّر تحديث حالة طلب فحص البصيرة.");
    return {
      ok: true,
      id: params.id,
      recordType: params.recordType,
      action: params.action,
      status: nextStatus,
    };
  }

  const { details, nextStatus } = buildServiceRequestArchiveDetails(
    params.existingDetails,
    params.action,
    params.actorRole,
    params.previousStatus,
    nowIso,
  );
  let query = supabase
    .from("requests")
    .update({ status: nextStatus, details, updated_at: nowIso })
    .eq("id", params.id);
  if (params.actorRole !== "admin" && params.userId) {
    query = query.eq("user_id", params.userId);
  }
  const { error } = await query;
  if (error) throw new Error(error.message || "تعذّر تحديث حالة طلب الخدمة.");
  return {
    ok: true,
    id: params.id,
    recordType: params.recordType,
    action: params.action,
    status: nextStatus,
  };
}

export async function archiveOrRestoreRecord(params: {
  recordType: ArchivableRecordType;
  id: string;
  action?: RecordArchiveAction;
  actorRole?: "admin" | "user";
  userId?: string;
  existingDetails?: unknown;
  previousStatus?: string | null;
}): Promise<ArchiveResult> {
  const action: RecordArchiveAction = params.action ?? "archive";
  const validated = validateArchivePayload({
    recordType: params.recordType,
    id: params.id,
    action,
  });
  if (!validated.ok) {
    throw new Error(validated.error);
  }

  let accessToken: string | null = null;
  let sessionUserId = params.userId;

  try {
    const { data: sessionData } = await supabase.auth.getSession();
    accessToken = sessionData?.session?.access_token ?? null;
    if (!sessionUserId && sessionData?.session?.user?.id) {
      sessionUserId = sessionData.session.user.id;
    }
  } catch {
    accessToken = null;
  }

  let result: ArchiveResult | null = null;

  if (accessToken && typeof fetch === "function") {
    try {
      const response = await fetch("/api/records-archive", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(validated.data),
      });

      const contentType = response.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        const body = (await response.json()) as {
          ok?: boolean;
          error?: string;
          status?: string;
        };
        if (!response.ok || !body.ok) {
          throw new Error(body.error || "تعذّر تنفيذ عملية الأرشفة على الخادم.");
        }
        result = {
          ok: true,
          id: validated.data.id,
          recordType: validated.data.recordType,
          action: validated.data.action,
          status: body.status ?? ARCHIVED_STATUS,
        };
      } else if (response.status >= 400 && response.status !== 404 && response.status !== 405) {
        throw new Error("تعذّر تنفيذ عملية الأرشفة على الخادم.");
      }
    } catch (err) {
      // إذا كان الخطأ استجابة صريحة من الخادم (رفض صلاحية أو خطأ بيانات)، لا نسقط للبديل المباشر
      if (err instanceof Error && !/fetch|network|Failed to fetch/i.test(err.message)) {
        throw err;
      }
    }
  }

  if (!result) {
    result = await fallbackDirectArchive({
      recordType: validated.data.recordType,
      id: validated.data.id,
      action: validated.data.action,
      actorRole: params.actorRole ?? "user",
      userId: sessionUserId,
      existingDetails: params.existingDetails,
      previousStatus: params.previousStatus,
    });
  }

  if (validated.data.recordType === "deed_audit" && validated.data.action === "archive") {
    clearLocalDeedAuditCache(validated.data.id);
  }

  return result;
}

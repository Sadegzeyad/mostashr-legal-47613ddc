import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Inbox,
  Loader2,
  Mail,
  MessageCircle,
  MessageSquareHeart,
  Phone,
  RotateCcw,
  Send,
  Shield,
  Star,
  Trash2,
  UserRound,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { LawsuitDraftEditor } from "@/components/admin/lawsuit-draft-editor";
import { STATIC_CARDS } from "@/lib/static-catalog";
import {
  archiveOrRestoreRecord,
  isDeedAuditArchived,
  isServiceRequestArchived,
  type RecordArchiveAction,
} from "@/lib/record-archive";
import { InlineFeedbackBanner } from "@/components/ui/action-feedback";
import {
  ADMIN_BTN_PRIMARY_CLS,
  ADMIN_BTN_SECONDARY_CLS,
  ADMIN_SELECT_CLS,
  ADMIN_TEXTAREA_CLS,
  AdminEmptyState,
  AdminInlineConfirm,
  AdminPanel,
  AdminStatusText,
  AdminToolbar,
  type AdminFormFeedback,
} from "@/components/admin/admin-ui";

const STATUS_LABELS: Record<string, string> = {
  new: "جديد",
  in_progress: "قيد المراجعة",
  done: "مكتمل",
  cancelled: "مرفوض",
};

type RequestRow = {
  id: string;
  card_id: string | null;
  notes: string | null;
  status: string | null;
  created_at: string | null;
  details: unknown;
  attachments?: unknown;
};

const cardTitleMap = new Map<string, string>(STATIC_CARDS.map((c) => [c.id, c.title]));

function useAdminRequestsData() {
  return useQuery({
    queryKey: ["admin-req"],
    queryFn: async () => {
      const ordered = supabase
        .from("requests")
        .select("id,card_id,notes,status,created_at,details,attachments")
        .order("created_at", { ascending: false });
      const { data, error } =
        typeof (ordered as { limit?: unknown }).limit === "function"
          ? await ordered.limit(200)
          : await ordered;
      if (error) throw error;
      return (data ?? []) as RequestRow[];
    },
  });
}

function AttachmentLink({
  pathOrUrl,
  label,
  variant = "primary",
}: {
  pathOrUrl: string;
  label: string;
  variant?: "primary" | "secondary";
}) {
  const isDirect = pathOrUrl.startsWith("http") || pathOrUrl.startsWith("data:");
  const [signedUrl, setSignedUrl] = useState<string | null>(isDirect ? pathOrUrl : null);
  const [loading, setLoading] = useState(false);
  const [prepError, setPrepError] = useState<string | null>(null);

  const prepareUrl = async () => {
    if (signedUrl || loading) return;
    setLoading(true);
    setPrepError(null);
    try {
      const { data, error } = await supabase.storage
        .from("consultations")
        .createSignedUrl(pathOrUrl, 3600);
      if (error || !data?.signedUrl) {
        setPrepError("تعذّر تجهيز رابط المستند من التخزين السحابي.");
      } else {
        setSignedUrl(data.signedUrl);
      }
    } finally {
      setLoading(false);
    }
  };

  if (signedUrl) {
    return (
      <a
        href={signedUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={variant === "primary" ? ADMIN_BTN_PRIMARY_CLS : ADMIN_BTN_SECONDARY_CLS}
      >
        {variant === "primary" ? (
          <FileText className="h-3.5 w-3.5" />
        ) : (
          <Eye className="h-3.5 w-3.5 text-[#C9A24A]" />
        )}
        <span>{label}</span>
        <ExternalLink className="h-3 w-3" />
      </a>
    );
  }

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        disabled={loading}
        onClick={() => void prepareUrl()}
        className={variant === "primary" ? ADMIN_BTN_PRIMARY_CLS : ADMIN_BTN_SECONDARY_CLS}
      >
        {loading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : variant === "primary" ? (
          <FileText className="h-3.5 w-3.5" />
        ) : (
          <Eye className="h-3.5 w-3.5 text-[#C9A24A]" />
        )}
        <span>{loading ? "جارٍ تجهيز الرابط..." : label}</span>
      </button>
      {prepError ? (
        <InlineFeedbackBanner
          tone="error"
          message={prepError}
          onRetry={() => void prepareUrl()}
          onDismiss={() => setPrepError(null)}
        />
      ) : null}
    </div>
  );
}

type DeedAuditAdminRow = {
  id: string;
  tracking_number: string | null;
  applicant_name: string | null;
  phone: string | null;
  deed_type: string | null;
  property_location: string | null;
  payment_option: string | null;
  payment_method: string | null;
  payment_status: string | null;
  audit_status: string | null;
  deed_file_url: string | null;
  receipt_file_url: string | null;
  legal_verdict: string | null;
  legal_report: string | null;
  created_at: string | null;
};

const DEED_AUDIT_ADMIN_STATUS: Record<string, string> = {
  pending_verification: "قيد التحقق",
  in_progress: "قيد الفحص",
  approved: "معتمد",
  completed: "مكتمل",
  rejected: "مرفوض",
  archived: "مؤرشف",
};

function useAdminDeedAuditsData() {
  return useQuery({
    queryKey: ["admin-deed-audits"],
    queryFn: async () => {
      const ordered = supabase
        .from("deed_audits")
        .select(
          "id,tracking_number,applicant_name,phone,deed_type,property_location,payment_option,payment_method,payment_status,audit_status,deed_file_url,receipt_file_url,legal_verdict,legal_report,created_at",
        )
        .order("created_at", { ascending: false });
      const { data, error } =
        typeof (ordered as { limit?: unknown }).limit === "function"
          ? await ordered.limit(200)
          : await ordered;
      if (error) throw error;
      return (data ?? []) as DeedAuditAdminRow[];
    },
  });
}

// ============================================================================
// 1. إدارة طلبات الخدمات القانونية الفعلية + طلبات فحص البصائر والعقود
// ============================================================================
export function AdminServiceRequests() {
  const qc = useQueryClient();
  const [sectionTab, setSectionTab] = useState<"requests" | "deed_audits">("requests");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyRowId, setBusyRowId] = useState<string | null>(null);
  const [globalFeedback, setGlobalFeedback] = useState<AdminFormFeedback | null>(null);
  const [rowFeedback, setRowFeedback] = useState<Record<string, AdminFormFeedback>>({});
  const { data = [], isLoading, isError, error, refetch } = useAdminRequestsData();
  const deedAuditsQuery = useAdminDeedAuditsData();

  const allServiceRows = useMemo(
    () => data.filter((r) => r.card_id !== "feedback" && r.card_id !== "rating"),
    [data],
  );

  const activeServiceRows = useMemo(
    () => allServiceRows.filter((r) => !isServiceRequestArchived(r)),
    [allServiceRows],
  );

  const archivedServiceRows = useMemo(
    () => allServiceRows.filter((r) => isServiceRequestArchived(r)),
    [allServiceRows],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const sourceRows = statusFilter === "archived" ? archivedServiceRows : activeServiceRows;
    return sourceRows.filter((r) => {
      const st = r.status ?? "new";
      if (statusFilter !== "all" && statusFilter !== "archived" && st !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const cardTitle = r.card_id ? (cardTitleMap.get(r.card_id) ?? r.card_id) : "";
      const detailsText =
        r.details && typeof r.details === "object" ? JSON.stringify(r.details).toLowerCase() : "";
      return (
        r.id.toLowerCase().includes(q) ||
        (r.card_id ?? "").toLowerCase().includes(q) ||
        cardTitle.toLowerCase().includes(q) ||
        (r.notes ?? "").toLowerCase().includes(q) ||
        detailsText.includes(q)
      );
    });
  }, [activeServiceRows, archivedServiceRows, statusFilter, search]);

  const counts = useMemo(() => {
    const total = activeServiceRows.length;
    const newCount = activeServiceRows.filter((r) => (r.status ?? "new") === "new").length;
    const inProgress = activeServiceRows.filter((r) => r.status === "in_progress").length;
    const done = activeServiceRows.filter((r) => r.status === "done").length;
    const archived = archivedServiceRows.length;
    return { total, newCount, inProgress, done, archived };
  }, [activeServiceRows, archivedServiceRows]);

  const deedRowsAll = useMemo(() => deedAuditsQuery.data ?? [], [deedAuditsQuery.data]);
  const activeDeedRows = useMemo(
    () => deedRowsAll.filter((d) => !isDeedAuditArchived(d)),
    [deedRowsAll],
  );
  const archivedDeedRows = useMemo(
    () => deedRowsAll.filter((d) => isDeedAuditArchived(d)),
    [deedRowsAll],
  );

  const filteredDeeds = useMemo(() => {
    const q = search.trim().toLowerCase();
    const sourceRows = statusFilter === "archived" ? archivedDeedRows : activeDeedRows;
    return sourceRows.filter((d) => {
      if (!q) return true;
      return (
        d.id.toLowerCase().includes(q) ||
        (d.tracking_number ?? "").toLowerCase().includes(q) ||
        (d.applicant_name ?? "").toLowerCase().includes(q) ||
        (d.phone ?? "").toLowerCase().includes(q) ||
        (d.deed_type ?? "").toLowerCase().includes(q) ||
        (d.property_location ?? "").toLowerCase().includes(q)
      );
    });
  }, [activeDeedRows, archivedDeedRows, statusFilter, search]);

  const invalidateReqQueries = () => {
    void qc.invalidateQueries({ queryKey: ["admin-req"] });
    void qc.invalidateQueries({ queryKey: ["admin-deed-audits"] });
    void qc.invalidateQueries({ queryKey: ["requests"] });
    void qc.invalidateQueries({ queryKey: ["deed_audits"] });
    void qc.invalidateQueries({ queryKey: ["admin-executive-overview"] });
    void qc.invalidateQueries({ queryKey: ["admin-nav-badges"] });
  };

  const clearRowFeedback = (id: string) => {
    setRowFeedback((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const updateStatus = async (id: string, status: string) => {
    if (busyRowId) return;
    setBusyRowId(id);
    clearRowFeedback(id);
    const { error: err } = await supabase
      .from("requests")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", id);
    setBusyRowId(null);
    if (err) {
      setRowFeedback((prev) => ({
        ...prev,
        [id]: {
          tone: "error",
          title: "تعذّر تحديث حالة الطلب",
          message: err.message || "يرجى المحاولة مرة أخرى.",
          onRetry: () => void updateStatus(id, status),
          onDismiss: () => clearRowFeedback(id),
        },
      }));
    } else {
      setRowFeedback((prev) => ({
        ...prev,
        [id]: {
          tone: "success",
          message: `تم تحديث حالة الطلب إلى «${STATUS_LABELS[status] ?? status}».`,
          onDismiss: () => clearRowFeedback(id),
        },
      }));
      invalidateReqQueries();
    }
  };

  const confirmPaymentAndActivateAudit = async (
    id: string,
    detailsObj: Record<string, unknown> | null,
  ) => {
    if (busyRowId) return;
    setBusyRowId(id);
    clearRowFeedback(id);
    const nextDetails = {
      ...(detailsObj || {}),
      audit_status: "approved",
      payment_confirmed: true,
      payment_confirmed_at: new Date().toISOString(),
    };
    const { error: err } = await supabase
      .from("requests")
      .update({
        status: "done",
        details: nextDetails,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);

    setBusyRowId(null);
    if (err) {
      setRowFeedback((prev) => ({
        ...prev,
        [id]: {
          tone: "error",
          title: "تعذّر تأكيد الدفع وتفعيل الفحص",
          message: err.message || "يرجى المحاولة مرة أخرى.",
          onRetry: () => void confirmPaymentAndActivateAudit(id, detailsObj),
          onDismiss: () => clearRowFeedback(id),
        },
      }));
    } else {
      setRowFeedback((prev) => ({
        ...prev,
        [id]: {
          tone: "success",
          message: "تم تأكيد استلام الحوالة وتفعيل الفحص للموكل بنجاح.",
          onDismiss: () => clearRowFeedback(id),
        },
      }));
      invalidateReqQueries();
    }
  };

  const archiveOrRestoreServiceRequest = async (row: RequestRow, action: RecordArchiveAction) => {
    if (busyRowId) return;
    setBusyRowId(row.id);
    clearRowFeedback(row.id);
    try {
      await archiveOrRestoreRecord({
        recordType: "service_request",
        id: row.id,
        action,
        actorRole: "admin",
        existingDetails: row.details,
        previousStatus: row.status,
      });
      setConfirmDeleteId(null);
      setGlobalFeedback({
        tone: "success",
        message:
          action === "archive"
            ? "تم إلغاء وأرشفة الطلب وإخفاؤه من القائمة النشطة مع حفظ بياناته ومرفقاته."
            : "تمت استعادة الطلب من الأرشيف بنجاح.",
        onDismiss: () => setGlobalFeedback(null),
      });
      invalidateReqQueries();
    } catch (err) {
      setRowFeedback((prev) => ({
        ...prev,
        [row.id]: {
          tone: "error",
          title: action === "archive" ? "تعذّر أرشفة الطلب" : "تعذّر استعادة الطلب",
          message: err instanceof Error ? err.message : "تحقق من الصلاحيات ثم أعد المحاولة.",
          onRetry: () => void archiveOrRestoreServiceRequest(row, action),
          onDismiss: () => clearRowFeedback(row.id),
        },
      }));
    } finally {
      setBusyRowId(null);
    }
  };

  const archiveOrRestoreDeedAudit = async (row: DeedAuditAdminRow, action: RecordArchiveAction) => {
    if (busyRowId) return;
    setBusyRowId(row.id);
    clearRowFeedback(row.id);
    try {
      await archiveOrRestoreRecord({
        recordType: "deed_audit",
        id: row.id,
        action,
        actorRole: "admin",
        previousStatus: row.audit_status,
      });
      setConfirmDeleteId(null);
      setGlobalFeedback({
        tone: "success",
        message:
          action === "archive"
            ? "تم إلغاء وأرشفة طلب فحص البصيرة وإخفاؤه من القائمة النشطة مع حفظ المرفقات."
            : "تمت استعادة طلب فحص البصيرة من الأرشيف بنجاح.",
        onDismiss: () => setGlobalFeedback(null),
      });
      invalidateReqQueries();
    } catch (err) {
      setRowFeedback((prev) => ({
        ...prev,
        [row.id]: {
          tone: "error",
          title: action === "archive" ? "تعذّر أرشفة طلب فحص البصيرة" : "تعذّر استعادة الطلب",
          message: err instanceof Error ? err.message : "تحقق من الصلاحيات ثم أعد المحاولة.",
          onRetry: () => void archiveOrRestoreDeedAudit(row, action),
          onDismiss: () => clearRowFeedback(row.id),
        },
      }));
    } finally {
      setBusyRowId(null);
    }
  };

  return (
    <section className="space-y-4">
      <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setSectionTab("requests");
            setStatusFilter("all");
            setConfirmDeleteId(null);
          }}
          className={sectionTab === "requests" ? ADMIN_BTN_PRIMARY_CLS : ADMIN_BTN_SECONDARY_CLS}
        >
          <Inbox className="h-3.5 w-3.5" />
          <span>طلبات الخدمات ({counts.total})</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setSectionTab("deed_audits");
            setStatusFilter("all");
            setConfirmDeleteId(null);
          }}
          className={sectionTab === "deed_audits" ? ADMIN_BTN_PRIMARY_CLS : ADMIN_BTN_SECONDARY_CLS}
        >
          <Shield className="h-3.5 w-3.5" />
          <span>طلبات فحص البصائر والعقود ({activeDeedRows.length})</span>
        </button>
      </div>

      <AdminToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={
          sectionTab === "deed_audits"
            ? "ابحث برقم التتبع، اسم المتقدم، الجوال، أو نوع البصيرة..."
            : "ابحث باسم الخدمة، العميل، أو ملاحظات الطلب..."
        }
        actions={
          sectionTab === "deed_audits" ? (
            <div className="flex w-full sm:w-auto max-w-full items-center gap-1 overflow-x-auto rounded-xl sm:rounded-lg border border-border bg-background p-1">
              <button
                type="button"
                onClick={() => setStatusFilter("all")}
                className={`min-h-[40px] md:min-h-[34px] flex-1 sm:flex-initial rounded-lg sm:rounded-md px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  statusFilter !== "archived"
                    ? "bg-[#0F2E36] text-[#C9A24A]"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                النشطة ({activeDeedRows.length})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter("archived")}
                className={`min-h-[40px] md:min-h-[34px] flex-1 sm:flex-initial rounded-lg sm:rounded-md px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  statusFilter === "archived"
                    ? "bg-[#0F2E36] text-[#C9A24A]"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                الأرشيف ({archivedDeedRows.length})
              </button>
            </div>
          ) : (
            <div className="flex w-full sm:w-auto max-w-full items-center gap-1 overflow-x-auto rounded-xl sm:rounded-lg border border-border bg-background p-1">
              {["all", ...Object.keys(STATUS_LABELS), "archived"].map((s) => {
                const count =
                  s === "all"
                    ? counts.total
                    : s === "new"
                      ? counts.newCount
                      : s === "in_progress"
                        ? counts.inProgress
                        : s === "done"
                          ? counts.done
                          : s === "archived"
                            ? counts.archived
                            : null;
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStatusFilter(s)}
                    className={`min-h-[40px] md:min-h-[34px] rounded-lg sm:rounded-md px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                      statusFilter === s
                        ? "bg-[#0F2E36] text-[#C9A24A]"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {s === "all" ? "الكل" : s === "archived" ? "الأرشيف" : STATUS_LABELS[s]}
                    {count !== null ? ` (${count})` : ""}
                  </button>
                );
              })}
            </div>
          )
        }
      />

      {globalFeedback ? (
        <InlineFeedbackBanner
          tone={globalFeedback.tone}
          message={globalFeedback.message}
          onDismiss={globalFeedback.onDismiss}
        />
      ) : null}

      {sectionTab === "deed_audits" ? (
        deedAuditsQuery.isLoading ? (
          <div className="rounded-xl border border-border bg-card p-8 text-center text-xs text-muted-foreground">
            جارٍ تحميل طلبات فحص البصائر والعقود...
          </div>
        ) : deedAuditsQuery.isError ? (
          <InlineFeedbackBanner
            tone="error"
            title="تعذّر تحميل طلبات فحص البصائر والعقود"
            message="تحقق من الاتصال بقاعدة البيانات ثم أعد المحاولة."
            onRetry={() => void deedAuditsQuery.refetch()}
          />
        ) : filteredDeeds.length === 0 ? (
          <AdminEmptyState
            icon={<Shield className="h-5 w-5" />}
            title={
              statusFilter === "archived"
                ? "لا توجد طلبات فحص بصائر في الأرشيف"
                : "لا توجد طلبات فحص بصائر مطابقة"
            }
            description={
              statusFilter === "archived"
                ? "طلبات فحص البصائر المؤرشفة تبقى محفوظة هنا بكامل مرفقاتها ويمكن استعادتها."
                : "ستظهر هنا طلبات فحص البصائر والعقود المسجلة سحابياً."
            }
          />
        ) : (
          <div className="space-y-3">
            {filteredDeeds.map((d) => {
              const archived = isDeedAuditArchived(d);
              const auditStatusKey = d.audit_status ?? "pending_verification";
              const isBusy = busyRowId === d.id;
              return (
                <AdminPanel
                  key={d.id}
                  noPadding
                  className="border-[#C9A24A]/45"
                  title={
                    <span className="inline-flex items-center gap-2">
                      <Shield className="h-4 w-4 text-[#C9A24A]" />
                      <span>{d.deed_type || "فحص البصائر والعقود"}</span>
                      {d.tracking_number && (
                        <span dir="ltr" className="font-mono text-[11px] text-[#C9A24A]">
                          {d.tracking_number}
                        </span>
                      )}
                    </span>
                  }
                  actions={
                    <div className="flex items-center gap-2.5 text-xs">
                      <AdminStatusText
                        label={DEED_AUDIT_ADMIN_STATUS[auditStatusKey] ?? auditStatusKey}
                        tone={
                          archived
                            ? "neutral"
                            : auditStatusKey === "approved" || auditStatusKey === "completed"
                              ? "success"
                              : auditStatusKey === "rejected"
                                ? "danger"
                                : "warning"
                        }
                      />
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        {d.created_at ? new Date(d.created_at).toLocaleDateString("ar-YE") : ""}
                      </span>
                      {archived ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void archiveOrRestoreDeedAudit(d, "restore")}
                          aria-label={`استعادة طلب فحص البصيرة ${d.tracking_number || d.id}`}
                          className={ADMIN_BTN_SECONDARY_CLS}
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <RotateCcw className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          )}
                          <span>استعادة</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId((cur) => (cur === d.id ? null : d.id))}
                          title="حذف وأرشفة الطلب"
                          aria-label={`حذف طلب فحص البصيرة ${d.tracking_number || d.id}`}
                          className="inline-flex min-h-[38px] min-w-[38px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded-md p-1.5 text-muted-foreground hover:bg-red-500/10 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  }
                >
                  <div className="space-y-3 p-4">
                    {confirmDeleteId === d.id && !archived && (
                      <AdminInlineConfirm
                        message="إلغاء وأرشفة طلب فحص البصيرة وإخفاؤه من القائمة النشطة؟ (تبقى البيانات والمرفقات محفوظة في الأرشيف)"
                        confirmLabel={isBusy ? "جارٍ الأرشفة…" : "نعم، حذف وأرشفة"}
                        busy={isBusy}
                        onConfirm={() => void archiveOrRestoreDeedAudit(d, "archive")}
                        onCancel={() => setConfirmDeleteId(null)}
                      />
                    )}

                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                      {d.applicant_name && (
                        <span className="inline-flex items-center gap-1 font-bold text-foreground">
                          <UserRound className="h-3.5 w-3.5 text-[#C9A24A]" />
                          {d.applicant_name}
                        </span>
                      )}
                      {d.phone && (
                        <span className="inline-flex items-center gap-1 font-mono">
                          <Phone className="h-3 w-3 text-[#C9A24A]" />
                          <bdi>{d.phone}</bdi>
                        </span>
                      )}
                      {d.property_location && <span>الموقع: {d.property_location}</span>}
                      {d.payment_method && <span>السداد: {d.payment_method}</span>}
                    </div>

                    {(d.deed_file_url || d.receipt_file_url) && (
                      <div className="flex flex-wrap items-center gap-2">
                        {d.deed_file_url && (
                          <AttachmentLink
                            pathOrUrl={d.deed_file_url}
                            label="معاينة ملف البصيرة / العقد"
                            variant="primary"
                          />
                        )}
                        {d.receipt_file_url && (
                          <AttachmentLink
                            pathOrUrl={d.receipt_file_url}
                            label="معاينة إشعار التحويل"
                            variant="secondary"
                          />
                        )}
                      </div>
                    )}

                    {rowFeedback[d.id] ? (
                      <InlineFeedbackBanner
                        tone={rowFeedback[d.id]!.tone}
                        title={rowFeedback[d.id]!.title}
                        message={rowFeedback[d.id]!.message}
                        onRetry={rowFeedback[d.id]!.onRetry}
                        onDismiss={rowFeedback[d.id]!.onDismiss}
                      />
                    ) : null}
                  </div>
                </AdminPanel>
              );
            })}
          </div>
        )
      ) : isLoading ? (
        <div className="rounded-xl border border-border bg-card p-8 text-center text-xs text-muted-foreground">
          جارٍ تحميل طلبات الخدمات...
        </div>
      ) : isError ? (
        <InlineFeedbackBanner
          tone="error"
          title="تعذّر تحميل طلبات الخدمات"
          message={
            error instanceof Error
              ? error.message
              : "تحقق من الاتصال بقاعدة البيانات ثم أعد المحاولة."
          }
          onRetry={() => void refetch()}
        />
      ) : filtered.length === 0 ? (
        <AdminEmptyState
          icon={
            statusFilter === "archived" ? (
              <Archive className="h-5 w-5" />
            ) : (
              <Inbox className="h-5 w-5" />
            )
          }
          title={
            statusFilter === "archived"
              ? "لا توجد طلبات خدمات في الأرشيف"
              : "لا توجد طلبات خدمات مطابقة"
          }
          description={
            statusFilter === "archived"
              ? "الطلبات المؤرشفة تبقى محفوظة هنا مع مرفقاتها ويمكن استعادتها في أي وقت."
              : "عند إرسال أي موكل لطلب خدمة من صفحات الخدمات سيظهر هنا مباشرة."
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((r) => {
            const currentStatus = r.status ?? "new";
            const archived = isServiceRequestArchived(r);
            const serviceTitle = r.card_id
              ? (cardTitleMap.get(r.card_id) ?? r.card_id)
              : "طلب خدمة عامة";
            const detailsObj =
              r.details && typeof r.details === "object"
                ? (r.details as Record<string, unknown>)
                : null;

            const isDeedAudit =
              r.card_id === "document_review" || detailsObj?.service_type === "deed_audit";
            const auditApproved =
              currentStatus === "done" || detailsObj?.audit_status === "approved";
            const documentPathOrUrl =
              (detailsObj?.document_url as string) || (detailsObj?.document_path as string) || null;
            const receiptPathOrUrl =
              (detailsObj?.receipt_url as string) || (detailsObj?.receipt_path as string) || null;
            const clientPhone = String(detailsObj?.phone || "");
            const clientName = String(detailsObj?.client_name || detailsObj?.name || "");
            const transferNum = String(detailsObj?.transfer_number || "");

            if (isDeedAudit) {
              return (
                <AdminPanel
                  key={r.id}
                  noPadding
                  className="border-[#C9A24A]/45"
                  title={
                    <span className="inline-flex items-center gap-2">
                      <Shield className="h-4 w-4 text-[#C9A24A]" />
                      <span>فحص البصائر والعقود · 5,000 ريال</span>
                      <span dir="ltr" className="font-mono text-[11px] text-muted-foreground">
                        #{r.id.slice(0, 8)}
                      </span>
                    </span>
                  }
                  actions={
                    <div className="flex items-center gap-2.5 text-xs">
                      <AdminStatusText
                        label={
                          archived
                            ? "مؤرشف"
                            : auditApproved
                              ? "تم تأكيد الدفع والفحص مفعل"
                              : "بانتظار تأكيد الحوالة"
                        }
                        tone={archived ? "neutral" : auditApproved ? "success" : "warning"}
                      />
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        {r.created_at ? new Date(r.created_at).toLocaleDateString("ar-YE") : ""}
                      </span>
                      {archived ? (
                        <button
                          type="button"
                          disabled={busyRowId === r.id}
                          onClick={() => void archiveOrRestoreServiceRequest(r, "restore")}
                          className={ADMIN_BTN_SECONDARY_CLS}
                        >
                          <RotateCcw className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>استعادة</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId((cur) => (cur === r.id ? null : r.id))}
                          title="حذف وأرشفة الطلب"
                          className="inline-flex min-h-[38px] min-w-[38px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded-md p-1.5 text-muted-foreground hover:bg-red-500/10 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  }
                >
                  <div className="space-y-3 p-4">
                    {confirmDeleteId === r.id && !archived && (
                      <AdminInlineConfirm
                        message="إلغاء وأرشفة هذا الطلب وإخفاؤه من القائمة النشطة؟ (تبقى البيانات والمرفقات محفوظة في الأرشيف)"
                        confirmLabel={busyRowId === r.id ? "جارٍ الأرشفة…" : "نعم، حذف وأرشفة"}
                        busy={busyRowId === r.id}
                        onConfirm={() => void archiveOrRestoreServiceRequest(r, "archive")}
                        onCancel={() => setConfirmDeleteId(null)}
                      />
                    )}

                    <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
                      <div className="space-y-1 rounded-lg border border-border bg-muted/20 p-3">
                        <p className="text-[11px] font-bold text-muted-foreground">
                          بيانات العميل:
                        </p>
                        {clientName && (
                          <p className="flex items-center gap-1.5 font-bold text-foreground">
                            <UserRound className="h-3.5 w-3.5 text-[#C9A24A]" />
                            <span>{clientName}</span>
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-3 pt-0.5">
                          <a
                            href={`tel:${clientPhone}`}
                            className="inline-flex items-center gap-1 font-mono text-[#0F2E36] hover:underline dark:text-[#C9A24A]"
                          >
                            <Phone className="h-3 w-3" />
                            <bdi>{clientPhone || "غير مسجل"}</bdi>
                          </a>
                          {clientPhone && (
                            <a
                              href={`https://wa.me/967${clientPhone.replace(/^0+/, "")}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-emerald-600 hover:underline dark:text-emerald-400"
                            >
                              <MessageCircle className="h-3 w-3" />
                              <span>محادثة واتساب</span>
                            </a>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1 rounded-lg border border-border bg-muted/20 p-3">
                        <p className="text-[11px] font-bold text-muted-foreground">
                          بيانات السداد:
                        </p>
                        <p className="text-foreground">
                          طريقة السداد:{" "}
                          <strong className="text-[#0F2E36] dark:text-[#C9A24A]">
                            {String(
                              detailsObj?.payment_method_label ||
                                (detailsObj?.payment_option === "later"
                                  ? "لاحقاً بعد التواصل"
                                  : "محفظة إلكترونية"),
                            )}
                          </strong>
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          رقم الحوالة:{" "}
                          <strong className="font-mono text-foreground">
                            {transferNum || "لم يُدخل رقم حوالة"}
                          </strong>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {documentPathOrUrl ? (
                        <AttachmentLink
                          pathOrUrl={documentPathOrUrl}
                          label="معاينة ملف البصيرة / العقد"
                          variant="primary"
                        />
                      ) : (
                        <span className="text-[11px] text-muted-foreground">
                          لم يتم رفع ملف رقمياً (أُرسل عبر الواتساب)
                        </span>
                      )}

                      {receiptPathOrUrl && (
                        <AttachmentLink
                          pathOrUrl={receiptPathOrUrl}
                          label="معاينة إشعار التحويل"
                          variant="secondary"
                        />
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                      {!auditApproved ? (
                        <button
                          type="button"
                          disabled={busyRowId === r.id}
                          onClick={() => void confirmPaymentAndActivateAudit(r.id, detailsObj)}
                          className={`flex-1 ${ADMIN_BTN_PRIMARY_CLS}`}
                        >
                          {busyRowId === r.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {busyRowId === r.id ? "جارٍ التفعيل..." : "تأكيد الدفع وتفعيل الفحص"}
                          </span>
                        </button>
                      ) : (
                        <AdminStatusText label="الفحص مفعل ومتاح للعميل بالكامل" tone="success" />
                      )}

                      <button
                        type="button"
                        disabled={busyRowId === r.id}
                        onClick={() => void updateStatus(r.id, "cancelled")}
                        className={ADMIN_BTN_SECONDARY_CLS}
                      >
                        رفض الطلب
                      </button>
                    </div>

                    {rowFeedback[r.id] ? (
                      <InlineFeedbackBanner
                        tone={rowFeedback[r.id]!.tone}
                        title={rowFeedback[r.id]!.title}
                        message={rowFeedback[r.id]!.message}
                        onRetry={rowFeedback[r.id]!.onRetry}
                        onDismiss={rowFeedback[r.id]!.onDismiss}
                      />
                    ) : null}
                  </div>
                </AdminPanel>
              );
            }

            return (
              <AdminPanel
                key={r.id}
                noPadding
                title={
                  <span className="inline-flex items-center gap-2">
                    <span dir="ltr" className="font-mono text-xs text-muted-foreground">
                      #{r.id.slice(0, 8)}
                    </span>
                    <span>{serviceTitle}</span>
                  </span>
                }
                actions={
                  <div className="flex items-center gap-2.5 text-xs">
                    <AdminStatusText
                      label={archived ? "مؤرشف" : (STATUS_LABELS[currentStatus] ?? currentStatus)}
                      tone={
                        archived
                          ? "neutral"
                          : currentStatus === "done"
                            ? "success"
                            : currentStatus === "cancelled"
                              ? "danger"
                              : "gold"
                      }
                    />
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {r.created_at ? new Date(r.created_at).toLocaleDateString("ar-YE") : ""}
                    </span>
                    {archived ? (
                      <button
                        type="button"
                        disabled={busyRowId === r.id}
                        onClick={() => void archiveOrRestoreServiceRequest(r, "restore")}
                        aria-label={`استعادة الطلب ${r.id}`}
                        className={ADMIN_BTN_SECONDARY_CLS}
                      >
                        <RotateCcw className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>استعادة</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId((cur) => (cur === r.id ? null : r.id))}
                        title="حذف وأرشفة الطلب"
                        aria-label={`حذف الطلب ${r.id}`}
                        className="inline-flex min-h-[38px] min-w-[38px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded-md p-1.5 text-muted-foreground hover:bg-red-500/10 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                }
              >
                <div className="space-y-3 p-4">
                  {confirmDeleteId === r.id && !archived && (
                    <AdminInlineConfirm
                      message="إلغاء وأرشفة هذا الطلب وإخفاؤه من القائمة النشطة؟ (تبقى البيانات والمرفقات محفوظة في الأرشيف)"
                      confirmLabel={busyRowId === r.id ? "جارٍ الأرشفة…" : "نعم، حذف وأرشفة"}
                      busy={busyRowId === r.id}
                      onConfirm={() => void archiveOrRestoreServiceRequest(r, "archive")}
                      onCancel={() => setConfirmDeleteId(null)}
                    />
                  )}

                  {r.notes && (
                    <p className="text-xs font-semibold leading-relaxed text-foreground">
                      {r.notes}
                    </p>
                  )}

                  {detailsObj && (
                    <div className="space-y-1.5 rounded-lg border border-border bg-muted/20 p-3 text-xs">
                      {!!detailsObj["text"] && (
                        <p className="whitespace-pre-wrap leading-relaxed text-foreground">
                          {String(detailsObj["text"])}
                        </p>
                      )}
                      {Boolean(
                        detailsObj["name"] || detailsObj["client_name"] || detailsObj["phone"],
                      ) && (
                        <p className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <UserRound className="h-3 w-3 text-[#C9A24A]" />
                            الموكل:{" "}
                            {String(detailsObj["client_name"] || detailsObj["name"] || "غير مسجل")}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Phone className="h-3 w-3 text-[#C9A24A]" />
                            الهاتف: <bdi>{String(detailsObj["phone"] || "غير مسجل")}</bdi>
                          </span>
                        </p>
                      )}
                      {Boolean(
                        detailsObj["payment_method_label"] || detailsObj["payment_option"],
                      ) && (
                        <p className="text-[11px] text-muted-foreground">
                          طريقة السداد:{" "}
                          <strong className="text-[#0F2E36] dark:text-[#C9A24A]">
                            {String(
                              detailsObj["payment_method_label"] ||
                                (detailsObj["payment_option"] === "later"
                                  ? "لاحقاً بعد التواصل مع المكتب"
                                  : detailsObj["payment_option"]),
                            )}
                          </strong>
                        </p>
                      )}
                    </div>
                  )}

                  {r.card_id === "lawsuits" && (
                    <>
                      {Array.isArray(r.attachments) &&
                        r.attachments.map((item, index) => {
                          if (
                            !item ||
                            typeof item !== "object" ||
                            !("path" in item) ||
                            typeof item.path !== "string"
                          )
                            return null;
                          return (
                            <AttachmentLink
                              key={index}
                              pathOrUrl={item.path}
                              label={"name" in item ? String(item.name) : "مستند مرفق"}
                            />
                          );
                        })}
                      <LawsuitDraftEditor requestId={r.id} />
                    </>
                  )}

                  {(documentPathOrUrl || receiptPathOrUrl) && (
                    <div className="flex flex-wrap items-center gap-2">
                      {documentPathOrUrl && (
                        <AttachmentLink
                          pathOrUrl={documentPathOrUrl}
                          label="معاينة المستند المرفق"
                          variant="primary"
                        />
                      )}
                      {receiptPathOrUrl && (
                        <AttachmentLink
                          pathOrUrl={receiptPathOrUrl}
                          label="معاينة إشعار التحويل"
                          variant="secondary"
                        />
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    {(["in_progress", "done", "cancelled"] as const).map((s) => (
                      <button
                        key={s}
                        type="button"
                        disabled={currentStatus === s || busyRowId === r.id}
                        onClick={() => void updateStatus(r.id, s)}
                        className={`flex-1 min-h-[42px] sm:min-h-0 rounded-lg border py-2 text-xs font-bold transition-colors disabled:opacity-60 ${
                          currentStatus === s
                            ? "border-[#C9A24A]/40 bg-[#0F2E36] text-[#C9A24A]"
                            : "border-border bg-background text-foreground hover:border-[#C9A24A]"
                        }`}
                      >
                        {STATUS_LABELS[s]}
                      </button>
                    ))}
                  </div>

                  {rowFeedback[r.id] ? (
                    <InlineFeedbackBanner
                      tone={rowFeedback[r.id]!.tone}
                      title={rowFeedback[r.id]!.title}
                      message={rowFeedback[r.id]!.message}
                      onRetry={rowFeedback[r.id]!.onRetry}
                      onDismiss={rowFeedback[r.id]!.onDismiss}
                    />
                  ) : null}
                </div>
              </AdminPanel>
            );
          })}
        </div>
      )}
    </section>
  );
}

// ============================================================================
// 2. إدارة الشكاوى والمقترحات (public.feedback) وتقييمات المنصة (public.platform_reviews)
// ============================================================================
const FEEDBACK_STATUS_LABELS: Record<string, string> = {
  new: "جديد",
  in_review: "قيد المراجعة",
  resolved: "تمت المعالجة",
};

const FEEDBACK_CATEGORY_LABELS: Record<string, string> = {
  complaint: "شكوى",
  suggestion: "مقترح تطويري",
  praise: "إشادة وشكر",
  technical: "مشكلة تقنية",
  other: "أخرى",
};

type FeedbackRow = {
  id: string;
  tracking_number: string;
  category: string;
  name: string;
  phone: string;
  email: string | null;
  message: string;
  status: string;
  admin_reply: string | null;
  replied_at: string | null;
  created_at: string;
};

type PlatformReviewRow = {
  id: string;
  author_name: string;
  author_role: string | null;
  rating: number;
  comment: string;
  tag: string | null;
  is_published: boolean;
  is_featured: boolean;
  created_at: string;
};

export function AdminFeedbackAndRatings() {
  const qc = useQueryClient();
  const [typeFilter, setTypeFilter] = useState<"all" | "feedback" | "rating">("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [busyRowKey, setBusyRowKey] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [globalFeedback, setGlobalFeedback] = useState<AdminFormFeedback | null>(null);
  const [rowFeedback, setRowFeedback] = useState<Record<string, AdminFormFeedback>>({});

  const feedbackQuery = useQuery<FeedbackRow[]>({
    queryKey: ["admin-feedback-rows"],
    queryFn: async () => {
      const ordered = supabase
        .from("feedback")
        .select(
          "id,tracking_number,category,name,phone,email,message,status,admin_reply,replied_at,created_at",
        )
        .order("created_at", { ascending: false });
      const { data, error } =
        typeof (ordered as { limit?: unknown }).limit === "function"
          ? await ordered.limit(200)
          : await ordered;
      if (error) throw error;
      return (data ?? []) as FeedbackRow[];
    },
  });

  const reviewsQuery = useQuery<PlatformReviewRow[]>({
    queryKey: ["admin-platform-reviews"],
    queryFn: async () => {
      const ordered = supabase
        .from("platform_reviews")
        .select("id,author_name,author_role,rating,comment,tag,is_published,is_featured,created_at")
        .order("created_at", { ascending: false });
      const { data, error } =
        typeof (ordered as { limit?: unknown }).limit === "function"
          ? await ordered.limit(200)
          : await ordered;
      if (error) throw error;
      return (data ?? []) as PlatformReviewRow[];
    },
  });

  const feedbackRows = useMemo(() => feedbackQuery.data ?? [], [feedbackQuery.data]);
  const reviewRows = useMemo(() => reviewsQuery.data ?? [], [reviewsQuery.data]);
  const isLoading = feedbackQuery.isLoading || reviewsQuery.isLoading;
  const isError = feedbackQuery.isError || reviewsQuery.isError;
  const error = feedbackQuery.error ?? reviewsQuery.error;

  const metrics = useMemo(() => {
    const validStars = reviewRows
      .map((r) => Number(r.rating))
      .filter((s) => Number.isFinite(s) && s >= 1 && s <= 5);
    const avgStars =
      validStars.length > 0
        ? (validStars.reduce((a, b) => a + b, 0) / validStars.length).toFixed(1)
        : "—";
    const pendingFeedback = feedbackRows.filter((r) => (r.status || "new") === "new").length;
    const publishedReviews = reviewRows.filter((r) => r.is_published).length;

    return {
      feedbackCount: feedbackRows.length,
      pendingFeedback,
      ratingCount: reviewRows.length,
      publishedReviews,
      avgStars,
    };
  }, [feedbackRows, reviewRows]);

  const filteredFeedback = useMemo(() => {
    if (typeFilter === "rating") return [];
    const q = search.trim().toLowerCase();
    return feedbackRows.filter((r) => {
      const st = r.status || "new";
      if (
        statusFilter !== "all" &&
        statusFilter !== "published" &&
        statusFilter !== "hidden" &&
        st !== statusFilter
      ) {
        return false;
      }
      if (statusFilter === "published" || statusFilter === "hidden") return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q) ||
        (r.email ?? "").toLowerCase().includes(q) ||
        r.message.toLowerCase().includes(q) ||
        r.tracking_number.toLowerCase().includes(q) ||
        (FEEDBACK_CATEGORY_LABELS[r.category] ?? r.category).toLowerCase().includes(q)
      );
    });
  }, [feedbackRows, typeFilter, statusFilter, search]);

  const filteredReviews = useMemo(() => {
    if (typeFilter === "feedback") return [];
    const q = search.trim().toLowerCase();
    return reviewRows.filter((r) => {
      if (statusFilter === "published" && !r.is_published) return false;
      if (statusFilter === "hidden" && r.is_published) return false;
      if (statusFilter === "new" || statusFilter === "in_review" || statusFilter === "resolved") {
        return false;
      }
      if (!q) return true;
      return (
        r.author_name.toLowerCase().includes(q) ||
        (r.author_role ?? "").toLowerCase().includes(q) ||
        r.comment.toLowerCase().includes(q) ||
        (r.tag ?? "").toLowerCase().includes(q)
      );
    });
  }, [reviewRows, typeFilter, statusFilter, search]);

  const invalidateAll = () => {
    void qc.invalidateQueries({ queryKey: ["admin-feedback-rows"] });
    void qc.invalidateQueries({ queryKey: ["admin-platform-reviews"] });
    void qc.invalidateQueries({ queryKey: ["admin-executive-overview"] });
    void qc.invalidateQueries({ queryKey: ["admin-nav-badges"] });
  };

  const clearRowFeedback = (key: string) => {
    setRowFeedback((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const updateFeedbackStatus = async (id: string, status: "new" | "in_review" | "resolved") => {
    const key = `fb:${id}`;
    if (busyRowKey) return;
    setBusyRowKey(key);
    clearRowFeedback(key);
    const { error: err } = await supabase
      .from("feedback")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", id);
    setBusyRowKey(null);
    if (err) {
      setRowFeedback((prev) => ({
        ...prev,
        [key]: {
          tone: "error",
          title: "تعذّر تحديث حالة الشكوى",
          message: err.message || "يرجى المحاولة مرة أخرى.",
          onRetry: () => void updateFeedbackStatus(id, status),
          onDismiss: () => clearRowFeedback(key),
        },
      }));
    } else {
      setRowFeedback((prev) => ({
        ...prev,
        [key]: {
          tone: "success",
          message: `تم تحديث حالة الشكوى إلى «${FEEDBACK_STATUS_LABELS[status] ?? status}».`,
          onDismiss: () => clearRowFeedback(key),
        },
      }));
      invalidateAll();
    }
  };

  const saveFeedbackReply = async (row: FeedbackRow) => {
    const key = `fb:${row.id}`;
    const replyText = (replyDrafts[row.id] ?? row.admin_reply ?? "").trim();
    if (!replyText) {
      setRowFeedback((prev) => ({
        ...prev,
        [key]: {
          tone: "error",
          message: "يرجى كتابة نص الرد الإداري قبل الحفظ.",
          onDismiss: () => clearRowFeedback(key),
        },
      }));
      return;
    }
    if (busyRowKey) return;
    setBusyRowKey(key);
    clearRowFeedback(key);
    const now = new Date().toISOString();
    const { error: err } = await supabase
      .from("feedback")
      .update({
        admin_reply: replyText,
        replied_at: now,
        status: "resolved",
        updated_at: now,
      })
      .eq("id", row.id);
    setBusyRowKey(null);
    if (err) {
      setRowFeedback((prev) => ({
        ...prev,
        [key]: {
          tone: "error",
          title: "تعذّر حفظ الرد الإداري",
          message: err.message || "تحقق من الصلاحيات ثم أعد المحاولة.",
          onRetry: () => void saveFeedbackReply(row),
          onDismiss: () => clearRowFeedback(key),
        },
      }));
    } else {
      setRowFeedback((prev) => ({
        ...prev,
        [key]: {
          tone: "success",
          message: "تم حفظ الرد الإداري وتحويل الحالة إلى «تمت المعالجة».",
          onDismiss: () => clearRowFeedback(key),
        },
      }));
      invalidateAll();
    }
  };

  const deleteFeedback = async (id: string) => {
    const key = `fb:${id}`;
    if (busyRowKey) return;
    setBusyRowKey(key);
    clearRowFeedback(key);
    const { error: err } = await supabase.from("feedback").delete().eq("id", id);
    setBusyRowKey(null);
    setConfirmDeleteKey(null);
    if (err) {
      setRowFeedback((prev) => ({
        ...prev,
        [key]: {
          tone: "error",
          title: "تعذّر حذف الشكوى",
          message: err.message || "تحقق من الصلاحيات ثم أعد المحاولة.",
          onRetry: () => void deleteFeedback(id),
          onDismiss: () => clearRowFeedback(key),
        },
      }));
    } else {
      setGlobalFeedback({
        tone: "success",
        message: "تم حذف الشكوى من سجل قاعدة البيانات.",
        onDismiss: () => setGlobalFeedback(null),
      });
      invalidateAll();
    }
  };

  const toggleReviewPublished = async (row: PlatformReviewRow) => {
    const key = `rev:${row.id}`;
    if (busyRowKey) return;
    setBusyRowKey(key);
    clearRowFeedback(key);
    const nextPublished = !row.is_published;
    const { error: err } = await supabase
      .from("platform_reviews")
      .update({
        is_published: nextPublished,
        updated_at: new Date().toISOString(),
      })
      .eq("id", row.id);
    setBusyRowKey(null);
    if (err) {
      setRowFeedback((prev) => ({
        ...prev,
        [key]: {
          tone: "error",
          title: "تعذّر تحديث حالة نشر التقييم",
          message: err.message || "يرجى المحاولة مرة أخرى.",
          onRetry: () => void toggleReviewPublished(row),
          onDismiss: () => clearRowFeedback(key),
        },
      }));
    } else {
      setRowFeedback((prev) => ({
        ...prev,
        [key]: {
          tone: "success",
          message: nextPublished
            ? "تم إظهار التقييم ونشره للزوار في الصفحة الرئيسية."
            : "تم إخفاء التقييم عن الجمهور بنجاح.",
          onDismiss: () => clearRowFeedback(key),
        },
      }));
      invalidateAll();
    }
  };

  const deleteReview = async (id: string) => {
    const key = `rev:${id}`;
    if (busyRowKey) return;
    setBusyRowKey(key);
    clearRowFeedback(key);
    const { error: err } = await supabase.from("platform_reviews").delete().eq("id", id);
    setBusyRowKey(null);
    setConfirmDeleteKey(null);
    if (err) {
      setRowFeedback((prev) => ({
        ...prev,
        [key]: {
          tone: "error",
          title: "تعذّر حذف التقييم",
          message: err.message || "تحقق من الصلاحيات ثم أعد المحاولة.",
          onRetry: () => void deleteReview(id),
          onDismiss: () => clearRowFeedback(key),
        },
      }));
    } else {
      setGlobalFeedback({
        tone: "success",
        message: "تم حذف التقييم نهائياً من قاعدة البيانات.",
        onDismiss: () => setGlobalFeedback(null),
      });
      invalidateAll();
    }
  };

  const totalVisible = filteredFeedback.length + filteredReviews.length;

  return (
    <section className="space-y-4">
      <AdminToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="ابحث برقم التتبع، نص الشكوى، اسم المرسل، رقم الجوال أو التقييم..."
        actions={
          <div className="flex w-full sm:w-auto max-w-full flex-wrap items-center gap-2">
            <div className="flex w-full sm:w-auto max-w-full items-center gap-1 overflow-x-auto rounded-xl sm:rounded-lg border border-border bg-background p-1">
              {(
                [
                  ["all", `الكل (${metrics.feedbackCount + metrics.ratingCount})`],
                  [
                    "feedback",
                    `الشكاوى والمقترحات (${metrics.feedbackCount}${metrics.pendingFeedback > 0 ? ` · ${metrics.pendingFeedback} جديد` : ""})`,
                  ],
                  [
                    "rating",
                    `تقييمات المنصة (${metrics.ratingCount}${metrics.avgStars !== "—" ? ` · ${metrics.avgStars}★` : ""})`,
                  ],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setTypeFilter(k)}
                  className={`min-h-[40px] md:min-h-[34px] shrink-0 rounded-lg sm:rounded-md px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap tabular-nums ${
                    typeFilter === k
                      ? "bg-[#0F2E36] text-[#C9A24A]"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <select
              aria-label="تصفية حسب الحالة"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={`${ADMIN_SELECT_CLS} sm:w-auto`}
            >
              <option value="all">جميع الحالات</option>
              <option value="new">شكوى جديدة</option>
              <option value="in_review">قيد المراجعة</option>
              <option value="resolved">تمت المعالجة</option>
              <option value="published">تقييم منشور للجميع</option>
              <option value="hidden">تقييم مخفي عن الجمهور</option>
            </select>
          </div>
        }
      />

      {globalFeedback ? (
        <InlineFeedbackBanner
          tone={globalFeedback.tone}
          message={globalFeedback.message}
          onDismiss={globalFeedback.onDismiss}
        />
      ) : null}

      {isLoading ? (
        <div className="rounded-xl border border-border bg-card p-8 text-center text-xs text-muted-foreground">
          جارٍ تحميل الشكاوى والمقترحات وتقييمات المنصة...
        </div>
      ) : isError ? (
        <InlineFeedbackBanner
          tone="error"
          title="تعذّر تحميل الشكاوى والتقييمات"
          message={
            error instanceof Error
              ? error.message
              : "تحقق من الاتصال بقاعدة البيانات ثم أعد المحاولة."
          }
          onRetry={() => {
            void feedbackQuery.refetch();
            void reviewsQuery.refetch();
          }}
        />
      ) : totalVisible === 0 ? (
        <AdminEmptyState
          icon={<MessageSquareHeart className="h-5 w-5" />}
          title="لا توجد شكاوى أو تقييمات مطابقة"
          description="تظهر هنا جميع الشكاوى والمقترحات الواردة في جدول الشكاوى وتقييمات النجوم المسجلة من المستفيدين."
        />
      ) : (
        <div className="space-y-3">
          {filteredFeedback.map((r) => {
            const rowKey = `fb:${r.id}`;
            const currentStatus = r.status || "new";
            const categoryLabel = FEEDBACK_CATEGORY_LABELS[r.category] ?? r.category;
            const draftReply = replyDrafts[r.id] ?? r.admin_reply ?? "";

            return (
              <AdminPanel
                key={rowKey}
                noPadding
                title={
                  <span className="inline-flex flex-wrap items-center gap-2 text-xs font-extrabold text-foreground">
                    <MessageSquareHeart className="h-4 w-4 text-[#C9A24A]" />
                    <span>{categoryLabel}</span>
                    <span className="rounded-md border border-border bg-muted/40 px-1.5 py-0.5 font-mono text-[10px] font-bold text-muted-foreground">
                      {r.tracking_number}
                    </span>
                  </span>
                }
                actions={
                  <div className="flex items-center gap-2.5 text-xs">
                    <AdminStatusText
                      label={FEEDBACK_STATUS_LABELS[currentStatus] ?? currentStatus}
                      tone={currentStatus === "resolved" ? "success" : "gold"}
                    />
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {r.created_at ? new Date(r.created_at).toLocaleDateString("ar-YE") : ""}
                    </span>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteKey((cur) => (cur === rowKey ? null : rowKey))}
                      title="حذف الشكوى"
                      aria-label="حذف الشكوى"
                      className="inline-flex min-h-[38px] min-w-[38px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded-md p-1.5 text-muted-foreground hover:bg-red-500/10 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                }
              >
                <div className="space-y-3 p-4">
                  {confirmDeleteKey === rowKey && (
                    <AdminInlineConfirm
                      message="حذف هذه الشكوى نهائياً من قاعدة البيانات؟"
                      onConfirm={() => void deleteFeedback(r.id)}
                      onCancel={() => setConfirmDeleteKey(null)}
                    />
                  )}

                  <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-3 text-xs">
                    <p className="whitespace-pre-wrap leading-relaxed text-foreground">
                      {r.message}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <UserRound className="h-3 w-3 text-[#C9A24A]" />
                        المرسل: <strong className="text-foreground">{r.name}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3 w-3 text-[#C9A24A]" />
                        الجوال: <bdi className="font-mono text-foreground">{r.phone}</bdi>
                      </span>
                      {r.email && (
                        <span className="inline-flex items-center gap-1">
                          <Mail className="h-3 w-3 text-[#C9A24A]" />
                          <bdi className="text-foreground">{r.email}</bdi>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* تحديث حالة الشكوى */}
                  <div className="flex flex-wrap items-center gap-2">
                    {(["new", "in_review", "resolved"] as const).map((s) => (
                      <button
                        key={s}
                        type="button"
                        disabled={currentStatus === s || busyRowKey === rowKey}
                        onClick={() => void updateFeedbackStatus(r.id, s)}
                        className={`flex-1 min-h-[40px] sm:min-h-0 rounded-lg border py-2 text-xs font-bold transition-colors disabled:opacity-60 ${
                          currentStatus === s
                            ? "border-[#C9A24A]/40 bg-[#0F2E36] text-[#C9A24A]"
                            : "border-border bg-background text-foreground hover:border-[#C9A24A]"
                        }`}
                      >
                        {s === "resolved" ? (
                          <span className="inline-flex items-center justify-center gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>تمت المعالجة</span>
                          </span>
                        ) : s === "in_review" ? (
                          <span className="inline-flex items-center justify-center gap-1">
                            <Clock className="h-3.5 w-3.5" />
                            <span>قيد المراجعة</span>
                          </span>
                        ) : (
                          <span>جديد</span>
                        )}
                      </button>
                    ))}
                  </div>

                  {/* الرد الإداري */}
                  <div className="space-y-2 rounded-lg border border-border/70 bg-background/60 p-3">
                    <div className="flex items-center justify-between text-[11px] font-bold text-muted-foreground">
                      <span>الرد الإداري الرسمي</span>
                      {r.replied_at && (
                        <span className="tabular-nums">
                          آخر رد: {new Date(r.replied_at).toLocaleDateString("ar-YE")}
                        </span>
                      )}
                    </div>
                    <textarea
                      rows={2}
                      value={draftReply}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [r.id]: e.target.value }))
                      }
                      placeholder="اكتب رد الإدارة على الشكوى أو المقترح..."
                      className={ADMIN_TEXTAREA_CLS}
                    />
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={busyRowKey === rowKey}
                        onClick={() => void saveFeedbackReply(r)}
                        className={`${ADMIN_BTN_PRIMARY_CLS} text-xs`}
                      >
                        {busyRowKey === rowKey ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Send className="h-3.5 w-3.5" />
                        )}
                        <span>حفظ الرد وإغلاق الشكوى</span>
                      </button>
                    </div>
                  </div>

                  {rowFeedback[rowKey] ? (
                    <InlineFeedbackBanner
                      tone={rowFeedback[rowKey]!.tone}
                      title={rowFeedback[rowKey]!.title}
                      message={rowFeedback[rowKey]!.message}
                      onRetry={rowFeedback[rowKey]!.onRetry}
                      onDismiss={rowFeedback[rowKey]!.onDismiss}
                    />
                  ) : null}
                </div>
              </AdminPanel>
            );
          })}

          {filteredReviews.map((rev) => {
            const rowKey = `rev:${rev.id}`;
            return (
              <AdminPanel
                key={rowKey}
                noPadding
                title={
                  <span className="inline-flex flex-wrap items-center gap-2 text-xs font-extrabold text-amber-600 dark:text-amber-400">
                    <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
                    <span>تقييم المنصة ({rev.rating} نجوم)</span>
                    <span className="text-[11px] font-bold text-foreground">
                      — {rev.author_name}
                    </span>
                  </span>
                }
                actions={
                  <div className="flex items-center gap-2.5 text-xs">
                    <AdminStatusText
                      label={rev.is_published ? "منشور للجميع" : "مخفي عن الجمهور"}
                      tone={rev.is_published ? "success" : "danger"}
                    />
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {rev.created_at ? new Date(rev.created_at).toLocaleDateString("ar-YE") : ""}
                    </span>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteKey((cur) => (cur === rowKey ? null : rowKey))}
                      title="حذف التقييم"
                      aria-label="حذف التقييم"
                      className="inline-flex min-h-[38px] min-w-[38px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded-md p-1.5 text-muted-foreground hover:bg-red-500/10 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                }
              >
                <div className="space-y-3 p-4">
                  {confirmDeleteKey === rowKey && (
                    <AdminInlineConfirm
                      message="حذف هذا التقييم نهائياً من قاعدة البيانات؟"
                      onConfirm={() => void deleteReview(rev.id)}
                      onCancel={() => setConfirmDeleteKey(null)}
                    />
                  )}

                  <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-3 text-xs">
                    <div className="flex items-center gap-1 text-amber-500">
                      {Array.from({ length: Math.min(5, Math.max(1, rev.rating)) }).map((_, i) => (
                        <Star key={i} className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                      ))}
                    </div>
                    <p className="whitespace-pre-wrap leading-relaxed text-foreground">
                      &ldquo;{rev.comment}&rdquo;
                    </p>
                    <div className="flex flex-wrap items-center gap-3 border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <UserRound className="h-3 w-3 text-[#C9A24A]" />
                        المُقيّم: <strong className="text-foreground">{rev.author_name}</strong>
                      </span>
                      {rev.author_role && <span>الصفة: {rev.author_role}</span>}
                      {rev.tag && <span>التصنيف: {rev.tag}</span>}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={busyRowKey === rowKey}
                      onClick={() => void toggleReviewPublished(rev)}
                      className={
                        rev.is_published
                          ? `${ADMIN_BTN_SECONDARY_CLS} text-xs`
                          : `${ADMIN_BTN_PRIMARY_CLS} text-xs`
                      }
                    >
                      {busyRowKey === rowKey ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : rev.is_published ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                      <span>{rev.is_published ? "إخفاء عن الجمهور" : "إظهار للجميع"}</span>
                    </button>
                  </div>

                  {rowFeedback[rowKey] ? (
                    <InlineFeedbackBanner
                      tone={rowFeedback[rowKey]!.tone}
                      title={rowFeedback[rowKey]!.title}
                      message={rowFeedback[rowKey]!.message}
                      onRetry={rowFeedback[rowKey]!.onRetry}
                      onDismiss={rowFeedback[rowKey]!.onDismiss}
                    />
                  ) : null}
                </div>
              </AdminPanel>
            );
          })}
        </div>
      )}
    </section>
  );
}

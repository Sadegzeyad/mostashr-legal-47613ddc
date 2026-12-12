import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import {
  Briefcase,
  Calculator,
  CalendarClock,
  Clock,
  ExternalLink,
  FileText,
  FolderLock,
  FolderOpen,
  Gavel,
  Loader2,
  MessageSquare,
  Receipt,
  Shield,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/app-ui";
import { useAppData } from "@/hooks/useAppData";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { openStorageFile } from "@/lib/storage-url";
import { useConsultations } from "@/hooks/useConsultations";
import { ConsultationList } from "@/components/consultation-list";
import { useConsultationModal } from "@/hooks/useConsultationModal";
import {
  archiveOrRestoreRecord,
  isConsultationArchived,
  isDeedAuditArchived,
  isServiceRequestArchived,
  type ArchivableRecordType,
} from "@/lib/record-archive";
import {
  extractCalculationHighlights,
  resolveCalculatorTitle,
  saveCalculatorPrefill,
} from "@/lib/calc-prefill";

export const Route = createFileRoute("/my-services")({
  head: () => ({
    meta: [
      { title: "طلباتي واستشاراتي — المُستشار" },
      { name: "description", content: "متابعة طلباتك واستشاراتك القانونية في منصة المُستشار." },
      { property: "og:title", content: "طلباتي واستشاراتي — المُستشار" },
      {
        property: "og:description",
        content: "متابعة طلباتك واستشاراتك القانونية في منصة المُستشار.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MyServicesRedirectPage,
});

export const REQUEST_STATUS_LABELS: Record<string, string> = {
  new: "جديد",
  in_progress: "قيد المعالجة",
  done: "مكتمل",
  cancelled: "ملغى",
};

const REQUEST_STATUS_STYLES: Record<string, string> = {
  new: "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300",
  in_progress: "border-sky-500/40 bg-sky-500/10 text-sky-600 dark:text-sky-300",
  done: "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
  cancelled: "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-300",
};

export const DEED_AUDIT_STATUS_LABELS: Record<string, string> = {
  pending_verification: "قيد التحقق والمراجعة",
  in_progress: "قيد الفحص القانوني",
  approved: "تم الاعتماد",
  completed: "مكتمل الفحص",
  rejected: "مرفوض",
  archived: "مؤرشف",
};

const DEED_AUDIT_STATUS_STYLES: Record<string, string> = {
  pending_verification: "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300",
  in_progress: "border-sky-500/40 bg-sky-500/10 text-sky-600 dark:text-sky-300",
  approved: "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
  completed: "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
  rejected: "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-300",
  archived: "border-border bg-muted text-muted-foreground",
};

export const DEED_PAYMENT_STATUS_LABELS: Record<string, string> = {
  unpaid: "الدفع لاحقاً",
  pending_verification: "بانتظار تأكيد الحوالة",
  verified: "تم تأكيد السداد",
  paid: "مدفوع",
};

type SavedCalcRow = {
  id: string;
  calculator_id: string | null;
  inputs: unknown;
  result: unknown;
  created_at: string | null;
  user_id: string | null;
};

type LegalCaseRow = Database["public"]["Tables"]["legal_cases"]["Row"];
type HearingRow = Database["public"]["Tables"]["hearings"]["Row"];
type DocumentRow = Database["public"]["Tables"]["documents"]["Row"];
type DocumentVersionRow = Database["public"]["Tables"]["document_versions"]["Row"];
type InvoiceRow = Database["public"]["Tables"]["invoices"]["Row"];

const CASE_STATUS_LABELS: Record<string, string> = {
  open: "مفتوحة / قيد الإعداد",
  active: "منظورة أمام المحكمة",
  appealed: "قيد الاستئناف",
  judgment: "صدر فيها حكم",
  closed: "مغلقة / منتهية",
};

const HEARING_STATUS_LABELS: Record<string, string> = {
  scheduled: "مجدولة",
  completed: "منعقدة",
  postponed: "مؤجلة",
  cancelled: "ملغاة",
};

const INVOICE_STATUS_LABELS: Record<string, string> = {
  draft: "مسودة",
  issued: "صادرة بانتظار السداد",
  partial: "مدفوعة جزئياً",
  paid: "مدفوعة بالكامل",
  overdue: "متأخرة",
  cancelled: "ملغاة",
};

type MyServicesTab = "all" | "orders" | "deeds" | "calculations" | "enterprise";

export function UserOrdersAndConsultationsSection() {
  const { user } = useAuth();
  const { cards } = useAppData();
  const { openModal } = useConsultationModal();
  const qc = useQueryClient();
  const consultations = useConsultations(user?.id);

  const [activeTab, setActiveTab] = useState<MyServicesTab>("all");
  const [confirmKey, setConfirmKey] = useState<string | null>(null);
  const [archivingKey, setArchivingKey] = useState<string | null>(null);
  const [archivedLocalIds, setArchivedLocalIds] = useState<Set<string>>(() => new Set());

  const cardTitleMap = useMemo(
    () => new Map<string, string>(cards.map((c) => [c.id, c.title])),
    [cards],
  );

  const deedAuditsQuery = useQuery({
    queryKey: ["deed_audits", user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const base = supabase
        .from("deed_audits")
        .select("*")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false });
      const { data, error } =
        typeof (base as { limit?: unknown }).limit === "function"
          ? await base.limit(200)
          : await base;
      if (error) throw error;
      return data ?? [];
    },
  });

  const requestsQuery = useQuery({
    queryKey: ["requests", user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const sel = supabase.from("requests").select("*");
      const scoped =
        typeof (sel as { eq?: unknown }).eq === "function" ? sel.eq("user_id", user!.id) : sel;
      const ordered = scoped.order("created_at", { ascending: false });
      const { data, error } =
        typeof (ordered as { limit?: unknown }).limit === "function"
          ? await ordered.limit(200)
          : await ordered;
      if (error) throw error;
      return data ?? [];
    },
  });

  const savedCalcsQuery = useQuery<SavedCalcRow[]>({
    queryKey: ["calculator_results", user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      try {
        const builder = supabase.from("calculator_results");
        if (!builder || typeof builder.select !== "function") return [];
        const sel = builder.select("id,calculator_id,inputs,result,created_at,user_id");
        if (!sel || typeof sel.eq !== "function") return [];
        const filtered = sel.eq("user_id", user!.id);
        const ordered =
          typeof filtered.order === "function"
            ? filtered.order("created_at", { ascending: false })
            : filtered;
        const res =
          ordered && typeof (ordered as { limit?: unknown }).limit === "function"
            ? await (
                ordered as unknown as {
                  limit: (n: number) => PromiseLike<{ data?: unknown; error?: unknown }>;
                }
              ).limit(200)
            : await ordered;
        if (res?.error) throw res.error;
        return Array.isArray(res?.data) ? (res.data as SavedCalcRow[]) : [];
      } catch (err) {
        if (err && typeof err === "object" && "message" in err) {
          throw err;
        }
        return [];
      }
    },
  });

  const legalCasesQuery = useQuery<LegalCaseRow[]>({
    queryKey: ["my_legal_cases", user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      try {
        const builder = supabase.from("legal_cases");
        if (!builder || typeof builder.select !== "function") return [];
        const sel = builder.select("*");
        if (!sel || typeof sel.order !== "function") return [];
        const ordered = sel.order("updated_at", { ascending: false });
        const res =
          ordered && typeof (ordered as { limit?: unknown }).limit === "function"
            ? await (
                ordered as unknown as {
                  limit: (n: number) => PromiseLike<{ data?: unknown; error?: unknown }>;
                }
              ).limit(100)
            : await ordered;
        if (res?.error) return [];
        return Array.isArray(res?.data) ? (res.data as LegalCaseRow[]) : [];
      } catch {
        return [];
      }
    },
  });

  const hearingsQuery = useQuery<HearingRow[]>({
    queryKey: ["my_hearings", user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      try {
        const builder = supabase.from("hearings");
        if (!builder || typeof builder.select !== "function") return [];
        const sel = builder.select("*");
        if (!sel || typeof sel.order !== "function") return [];
        const ordered = sel.order("scheduled_at", { ascending: true });
        const res =
          ordered && typeof (ordered as { limit?: unknown }).limit === "function"
            ? await (
                ordered as unknown as {
                  limit: (n: number) => PromiseLike<{ data?: unknown; error?: unknown }>;
                }
              ).limit(100)
            : await ordered;
        if (res?.error) return [];
        return Array.isArray(res?.data) ? (res.data as HearingRow[]) : [];
      } catch {
        return [];
      }
    },
  });

  const documentsQuery = useQuery<{ docs: DocumentRow[]; versions: DocumentVersionRow[] }>({
    queryKey: ["my_documents", user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      try {
        const docBuilder = supabase.from("documents");
        if (!docBuilder || typeof docBuilder.select !== "function") {
          return { docs: [], versions: [] };
        }
        const docSel = docBuilder.select("*");
        const notDeleted =
          docSel && typeof (docSel as { is?: unknown }).is === "function"
            ? (docSel as { is: (c: string, v: null) => typeof docSel }).is("deleted_at", null)
            : docSel;
        const ordered =
          notDeleted && typeof notDeleted.order === "function"
            ? notDeleted.order("created_at", { ascending: false })
            : notDeleted;
        const docRes =
          ordered && typeof (ordered as { limit?: unknown }).limit === "function"
            ? await (
                ordered as unknown as {
                  limit: (n: number) => PromiseLike<{ data?: unknown; error?: unknown }>;
                }
              ).limit(100)
            : await ordered;
        if (docRes?.error || !Array.isArray(docRes?.data)) {
          return { docs: [], versions: [] };
        }
        const docs = docRes.data as DocumentRow[];
        if (docs.length === 0) return { docs: [], versions: [] };

        const verBuilder = supabase.from("document_versions");
        if (!verBuilder || typeof verBuilder.select !== "function") {
          return { docs, versions: [] };
        }
        const verSel = verBuilder.select("*");
        const verOrdered =
          verSel && typeof verSel.order === "function"
            ? verSel.order("version_no", { ascending: false })
            : verSel;
        const verRes =
          verOrdered && typeof (verOrdered as { limit?: unknown }).limit === "function"
            ? await (
                verOrdered as unknown as {
                  limit: (n: number) => PromiseLike<{ data?: unknown; error?: unknown }>;
                }
              ).limit(200)
            : await verOrdered;
        const versions =
          !verRes?.error && Array.isArray(verRes?.data)
            ? (verRes.data as DocumentVersionRow[])
            : [];
        return { docs, versions };
      } catch {
        return { docs: [], versions: [] };
      }
    },
  });

  const invoicesQuery = useQuery<InvoiceRow[]>({
    queryKey: ["my_invoices", user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      try {
        const builder = supabase.from("invoices");
        if (!builder || typeof builder.select !== "function") return [];
        const sel = builder.select("*");
        const scoped = sel && typeof sel.eq === "function" ? sel.eq("user_id", user!.id) : sel;
        const ordered =
          scoped && typeof scoped.order === "function"
            ? scoped.order("issued_at", { ascending: false })
            : scoped;
        const res =
          ordered && typeof (ordered as { limit?: unknown }).limit === "function"
            ? await (
                ordered as unknown as {
                  limit: (n: number) => PromiseLike<{ data?: unknown; error?: unknown }>;
                }
              ).limit(100)
            : await ordered;
        if (res?.error) return [];
        return Array.isArray(res?.data) ? (res.data as InvoiceRow[]) : [];
      } catch {
        return [];
      }
    },
  });

  const handleArchive = async (params: {
    recordType: ArchivableRecordType;
    id: string;
    existingDetails?: unknown;
    previousStatus?: string | null;
  }) => {
    const key = `${params.recordType}:${params.id}`;
    if (archivingKey) return;
    setArchivingKey(key);
    try {
      await archiveOrRestoreRecord({
        recordType: params.recordType,
        id: params.id,
        action: "archive",
        actorRole: "user",
        userId: user?.id,
        existingDetails: params.existingDetails,
        previousStatus: params.previousStatus,
      });

      setArchivedLocalIds((prev) => {
        const next = new Set(prev);
        next.add(key);
        return next;
      });
      setConfirmKey(null);
      toast.success("تم حذف السجل وإخفاؤه من قائمتك بنجاح.");

      await Promise.all([
        qc.invalidateQueries({ queryKey: ["consultations"] }),
        qc.invalidateQueries({ queryKey: ["deed_audits"] }),
        qc.invalidateQueries({ queryKey: ["requests"] }),
        qc.invalidateQueries({ queryKey: ["admin-req"] }),
        qc.invalidateQueries({ queryKey: ["admin-deed-audits"] }),
        qc.invalidateQueries({ queryKey: ["admin-nav-badges"] }),
        qc.invalidateQueries({ queryKey: ["admin-executive-overview"] }),
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "تعذّر حذف السجل؛ يرجى المحاولة مجدداً.";
      toast.error(msg);
    } finally {
      setArchivingKey(null);
    }
  };

  const handleDeleteSavedCalc = async (calcRowId: string) => {
    const key = `calculator_result:${calcRowId}`;
    if (archivingKey || !user?.id) return;
    setArchivingKey(key);
    try {
      const { error } = await supabase
        .from("calculator_results")
        .delete()
        .eq("id", calcRowId)
        .eq("user_id", user.id);
      if (error) throw error;
      setArchivedLocalIds((prev) => {
        const next = new Set(prev);
        next.add(key);
        return next;
      });
      setConfirmKey(null);
      toast.success("تم حذف الحسبة المحفوظة بنجاح.");
      await qc.invalidateQueries({ queryKey: ["calculator_results"] });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "تعذّر حذف الحسبة المحفوظة؛ يرجى المحاولة مجدداً.";
      toast.error(msg);
    } finally {
      setArchivingKey(null);
    }
  };

  const consultRows = (consultations.data ?? []).filter(
    (r) => !isConsultationArchived(r) && !archivedLocalIds.has(`consultation:${r.id}`),
  );
  const deedAuditRows = (deedAuditsQuery.data ?? []).filter(
    (d) => !isDeedAuditArchived(d) && !archivedLocalIds.has(`deed_audit:${d.id}`),
  );
  const requestRows = (requestsQuery.data ?? []).filter(
    (r) =>
      r.card_id !== "feedback" &&
      r.card_id !== "rating" &&
      !isServiceRequestArchived(r) &&
      !archivedLocalIds.has(`service_request:${r.id}`),
  );
  const savedCalcRows = (savedCalcsQuery.data ?? []).filter(
    (c) => !archivedLocalIds.has(`calculator_result:${c.id}`),
  );
  const legalCasesRows = legalCasesQuery.data ?? [];
  const hearingsRows = hearingsQuery.data ?? [];
  const documentsRows = documentsQuery.data?.docs ?? [];
  const docVersionsRows = documentsQuery.data?.versions ?? [];
  const invoicesRows = invoicesQuery.data ?? [];

  const latestVersionByDocId = useMemo(() => {
    const map = new Map<string, DocumentVersionRow>();
    for (const v of docVersionsRows) {
      const prev = map.get(v.document_id);
      if (!prev || v.version_no > prev.version_no) {
        map.set(v.document_id, v);
      }
    }
    return map;
  }, [docVersionsRows]);

  const caseTitleById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of legalCasesRows) {
      map.set(c.id, `${c.office_file_no} — ${c.title}`);
    }
    return map;
  }, [legalCasesRows]);

  const enterpriseCount = legalCasesRows.length + invoicesRows.length + documentsRows.length;
  const totalCount =
    consultRows.length +
    deedAuditRows.length +
    requestRows.length +
    savedCalcRows.length +
    enterpriseCount;
  const isLoadingAll =
    consultations.isPending ||
    deedAuditsQuery.isLoading ||
    requestsQuery.isLoading ||
    savedCalcsQuery.isLoading;
  const hasAnyItems = totalCount > 0;
  const hasAnyError =
    consultations.isError ||
    deedAuditsQuery.isError ||
    requestsQuery.isError ||
    savedCalcsQuery.isError;
  const archivingConsultationId = archivingKey?.startsWith("consultation:")
    ? archivingKey.slice("consultation:".length)
    : null;

  const showOrders = activeTab === "all" || activeTab === "orders";
  const showDeeds = activeTab === "all" || activeTab === "deeds";
  const showCalculations = activeTab === "all" || activeTab === "calculations";
  const showEnterprise = activeTab === "enterprise" || (activeTab === "all" && enterpriseCount > 0);

  return (
    <section
      aria-label="طلباتي واستشاراتي"
      className="rounded-3xl border border-[var(--gold-border)] bg-card p-5 sm:p-6 shadow-sm space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3">
        <div className="flex items-center gap-2">
          <FolderOpen className="h-4 w-4 text-[var(--gold-primary)]" />
          <h2 className="text-sm sm:text-base font-extrabold text-foreground">
            خدماتي وسجلاتي القانونية
          </h2>
        </div>
        <span className="rounded-full border border-[var(--gold-border)] bg-[var(--gold-wash)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--gold-primary)] tabular-nums">
          {totalCount} سجل
        </span>
      </div>

      {/* تبويبات مدمجة للتنقل بين الطلبات وفحص البصائر والحسابات المحفوظة */}
      <div
        role="tablist"
        aria-label="تصنيفات خدماتي"
        className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-border/70 bg-muted/20 p-1.5"
      >
        {(
          [
            ["all", `الكل (${totalCount})`],
            ["orders", `طلباتي واستشاراتي (${consultRows.length + requestRows.length})`],
            ["deeds", `فحص البصائر (${deedAuditRows.length})`],
            ["calculations", `حساباتي المحفوظة (${savedCalcRows.length})`],
            ["enterprise", `قضاياي وفواتيري (${enterpriseCount})`],
          ] as const
        ).map(([tabKey, label]) => (
          <button
            key={tabKey}
            role="tab"
            type="button"
            aria-selected={activeTab === tabKey}
            onClick={() => setActiveTab(tabKey)}
            className={`min-h-[44px] sm:min-h-[36px] rounded-xl px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer tabular-nums ${
              activeTab === tabKey
                ? "bg-[#0F2E36] text-[#C9A24A] shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {isLoadingAll ? (
        <div className="space-y-2.5 py-3 text-center text-xs text-muted-foreground">
          <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-[var(--gold-primary)] border-t-transparent" />
          <p>جارٍ تحميل طلباتك واستشاراتك وحساباتك المحفوظة…</p>
        </div>
      ) : !hasAnyItems && !hasAnyError && activeTab === "all" ? (
        <div className="rounded-2xl border border-dashed border-[var(--gold-border)] bg-[var(--bg-input)]/60 p-5 text-center space-y-3">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[var(--gold-wash)] text-[var(--gold-primary)]">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-bold text-foreground">لا توجد طلبات أو استشارات مسجلة بعد</p>
            <p className="text-xs text-muted-foreground">
              يمكنك طلب استشارة قانونية مجانية فوراً أو اختيار إحدى الخدمات القانونية من الرئيسية.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => openModal()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--gold-primary)] px-4 py-2 text-xs font-extrabold text-[#050a15] shadow-xs hover:opacity-95 transition cursor-pointer"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>طلب استشارة قانونية</span>
            </button>
            <Link
              to="/"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--gold-border)] bg-card px-4 py-2 text-xs font-bold text-foreground hover:border-[var(--gold-primary)] transition"
            >
              <Briefcase className="h-3.5 w-3.5 text-[var(--gold-primary)]" />
              <span>تصفح الخدمات القانونية</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* 1. قائمة استشارات المستخدم */}
          {showOrders && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-foreground">
                  <MessageSquare className="h-3.5 w-3.5 text-[var(--gold-primary)]" />
                  <span>استشاراتي القانونية ({consultRows.length})</span>
                </h3>
              </div>

              {consultations.isError ? (
                <EmptyState title="تعذّر تحميل الاستشارات" onRetry={() => consultations.refetch()} />
              ) : consultRows.length === 0 ? (
                <p className="rounded-xl border border-border/60 bg-muted/20 p-3 text-xs text-muted-foreground">
                  لا توجد استشارات مرسلة حتى الآن.
                </p>
              ) : (
                <ConsultationList
                  rows={consultRows}
                  archivingId={archivingConsultationId}
                  onArchive={(row) =>
                    handleArchive({
                      recordType: "consultation",
                      id: row.id,
                      previousStatus: row.status,
                    })
                  }
                />
              )}
            </div>
          )}

          {/* 2. قائمة طلبات فحص البصائر والعقود */}
          {showDeeds && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-foreground">
                  <Shield className="h-3.5 w-3.5 text-[var(--gold-primary)]" />
                  <span>طلبات فحص البصائر والعقود ({deedAuditRows.length})</span>
                </h3>
              </div>

              {deedAuditsQuery.isError ? (
                <EmptyState
                  title="تعذّر تحميل طلبات فحص البصائر والعقود"
                  onRetry={() => deedAuditsQuery.refetch()}
                />
              ) : deedAuditRows.length === 0 ? (
                <p className="rounded-xl border border-border/60 bg-muted/20 p-3 text-xs text-muted-foreground">
                  لا توجد طلبات فحص بصائر أو عقود مسجلة حتى الآن.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {deedAuditRows.map((d) => {
                    const statusKey = d.audit_status ?? "pending_verification";
                    const statusLabel = DEED_AUDIT_STATUS_LABELS[statusKey] ?? statusKey;
                    const statusCls =
                      DEED_AUDIT_STATUS_STYLES[statusKey] ??
                      "border-border bg-muted text-muted-foreground";
                    const paymentKey = d.payment_status ?? "unpaid";
                    const paymentStatusLabel = DEED_PAYMENT_STATUS_LABELS[paymentKey] ?? paymentKey;
                    const rowKey = `deed_audit:${d.id}`;
                    const isBusy = archivingKey === rowKey;

                    return (
                      <article
                        key={d.id}
                        className="rounded-2xl border border-[var(--gold-border)]/70 bg-[var(--bg-input)]/50 p-3.5 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="space-y-0.5 min-w-0">
                            <p className="text-xs sm:text-sm font-bold text-foreground">
                              {d.deed_type
                                ? `فحص بصيرة / عقد — ${d.deed_type}`
                                : "فحص البصائر والعقود القانونية"}
                            </p>
                            {d.tracking_number && (
                              <p className="font-mono text-[11px] font-bold text-[var(--gold-primary)]">
                                {d.tracking_number}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusCls}`}
                            >
                              {statusLabel}
                            </span>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                setConfirmKey((cur) => (cur === rowKey ? null : rowKey))
                              }
                              aria-label={`حذف طلب فحص البصيرة ${d.tracking_number || d.id}`}
                              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-red-500/30 bg-red-500/5 px-2.5 py-1.5 text-xs font-bold text-red-600 hover:bg-red-500/15 dark:text-red-400 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>حذف</span>
                            </button>
                          </div>
                        </div>

                        {confirmKey === rowKey && (
                          <div
                            role="alert"
                            className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-red-500/35 bg-red-500/10 p-3 text-xs"
                          >
                            <p className="font-bold text-red-700 dark:text-red-300">
                              هل تريد إلغاء وأرشفة طلب فحص البصيرة وإخفاءه من قائمتك؟
                            </p>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  void handleArchive({
                                    recordType: "deed_audit",
                                    id: d.id,
                                    previousStatus: d.audit_status,
                                  })
                                }
                                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700 transition-colors cursor-pointer disabled:opacity-60"
                              >
                                {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                                <span>{isBusy ? "جارٍ الحذف…" : "تأكيد الحذف"}</span>
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setConfirmKey(null)}
                                className="inline-flex min-h-[40px] items-center rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-bold text-foreground hover:bg-muted transition-colors cursor-pointer"
                              >
                                تراجع
                              </button>
                            </div>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                          <span className="rounded-full border border-border/70 bg-card px-2 py-0.5">
                            السداد: {paymentStatusLabel}
                            {d.payment_method ? ` (${d.payment_method})` : ""}
                          </span>
                          {d.property_location && (
                            <span className="rounded-full border border-border/70 bg-card px-2 py-0.5">
                              الموقع: {d.property_location}
                            </span>
                          )}
                        </div>

                        {(d.legal_verdict || d.legal_report) && (
                          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-2.5 text-xs space-y-1">
                            {d.legal_verdict && (
                              <p className="font-bold text-emerald-700 dark:text-emerald-300">
                                النتيجة: {d.legal_verdict}
                              </p>
                            )}
                            {d.legal_report && (
                              <p className="text-foreground/90 leading-relaxed whitespace-pre-line">
                                {d.legal_report}
                              </p>
                            )}
                          </div>
                        )}

                        {d.created_at && (
                          <p className="flex items-center gap-1 text-[11px] text-muted-foreground pt-0.5">
                            <Clock className="h-3 w-3 text-[var(--gold-primary)]" />
                            <span>{new Date(d.created_at).toLocaleDateString("ar-YE")}</span>
                          </p>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 3. قائمة طلبات الخدمات */}
          {showOrders && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-foreground">
                  <FileText className="h-3.5 w-3.5 text-[var(--gold-primary)]" />
                  <span>طلبات الخدمات ({requestRows.length})</span>
                </h3>
              </div>

              {requestsQuery.isError ? (
                <EmptyState
                  title="تعذّر تحميل طلبات الخدمات"
                  onRetry={() => requestsQuery.refetch()}
                />
              ) : requestRows.length === 0 ? (
                <p className="rounded-xl border border-border/60 bg-muted/20 p-3 text-xs text-muted-foreground">
                  لا توجد طلبات خدمات مسجلة حتى الآن.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {requestRows.map((r) => {
                    const statusKey = r.status ?? "new";
                    const statusLabel = REQUEST_STATUS_LABELS[statusKey] ?? statusKey;
                    const statusCls =
                      REQUEST_STATUS_STYLES[statusKey] ??
                      "border-border bg-muted text-muted-foreground";
                    const serviceTitle =
                      cards.find((c) => c.id === r.card_id)?.title ?? "طلب خدمة قانونية";
                    const rowKey = `service_request:${r.id}`;
                    const isBusy = archivingKey === rowKey;

                    return (
                      <article
                        key={r.id}
                        className="rounded-2xl border border-border/80 bg-[var(--bg-input)]/50 p-3.5 space-y-2"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <p className="text-xs sm:text-sm font-bold text-foreground">
                            {serviceTitle}
                          </p>
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusCls}`}
                            >
                              {statusLabel}
                            </span>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                setConfirmKey((cur) => (cur === rowKey ? null : rowKey))
                              }
                              aria-label={`حذف طلب الخدمة ${serviceTitle}`}
                              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-red-500/30 bg-red-500/5 px-2.5 py-1.5 text-xs font-bold text-red-600 hover:bg-red-500/15 dark:text-red-400 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>حذف</span>
                            </button>
                          </div>
                        </div>

                        {confirmKey === rowKey && (
                          <div
                            role="alert"
                            className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-red-500/35 bg-red-500/10 p-3 text-xs"
                          >
                            <p className="font-bold text-red-700 dark:text-red-300">
                              هل تريد إلغاء وأرشفة هذا الطلب وإخفاءه من قائمتك؟
                            </p>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  void handleArchive({
                                    recordType: "service_request",
                                    id: r.id,
                                    existingDetails: r.details,
                                    previousStatus: r.status,
                                  })
                                }
                                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700 transition-colors cursor-pointer disabled:opacity-60"
                              >
                                {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                                <span>{isBusy ? "جارٍ الحذف…" : "تأكيد الحذف"}</span>
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setConfirmKey(null)}
                                className="inline-flex min-h-[40px] items-center rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-bold text-foreground hover:bg-muted transition-colors cursor-pointer"
                              >
                                تراجع
                              </button>
                            </div>
                          </div>
                        )}

                        {r.notes && (
                          <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
                            {r.notes}
                          </p>
                        )}
                        {r.created_at && (
                          <p className="flex items-center gap-1 text-[11px] text-muted-foreground pt-0.5">
                            <Clock className="h-3 w-3 text-[var(--gold-primary)]" />
                            <span>{new Date(r.created_at).toLocaleDateString("ar-YE")}</span>
                          </p>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 4. قائمة حساباتي المحفوظة (calculator_results) */}
          {showCalculations && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-foreground">
                  <Calculator className="h-3.5 w-3.5 text-[var(--gold-primary)]" />
                  <span>حساباتي المحفوظة ({savedCalcRows.length})</span>
                </h3>
                <Link
                  to="/calculators"
                  className="text-[11px] font-bold text-[var(--gold-primary)] hover:underline"
                >
                  دليل الحاسبات ←
                </Link>
              </div>

              {savedCalcsQuery.isError ? (
                <EmptyState
                  title="تعذّر تحميل حساباتك المحفوظة"
                  onRetry={() => savedCalcsQuery.refetch()}
                />
              ) : savedCalcRows.length === 0 ? (
                <div className="rounded-xl border border-border/60 bg-muted/20 p-3.5 text-xs text-muted-foreground space-y-2">
                  <p>لا توجد حسابات قانونية محفوظة في حسابك حتى الآن.</p>
                  <Link
                    to="/calculators"
                    className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--gold-primary)] hover:underline"
                  >
                    <Calculator className="h-3.5 w-3.5" />
                    <span>جرّب إحدى الحاسبات القانونية واحفظ نتيجتها هنا</span>
                  </Link>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {savedCalcRows.map((row) => {
                    const calcId = row.calculator_id || "court_fees";
                    const title = resolveCalculatorTitle(row.calculator_id, cardTitleMap);
                    const highlights = extractCalculationHighlights(row.inputs, row.result);
                    const rowKey = `calculator_result:${row.id}`;
                    const isBusy = archivingKey === rowKey;

                    return (
                      <article
                        key={row.id}
                        className="rounded-2xl border border-[var(--gold-border)]/70 bg-[var(--bg-input)]/50 p-3.5 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[var(--gold-wash)] text-[var(--gold-primary)]">
                              <Calculator className="h-4 w-4" />
                            </div>
                            <div className="space-y-0.5 min-w-0">
                              <p className="text-xs sm:text-sm font-bold text-foreground">
                                {title}
                              </p>
                              {row.created_at && (
                                <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                                  <Clock className="h-3 w-3 text-[var(--gold-primary)]" />
                                  <span>
                                    {new Date(row.created_at).toLocaleDateString("ar-YE")}
                                  </span>
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <Link
                              to="/calculator/$id"
                              params={{ id: calcId }}
                              search={{ saved: row.id }}
                              onClick={() => {
                                if (
                                  row.inputs &&
                                  typeof row.inputs === "object" &&
                                  !Array.isArray(row.inputs)
                                ) {
                                  saveCalculatorPrefill(calcId, {
                                    savedId: row.id,
                                    inputs: row.inputs as Record<string, unknown>,
                                    savedAt: row.created_at ?? undefined,
                                  });
                                }
                              }}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#0F2E36] px-3 py-1.5 text-xs font-bold text-[#C9A24A] hover:opacity-95 transition-opacity"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              <span>فتح الحسبة</span>
                            </Link>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                setConfirmKey((cur) => (cur === rowKey ? null : rowKey))
                              }
                              aria-label={`حذف الحسبة المحفوظة ${title}`}
                              className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-red-500/30 bg-red-500/5 px-2.5 py-1.5 text-xs font-bold text-red-600 hover:bg-red-500/15 dark:text-red-400 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>حذف</span>
                            </button>
                          </div>
                        </div>

                        {confirmKey === rowKey && (
                          <div
                            role="alert"
                            className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-red-500/35 bg-red-500/10 p-3 text-xs"
                          >
                            <p className="font-bold text-red-700 dark:text-red-300">
                              هل تريد حذف هذه الحسبة المحفوظة نهائياً من حسابك؟
                            </p>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleDeleteSavedCalc(row.id)}
                                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700 transition-colors cursor-pointer disabled:opacity-60"
                              >
                                {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                                <span>{isBusy ? "جارٍ الحذف…" : "تأكيد الحذف"}</span>
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setConfirmKey(null)}
                                className="inline-flex min-h-[38px] items-center rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-bold text-foreground hover:bg-muted transition-colors cursor-pointer"
                              >
                                تراجع
                              </button>
                            </div>
                          </div>
                        )}

                        {(highlights.headline || highlights.lines.length > 0) && (
                          <div className="rounded-xl border border-border/60 bg-card/80 p-2.5 space-y-1.5 text-xs">
                            {highlights.headline && (
                              <p className="font-extrabold text-[var(--gold-primary)]">
                                {highlights.headline}
                              </p>
                            )}
                            {highlights.lines.length > 0 && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                                {highlights.lines.map((ln, idx) => (
                                  <div
                                    key={`${row.id}-ln-${idx}`}
                                    className="flex items-center justify-between gap-2 rounded-lg bg-muted/30 px-2 py-1"
                                  >
                                    <span className="text-muted-foreground truncate">
                                      {ln.label}
                                    </span>
                                    <span className="font-bold text-foreground shrink-0">
                                      {ln.value}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 5. القضايا والجلسات والمستندات والفواتير */}
          {showEnterprise && (
            <div className="space-y-5 pt-2 border-t border-border/70">
              {/* القضايا وجلساتها */}
              <div className="space-y-2.5">
                <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-foreground">
                  <Gavel className="h-3.5 w-3.5 text-[var(--gold-primary)]" />
                  <span>قضاياي وجلساتي ({legalCasesRows.length})</span>
                </h3>
                {legalCasesRows.length === 0 ? (
                  <p className="rounded-xl border border-border/60 bg-muted/20 p-3 text-xs text-muted-foreground">
                    لا توجد قضايا مسجلة باسمك حتى الآن.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {legalCasesRows.map((c) => {
                      const caseHearings = hearingsRows.filter((h) => h.case_id === c.id);
                      return (
                        <article
                          key={c.id}
                          className="rounded-2xl border border-[var(--gold-border)]/70 bg-[var(--bg-input)]/50 p-3.5 space-y-2"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="space-y-0.5 min-w-0">
                              <p className="text-xs sm:text-sm font-bold text-foreground">
                                {c.title}
                              </p>
                              <p className="font-mono text-[11px] font-bold text-[var(--gold-primary)]">
                                ملف {c.office_file_no}
                                {c.court_case_number
                                  ? ` · قيد المحكمة: ${c.court_case_number}`
                                  : ""}
                              </p>
                            </div>
                            <span className="rounded-full border border-[var(--gold-border)] bg-[var(--gold-wash)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--gold-primary)]">
                              {CASE_STATUS_LABELS[c.status] ?? c.status}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                            <span className="rounded-full border border-border/70 bg-card px-2 py-0.5">
                              {c.case_category} · {c.court_level}
                            </span>
                            <span className="rounded-full border border-border/70 bg-card px-2 py-0.5">
                              الصفة: {c.client_capacity}
                            </span>
                            {c.opponent_name && (
                              <span className="rounded-full border border-border/70 bg-card px-2 py-0.5">
                                الخصم: {c.opponent_name}
                              </span>
                            )}
                          </div>
                          {caseHearings.length > 0 && (
                            <div className="rounded-xl border border-border/60 bg-card/80 p-2.5 space-y-1.5">
                              <p className="flex items-center gap-1 text-[11px] font-bold text-foreground">
                                <CalendarClock className="h-3.5 w-3.5 text-[var(--gold-primary)]" />
                                <span>الجلسات المجدولة ({caseHearings.length})</span>
                              </p>
                              {caseHearings.slice(0, 3).map((h) => (
                                <div
                                  key={h.id}
                                  className="flex flex-wrap items-center justify-between gap-2 text-[11px] border-t border-border/50 pt-1.5 first:border-t-0 first:pt-0"
                                >
                                  <span className="font-semibold text-foreground">{h.purpose}</span>
                                  <span className="text-muted-foreground tabular-nums">
                                    {new Date(h.scheduled_at).toLocaleString("ar-YE", {
                                      dateStyle: "medium",
                                      timeStyle: "short",
                                    })}{" "}
                                    — {HEARING_STATUS_LABELS[h.status] ?? h.status}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* المستندات الموثقة */}
              <div className="space-y-2.5">
                <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-foreground">
                  <FolderLock className="h-3.5 w-3.5 text-[var(--gold-primary)]" />
                  <span>مستنداتي القانونية ({documentsRows.length})</span>
                </h3>
                {documentsRows.length === 0 ? (
                  <p className="rounded-xl border border-border/60 bg-muted/20 p-3 text-xs text-muted-foreground">
                    لا توجد مستندات مرفوعة في أرشيفك حتى الآن.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {documentsRows.map((doc) => {
                      const ver = latestVersionByDocId.get(doc.id);
                      const ref = ver ? `storage:${ver.storage_bucket}:${ver.storage_path}` : null;
                      return (
                        <article
                          key={doc.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/80 bg-[var(--bg-input)]/50 p-3"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <p className="text-xs sm:text-sm font-bold text-foreground truncate">
                              {doc.title}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {doc.doc_category} · الإصدار {doc.current_version_no}
                              {doc.case_id && caseTitleById.has(doc.case_id)
                                ? ` · ${caseTitleById.get(doc.case_id)}`
                                : ""}
                            </p>
                          </div>
                          {ref && (
                            <button
                              type="button"
                              onClick={() => void openStorageFile(ref)}
                              className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-xl bg-[#0F2E36] px-3 py-1.5 text-xs font-bold text-[#C9A24A] hover:opacity-95 transition-opacity cursor-pointer"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              <span>فتح المستند</span>
                            </button>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* الفواتير */}
              <div className="space-y-2.5">
                <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-foreground">
                  <Receipt className="h-3.5 w-3.5 text-[var(--gold-primary)]" />
                  <span>فواتيري المالية ({invoicesRows.length})</span>
                </h3>
                {invoicesRows.length === 0 ? (
                  <p className="rounded-xl border border-border/60 bg-muted/20 p-3 text-xs text-muted-foreground">
                    لا توجد فواتير صادرة على حسابك حتى الآن.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {invoicesRows.map((inv) => {
                      const total =
                        inv.total_amount ??
                        Math.max(
                          0,
                          (inv.subtotal || 0) + (inv.tax_amount || 0) - (inv.discount_amount || 0),
                        );
                      return (
                        <article
                          key={inv.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/80 bg-[var(--bg-input)]/50 p-3"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <p className="font-mono text-xs sm:text-sm font-bold text-foreground">
                              {inv.invoice_number}
                            </p>
                            <p className="text-[11px] text-muted-foreground tabular-nums">
                              الإجمالي: {new Intl.NumberFormat("ar-YE").format(total)}{" "}
                              {inv.currency || "YER"}
                              {inv.due_at
                                ? ` · الاستحقاق: ${new Date(inv.due_at).toLocaleDateString("ar-YE")}`
                                : ""}
                            </p>
                          </div>
                          <span className="rounded-full border border-[var(--gold-border)] bg-[var(--gold-wash)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--gold-primary)]">
                            {INVOICE_STATUS_LABELS[inv.status] ?? inv.status}
                          </span>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function MyServicesRedirectPage() {
  return <Navigate to="/account" replace />;
}

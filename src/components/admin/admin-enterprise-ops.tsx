import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Briefcase,
  Calendar,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  FileCheck2,
  FolderLock,
  Gavel,
  MessageCircle,
  Plus,
  Receipt,
  RefreshCw,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { useAuth } from "@/hooks/useAuth";
import { cleanWhatsappUrl } from "@/lib/contact-info";
import { WHATSAPP } from "@/components/side-drawer";
import { openStorageFile } from "@/lib/storage-url";
import { InlineFeedbackBanner } from "@/components/ui/action-feedback";
import {
  ADMIN_BTN_PRIMARY_CLS,
  ADMIN_BTN_SECONDARY_CLS,
  ADMIN_INPUT_CLS,
  ADMIN_SELECT_CLS,
  ADMIN_TEXTAREA_CLS,
  AdminEmptyState,
  AdminPanel,
  AdminToolbar,
  type AdminFormFeedback,
} from "@/components/admin/admin-ui";

type EnterpriseSubTab = "cases" | "hearings" | "invoices" | "documents" | "appointments";

type LegalCaseRow = Database["public"]["Tables"]["legal_cases"]["Row"];
type HearingRow = Database["public"]["Tables"]["hearings"]["Row"];
type InvoiceRow = Database["public"]["Tables"]["invoices"]["Row"];
type DocumentRow = Database["public"]["Tables"]["documents"]["Row"];
type ClientRow = Database["public"]["Tables"]["clients"]["Row"];
type LawyerRow = Database["public"]["Tables"]["lawyers"]["Row"];
type CourtRow = Database["public"]["Tables"]["judicial_entities"]["Row"];
type PaymentRow = Database["public"]["Tables"]["payments"]["Row"];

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

const PAYMENT_VERIFY_LABELS: Record<string, string> = {
  pending: "بانتظار المراجعة",
  verified: "مؤكدة",
  rejected: "مرفوضة",
};

function formatYer(value: number | null | undefined): string {
  return `${new Intl.NumberFormat("ar-YE").format(Number(value) || 0)} ر.ي`;
}

async function computeSha256Hex(file: File): Promise<string> {
  try {
    if (typeof crypto !== "undefined" && crypto.subtle && typeof file.arrayBuffer === "function") {
      const buf = await file.arrayBuffer();
      const digest = await crypto.subtle.digest("SHA-256", buf);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    }
  } catch {
    // fallback below
  }
  return `size-${file.size}-${Date.now().toString(16)}`;
}

export function AdminEnterpriseOps() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const [subTab, setSubTab] = useState<EnterpriseSubTab>("cases");
  const [search, setSearch] = useState("");
  const [feedback, setFeedback] = useState<AdminFormFeedback | null>(null);
  const [busy, setBusy] = useState(false);

  // نموذج إضافة قضية
  const [showCaseForm, setShowCaseForm] = useState(false);
  const [caseClientId, setCaseClientId] = useState("");
  const [caseTitle, setCaseTitle] = useState("");
  const [caseNumber, setCaseNumber] = useState("");
  const [caseCategory, setCaseCategory] = useState("عقاري وأراضي");
  const [courtLevel, setCourtLevel] = useState("ابتدائية");
  const [clientCapacity, setClientCapacity] = useState("مدعي");
  const [leadLawyerId, setLeadLawyerId] = useState("");
  const [courtEntityId, setCourtEntityId] = useState("");
  const [opponentName, setOpponentName] = useState("");
  const [claimAmountYer, setClaimAmountYer] = useState("");
  const [caseStatus, setCaseStatus] = useState("open");

  // نموذج إضافة موكل سريع عند الحاجة
  const [quickClientName, setQuickClientName] = useState("");
  const [quickClientPhone, setQuickClientPhone] = useState("");

  // نموذج إضافة جلسة
  const [showHearingForm, setShowHearingForm] = useState(false);
  const [hearingCaseId, setHearingCaseId] = useState("");
  const [hearingDate, setHearingDate] = useState("");
  const [hearingPurpose, setHearingPurpose] = useState("");
  const [hearingHall, setHearingHall] = useState("");
  const [hearingMinutes, setHearingMinutes] = useState("");

  // نموذج إصدار فاتورة
  const [showInvoiceForm, setShowInvoiceForm] = useState(false);
  const [invUserId, setInvUserId] = useState("");
  const [invClientId, setInvClientId] = useState("");
  const [invCaseId, setInvCaseId] = useState("");
  const [invDesc, setInvDesc] = useState("أتعاب ترافع ومباشرة قضية");
  const [invQty, setInvQty] = useState("1");
  const [invPrice, setInvPrice] = useState("50000");
  const [invTax, setInvTax] = useState("0");
  const [invDueAt, setInvDueAt] = useState("");

  // نموذج أرشفة مستند
  const [showDocForm, setShowDocForm] = useState(false);
  const [docTitle, setDocTitle] = useState("");
  const [docCategory, setDocCategory] = useState("وكالة شرعية");
  const [docConfidentiality, setDocConfidentiality] = useState("confidential");
  const [docCaseId, setDocCaseId] = useState("");
  const [docClientId, setDocClientId] = useState("");
  const [docFile, setDocFile] = useState<File | null>(null);

  const opsQuery = useQuery({
    queryKey: ["admin-enterprise-ops"],
    queryFn: async () => {
      const [
        casesRes,
        hearingsRes,
        invoicesRes,
        paymentsRes,
        docsRes,
        clientsRes,
        lawyersRes,
        courtsRes,
        profilesRes,
        apptReqRes,
      ] = await Promise.all([
        supabase
          .from("legal_cases")
          .select("*")
          .order("updated_at", { ascending: false })
          .limit(200),
        supabase.from("hearings").select("*").order("scheduled_at", { ascending: true }).limit(200),
        supabase.from("invoices").select("*").order("issued_at", { ascending: false }).limit(200),
        supabase.from("payments").select("*").order("created_at", { ascending: false }).limit(200),
        supabase
          .from("documents")
          .select("*")
          .is("deleted_at", null)
          .order("updated_at", { ascending: false })
          .limit(200),
        supabase.from("clients").select("*").order("created_at", { ascending: false }).limit(200),
        supabase.from("lawyers").select("*").order("order_num", { ascending: true }).limit(100),
        supabase
          .from("judicial_entities")
          .select("*")
          .eq("is_archived", false)
          .order("order_num", { ascending: true })
          .limit(200),
        supabase.from("profiles").select("id, full_name, phone, email").limit(200),
        supabase
          .from("requests")
          .select("*")
          .eq("card_id", "appointments")
          .order("created_at", { ascending: false })
          .limit(150),
      ]);

      return {
        cases: (casesRes.data ?? []) as LegalCaseRow[],
        hearings: (hearingsRes.data ?? []) as HearingRow[],
        invoices: (invoicesRes.data ?? []) as InvoiceRow[],
        payments: (paymentsRes.data ?? []) as PaymentRow[],
        documents: (docsRes.data ?? []) as DocumentRow[],
        clients: (clientsRes.data ?? []) as ClientRow[],
        lawyers: (lawyersRes.data ?? []) as LawyerRow[],
        courts: (courtsRes.data ?? []) as CourtRow[],
        profiles: (profilesRes.data ?? []) as Array<{
          id: string;
          full_name: string | null;
          phone: string | null;
          email: string | null;
        }>,
        appointments: apptReqRes.data ?? [],
      };
    },
  });

  const data = opsQuery.data;
  const clientMap = useMemo(
    () => new Map((data?.clients ?? []).map((c) => [c.id, c])),
    [data?.clients],
  );
  const caseMap = useMemo(() => new Map((data?.cases ?? []).map((c) => [c.id, c])), [data?.cases]);
  const lawyerMap = useMemo(
    () => new Map((data?.lawyers ?? []).map((l) => [l.id, l])),
    [data?.lawyers],
  );
  const courtMap = useMemo(
    () => new Map((data?.courts ?? []).map((c) => [c.id, c])),
    [data?.courts],
  );

  const refreshAll = async () => {
    await qc.invalidateQueries({ queryKey: ["admin-enterprise-ops"] });
  };

  const handleQuickCreateClient = async () => {
    if (!quickClientName.trim() || !quickClientPhone.trim()) {
      toast.error("أدخل اسم الموكل ورقم هاتفه أولاً.");
      return;
    }
    setBusy(true);
    try {
      const { data: created, error } = await supabase
        .from("clients")
        .insert({
          full_name: quickClientName.trim(),
          phone: quickClientPhone.trim(),
          client_type: "individual",
        })
        .select("id")
        .single();
      if (error) throw error;
      setCaseClientId(created.id);
      setQuickClientName("");
      setQuickClientPhone("");
      toast.success("تم تسجيل ملف الموكل بنجاح.");
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّر إنشاء ملف الموكل.");
    } finally {
      setBusy(false);
    }
  };

  const handleCreateCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caseClientId || !caseTitle.trim() || !caseNumber.trim()) {
      setFeedback({
        tone: "error",
        message: "يرجى اختيار الموكل وإدخال عنوان القضية ورقم القضية.",
      });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const yr = new Date().getFullYear();
      const rand = Math.floor(1000 + Math.random() * 9000);
      const officeNo = `LC-${yr}-${rand}`;
      const { data: inserted, error } = await supabase
        .from("legal_cases")
        .insert({
          client_id: caseClientId,
          title: caseTitle.trim(),
          case_number: caseNumber.trim(),
          court_case_number: caseNumber.trim(),
          office_file_no: officeNo,
          case_category: caseCategory,
          court_level: courtLevel,
          client_capacity: clientCapacity,
          lead_lawyer_id: leadLawyerId || null,
          judicial_entity_id: courtEntityId || null,
          opponent_name: opponentName.trim() || null,
          claim_amount_yer: claimAmountYer ? Number(claimAmountYer) : null,
          status: caseStatus,
        })
        .select("id")
        .single();
      if (error) throw error;

      await supabase.from("case_events").insert({
        case_id: inserted.id,
        event_type: "case_opened",
        title: `فتح ملف القضية (${officeNo})`,
        is_visible_to_client: true,
        actor_user_id: user?.id ?? null,
        details: { case_number: caseNumber.trim(), court_level: courtLevel },
      });

      setCaseTitle("");
      setCaseNumber("");
      setOpponentName("");
      setClaimAmountYer("");
      setShowCaseForm(false);
      setFeedback({ tone: "success", message: `تم فتح ملف القضية برقم ${officeNo} بنجاح.` });
      await refreshAll();
    } catch (err) {
      setFeedback({
        tone: "error",
        message: err instanceof Error ? err.message : "تعذّر حفظ ملف القضية.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateCaseStatus = async (caseRow: LegalCaseRow, nextStatus: string) => {
    setBusy(true);
    try {
      const { error } = await supabase
        .from("legal_cases")
        .update({ status: nextStatus, updated_at: new Date().toISOString() })
        .eq("id", caseRow.id);
      if (error) throw error;
      await supabase.from("case_events").insert({
        case_id: caseRow.id,
        event_type: "status_changed",
        title: `تحديث حالة القضية إلى: ${CASE_STATUS_LABELS[nextStatus] ?? nextStatus}`,
        is_visible_to_client: true,
        actor_user_id: user?.id ?? null,
      });
      toast.success("تم تحديث حالة القضية وتسجيل الحدث الزمني.");
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّر تحديث الحالة.");
    } finally {
      setBusy(false);
    }
  };

  const handleCreateHearing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hearingCaseId || !hearingDate || !hearingPurpose.trim()) {
      setFeedback({
        tone: "error",
        message: "يرجى اختيار القضية وتاريخ الجلسة وموضوعها.",
      });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const linkedCase = caseMap.get(hearingCaseId);
      const { data: hearingRow, error } = await supabase
        .from("hearings")
        .insert({
          case_id: hearingCaseId,
          scheduled_at: new Date(hearingDate).toISOString(),
          purpose: hearingPurpose.trim(),
          hall_or_circuit: hearingHall.trim() || null,
          minutes_summary: hearingMinutes.trim() || null,
          judicial_entity_id: linkedCase?.judicial_entity_id ?? null,
          created_by: user?.id ?? null,
          status: "scheduled",
        })
        .select("id")
        .single();
      if (error) throw error;

      await supabase.from("case_events").insert({
        case_id: hearingCaseId,
        hearing_id: hearingRow.id,
        event_type: "hearing_scheduled",
        title: `جدولة جلسة: ${hearingPurpose.trim()}`,
        is_visible_to_client: true,
        actor_user_id: user?.id ?? null,
      });

      setHearingPurpose("");
      setHearingHall("");
      setHearingMinutes("");
      setShowHearingForm(false);
      setFeedback({ tone: "success", message: "تمت جدولة الجلسة وإدراجها في سجل القضية." });
      await refreshAll();
    } catch (err) {
      setFeedback({
        tone: "error",
        message: err instanceof Error ? err.message : "تعذّر جدولة الجلسة.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateHearingStatus = async (h: HearingRow, nextStatus: string) => {
    setBusy(true);
    try {
      const { error } = await supabase
        .from("hearings")
        .update({ status: nextStatus })
        .eq("id", h.id);
      if (error) throw error;
      toast.success("تم تحديث حالة الجلسة.");
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّر تحديث الجلسة.");
    } finally {
      setBusy(false);
    }
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Math.max(1, Number(invQty) || 1);
    const price = Math.max(0, Number(invPrice) || 0);
    const tax = Math.max(0, Number(invTax) || 0);
    const linkedClient = invClientId ? clientMap.get(invClientId) : undefined;
    const resolvedUserId = invUserId || linkedClient?.user_id || linkedClient?.profile_id || "";

    if (!resolvedUserId || !invDesc.trim()) {
      setFeedback({
        tone: "error",
        message: "يرجى تحديد حساب المستخدم المستفيد ووصف البند.",
      });
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      const subtotal = qty * price;
      const invNum = `INV-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;
      const { data: invRow, error: invErr } = await supabase
        .from("invoices")
        .insert({
          invoice_number: invNum,
          user_id: resolvedUserId,
          client_id: invClientId || null,
          case_id: invCaseId || null,
          subtotal,
          tax_amount: tax,
          discount_amount: 0,
          currency: "YER",
          status: "issued",
          due_at: invDueAt ? new Date(invDueAt).toISOString() : null,
        })
        .select("id")
        .single();
      if (invErr) throw invErr;

      const { error: itemErr } = await supabase.from("invoice_items").insert({
        invoice_id: invRow.id,
        description: invDesc.trim(),
        item_type: "legal_fee",
        quantity: qty,
        unit_price: price,
        sort_order: 1,
      });
      if (itemErr) throw itemErr;

      setShowInvoiceForm(false);
      setFeedback({ tone: "success", message: `تم إصدار الفاتورة ${invNum} بنجاح.` });
      await refreshAll();
    } catch (err) {
      setFeedback({
        tone: "error",
        message: err instanceof Error ? err.message : "تعذّر إصدار الفاتورة.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyPayment = async (p: PaymentRow, nextStatus: "verified" | "rejected") => {
    setBusy(true);
    try {
      const { error } = await supabase
        .from("payments")
        .update({
          verification_status: nextStatus,
          verified_by: user?.id ?? null,
          verified_at: new Date().toISOString(),
        })
        .eq("id", p.id);
      if (error) throw error;
      if (nextStatus === "verified") {
        await supabase.from("invoices").update({ status: "paid" }).eq("id", p.invoice_id);
      }
      toast.success(
        nextStatus === "verified" ? "تم تأكيد السداد وتحديث الفاتورة." : "تم رفض الدفعة.",
      );
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّر تحديث حالة السداد.");
    } finally {
      setBusy(false);
    }
  };

  const handleUploadDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docTitle.trim() || !docFile || !user?.id) {
      setFeedback({
        tone: "error",
        message: "يرجى كتابة عنوان المستند واختيار الملف للرفع.",
      });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const ext = docFile.name.split(".").pop()?.toLowerCase() || "bin";
      const storagePath = `enterprise-docs/${user.id}/${Date.now()}_${crypto.randomUUID().slice(0, 8)}.${ext}`;
      const { error: uploadErr } = await supabase.storage
        .from("consultations")
        .upload(storagePath, docFile, { contentType: docFile.type || "application/octet-stream" });
      if (uploadErr) throw uploadErr;

      const checksum = await computeSha256Hex(docFile);
      const linkedClient = docClientId ? clientMap.get(docClientId) : undefined;
      const ownerUserId = linkedClient?.user_id || linkedClient?.profile_id || user.id;

      const { data: docRow, error: docErr } = await supabase
        .from("documents")
        .insert({
          title: docTitle.trim(),
          doc_category: docCategory,
          confidentiality: docConfidentiality,
          case_id: docCaseId || null,
          client_id: docClientId || null,
          owner_user_id: ownerUserId,
          uploaded_by: user.id,
          current_version_no: 1,
        })
        .select("id")
        .single();
      if (docErr) throw docErr;

      const { error: verErr } = await supabase.from("document_versions").insert({
        document_id: docRow.id,
        version_no: 1,
        storage_bucket: "consultations",
        storage_path: storagePath,
        mime_type: docFile.type || "application/octet-stream",
        byte_size: docFile.size,
        sha256_checksum: checksum,
        uploaded_by: user.id,
      });
      if (verErr) throw verErr;

      setDocTitle("");
      setDocFile(null);
      setShowDocForm(false);
      setFeedback({ tone: "success", message: "تم حفظ المستند وأرشفة النسخة بنجاح." });
      await refreshAll();
    } catch (err) {
      setFeedback({
        tone: "error",
        message: err instanceof Error ? err.message : "تعذّر رفع وأرشفة المستند.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleOpenLatestDocumentVersion = async (docId: string) => {
    const { data: ver } = await supabase
      .from("document_versions")
      .select("storage_bucket, storage_path")
      .eq("document_id", docId)
      .order("version_no", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!ver?.storage_path) {
      toast.error("لم يُعثر على ملف لهذه الوثيقة.");
      return;
    }
    await openStorageFile(`storage:${ver.storage_bucket}:${ver.storage_path}`);
  };

  const handleArchiveDocument = async (docId: string) => {
    setBusy(true);
    try {
      const { error } = await supabase
        .from("documents")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", docId);
      if (error) throw error;
      toast.success("تم نقل المستند إلى الأرشيف.");
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّر أرشفة المستند.");
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateAppointmentStatus = async (reqId: string, nextStatus: string) => {
    setBusy(true);
    try {
      const { error } = await supabase
        .from("requests")
        .update({ status: nextStatus, updated_at: new Date().toISOString() })
        .eq("id", reqId);
      if (error) throw error;
      toast.success("تم تحديث حالة الموعد.");
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّر تحديث الموعد.");
    } finally {
      setBusy(false);
    }
  };

  const q = search.trim().toLowerCase();
  const filteredCases = (data?.cases ?? []).filter(
    (c) =>
      !q ||
      c.title.toLowerCase().includes(q) ||
      c.office_file_no.toLowerCase().includes(q) ||
      c.case_number.toLowerCase().includes(q) ||
      (c.opponent_name ?? "").toLowerCase().includes(q),
  );
  const filteredHearings = (data?.hearings ?? []).filter(
    (h) =>
      !q ||
      h.purpose.toLowerCase().includes(q) ||
      (caseMap.get(h.case_id)?.title ?? "").toLowerCase().includes(q),
  );
  const filteredInvoices = (data?.invoices ?? []).filter(
    (inv) =>
      !q ||
      inv.invoice_number.toLowerCase().includes(q) ||
      (inv.client_id
        ? (clientMap.get(inv.client_id)?.full_name ?? "").toLowerCase().includes(q)
        : false),
  );
  const filteredDocs = (data?.documents ?? []).filter(
    (d) => !q || d.title.toLowerCase().includes(q) || d.doc_category.toLowerCase().includes(q),
  );

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-base sm:text-lg font-extrabold text-foreground">
          إدارة القضايا والجلسات والفواتير والأرشيف
        </h2>
        <p className="text-xs text-muted-foreground">
          منظومة متكاملة لإدارة ملفات القضايا، الجلسات القضائية، الفوترة والتحصيل، وأرشيف مستندات
          الموكلين.
        </p>
      </div>

      <AdminToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="ابحث برقم الملف أو عنوان القضية أو الفاتورة أو المستند…"
        actions={
          <button
            type="button"
            onClick={() => void refreshAll()}
            className={ADMIN_BTN_SECONDARY_CLS}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>تحديث</span>
          </button>
        }
      />

      {/* شريط التبويبات الخمسة بمعيار لمسي 44px */}
      <div
        role="tablist"
        aria-label="أقسام العمليات القانونية والمالية"
        className="flex flex-wrap gap-1.5 rounded-2xl border border-border bg-card p-1.5"
      >
        {(
          [
            ["cases", `القضايا (${data?.cases.length ?? 0})`, Briefcase],
            ["hearings", `الجلسات (${data?.hearings.length ?? 0})`, Gavel],
            ["invoices", `الفواتير (${data?.invoices.length ?? 0})`, Receipt],
            ["documents", `المستندات (${data?.documents.length ?? 0})`, FolderLock],
            ["appointments", `المواعيد (${data?.appointments.length ?? 0})`, CalendarClock],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={subTab === id}
            onClick={() => setSubTab(id)}
            className={`inline-flex min-h-[44px] md:min-h-[38px] items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
              subTab === id
                ? "bg-[#0F2E36] text-[#C9A24A] shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {feedback && (
        <InlineFeedbackBanner
          tone={feedback.tone}
          title={feedback.title}
          message={feedback.message}
          onRetry={feedback.onRetry}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {opsQuery.isLoading ? (
        <div className="rounded-2xl border border-border bg-card p-8 text-center text-xs text-muted-foreground">
          جارٍ تحميل السجلات القانونية والمالية…
        </div>
      ) : subTab === "cases" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-foreground">
              ملفات القضايا النشطة ({filteredCases.length})
            </h3>
            <button
              type="button"
              onClick={() => setShowCaseForm((v) => !v)}
              className={ADMIN_BTN_PRIMARY_CLS}
            >
              <Plus className="h-4 w-4" />
              <span>{showCaseForm ? "إغلاق النموذج" : "فتح ملف قضية جديد"}</span>
            </button>
          </div>

          {showCaseForm && (
            <AdminPanel
              title="فتح ملف قضية جديد"
              subtitle="اربط القضية بملف الموكل والمحكمة والمحامي المتابع"
            >
              <div className="mb-4 rounded-xl border border-dashed border-[#C9A24A]/50 bg-[#C9A24A]/5 p-3 space-y-2">
                <p className="text-[11px] font-bold text-foreground">
                  إضافة موكل سريع (إن لم يكن مسجلاً بعد في جدول الموكلين)
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    placeholder="اسم الموكل"
                    value={quickClientName}
                    onChange={(e) => setQuickClientName(e.target.value)}
                    className={ADMIN_INPUT_CLS}
                  />
                  <input
                    type="tel"
                    dir="ltr"
                    placeholder="77XXXXXXX"
                    value={quickClientPhone}
                    onChange={(e) => setQuickClientPhone(e.target.value)}
                    className={ADMIN_INPUT_CLS}
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleQuickCreateClient()}
                    className={ADMIN_BTN_SECONDARY_CLS}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>إضافة الموكل</span>
                  </button>
                </div>
              </div>

              <form onSubmit={handleCreateCase} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-xs font-bold">
                  <span>الموكل *</span>
                  <select
                    required
                    value={caseClientId}
                    onChange={(e) => setCaseClientId(e.target.value)}
                    className={ADMIN_SELECT_CLS}
                  >
                    <option value="">اختر الموكل…</option>
                    {(data?.clients ?? []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.full_name} — {c.phone}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 text-xs font-bold">
                  <span>عنوان القضية *</span>
                  <input
                    required
                    value={caseTitle}
                    onChange={(e) => setCaseTitle(e.target.value)}
                    placeholder="مثال: دعوى إثبات ملكية أرض حدة"
                    className={ADMIN_INPUT_CLS}
                  />
                </label>

                <label className="space-y-1 text-xs font-bold">
                  <span>رقم القيد القضائي *</span>
                  <input
                    required
                    value={caseNumber}
                    onChange={(e) => setCaseNumber(e.target.value)}
                    placeholder="مثال: 42/1447هـ"
                    className={ADMIN_INPUT_CLS}
                  />
                </label>

                <label className="space-y-1 text-xs font-bold">
                  <span>التصنيف القانوني</span>
                  <select
                    value={caseCategory}
                    onChange={(e) => setCaseCategory(e.target.value)}
                    className={ADMIN_SELECT_CLS}
                  >
                    <option value="عقاري وأراضي">عقاري وأراضي</option>
                    <option value="تجاري وشركات">تجاري وشركات</option>
                    <option value="أحوال شخصية">أحوال شخصية</option>
                    <option value="جنائي">جنائي</option>
                    <option value="عمالي وإداري">عمالي وإداري</option>
                  </select>
                </label>

                <label className="space-y-1 text-xs font-bold">
                  <span>درجة التقاضي</span>
                  <select
                    value={courtLevel}
                    onChange={(e) => setCourtLevel(e.target.value)}
                    className={ADMIN_SELECT_CLS}
                  >
                    <option value="ابتدائية">ابتدائية</option>
                    <option value="استئنافية">استئنافية</option>
                    <option value="عليا">المحكمة العليا</option>
                    <option value="تحكيم">تحكيم</option>
                  </select>
                </label>

                <label className="space-y-1 text-xs font-bold">
                  <span>صفة الموكل</span>
                  <select
                    value={clientCapacity}
                    onChange={(e) => setClientCapacity(e.target.value)}
                    className={ADMIN_SELECT_CLS}
                  >
                    <option value="مدعي">مدعي</option>
                    <option value="مدعى عليه">مدعى عليه</option>
                    <option value="مستأنف">مستأنف</option>
                    <option value="مستأنف ضده">مستأنف ضده</option>
                  </select>
                </label>

                <label className="space-y-1 text-xs font-bold">
                  <span>المحامي المتابع</span>
                  <select
                    value={leadLawyerId}
                    onChange={(e) => setLeadLawyerId(e.target.value)}
                    className={ADMIN_SELECT_CLS}
                  >
                    <option value="">غير محدد</option>
                    {(data?.lawyers ?? []).map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 text-xs font-bold">
                  <span>المحكمة المختصة</span>
                  <select
                    value={courtEntityId}
                    onChange={(e) => setCourtEntityId(e.target.value)}
                    className={ADMIN_SELECT_CLS}
                  >
                    <option value="">غير محددة</option>
                    {(data?.courts ?? []).map((ct) => (
                      <option key={ct.id} value={ct.id}>
                        {ct.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 text-xs font-bold">
                  <span>اسم الخصم</span>
                  <input
                    value={opponentName}
                    onChange={(e) => setOpponentName(e.target.value)}
                    placeholder="اسم الطرف المقابل"
                    className={ADMIN_INPUT_CLS}
                  />
                </label>

                <label className="space-y-1 text-xs font-bold">
                  <span>قيمة المطالبة (ر.ي)</span>
                  <input
                    type="number"
                    min="0"
                    value={claimAmountYer}
                    onChange={(e) => setClaimAmountYer(e.target.value)}
                    placeholder="0"
                    className={ADMIN_INPUT_CLS}
                  />
                </label>

                <label className="space-y-1 text-xs font-bold">
                  <span>الحالة</span>
                  <select
                    value={caseStatus}
                    onChange={(e) => setCaseStatus(e.target.value)}
                    className={ADMIN_SELECT_CLS}
                  >
                    {Object.entries(CASE_STATUS_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="sm:col-span-2 flex justify-end pt-1">
                  <button type="submit" disabled={busy} className={ADMIN_BTN_PRIMARY_CLS}>
                    {busy ? "جارٍ الحفظ…" : "اعتماد وفتح الملف"}
                  </button>
                </div>
              </form>
            </AdminPanel>
          )}

          {filteredCases.length === 0 ? (
            <AdminEmptyState
              icon={<Briefcase className="h-8 w-8" />}
              title="لا توجد قضايا مسجلة مطابقة"
              description="ابدأ بفتح ملف قضية جديد وربطه بالموكل والمحكمة."
            />
          ) : (
            <div className="space-y-2.5">
              {filteredCases.map((c) => {
                const cl = clientMap.get(c.client_id);
                const lw = c.lead_lawyer_id ? lawyerMap.get(c.lead_lawyer_id) : undefined;
                const ct = c.judicial_entity_id ? courtMap.get(c.judicial_entity_id) : undefined;
                return (
                  <article
                    key={c.id}
                    className="rounded-2xl border border-border bg-card p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-lg bg-[#0F2E36] px-2 py-0.5 font-mono text-[11px] font-bold text-[#C9A24A]">
                            {c.office_file_no}
                          </span>
                          <h4 className="text-sm font-extrabold text-foreground">{c.title}</h4>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          الموكل:{" "}
                          <strong className="text-foreground">{cl?.full_name ?? "—"}</strong> (
                          {c.client_capacity}) · القيد القضائي:{" "}
                          {c.court_case_number || c.case_number} · {c.court_level}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {ct ? `المحكمة: ${ct.name}` : ""}
                          {lw ? ` · المحامي: ${lw.name}` : ""}
                          {c.claim_amount_yer
                            ? ` · المطالبة: ${formatYer(c.claim_amount_yer)}`
                            : ""}
                        </p>
                      </div>

                      <select
                        aria-label={`تحديث حالة قضية ${c.title}`}
                        value={c.status}
                        disabled={busy}
                        onChange={(e) => void handleUpdateCaseStatus(c, e.target.value)}
                        className="min-h-[44px] sm:min-h-[36px] rounded-xl border border-border bg-background px-3 text-xs font-bold text-foreground"
                      >
                        {Object.entries(CASE_STATUS_LABELS).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : subTab === "hearings" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-foreground">
              جدول الجلسات القضائية ({filteredHearings.length})
            </h3>
            <button
              type="button"
              onClick={() => setShowHearingForm((v) => !v)}
              className={ADMIN_BTN_PRIMARY_CLS}
            >
              <Plus className="h-4 w-4" />
              <span>{showHearingForm ? "إغلاق النموذج" : "جدولة جلسة جديدة"}</span>
            </button>
          </div>

          {showHearingForm && (
            <AdminPanel title="جدولة جلسة قضائية جديدة">
              <form
                onSubmit={handleCreateHearing}
                className="grid grid-cols-1 gap-3 sm:grid-cols-2"
              >
                <label className="space-y-1 text-xs font-bold">
                  <span>القضية *</span>
                  <select
                    required
                    value={hearingCaseId}
                    onChange={(e) => setHearingCaseId(e.target.value)}
                    className={ADMIN_SELECT_CLS}
                  >
                    <option value="">اختر القضية…</option>
                    {(data?.cases ?? []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.office_file_no} — {c.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-xs font-bold">
                  <span>تاريخ ووقت الجلسة *</span>
                  <input
                    required
                    type="datetime-local"
                    value={hearingDate}
                    onChange={(e) => setHearingDate(e.target.value)}
                    className={ADMIN_INPUT_CLS}
                  />
                </label>
                <label className="space-y-1 text-xs font-bold">
                  <span>موضوع / هدف الجلسة *</span>
                  <input
                    required
                    value={hearingPurpose}
                    onChange={(e) => setHearingPurpose(e.target.value)}
                    placeholder="مثال: تقديم الرد على عريضة الدعوى"
                    className={ADMIN_INPUT_CLS}
                  />
                </label>
                <label className="space-y-1 text-xs font-bold">
                  <span>الدائرة / القاعة</span>
                  <input
                    value={hearingHall}
                    onChange={(e) => setHearingHall(e.target.value)}
                    placeholder="مثال: الدائرة التجارية الأولى"
                    className={ADMIN_INPUT_CLS}
                  />
                </label>
                <label className="sm:col-span-2 space-y-1 text-xs font-bold">
                  <span>ملاحظات / تحضير الجلسة</span>
                  <textarea
                    rows={2}
                    value={hearingMinutes}
                    onChange={(e) => setHearingMinutes(e.target.value)}
                    className={ADMIN_TEXTAREA_CLS}
                  />
                </label>
                <div className="sm:col-span-2 flex justify-end">
                  <button type="submit" disabled={busy} className={ADMIN_BTN_PRIMARY_CLS}>
                    حفظ الموعد القضائي
                  </button>
                </div>
              </form>
            </AdminPanel>
          )}

          {filteredHearings.length === 0 ? (
            <AdminEmptyState
              icon={<Calendar className="h-8 w-8" />}
              title="لا توجد جلسات مجدولة"
              description="أضف جلسة قادمة لإحدى القضايا لمتابعتها وتنبيه الموكل."
            />
          ) : (
            <div className="space-y-2.5">
              {filteredHearings.map((h) => {
                const c = caseMap.get(h.case_id);
                return (
                  <article
                    key={h.id}
                    className="rounded-2xl border border-border bg-card p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <h4 className="text-sm font-extrabold text-foreground">{h.purpose}</h4>
                      <p className="text-xs text-muted-foreground">
                        القضية: {c ? `${c.office_file_no} — ${c.title}` : h.case_id}
                        {h.hall_or_circuit ? ` · ${h.hall_or_circuit}` : ""}
                      </p>
                      <p className="text-[11px] font-bold text-[#0F2E36] dark:text-[#C9A24A]">
                        الموعد: {new Date(h.scheduled_at).toLocaleString("ar-YE")}
                      </p>
                    </div>
                    <select
                      aria-label={`حالة جلسة ${h.purpose}`}
                      value={h.status}
                      disabled={busy}
                      onChange={(e) => void handleUpdateHearingStatus(h, e.target.value)}
                      className="min-h-[44px] sm:min-h-[36px] rounded-xl border border-border bg-background px-3 text-xs font-bold"
                    >
                      {Object.entries(HEARING_STATUS_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : subTab === "invoices" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-foreground">
              الفواتير والمدفوعات ({filteredInvoices.length})
            </h3>
            <button
              type="button"
              onClick={() => setShowInvoiceForm((v) => !v)}
              className={ADMIN_BTN_PRIMARY_CLS}
            >
              <Plus className="h-4 w-4" />
              <span>{showInvoiceForm ? "إغلاق النموذج" : "إصدار فاتورة جديدة"}</span>
            </button>
          </div>

          {showInvoiceForm && (
            <AdminPanel title="إصدار فاتورة أتعاب أو رسوم">
              <form
                onSubmit={handleCreateInvoice}
                className="grid grid-cols-1 gap-3 sm:grid-cols-2"
              >
                <label className="space-y-1 text-xs font-bold">
                  <span>حساب المستخدم المستفيد *</span>
                  <select
                    required
                    value={invUserId}
                    onChange={(e) => setInvUserId(e.target.value)}
                    className={ADMIN_SELECT_CLS}
                  >
                    <option value="">اختر حساب المستخدم…</option>
                    {(data?.profiles ?? []).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.full_name || p.email || p.phone || p.id}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-xs font-bold">
                  <span>ملف الموكل (اختياري)</span>
                  <select
                    value={invClientId}
                    onChange={(e) => setInvClientId(e.target.value)}
                    className={ADMIN_SELECT_CLS}
                  >
                    <option value="">بدون ربط مباشر</option>
                    {(data?.clients ?? []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.full_name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-xs font-bold">
                  <span>القضية المرتبطة (اختياري)</span>
                  <select
                    value={invCaseId}
                    onChange={(e) => setInvCaseId(e.target.value)}
                    className={ADMIN_SELECT_CLS}
                  >
                    <option value="">بدون قضية</option>
                    {(data?.cases ?? []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.office_file_no} — {c.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-xs font-bold">
                  <span>تاريخ الاستحقاق</span>
                  <input
                    type="date"
                    value={invDueAt}
                    onChange={(e) => setInvDueAt(e.target.value)}
                    className={ADMIN_INPUT_CLS}
                  />
                </label>
                <label className="sm:col-span-2 space-y-1 text-xs font-bold">
                  <span>وصف البند *</span>
                  <input
                    required
                    value={invDesc}
                    onChange={(e) => setInvDesc(e.target.value)}
                    className={ADMIN_INPUT_CLS}
                  />
                </label>
                <label className="space-y-1 text-xs font-bold">
                  <span>الكمية</span>
                  <input
                    type="number"
                    min="1"
                    value={invQty}
                    onChange={(e) => setInvQty(e.target.value)}
                    className={ADMIN_INPUT_CLS}
                  />
                </label>
                <label className="space-y-1 text-xs font-bold">
                  <span>سعر الوحدة (ر.ي)</span>
                  <input
                    type="number"
                    min="0"
                    value={invPrice}
                    onChange={(e) => setInvPrice(e.target.value)}
                    className={ADMIN_INPUT_CLS}
                  />
                </label>
                <label className="space-y-1 text-xs font-bold">
                  <span>الضريبة / الرسوم الإضافية</span>
                  <input
                    type="number"
                    min="0"
                    value={invTax}
                    onChange={(e) => setInvTax(e.target.value)}
                    className={ADMIN_INPUT_CLS}
                  />
                </label>
                <div className="sm:col-span-2 flex justify-end">
                  <button type="submit" disabled={busy} className={ADMIN_BTN_PRIMARY_CLS}>
                    اعتماد وإصدار الفاتورة
                  </button>
                </div>
              </form>
            </AdminPanel>
          )}

          {filteredInvoices.length === 0 ? (
            <AdminEmptyState
              icon={<Receipt className="h-8 w-8" />}
              title="لا توجد فواتير صادرة بعد"
              description="أصدر أول فاتورة وربطها بالموكل والقضية."
            />
          ) : (
            <div className="space-y-2.5">
              {filteredInvoices.map((inv) => {
                const cl = inv.client_id ? clientMap.get(inv.client_id) : undefined;
                const total =
                  inv.total_amount ?? inv.subtotal + inv.tax_amount - inv.discount_amount;
                return (
                  <article
                    key={inv.id}
                    className="rounded-2xl border border-border bg-card p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-extrabold text-[#C9A24A]">
                          {inv.invoice_number}
                        </span>
                        <span className="rounded-lg bg-muted px-2 py-0.5 text-[11px] font-bold">
                          {INVOICE_STATUS_LABELS[inv.status] ?? inv.status}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {cl ? `الموكل: ${cl.full_name} · ` : ""}
                        الإجمالي:{" "}
                        <strong className="text-foreground tabular-nums">{formatYer(total)}</strong>
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {(data?.payments ?? []).length > 0 && (
            <AdminPanel title={`سندات وحوالات السداد (${data?.payments.length ?? 0})`}>
              <div className="space-y-2">
                {data!.payments.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-3 text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-bold text-foreground">
                        {formatYer(p.amount)} · {p.payment_method}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        المرجع: {p.transfer_reference || "—"} · الحالة:{" "}
                        {PAYMENT_VERIFY_LABELS[p.verification_status] ?? p.verification_status}
                      </p>
                    </div>
                    {p.verification_status === "pending" && (
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleVerifyPayment(p, "verified")}
                          className={ADMIN_BTN_PRIMARY_CLS}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>تأكيد السداد</span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleVerifyPayment(p, "rejected")}
                          className={ADMIN_BTN_SECONDARY_CLS}
                        >
                          رفض
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </AdminPanel>
          )}
        </div>
      ) : subTab === "documents" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-foreground">
              أرشيف مستندات الموكلين والقضايا ({filteredDocs.length})
            </h3>
            <button
              type="button"
              onClick={() => setShowDocForm((v) => !v)}
              className={ADMIN_BTN_PRIMARY_CLS}
            >
              <Upload className="h-4 w-4" />
              <span>{showDocForm ? "إغلاق النموذج" : "أرشفة مستند جديد"}</span>
            </button>
          </div>

          {showDocForm && (
            <AdminPanel title="رفع وأرشفة مستند قانوني">
              <form
                onSubmit={handleUploadDocument}
                className="grid grid-cols-1 gap-3 sm:grid-cols-2"
              >
                <label className="space-y-1 text-xs font-bold">
                  <span>عنوان المستند *</span>
                  <input
                    required
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                    placeholder="مثال: وكالة شرعية عامة — صنعاء"
                    className={ADMIN_INPUT_CLS}
                  />
                </label>
                <label className="space-y-1 text-xs font-bold">
                  <span>تصنيف المستند</span>
                  <select
                    value={docCategory}
                    onChange={(e) => setDocCategory(e.target.value)}
                    className={ADMIN_SELECT_CLS}
                  >
                    <option value="وكالة شرعية">وكالة شرعية</option>
                    <option value="بصيرة وعقد">بصيرة وعقد</option>
                    <option value="حكم قضائي">حكم قضائي</option>
                    <option value="مذكرة دفاع">مذكرة دفاع</option>
                    <option value="إثبات هوية وسجل">إثبات هوية وسجل</option>
                  </select>
                </label>
                <label className="space-y-1 text-xs font-bold">
                  <span>الموكل (اختياري)</span>
                  <select
                    value={docClientId}
                    onChange={(e) => setDocClientId(e.target.value)}
                    className={ADMIN_SELECT_CLS}
                  >
                    <option value="">غير محدد</option>
                    {(data?.clients ?? []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.full_name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-xs font-bold">
                  <span>القضية (اختياري)</span>
                  <select
                    value={docCaseId}
                    onChange={(e) => setDocCaseId(e.target.value)}
                    className={ADMIN_SELECT_CLS}
                  >
                    <option value="">مستند عام للموكل</option>
                    {(data?.cases ?? []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.office_file_no} — {c.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-xs font-bold">
                  <span>درجة السرية</span>
                  <select
                    value={docConfidentiality}
                    onChange={(e) => setDocConfidentiality(e.target.value)}
                    className={ADMIN_SELECT_CLS}
                  >
                    <option value="client_visible">متاح للموكل</option>
                    <option value="confidential">سري داخلي</option>
                    <option value="restricted">مقيد للمحامي المختص</option>
                  </select>
                </label>
                <label className="space-y-1 text-xs font-bold">
                  <span>الملف *</span>
                  <input
                    required
                    type="file"
                    onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
                    className={ADMIN_INPUT_CLS}
                  />
                </label>
                <div className="sm:col-span-2 flex justify-end">
                  <button type="submit" disabled={busy} className={ADMIN_BTN_PRIMARY_CLS}>
                    رفع وأرشفة المستند
                  </button>
                </div>
              </form>
            </AdminPanel>
          )}

          {filteredDocs.length === 0 ? (
            <AdminEmptyState
              icon={<FileCheck2 className="h-8 w-8" />}
              title="لا توجد مستندات مؤرشفة"
              description="ارفع الوكالات والعقود والأحكام لحفظها بإصداراتها وبصمة SHA-256."
            />
          ) : (
            <div className="space-y-2.5">
              {filteredDocs.map((d) => (
                <article
                  key={d.id}
                  className="rounded-2xl border border-border bg-card p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <h4 className="text-sm font-extrabold text-foreground">{d.title}</h4>
                    <p className="text-xs text-muted-foreground">
                      {d.doc_category} · الإصدار v{d.current_version_no} · السرية:{" "}
                      {d.confidentiality}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleOpenLatestDocumentVersion(d.id)}
                      className={ADMIN_BTN_SECONDARY_CLS}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>فتح الملف</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleArchiveDocument(d.id)}
                      className={ADMIN_BTN_SECONDARY_CLS}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      <span>أرشفة</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <h3 className="text-sm font-extrabold text-foreground">
            طلبات حجز المواعيد والمقابلات ({data?.appointments.length ?? 0})
          </h3>
          {(data?.appointments ?? []).length === 0 ? (
            <AdminEmptyState
              icon={<CalendarClock className="h-8 w-8" />}
              title="لا توجد مواعيد محجوزة"
              description="ستظهر هنا جميع المواعيد المحجوزة من بوابة /appointments."
            />
          ) : (
            data!.appointments.map((appt) => {
              const d = (appt.details as Record<string, unknown> | null) ?? {};
              const phone = typeof d.clientPhone === "string" ? d.clientPhone : "";
              const wa = phone
                ? cleanWhatsappUrl(
                    phone.replace(/^0/, "967"),
                    `مرحباً ${String(d.clientName ?? "")}، بخصوص موعدكم رقم ${String(d.code ?? "")}`,
                  )
                : cleanWhatsappUrl(WHATSAPP);
              return (
                <article
                  key={appt.id}
                  className="rounded-2xl border border-border bg-card p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {typeof d.code === "string" && (
                        <span className="font-mono text-xs font-extrabold text-[#C9A24A]">
                          {d.code}
                        </span>
                      )}
                      <h4 className="text-sm font-extrabold text-foreground">
                        {String(d.clientName ?? "مستفيد")}
                      </h4>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {String(d.meetingModeTitle ?? "")} · {String(d.preferredDate ?? "")} (
                      {String(d.timePeriodRange ?? "")}) · {String(d.caseCategory ?? "")}
                    </p>
                    {appt.notes && (
                      <p className="text-[11px] text-muted-foreground line-clamp-2">{appt.notes}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={wa}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={ADMIN_BTN_SECONDARY_CLS}
                    >
                      <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                      <span>واتساب</span>
                    </a>
                    <select
                      aria-label={`تحديث حالة الموعد ${String(d.code ?? appt.id)}`}
                      value={appt.status ?? "new"}
                      disabled={busy}
                      onChange={(e) => void handleUpdateAppointmentStatus(appt.id, e.target.value)}
                      className="min-h-[44px] sm:min-h-[36px] rounded-xl border border-border bg-background px-3 text-xs font-bold"
                    >
                      <option value="new">جديد</option>
                      <option value="in_progress">مؤكد / قيد المتابعة</option>
                      <option value="done">مكتمل</option>
                      <option value="cancelled">ملغى</option>
                    </select>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

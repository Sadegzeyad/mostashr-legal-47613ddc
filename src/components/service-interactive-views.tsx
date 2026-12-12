import { useState, useRef, useEffect, type DragEvent } from "react";
import { toast } from "sonner";
import {
  BookOpen,
  Copy,
  FileSearch,
  Gavel,
  HelpCircle,
  Shield,
  CheckCircle2,
  ChevronDown,
  XCircle,
  UploadCloud,
  FileText,
  X,
  AlertCircle,
  Clock,
  Send,
  Lock,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { CONTRACT_CLAUSES_CATALOG, auditContractClauses } from "@/lib/legal-services-data";
import { useAuth } from "@/hooks/useAuth";
import { useUserProfileInfo } from "@/hooks/useUserProfileInfo";
import { supabase } from "@/integrations/supabase/client";
import { ensureOwnProfile } from "@/lib/ensure-profile";
import {
  DEFAULT_PAYMENT_METHODS,
  formatPaymentChoiceLabel,
  usePaymentMethods,
  type PaymentMethod,
} from "@/lib/payment-methods";
import {
  ALLOWED_CONSULTATION_FILE_TYPES,
  CONSULTATION_PRICE,
  MAX_FILE_BYTES,
  generateConsultationWhatsAppUrl,
  validateConsultationOrderForm,
} from "@/lib/consultation-rules";
import { fileToBase64, formatFileSize } from "@/lib/deed-audit";
import {
  TwoOptionPaymentSelector,
  type TwoOptionPaymentMode,
} from "@/components/TwoOptionPaymentSelector";

// ==========================================================
// 2. واجهة صياغة الدعاوى والطعون (LawsuitsBuilderView)
// ==========================================================
export { LawsuitsBuilderView } from "@/components/lawsuits-builder-view";

// ==========================================================
// 3. واجهة تدقيق وفحص العقود (ContractAuditView)
// ==========================================================
export function ContractAuditView() {
  const [checkedClauses, setCheckedClauses] = useState<Record<string, boolean>>({
    termination: true,
    penalty: false,
    arbitration: true,
    latent_defects: false,
  });

  const [expandedClauseId, setExpandedClauseId] = useState<string | null>("termination");

  const audit = auditContractClauses(checkedClauses);

  const toggleClause = (id: string) => {
    setCheckedClauses((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const copyClauseSample = (sample: string, title: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(sample);
      toast.success(`تم نسخ صيغة «${title}» للحافظة`);
    }
  };

  return (
    <div className="space-y-4">
      {/* الترويسة */}
      <section className="rounded-2xl border border-border bg-card p-5 shadow-[var(--soft-shadow)]">
        <div className="flex items-start gap-3">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gold-wash text-secondary">
            <FileSearch className="h-6 w-6" />
          </span>
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-secondary/10 px-2.5 py-0.5 text-xs font-bold text-secondary">
              القانون المدني رقم 14 لسنة 2002م والتحكيم رقم 22 لسنة 1992م
            </span>
            <h1 className="mt-1 text-lg font-extrabold text-foreground">
              فحص وتدقيق بنود العقود والاتفاقيات
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              أداة تدقيق تفاعلية لفحص بنود الأمان التعاقدي الجوهرية (شروط الفسخ، الشرط الجزائي،
              التحكيم، وضمان العيوب الخفية).
            </p>
          </div>
        </div>
      </section>

      {/* مؤشر أمان العقد */}
      <section className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-[var(--soft-shadow)]">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold text-foreground">
            <Shield className="h-4 w-4 text-secondary" />
            مؤشر أمان وحصانة العقد
          </h2>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
              audit.grade === "excellent"
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                : audit.grade === "medium"
                  ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                  : "bg-destructive/10 text-destructive"
            }`}
          >
            {audit.percentage}% — {audit.gradeLabel}
          </span>
        </div>

        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className={`h-full transition-all duration-300 ${
              audit.grade === "excellent"
                ? "bg-emerald-500"
                : audit.grade === "medium"
                  ? "bg-amber-500"
                  : "bg-destructive"
            }`}
            style={{ width: `${audit.percentage}%` }}
          />
        </div>

        <p className="text-xs leading-relaxed text-muted-foreground">{audit.advisory}</p>
      </section>

      {/* قائمة البنود الجوهرية مع الصيغ المعتمدة */}
      <section className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-[var(--soft-shadow)]">
        <h2 className="text-sm font-bold text-foreground">
          قائمة البنود الجوهرية المطلوبة (حدد ما يتضمنه عقدك):
        </h2>

        <div className="space-y-2">
          {CONTRACT_CLAUSES_CATALOG.map((clause) => {
            const isChecked = !!checkedClauses[clause.id];
            const isExpanded = expandedClauseId === clause.id;

            return (
              <div
                key={clause.id}
                className="overflow-hidden rounded-xl border border-border bg-background/50 transition"
              >
                <div className="flex items-center justify-between p-3">
                  <button
                    type="button"
                    onClick={() => toggleClause(clause.id)}
                    className="flex items-center gap-2 text-right"
                  >
                    {isChecked ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
                    ) : (
                      <XCircle className="h-5 w-5 text-muted-foreground shrink-0" />
                    )}
                    <div>
                      <span
                        className={`text-xs font-bold ${isChecked ? "text-foreground" : "text-muted-foreground"}`}
                      >
                        {clause.title}
                      </span>
                      <span className="block text-[10px] text-secondary">
                        {clause.yemeniLawBasis}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setExpandedClauseId(isExpanded ? null : clause.id)}
                    className="p-1 text-muted-foreground hover:text-foreground"
                  >
                    <ChevronDown
                      className={`h-4 w-4 transition-transform duration-200 ${
                        isExpanded ? "rotate-180 text-secondary" : ""
                      }`}
                    />
                  </button>
                </div>

                {isExpanded && (
                  <div className="border-t border-border bg-card p-3 space-y-2 text-xs">
                    <p className="text-muted-foreground leading-relaxed">{clause.description}</p>

                    <div className="rounded-lg bg-destructive/10 p-2 text-destructive text-[11px]">
                      <span className="font-bold">المخاطرة في حال غياب البند: </span>
                      {clause.riskIfMissing}
                    </div>

                    <div className="rounded-lg bg-gold-wash/40 p-2.5 border border-border">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-secondary text-[11px]">
                          الصيغة النموذجية المقترحة لإضافتها للعقد:
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            copyClauseSample(clause.recommendedClauseSample, clause.title)
                          }
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-secondary hover:underline"
                        >
                          <Copy className="h-3 w-3" />
                          نسخ البند
                        </button>
                      </div>
                      <p className="text-[11px] font-mono leading-relaxed text-foreground">
                        {clause.recommendedClauseSample}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

// ==========================================
// 11. نخبة المحامين المعتمدين (LawyersView)
// ==========================================
export { LawyersView } from "@/components/lawyers-view";

// ==========================================
// 12. المحكمة العليا (SupremeCourtView)
// ==========================================
import { SupremeCourtSearch } from "@/components/SupremeCourtSearch";

type SupremeCourtPrincipleRow = {
  id: string;
  title: string;
  description: string | null;
  category: string | null;
};

export function SupremeCourtView() {
  const [principles, setPrinciples] = useState<SupremeCourtPrincipleRow[]>([]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const builder = supabase.from("content");
        if (!builder || typeof builder.select !== "function") return;
        const res = await builder
          .select("id,title,description,category")
          .eq("type", "supreme_court_principle")
          .eq("visible", true)
          .order("order_num", { ascending: true });
        if (!active || res?.error || !Array.isArray(res?.data)) return;
        const rows = (res.data as SupremeCourtPrincipleRow[]).filter((r) =>
          Boolean(r.title?.trim()),
        );
        if (rows.length > 0) {
          setPrinciples(rows);
        }
      } catch {
        // Keep simplified Supreme Court portal untouched when offline or empty
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-4">
      <section className="luxury-card p-4 sm:p-5 shadow-sm">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--gold-wash)] text-[var(--gold-primary)] border border-[var(--gold-border)]">
            <Gavel className="h-5 w-5" />
          </span>
          <div className="space-y-1">
            <h1 className="text-base sm:text-lg font-extrabold text-foreground">
              المحكمة العليا — الاستعلام عن الطعون
            </h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              هذه الخدمة خاصة بالمحكمة العليا، كما في الجدول أدناه تقوم بإدخال اسمك ورقم القضية
              للاستعلام عن الطعون.
            </p>
          </div>
        </div>
      </section>

      <SupremeCourtSearch />

      {principles.length > 0 && (
        <section
          aria-label="مبادئ وأحكام المحكمة العليا"
          className="space-y-3 rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-[var(--soft-shadow)]"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border/70 pb-2.5">
            <h2 className="text-sm font-extrabold text-foreground">
              مبادئ وأحكام المحكمة العليا ({principles.length})
            </h2>
          </div>
          <div className="space-y-2.5">
            {principles.map((item) => (
              <article
                key={item.id}
                className="rounded-xl border border-border/80 bg-background/60 p-3.5 space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs sm:text-sm font-bold text-foreground">{item.title}</h3>
                  {item.category && (
                    <span className="rounded-md bg-secondary/15 px-2 py-0.5 text-[10px] font-bold text-secondary">
                      {item.category}
                    </span>
                  )}
                </div>
                {item.description && (
                  <p className="text-xs leading-relaxed text-muted-foreground whitespace-pre-line">
                    {item.description}
                  </p>
                )}
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

// ==========================================
// 13. الاستشارات القانونية (ConsultationView)
// ==========================================
const CONSULTATION_TOPICS = [
  { id: "civil", label: "عقارات ومدني" },
  { id: "commercial", label: "تجاري وشركات" },
  { id: "labor", label: "عمالي وعمال" },
  { id: "family", label: "أحوال شخصية وتركات" },
] as const;

const CONSULTATION_DRAFT_KEY = "pending_service_request_consultation";

export function ConsultationView() {
  const { user, ready } = useAuth();
  const { fullName: accountName, phone: accountPhone } = useUserProfileInfo();
  const { data: fetchedMethods } = usePaymentMethods();
  const paymentMethods =
    fetchedMethods && fetchedMethods.length > 0 ? fetchedMethods : DEFAULT_PAYMENT_METHODS;
  const activeMethods = paymentMethods.filter((m) => m.is_active);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [topic, setTopic] = useState<string>("civil");
  const [notes, setNotes] = useState("");

  const [file, setFile] = useState<File | null>(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const [paymentMode, setPaymentMode] = useState<TwoOptionPaymentMode>("later");
  const [selectedPaymentId, setSelectedPaymentId] = useState<string>(activeMethods[0]?.id ?? "");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedRequestId, setSubmittedRequestId] = useState<string | null>(null);
  const [lastWhatsappUrl, setLastWhatsappUrl] = useState<string | null>(null);

  const selectedTopicLabel =
    CONSULTATION_TOPICS.find((item) => item.id === topic)?.label ?? "عقارات ومدني";

  const selectedWallet: PaymentMethod | undefined =
    paymentMode === "later" ? undefined : activeMethods.find((m) => m.id === selectedPaymentId);

  useEffect(() => {
    try {
      const savedDraft = localStorage.getItem(CONSULTATION_DRAFT_KEY);
      if (savedDraft) setNotes((curr) => (curr ? curr : savedDraft));
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (file && file.type.startsWith("image/")) {
      const url = URL.createObjectURL(file);
      setFilePreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    }
    setFilePreviewUrl(null);
  }, [file]);

  const handleNotesChange = (val: string) => {
    setNotes(val);
    setError(null);
    try {
      if (val.trim()) {
        localStorage.setItem(CONSULTATION_DRAFT_KEY, val);
      } else {
        localStorage.removeItem(CONSULTATION_DRAFT_KEY);
      }
    } catch {
      // ignore storage errors
    }
  };

  const handleFileSelect = (selectedFile: File) => {
    setError(null);
    if (selectedFile.type && !ALLOWED_CONSULTATION_FILE_TYPES.includes(selectedFile.type)) {
      setError("نوع الملف غير مدعوم؛ يرجى رفع صورة (JPG, PNG, WEBP) أو ملف PDF.");
      return;
    }
    if (selectedFile.size > MAX_FILE_BYTES) {
      setError(
        `حجم المستند (${formatFileSize(selectedFile.size)}) يتجاوز الحد الأقصى المسموح به (5 ميجابايت).`,
      );
      return;
    }
    setFile(selectedFile);
  };

  const handleReceiptSelect = (selectedFile: File) => {
    setError(null);
    if (selectedFile.type && !ALLOWED_CONSULTATION_FILE_TYPES.includes(selectedFile.type)) {
      setError("نوع ملف إشعار الحوالة غير مدعوم؛ يرجى رفع صورة أو ملف PDF.");
      return;
    }
    if (selectedFile.size > MAX_FILE_BYTES) {
      setError("حجم إشعار الحوالة يتجاوز 5 ميجابايت.");
      return;
    }
    setReceiptFile(selectedFile);
  };

  const handleCompleteOrder = async () => {
    if (!user) {
      toast.error("يرجى تسجيل الدخول أولاً لإرسال طلب الاستشارة.");
      return;
    }

    const validationError = validateConsultationOrderForm({
      notes,
      hasFile: !!file,
      fileSize: file?.size,
      fileType: file?.type,
    });

    if (validationError) {
      setError(validationError);
      toast.error(validationError);
      return;
    }

    setBusy(true);
    setError(null);

    try {
      let documentPath: string | null = null;
      let documentUrl: string | null = null;
      let receiptPath: string | null = null;
      let receiptUrl: string | null = null;

      if (file) {
        const ext = file.name.split(".").pop() || "pdf";
        const storagePath = `consultations/${user.id}/${Date.now()}_${crypto.randomUUID().slice(0, 6)}.${ext}`;
        try {
          const { error: uploadErr } = await supabase.storage
            .from("consultations")
            .upload(storagePath, file, { contentType: file.type });
          if (!uploadErr) {
            documentPath = storagePath;
            documentUrl = `storage:consultations:${storagePath}`;
          } else {
            documentUrl = await fileToBase64(file);
          }
        } catch {
          documentUrl = await fileToBase64(file);
        }
      }

      const activeReceipt = paymentMode === "now" ? receiptFile : null;

      if (activeReceipt) {
        const ext = activeReceipt.name.split(".").pop() || "jpg";
        const rPath = `receipts/${user.id}/${Date.now()}_${crypto.randomUUID().slice(0, 6)}.${ext}`;
        try {
          const { error: rUploadErr } = await supabase.storage
            .from("consultations")
            .upload(rPath, activeReceipt, { contentType: activeReceipt.type });
          if (!rUploadErr) {
            receiptPath = rPath;
            receiptUrl = `storage:consultations:${rPath}`;
          } else {
            receiptUrl = await fileToBase64(activeReceipt);
          }
        } catch {
          receiptUrl = await fileToBase64(activeReceipt);
        }
      }

      const paymentLabel = formatPaymentChoiceLabel(paymentMode, selectedWallet);
      const paymentOptionValue =
        paymentMode === "later" ? "later" : selectedWallet?.name || "later";

      await ensureOwnProfile(user);
      const requestPayload = {
        card_id: "consultation",
        user_id: user.id,
        notes: [
          `استشارة قانونية (${selectedTopicLabel})`,
          notes.trim() ? `نص الاستشارة: ${notes.trim()}` : "",
          `طريقة السداد: ${paymentLabel}`,
        ]
          .filter(Boolean)
          .join("\n"),
        status: "in_progress",
        details: {
          service_type: "legal_consultation",
          topic_id: topic,
          topic_label: selectedTopicLabel,
          fee: CONSULTATION_PRICE,
          phone: accountPhone || null,
          client_name: accountName || null,
          consultation_text: notes.trim() || null,
          payment_option: paymentOptionValue,
          payment_method_label: paymentLabel,
          wallet_id: selectedWallet?.id || null,
          wallet_name: selectedWallet?.name || null,
          account_number: selectedWallet?.account_number || null,
          document_name: file?.name || null,
          document_size: file?.size || null,
          document_path: documentPath,
          document_url: documentUrl,
          receipt_name: activeReceipt?.name || null,
          receipt_path: receiptPath,
          receipt_url: receiptUrl,
          submitted_at: new Date().toISOString(),
        },
        attachments: [
          ...(file
            ? [
                {
                  name: file.name,
                  size: file.size,
                  type: file.type,
                  path: documentPath,
                  url: documentUrl,
                  category: "document",
                },
              ]
            : []),
          ...(activeReceipt
            ? [
                {
                  name: activeReceipt.name,
                  size: activeReceipt.size,
                  type: activeReceipt.type,
                  path: receiptPath,
                  url: receiptUrl,
                  category: "payment_receipt",
                },
              ]
            : []),
        ],
      };

      const insertQuery = supabase.from("requests").insert(requestPayload);
      const result =
        typeof (insertQuery as { select?: unknown }).select === "function"
          ? await insertQuery.select("id").single()
          : await insertQuery;

      const insertError = (result as { error?: { message?: string } | null })?.error;
      const inserted = (result as { data?: { id?: string } | null })?.data;

      if (insertError) throw insertError;

      const newId = inserted?.id || `cons_${Date.now()}`;

      try {
        localStorage.removeItem(CONSULTATION_DRAFT_KEY);
        localStorage.setItem("last_consultation_request_id", newId);
      } catch {
        // ignore storage errors
      }

      const whatsappUrl = generateConsultationWhatsAppUrl({
        phone: accountPhone || undefined,
        clientName: accountName || undefined,
        topicLabel: selectedTopicLabel,
        requestId: newId,
        paymentMethodLabel: paymentLabel,
        fileName: file?.name,
        hasReceipt: !!activeReceipt,
        notes,
      });

      setSubmittedRequestId(newId);
      setLastWhatsappUrl(whatsappUrl);
      window.open(whatsappUrl, "_blank", "noopener,noreferrer");
      toast.success("تم حفظ طلب الاستشارة بنجاح وفتح محادثة الواتساب");
    } catch (err) {
      console.error(err);
      setError("تعذّر حفظ الطلب في قاعدة البيانات؛ يرجى التحقق من الاتصال والمحاولة مجدداً.");
      toast.error("تعذّر حفظ الطلب، يرجى المحاولة مجدداً.");
    } finally {
      setBusy(false);
    }
  };

  const handleReset = () => {
    setNotes("");
    setFile(null);
    setReceiptFile(null);
    setPaymentMode("later");
    setError(null);
    setSubmittedRequestId(null);
    setLastWhatsappUrl(null);
  };

  return (
    <div className="space-y-4">
      {/* الترويسة التعريفية */}
      <section className="rounded-2xl border border-border bg-card p-5 shadow-[var(--soft-shadow)]">
        <div className="flex items-start gap-3">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gold-wash text-secondary">
            <HelpCircle className="h-6 w-6" />
          </span>
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-secondary/10 px-2.5 py-0.5 text-xs font-bold text-secondary">
              رأي قانوني دقيق وموثق
            </span>
            <h1 className="mt-1 text-lg font-extrabold text-foreground">
              طلب استشارة قانونية تخصصية مع محامٍ مختص
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              احصل على رأي قانوني مكتوب ومؤصل بأحكام القوانين اليمنية النافذة في نزاعك، عبر كتابة
              استشارتك وإرفاق مستنداتك واختيار وسيلة السداد في نفس الصفحة.
            </p>
          </div>
        </div>
      </section>

      {!ready ? (
        <section className="rounded-2xl border border-border bg-card p-6 text-center text-xs text-muted-foreground shadow-[var(--soft-shadow)]">
          جارٍ التحقق من الجلسة...
        </section>
      ) : !user ? (
        <section className="space-y-3 rounded-2xl border border-[#C9A24A]/40 bg-card p-6 text-center shadow-[var(--soft-shadow)]">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#0F2E36] text-[#C9A24A]">
            <Lock className="h-6 w-6" />
          </span>
          <h2 className="text-base font-extrabold text-foreground">
            هذه الخدمة مخصصة للمستخدمين المسجلين
          </h2>
          <p className="mx-auto max-w-md text-xs leading-relaxed text-muted-foreground">
            سجّل الدخول بحسابك لكتابة الاستشارة ورفع المستندات وربط الطلب تلقائياً بحسابك بدون إعادة
            إدخال الاسم أو رقم الجوال.
          </p>
          <div className="pt-1">
            <Link
              to="/account"
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#0F2E36] px-6 py-2.5 text-xs sm:text-sm font-black text-[#C9A24A] shadow transition hover:bg-[#163C46]"
            >
              تسجيل الدخول / حسابي
            </Link>
          </div>
        </section>
      ) : submittedRequestId ? (
        <section className="space-y-4 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-5 text-center shadow-[var(--soft-shadow)]">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald-500 text-white">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-extrabold text-foreground">
              تم استلام طلب الاستشارة بنجاح
            </h2>
            <p className="text-xs text-muted-foreground">
              رقم الطلب:{" "}
              <strong className="font-mono text-foreground">
                #{submittedRequestId.slice(0, 12)}
              </strong>
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {lastWhatsappUrl && (
              <a
                href={lastWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#25D366] bg-card px-4 py-2 text-xs font-bold text-[#25D366] transition hover:bg-[#25D366]/10"
              >
                فتح محادثة الواتساب
              </a>
            )}
            <Link
              to="/my-services"
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#0F2E36] px-4 py-2 text-xs font-bold text-[#C9A24A] transition hover:bg-[#163C46]"
            >
              متابعة الطلب في «خدماتي»
            </Link>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-border bg-card px-4 py-2 text-xs font-bold text-foreground transition hover:border-secondary"
            >
              تقديم استشارة جديدة
            </button>
          </div>
        </section>
      ) : (
        <section className="space-y-5 rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-[var(--soft-shadow)]">
          {/* 1. مجال الاستشارة */}
          <div className="space-y-2.5">
            <h2 className="text-sm font-bold text-foreground">1. اختر مجال الاستشارة:</h2>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {CONSULTATION_TOPICS.map((item) => {
                const isActive = topic === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTopic(item.id)}
                    className={`min-h-[44px] rounded-xl border p-2.5 text-center font-bold transition ${
                      isActive
                        ? "border-secondary bg-secondary/10 text-secondary"
                        : "border-border bg-background hover:border-secondary/40"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. نص الاستشارة والتفاصيل */}
          <div className="space-y-1.5">
            <label htmlFor="consultation-notes" className="block text-xs font-bold text-foreground">
              2. نص الاستشارة والتفاصيل:
            </label>
            <textarea
              id="consultation-notes"
              rows={4}
              value={notes}
              onChange={(e) => handleNotesChange(e.target.value)}
              placeholder="اكتب تفاصيل استشارتك أو وقائع النزاع بوضوح (يُحفظ النص تلقائياً أثناء الكتابة)..."
              className="min-h-24 w-full rounded-xl border border-border bg-background p-3 text-xs leading-relaxed outline-none focus:border-secondary resize-y"
            />
          </div>

          {/* 3. رفع المستند / الملف (في نفس الصفحة) */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-foreground">
              3. رفع مستند أو صورة مرفقة (اختياري — PDF أو صورة حتى 5 ميجابايت):
            </label>

            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.pdf,application/pdf,image/*"
              aria-label="رفع مستند الاستشارة"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFileSelect(f);
              }}
            />

            {!file ? (
              <div
                onDragOver={(e: DragEvent<HTMLDivElement>) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e: DragEvent<HTMLDivElement>) => {
                  e.preventDefault();
                  setDragOver(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) handleFileSelect(f);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-5 text-center transition ${
                  dragOver
                    ? "border-secondary bg-secondary/10"
                    : "border-border bg-background/60 hover:border-secondary/70 hover:bg-secondary/5"
                }`}
              >
                <div className="relative">
                  <span className="grid h-11 w-11 place-items-center rounded-2xl border border-secondary/30 bg-secondary/15 text-secondary">
                    <FileText className="h-5 w-5" />
                  </span>
                  <span className="absolute -bottom-1 -right-1 grid h-5 w-5 place-items-center rounded-full bg-secondary text-secondary-foreground">
                    <UploadCloud className="h-3 w-3 stroke-[2.5]" />
                  </span>
                </div>
                <div>
                  <p className="text-xs font-bold text-foreground">
                    اضغط لاختيار ملف أو مستند، أو اسحبه هنا
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    يدعم JPG, PNG, WEBP, PDF بحد أقصى 5 ميجابايت
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3 rounded-2xl border border-secondary/40 bg-secondary/10 p-3">
                {filePreviewUrl ? (
                  <img
                    src={filePreviewUrl}
                    alt={file.name}
                    className="h-11 w-11 rounded-xl border border-secondary/30 object-cover"
                  />
                ) : (
                  <div className="grid h-11 w-11 place-items-center rounded-xl bg-secondary/20 text-secondary">
                    <FileText className="h-5 w-5" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-foreground">{file.name}</p>
                  <p className="text-[11px] text-muted-foreground">{formatFileSize(file.size)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setFile(null)}
                  aria-label="حذف المستند"
                  className="grid min-h-[36px] min-w-[36px] place-items-center rounded-xl text-muted-foreground transition hover:bg-destructive/15 hover:text-destructive"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          {/* 4. نظام الدفع الموحد ذو الخيارين */}
          <TwoOptionPaymentSelector
            title="4. طرق الدفع المتاحة (رسوم الاستشارة: 2,000 ريال)"
            reassuranceText="يمكنك إرسال الاستشارة الآن دون تحويل مسبق والتنسيق حول السداد لاحقاً عبر الواتساب."
            paymentMode={paymentMode}
            selectedWalletId={selectedPaymentId}
            onPaymentModeChange={setPaymentMode}
            onSelectWallet={setSelectedPaymentId}
            receiptFile={receiptFile}
            onReceiptSelect={handleReceiptSelect}
            onReceiptClear={() => setReceiptFile(null)}
            receiptLabel="إشعار الحوالة (اختياري)"
            receiptHint="في حال التحويل المسبق، يمكنك إرفاق صورة أو ملف إشعار الحوالة لتسريع الاعتماد"
            receiptButtonText="انقر لرفع إشعار الحوالة (JPG / PNG / PDF)"
            receiptAriaLabel="رفع إشعار الحوالة"
          />

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* 6. الزر الموحد: إتمام الطلب */}
          <div className="pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={handleCompleteOrder}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#0F2E36] py-3 text-sm font-black text-[#C9A24A] shadow-md transition hover:bg-[#163C46] disabled:opacity-50"
            >
              {busy ? (
                <>
                  <Clock className="h-4 w-4 animate-spin" />
                  <span>جارٍ حفظ الطلب وفتح الواتساب...</span>
                </>
              ) : (
                <>
                  <Send className="h-4 w-4 stroke-[2.5]" />
                  <span>إتمام الطلب</span>
                </>
              )}
            </button>
            <p className="mt-2 text-center text-[10px] text-muted-foreground">
              يتم حفظ استشارتك في المنصة ثم فتح الواتساب مباشرة بالبيانات المنسقة
            </p>
          </div>
        </section>
      )}
    </div>
  );
}

// ==========================================
// 14. المكتبة الإعلامية والجريدة الرسمية (MediaView)
// ==========================================
export function MediaView() {
  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-border bg-card p-5 shadow-[var(--soft-shadow)]">
        <div className="flex items-start gap-3">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gold-wash text-secondary">
            <BookOpen className="h-6 w-6" />
          </span>
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-secondary/10 px-2.5 py-0.5 text-xs font-bold text-secondary">
              الجريدة الرسمية والتشريعات
            </span>
            <h1 className="mt-1 text-lg font-extrabold text-foreground">
              المنشورات القانونية والقرارات والجريدة الرسمية
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              مكتبة الفيديوهات التوعوية القانونية، القرارات الجمهورية، والجريدة الرسمية للجمهورية
              اليمنية.
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-[var(--soft-shadow)]">
        <h2 className="text-sm font-bold text-foreground">أحدث الإصدارات والمقالات التوعوية:</h2>
        <div className="space-y-2 text-xs">
          <div className="rounded-xl border border-border bg-background/50 p-3">
            <span className="font-bold text-foreground block">
              قراءة في تعديلات قانون الشركات الجديد
            </span>
            <span className="text-muted-foreground">
              أبرز مستجدات التسجيل والمسؤولية المحدودة لعام 2024م.
            </span>
          </div>
          <div className="rounded-xl border border-border bg-background/50 p-3">
            <span className="font-bold text-foreground block">
              دليل حماية المشتري للعقارات والبيوع
            </span>
            <span className="text-muted-foreground">
              خطوات تفادي النصب العقاري وتجنب البصائر المزورة.
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}

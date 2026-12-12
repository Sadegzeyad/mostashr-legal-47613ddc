import { useState, useEffect, useCallback, useRef, type DragEvent } from "react";
import type { User } from "@supabase/supabase-js";
import {
  Shield,
  Upload,
  UploadCloud,
  Sparkles,
  FileText,
  CheckCircle2,
  Clock,
  Lock,
  MessageCircle,
  RefreshCw,
  X,
  AlertCircle,
  Send,
} from "lucide-react";
import { toast } from "sonner";
import {
  ALLOWED_FILE_TYPES,
  DEED_AUDIT_WALLET,
  MAX_AUDIT_FILE_BYTES,
  fileToBase64,
  formatFileSize,
  generateDeedWhatsAppUrl,
  validateDeedDocumentFile,
} from "@/lib/deed-audit";
import {
  DEFAULT_PAYMENT_METHODS,
  formatPaymentChoiceLabel,
  usePaymentMethods,
  type PaymentMethod,
} from "@/lib/payment-methods";
import {
  TwoOptionPaymentSelector,
  type TwoOptionPaymentMode,
} from "@/components/TwoOptionPaymentSelector";
import { useAuth } from "@/hooks/useAuth";
import { useUserProfileInfo } from "@/hooks/useUserProfileInfo";
import { supabase } from "@/integrations/supabase/client";
import { SmartAuthModal } from "@/components/SmartAuthModal";

// =========================================================================
// 1. بطاقة التعريف بالخدمة (Service Header Card)
// =========================================================================
export function DeedAuditHeroCard({ onOpenUploadModal }: { onOpenUploadModal?: () => void }) {
  return (
    <section className="relative overflow-hidden rounded-3xl border border-[var(--gold-border)] bg-card p-6 sm:p-8 text-center shadow-lg transition-all hover:border-secondary">
      {/* توهج ذهبي ناعم في الخلفية */}
      <div className="pointer-events-none absolute -top-16 left-1/2 h-36 w-72 -translate-x-1/2 rounded-full bg-[var(--gold-wash)] blur-3xl opacity-70" />

      {/* 1. أيقونة كبيرة في المنتصف */}
      <div className="relative mx-auto flex flex-col items-center">
        <div className="relative flex h-24 w-24 sm:h-28 sm:w-28 items-center justify-center rounded-full border-2 border-secondary/60 bg-[var(--gold-wash)] text-secondary shadow-md">
          <Shield className="h-12 w-12 sm:h-14 sm:w-14 stroke-[1.8]" />
          <FileText className="absolute bottom-6 right-6 h-6 w-6 text-secondary opacity-90" />
        </div>

        {onOpenUploadModal && (
          <button
            type="button"
            onClick={onOpenUploadModal}
            title="انتقل إلى نموذج رفع البصيرة أو العقد"
            className="mt-3.5 inline-flex items-center gap-1.5 rounded-full bg-secondary px-4 py-1.5 text-xs font-black text-secondary-foreground shadow-md hover:opacity-90 transition hover:scale-105 active:scale-95 whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5 stroke-[2.5]" />
            <span>رفع ملف أو صورة</span>
          </button>
        )}
      </div>

      {/* 2. عنوان الخدمة */}
      <h1 className="mt-5 text-xl sm:text-2xl font-black tracking-tight text-[var(--text-gold)]">
        فحص البصائر والعقود القانونية
      </h1>

      {/* 3. نص توضيحي قصير */}
      <p className="mx-auto mt-2 max-w-md text-xs sm:text-sm leading-relaxed text-muted-foreground">
        ارفع صورة البصيرة أو العقد، وسيتم فحصه من قبل خبرائنا ومحرك الذكاء الاصطناعي في نفس الصفحة.
      </p>

      {/* 4. سعر الخدمة */}
      <div className="mt-4 inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--gold-border)] bg-[var(--gold-wash)] px-4 py-2 text-xs sm:text-sm font-black text-foreground shadow-sm">
        <Sparkles className="h-4 w-4 text-secondary" />
        <span>رسوم الخدمة المعتمدة:</span>
        <span className="text-secondary font-extrabold text-sm sm:text-base tabular-nums">
          5,000 ريال يمني
        </span>
      </div>
    </section>
  );
}

// =========================================================================
// 2. بوابة الأمان وحالة الطلب (Security Gate)
// =========================================================================
export function DeedAuditSecurityGate({
  requestId,
  onClear,
}: {
  requestId: string;
  onClear: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [auditData, setAuditData] = useState<{
    id: string;
    tracking_number: string | null;
    applicant_name: string | null;
    phone: string | null;
    payment_option: string | null;
    payment_method: string | null;
    transfer_number: string | null;
    payment_status: string | null;
    audit_status: string | null;
    legal_verdict: string | null;
    legal_report: string | null;
    completed_at: string | null;
    created_at: string | null;
  } | null>(null);

  const fetchStatus = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("deed_audits")
        .select(
          "id, tracking_number, applicant_name, phone, payment_option, payment_method, transfer_number, payment_status, audit_status, legal_verdict, legal_report, completed_at, created_at",
        )
        .eq("id", requestId)
        .maybeSingle();

      if (!error && data) {
        setAuditData({
          id: data.id,
          tracking_number: data.tracking_number ?? null,
          applicant_name: data.applicant_name ?? null,
          phone: data.phone ?? null,
          payment_option: data.payment_option ?? null,
          payment_method: data.payment_method ?? null,
          transfer_number: data.transfer_number ?? null,
          payment_status: data.payment_status ?? null,
          audit_status: data.audit_status || "pending_verification",
          legal_verdict: data.legal_verdict ?? null,
          legal_report: data.legal_report ?? null,
          completed_at: data.completed_at ?? null,
          created_at: data.created_at ?? null,
        });
      } else {
        const cached = localStorage.getItem(`deed_audit_cache_${requestId}`);
        if (cached) {
          const parsed = JSON.parse(cached);
          setAuditData({
            id: parsed.id || requestId,
            tracking_number: parsed.tracking_number || null,
            applicant_name: parsed.applicant_name || null,
            phone: parsed.phone || null,
            payment_option: parsed.payment_option || null,
            payment_method: parsed.payment_method || null,
            transfer_number: parsed.transfer_number || null,
            payment_status: parsed.payment_status || null,
            audit_status: parsed.audit_status || parsed.status || "pending_verification",
            legal_verdict: parsed.legal_verdict || null,
            legal_report: parsed.legal_report || null,
            completed_at: parsed.completed_at || null,
            created_at: parsed.submittedAt || null,
          });
        }
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  useEffect(() => {
    void fetchStatus();
  }, [fetchStatus]);

  const isApproved =
    auditData?.audit_status === "approved" || auditData?.audit_status === "completed";
  const displayTracking = auditData?.tracking_number || `#${requestId.slice(0, 8)}`;

  if (isApproved) {
    return (
      <section className="space-y-4 rounded-3xl border border-emerald-500/40 bg-emerald-500/10 p-5 shadow-lg">
        <div className="flex items-start gap-3">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-emerald-500 text-white shadow-md">
            <CheckCircle2 className="h-6 w-6" />
          </span>
          <div className="space-y-1 flex-1">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
              ✓ تم تأكيد استلام الحوالة وتفعيل الفحص بنجاح
            </span>
            <h2 className="text-base font-black text-foreground">
              تقرير فحص ومطابقة البصيرة / العقد (مكتمل الدفع)
            </h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              تم اعتماد الحوالة المالية وتأكيد الطلب برقم تتبع: {displayTracking}.
            </p>
          </div>
        </div>

        {(auditData?.legal_verdict || auditData?.legal_report) && (
          <div className="space-y-2 rounded-2xl border border-emerald-500/30 bg-card/90 p-4 text-xs">
            {auditData.legal_verdict && (
              <p className="font-extrabold text-emerald-700 dark:text-emerald-300">
                الخلاصة القانونية: {auditData.legal_verdict}
              </p>
            )}
            {auditData.legal_report && (
              <p className="whitespace-pre-line leading-relaxed text-foreground">
                {auditData.legal_report}
              </p>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-emerald-500/20 pt-3 text-xs">
          <span className="text-muted-foreground">
            رقم الطلب: <strong className="font-mono text-emerald-500">{displayTracking}</strong>
          </span>
          <button
            type="button"
            onClick={onClear}
            className="text-[11px] text-muted-foreground hover:text-foreground underline"
          >
            تقديم طلب فحص مستند جديد
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-4 rounded-3xl border border-amber-500/40 bg-card p-5 sm:p-6 shadow-lg">
      <div className="flex flex-col sm:flex-row items-center sm:items-start text-center sm:text-right gap-4">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-amber-500/15 text-amber-500 border border-amber-500/30">
          <Lock className="h-7 w-7" />
        </span>
        <div className="space-y-1.5 flex-1">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-600 dark:text-amber-400">
              <Clock className="h-3.5 w-3.5 animate-pulse" />
              بوابة الأمان: قيد المراجعة والتحقق المالي
            </span>
            <span className="text-xs font-mono text-muted-foreground">{displayTracking}</span>
          </div>
          <h2 className="text-base font-black text-foreground">
            طلبك قيد المراجعة، سيتم تدقيق المستند وإشعارك فور تأكيد التحويل المالي من قبل الإدارة
          </h2>
          <p className="text-xs text-muted-foreground leading-relaxed max-w-lg">
            تم استلام المستند بنجاح. تظل نتيجة الفحص مقفلة حتى يتم تأكيد استلام الحوالة (5,000 ريال)
            عبر المحفظة الإلكترونية ({DEED_AUDIT_WALLET}).
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-border">
        <button
          type="button"
          onClick={() => {
            const url = generateDeedWhatsAppUrl({
              phone: auditData?.phone || "",
              clientName: auditData?.applicant_name || "",
              transferNumber: auditData?.transfer_number || "",
              requestId: auditData?.tracking_number || requestId,
            });
            window.open(url, "_blank", "noopener,noreferrer");
          }}
          className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 py-2.5 px-4 text-xs font-bold text-white transition shadow-sm"
        >
          <MessageCircle className="h-4 w-4" />
          <span>تأكيد الحوالة عبر الواتساب</span>
        </button>

        <button
          type="button"
          disabled={loading}
          onClick={fetchStatus}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-card py-2.5 px-3 text-xs font-bold text-muted-foreground hover:text-foreground transition"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>تحديث الحالة</span>
        </button>

        <button
          type="button"
          onClick={onClear}
          className="text-xs text-muted-foreground hover:text-destructive px-2 py-1"
        >
          تقديم طلب جديد
        </button>
      </div>
    </section>
  );
}

// =========================================================================
// 3. الصفحة المتكاملة لفحص البصائر والعقود (/service/document_review)
// =========================================================================
export function DeedAuditView() {
  const { user } = useAuth();
  const { fullName: accountName, phone: accountPhone } = useUserProfileInfo();
  const { data: fetchedMethods } = usePaymentMethods();
  const paymentMethods =
    fetchedMethods && fetchedMethods.length > 0 ? fetchedMethods : DEFAULT_PAYMENT_METHODS;
  const activeMethods = paymentMethods.filter((m) => m.is_active);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [activeRequestId, setActiveRequestId] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [paymentMode, setPaymentMode] = useState<TwoOptionPaymentMode>("later");
  const [selectedPaymentId, setSelectedPaymentId] = useState<string>(activeMethods[0]?.id ?? "");

  const [dragOver, setDragOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  useEffect(() => {
    try {
      const savedId = localStorage.getItem("pending_deed_audit_id");
      if (savedId) setActiveRequestId(savedId);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (file && file.type.startsWith("image/")) {
      const u = URL.createObjectURL(file);
      setFilePreviewUrl(u);
      return () => URL.revokeObjectURL(u);
    }
    setFilePreviewUrl(null);
  }, [file]);

  const handleClearRequest = () => {
    try {
      localStorage.removeItem("pending_deed_audit_id");
    } catch {
      // ignore
    }
    setActiveRequestId(null);
  };

  const handleFileSelect = (selectedFile: File) => {
    setError(null);
    if (!ALLOWED_FILE_TYPES.includes(selectedFile.type)) {
      setError("نوع الملف غير مدعوم؛ يرجى رفع صورة (JPG, PNG, WEBP) أو ملف PDF.");
      return;
    }
    if (selectedFile.size > MAX_AUDIT_FILE_BYTES) {
      setError(
        `حجم الملف (${formatFileSize(selectedFile.size)}) يتجاوز الحد الأقصى المسموح به (5 ميجابايت).`,
      );
      return;
    }
    setFile(selectedFile);
  };

  const handleReceiptSelect = (selectedFile: File) => {
    setError(null);
    if (selectedFile.type && !ALLOWED_FILE_TYPES.includes(selectedFile.type)) {
      setError("نوع صورة الإشعار غير مدعوم؛ يرجى رفع صورة أو ملف PDF.");
      return;
    }
    if (selectedFile.size > MAX_AUDIT_FILE_BYTES) {
      setError("حجم صورة الإشعار يتجاوز 5 ميجابايت.");
      return;
    }
    setReceiptFile(selectedFile);
  };

  const selectedWallet: PaymentMethod | undefined =
    paymentMode === "later" ? undefined : activeMethods.find((m) => m.id === selectedPaymentId);

  const handleUnifiedSubmit = async (overrideUser?: User) => {
    const validationError = validateDeedDocumentFile({
      hasFile: !!file,
      fileSize: file?.size,
      fileType: file?.type,
    });

    if (validationError) {
      setError(validationError);
      toast.error(validationError);
      return;
    }

    const activeUser = overrideUser ?? user;
    if (!activeUser) {
      setError(null);
      setAuthModalOpen(true);
      return;
    }

    const resolvedName =
      accountName ||
      String(
        activeUser.user_metadata?.["full_name"] ?? activeUser.user_metadata?.["name"] ?? "",
      ).trim();
    const resolvedPhone = accountPhone || String(activeUser.user_metadata?.["phone"] ?? "").trim();

    setBusy(true);
    setError(null);

    try {
      let documentPath: string | null = null;
      let documentUrl: string | null = null;
      let receiptPath: string | null = null;
      let receiptUrl: string | null = null;

      if (file) {
        const ext = file.name.split(".").pop() || "pdf";
        const storagePath = `deeds/${activeUser.id}/${Date.now()}_${crypto.randomUUID().slice(0, 6)}.${ext}`;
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
        const rPath = `receipts/${activeUser.id}/${Date.now()}_${crypto.randomUUID().slice(0, 6)}.${ext}`;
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
      const trackingNumber = `DA-${Date.now().toString().slice(-6)}`;

      const deedAuditPayload = {
        tracking_number: trackingNumber,
        user_id: activeUser.id,
        owner_name: resolvedName,
        applicant_name: resolvedName,
        phone: resolvedPhone,
        property_location: "",
        deed_type: file?.name || "",
        deed_file_url: documentUrl || (documentPath ? `storage:consultations:${documentPath}` : ""),
        payment_option: paymentMode,
        payment_method: paymentMode === "now" && selectedWallet ? selectedWallet.name : null,
        transfer_number: null,
        receipt_file_url: receiptUrl || (receiptPath ? `storage:consultations:${receiptPath}` : null),
        payment_status: activeReceipt ? "pending_verification" : "unpaid",
        audit_status: "pending_verification",
      };

      const insertQuery = supabase.from("deed_audits").insert(deedAuditPayload);
      const result =
        typeof (insertQuery as { select?: unknown }).select === "function"
          ? await insertQuery.select("id, tracking_number").single()
          : await insertQuery;

      const insertError = (result as { error?: { message?: string } | null })?.error;
      const inserted = (
        result as {
          data?: { id?: string; tracking_number?: string | null } | null;
        }
      )?.data;

      if (insertError) throw insertError;

      const newId = inserted?.id || `da_${Date.now()}`;
      const savedTracking = inserted?.tracking_number || trackingNumber;

      try {
        localStorage.setItem("pending_deed_audit_id", newId);
        localStorage.setItem(
          `deed_audit_cache_${newId}`,
          JSON.stringify({
            id: newId,
            tracking_number: savedTracking,
            applicant_name: accountName || "",
            phone: accountPhone || "",
            payment_option: paymentMode,
            payment_method: deedAuditPayload.payment_method,
            payment_status: deedAuditPayload.payment_status,
            documentName: file?.name,
            submittedAt: new Date().toISOString(),
            audit_status: "pending_verification",
          }),
        );
      } catch {
        // ignore
      }

      const whatsappUrl = generateDeedWhatsAppUrl({
        phone: accountPhone || undefined,
        clientName: accountName || undefined,
        requestId: savedTracking,
        amount: "5,000 ريال",
        paymentMethodLabel: paymentLabel,
        fileName: file?.name,
      });

      window.open(whatsappUrl, "_blank", "noopener,noreferrer");

      toast.success("تم إرسال طلبك بنجاح، سيتم التواصل معك عبر الواتساب قريباً");
      setActiveRequestId(newId);
      setFile(null);
      setReceiptFile(null);
      setPaymentMode("later");
    } catch (err) {
      console.error(err);
      setError("تعذّر حفظ الطلب في المنصة؛ يُرجى التحقق من الاتصال وإعادة المحاولة.");
      toast.error("تعذّر حفظ الطلب، يُرجى المحاولة مجددًا.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. بطاقة التعريف بالخدمة */}
      <DeedAuditHeroCard />

      {/* 2. بوابة الأمان إن كان هناك طلب قيد المتابعة */}
      {activeRequestId && (
        <DeedAuditSecurityGate requestId={activeRequestId} onClear={handleClearRequest} />
      )}

      {/* 3. خطوات العمل والشروط (متاحة للزوار والمسجلين) */}
      <section
        aria-label="خطوات وشروط فحص البصائر"
        className="rounded-2xl border border-border bg-card p-4 shadow-xs space-y-3"
      >
        <h2 className="text-xs sm:text-sm font-black text-foreground">
          خطوات وشروط فحص البصيرة أو العقد
        </h2>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 text-right">
          <div className="rounded-xl border border-border/70 bg-background/60 p-3 space-y-1">
            <span className="text-[11px] font-black text-secondary">1. رفع الوثيقة بوضوح</span>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              أرفق صورة واضحة أو ملف PDF للبصيرة أو العقد (حتى 5 ميجابايت) مع إظهار الأختام والحدود.
            </p>
          </div>
          <div className="rounded-xl border border-border/70 bg-background/60 p-3 space-y-1">
            <span className="text-[11px] font-black text-secondary">2. تنسيق السداد والخصوصية</span>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              اختر السداد الفوري أو لاحقاً بعد المراجعة، وتُحفظ وثائقك بسرية تامة داخل حسابك الخاص.
            </p>
          </div>
          <div className="rounded-xl border border-border/70 bg-background/60 p-3 space-y-1">
            <span className="text-[11px] font-black text-secondary">
              3. استلام التقرير القانوني
            </span>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              يتم فحص سلامة الأركان والثغرات وتسليم الخلاصة القانونية في قسم «خدماتي» بحسابك.
            </p>
          </div>
        </div>
      </section>

      {/* 4. النموذج التفاعلي المفتوح للزوار والمسجلين (بوابة الدخول الذكية عند البدء الفعلي فقط) */}
      <section className="space-y-5 rounded-3xl border border-border bg-card p-4 sm:p-6 shadow-lg">
        {/* أ. منطقة رفع البصيرة أو العقد */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-foreground block">
            1. رفع ملف أو صورة البصيرة أو العقد (PDF, JPG, PNG حتى 5 ميجابايت):{" "}
            <span className="text-destructive">*</span>
          </label>

          <input
            ref={fileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp,.pdf,application/pdf,image/*"
            aria-label="ملف أو صورة البصيرة أو العقد"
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
              className={`flex flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed p-6 text-center cursor-pointer transition ${
                dragOver
                  ? "border-secondary bg-secondary/10"
                  : "border-border bg-background/50 hover:border-secondary/70 hover:bg-secondary/5"
              }`}
            >
              <div className="relative">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-secondary/15 text-secondary border border-secondary/30">
                  <FileText className="h-6 w-6" />
                </span>
                <span className="absolute -bottom-1 -right-1 grid h-5 w-5 place-items-center rounded-full bg-secondary text-secondary-foreground shadow-xs">
                  <UploadCloud className="h-3 w-3 stroke-[2.5]" />
                </span>
              </div>
              <div>
                <p className="text-xs font-bold text-foreground">
                  اسحب وأفلت صورة أو ملف البصيرة هنا، أو{" "}
                  <span className="text-secondary underline">تصفح جهازك</span>
                </p>
                <p className="text-[11px] text-muted-foreground mt-1">
                  يدعم صور ومستندات (JPG, PNG, WEBP, PDF) حتى 5 ميجابايت
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-2xl border border-secondary/40 bg-secondary/10 p-3">
              {filePreviewUrl ? (
                <img
                  src={filePreviewUrl}
                  alt={file.name}
                  className="h-12 w-12 rounded-xl object-cover border border-secondary/30"
                />
              ) : (
                <div className="grid h-12 w-12 place-items-center rounded-xl bg-secondary/20 text-secondary">
                  <FileText className="h-6 w-6" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-foreground">{file.name}</p>
                <p className="text-[11px] text-muted-foreground">{formatFileSize(file.size)}</p>
              </div>
              <button
                type="button"
                onClick={() => setFile(null)}
                aria-label="حذف الملف المختار"
                className="rounded-xl p-1.5 text-muted-foreground hover:bg-destructive/15 hover:text-destructive transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {/* ب. قسم نظام الدفع الموحد ذو الخيارين */}
        <TwoOptionPaymentSelector
          title="2. طرق الدفع المتاحة (رسوم الفحص: 5,000 ريال):"
          reassuranceText="يمكنك إرسال البصيرة أو العقد فوراً وتنسيق السداد لاحقاً عبر الواتساب."
          paymentMode={paymentMode}
          selectedWalletId={selectedPaymentId}
          onPaymentModeChange={setPaymentMode}
          onSelectWallet={setSelectedPaymentId}
          receiptFile={receiptFile}
          onReceiptSelect={handleReceiptSelect}
          onReceiptClear={() => setReceiptFile(null)}
          receiptLabel="إثبات الحوالة (اختياري):"
          receiptHint="أرفق صورة الحوالة (اختياري) لتسريع معالجة طلبك"
          receiptButtonText="انقر لرفع صورة إشعار التحويل (JPG/PNG)"
          receiptAriaLabel="إثبات الحوالة"
        />

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* د. زر الإجراء الموحد */}
        <div className="pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleUnifiedSubmit()}
            className="min-h-[48px] w-full flex items-center justify-center gap-2 rounded-2xl bg-secondary py-3.5 text-xs sm:text-sm font-black text-secondary-foreground shadow-lg hover:opacity-95 transition disabled:opacity-50"
          >
            {busy ? (
              <>
                <Clock className="h-4 w-4 animate-spin" />
                <span>جارٍ إرسال البيانات وفتح الواتساب...</span>
              </>
            ) : (
              <>
                <Send className="h-4 w-4 stroke-[2.5]" />
                <span>بدء الفحص الفعلي وإرسال الطلب</span>
              </>
            )}
          </button>
          <p className="text-center text-[11px] text-muted-foreground mt-2">
            {user
              ? "عند الضغط، يتم تسجيل طلبك في المنصة وفتح محادثة الواتساب مباشرة بنفس البيانات."
              : "يمكنك معاينة الخطوات وتجهيز ملف البصيرة بحرية؛ سيُطلب تسجيل الدخول فقط عند بدء الفحص الفعلي."}
          </p>
        </div>
      </section>

      <SmartAuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        title="تسجيل الدخول لبدء الفحص الفعلي"
        description="لحفظ البصيرة بسرية وربط تقرير الفحص بحسابك الشخصي، سجّل الدخول الآن وسيُرسل طلبك وملفك المرفق فوراً دون إعادة إدخال."
        actionLabel="تسجيل الدخول وبدء الفحص الفعلي"
        onAuthenticated={(authedUser) => handleUnifiedSubmit(authedUser)}
      />
    </div>
  );
}

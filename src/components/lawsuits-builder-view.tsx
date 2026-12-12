import {
  useEffect,
  useState,
  useRef,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from "react";
import { useNavigate } from "@tanstack/react-router";
import type { User } from "@supabase/supabase-js";
import { ArrowLeft, Check, FileText, MessageCircle, Upload, X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { SmartAuthModal } from "@/components/SmartAuthModal";
import { lawsuitFailure, lawsuitWhatsApp } from "@/lib/lawsuit-request";
import { ensureOwnProfile } from "@/lib/ensure-profile";
import { WHATSAPP } from "@/components/side-drawer";
import { Button } from "@/components/ui/button";
import {
  DEFAULT_PAYMENT_METHODS,
  formatPaymentChoiceLabel,
  usePaymentMethods,
  type PaymentMethod,
} from "@/lib/payment-methods";
import { ALLOWED_FILE_TYPES, MAX_AUDIT_FILE_BYTES } from "@/lib/deed-audit";
import { scrollToFirstError } from "@/lib/form-feedback";
import {
  FIELD_ERROR_RING,
  FieldErrorText,
  InlineFeedbackBanner,
} from "@/components/ui/action-feedback";
import {
  TwoOptionPaymentSelector,
  type TwoOptionPaymentMode,
} from "@/components/TwoOptionPaymentSelector";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
const ALLOWED_EXT = ["jpg", "jpeg", "png", "gif", "webp", "pdf", "doc", "docx"];

const DOC_TYPES = [
  { id: "lawsuit", label: "دعوى" },
  { id: "defense", label: "دفوع" },
  { id: "reply", label: "رد" },
  { id: "comment", label: "تعقيب" },
  { id: "payment-order", label: "أمر أداء" },
  { id: "petition-order", label: "أمر على عريضة" },
  { id: "appeal", label: "استئناف" },
  { id: "cassation", label: "نقض" },
  { id: "grievance", label: "تظلم" },
  { id: "complaint", label: "شكوى" },
] as const;

type LawsuitFieldKey =
  "court" | "plaintiff" | "plaintiffAddress" | "defendant" | "defendantAddress" | "subject";

export function LawsuitsBuilderView() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const { data: fetchedMethods } = usePaymentMethods();
  const paymentMethods =
    fetchedMethods && fetchedMethods.length > 0 ? fetchedMethods : DEFAULT_PAYMENT_METHODS;
  const activeMethods = paymentMethods.filter((m) => m.is_active);

  const [docType, setDocType] = useState<string>("lawsuit");
  const [court, setCourt] = useState<string>("");
  const [plaintiff, setPlaintiff] = useState<string>("");
  const [plaintiffAddress, setPlaintiffAddress] = useState<string>("");
  const [defendant, setDefendant] = useState<string>("");
  const [defendantAddress, setDefendantAddress] = useState<string>("");
  const [subject, setSubject] = useState<string>("");

  const [errors, setErrors] = useState<Partial<Record<LawsuitFieldKey, string>>>({});
  const [formFeedback, setFormFeedback] = useState<{
    tone: "error" | "success";
    title: string;
    message: string;
  } | null>(null);
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);

  // الدفع وإيصال السداد الاختياري
  const [paymentMode, setPaymentMode] = useState<TwoOptionPaymentMode>("later");
  const [selectedPaymentId, setSelectedPaymentId] = useState<string>(activeMethods[0]?.id ?? "");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [caseId, setCaseId] = useState<string>("");
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const followViaWhatsApp = useRef(false);
  const requestIdRef = useRef<string | null>(null);
  const uploadedRef = useRef(new Map<File, string>());

  const fileInputRef = useRef<HTMLInputElement>(null);
  const fieldRefs = useRef<Record<string, HTMLElement | null>>({});

  const DRAFT_STORAGE_KEY = "almostashar:lawsuit_draft_v1";

  useEffect(() => {
    try {
      const saved = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (!saved) return;
      const parsed = JSON.parse(saved) as Record<string, string>;
      if (parsed.docType) setDocType(parsed.docType);
      if (parsed.court) setCourt(parsed.court);
      if (parsed.plaintiff) setPlaintiff(parsed.plaintiff);
      if (parsed.plaintiffAddress) setPlaintiffAddress(parsed.plaintiffAddress);
      if (parsed.defendant) setDefendant(parsed.defendant);
      if (parsed.defendantAddress) setDefendantAddress(parsed.defendantAddress);
      if (parsed.subject) setSubject(parsed.subject);
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (isSubmitted) return;
    try {
      const hasAny =
        court.trim() ||
        plaintiff.trim() ||
        plaintiffAddress.trim() ||
        defendant.trim() ||
        defendantAddress.trim() ||
        subject.trim();
      if (hasAny) {
        localStorage.setItem(
          DRAFT_STORAGE_KEY,
          JSON.stringify({
            docType,
            court,
            plaintiff,
            plaintiffAddress,
            defendant,
            defendantAddress,
            subject,
          }),
        );
      }
    } catch {
      // ignore storage errors
    }
  }, [
    docType,
    court,
    plaintiff,
    plaintiffAddress,
    defendant,
    defendantAddress,
    subject,
    isSubmitted,
  ]);

  const currentDocLabel = DOC_TYPES.find((d) => d.id === docType)?.label || "دعوى";

  const formatSize = (b: number) => {
    if (b < 1024) return `${b} B`;
    if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
    return `${(b / (1024 * 1024)).toFixed(2)} MB`;
  };

  const handleAddFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const newFiles: File[] = [];

    Array.from(files).forEach((file) => {
      if (file.size > MAX_FILE_SIZE) {
        setFormFeedback({
          tone: "error",
          title: "حجم الملف كبير",
          message: `الملف «${file.name}» يتجاوز الحد الأقصى ١٠ ميجابايت.`,
        });
        return;
      }
      const ext = file.name.split(".").pop()?.toLowerCase();
      if (!ext || !ALLOWED_EXT.includes(ext)) {
        setFormFeedback({
          tone: "error",
          title: "صيغة غير مدعومة",
          message: `نوع الملف «${file.name}» غير مدعوم.`,
        });
        return;
      }
      newFiles.push(file);
    });

    if (newFiles.length > 0) {
      setFormFeedback(null);
      setAttachedFiles((prev) => [...prev, ...newFiles]);
    }
  };

  const handleRemoveFile = (index: number) => {
    setAttachedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleReceiptSelect = (selectedFile: File) => {
    if (selectedFile.type && !ALLOWED_FILE_TYPES.includes(selectedFile.type)) {
      setFormFeedback({
        tone: "error",
        title: "صيغة إيصال غير مدعومة",
        message: "يرجى رفع صورة أو ملف PDF لإيصال السداد.",
      });
      return;
    }
    if (selectedFile.size > MAX_AUDIT_FILE_BYTES) {
      setFormFeedback({
        tone: "error",
        title: "حجم الإيصال كبير",
        message: "حجم إيصال السداد يتجاوز الحد الأقصى (5 ميجابايت).",
      });
      return;
    }
    setFormFeedback(null);
    setReceiptFile(selectedFile);
  };

  const selectedWallet: PaymentMethod | undefined =
    paymentMode === "later" ? undefined : activeMethods.find((m) => m.id === selectedPaymentId);

  const validate = () => {
    const newErrors: Partial<Record<LawsuitFieldKey, string>> = {};

    if (court.trim().length < 2) newErrors.court = "يرجى إدخال اسم المحكمة أو الجهة.";
    if (plaintiff.trim().length < 2) newErrors.plaintiff = "يرجى إدخال اسم المدعي.";
    if (plaintiffAddress.trim().length < 2) {
      newErrors.plaintiffAddress = "يرجى إدخال موطن المدعي (محل الإقامة).";
    }
    if (defendant.trim().length < 2) newErrors.defendant = "يرجى إدخال اسم المدعى عليه.";
    if (defendantAddress.trim().length < 2) {
      newErrors.defendantAddress = "يرجى إدخال موطن المدعى عليه (محل الإقامة).";
    }
    if (subject.trim().length < 10) {
      newErrors.subject = "يرجى كتابة تفاصيل الموضوع والوقائع (١٠ أحرف على الأقل).";
    }

    setErrors(newErrors);
    const errKeys = Object.keys(newErrors);
    if (errKeys.length > 0) {
      scrollToFirstError(errKeys, fieldRefs.current);
      return false;
    }
    return true;
  };

  const submitRequest = async (overrideUser?: User) => {
    if (isSubmitting) return;
    if (!validate()) {
      setFormFeedback({
        tone: "error",
        title: "بيانات مطلوبة",
        message: "يرجى استيفاء الحقول الإلزامية المحددة قبل إرسال الطلب.",
      });
      return;
    }

    const activeUser = overrideUser ?? user;
    if (!activeUser) {
      setFormFeedback({
        tone: "error",
        title: "تسجيل الدخول مطلوب",
        message: "سجّل الدخول لحفظ الطلب؛ بياناتك لن تُفقد.",
      });
      setAuthModalOpen(true);
      return;
    }

    setFormFeedback(null);
    setIsSubmitting(true);
    const requestId = requestIdRef.current ?? crypto.randomUUID();
    requestIdRef.current = requestId;
    const newCaseId = `LEG-${new Date().getFullYear()}-${requestId}`;

    try {
      const docLabel = DOC_TYPES.find((d) => d.id === docType)?.label || docType;
      const paymentLabel = formatPaymentChoiceLabel(paymentMode, selectedWallet);
      const paymentOptionValue =
        paymentMode === "later" ? "later" : selectedWallet?.name || "later";

      const ownerKey = activeUser.id;
      const activeReceipt = paymentMode === "now" ? receiptFile : null;
      let receiptPath: string | null = null;
      let receiptUrl: string | null = null;

      const uploadFile = async (file: File, prefix: string) => {
        const existing = uploadedRef.current.get(file);
        if (existing) return existing;
        const ext = file.name.split(".").pop()?.toLowerCase() || "bin";
        const path = `${ownerKey}/${prefix}/${requestId}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage
          .from("consultations")
          .upload(path, file, { contentType: file.type });
        if (error) throw new Error(`تعذر رفع «${file.name}»؛ ${lawsuitFailure(error)}`);
        uploadedRef.current.set(file, path);
        return path;
      };
      if (activeReceipt) {
        receiptPath = await uploadFile(activeReceipt, "lawsuits-receipts");
        receiptUrl = `storage:consultations:${receiptPath}`;
      }
      const documentAttachments = [];
      for (const file of attachedFiles) {
        const path = await uploadFile(file, "lawsuits-documents");
        documentAttachments.push({
          name: file.name,
          size: file.size,
          type: file.type,
          path,
          url: `storage:consultations:${path}`,
          category: "lawsuit_document",
        });
      }

      const details = {
        caseId: newCaseId,
        docType,
        docLabel,
        court: court.trim(),
        plaintiff: plaintiff.trim(),
        plaintiffAddress: plaintiffAddress.trim(),
        defendant: defendant.trim(),
        defendantAddress: defendantAddress.trim(),
        subject: subject.trim(),
        estimated_fee_range: "١٠,٠٠٠ إلى ٥٠,٠٠٠ ريال يمني",
        payment_option: paymentOptionValue,
        payment_method_label: paymentLabel,
        wallet_id: selectedWallet?.id || null,
        wallet_name: selectedWallet?.name || null,
        account_number: selectedWallet?.account_number || null,
        receipt_name: activeReceipt?.name || null,
        receipt_path: receiptPath,
        receipt_url: receiptUrl,
        files: attachedFiles.map((f) => ({ name: f.name, size: f.size })),
      };

      const notesText = [
        `[طلب صياغة: ${docLabel}]`,
        `رقم الملف: ${newCaseId}`,
        `المحكمة: ${court.trim()}`,
        `المدعي: ${plaintiff.trim()}`,
        `موطن المدعي (محل الإقامة): ${plaintiffAddress.trim()}`,
        `المدعى عليه: ${defendant.trim()}`,
        `موطن المدعى عليه (محل الإقامة): ${defendantAddress.trim()}`,
        `الوقائع والطلبات: ${subject.trim()}`,
        `السداد: ${paymentLabel}`,
      ].join("\n");

      const attachments = [
        ...documentAttachments,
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
      ];

      await ensureOwnProfile(activeUser);
      const insertQuery = supabase.from("requests").insert({
        id: requestId,
        user_id: activeUser.id,
        card_id: "lawsuits",
        status: "in_progress",
        notes: notesText,
        details,
        attachments,
      });

      const result =
        typeof (insertQuery as { select?: unknown }).select === "function"
          ? await insertQuery.select("id").single()
          : await insertQuery;

      const insertError = (result as { error?: { message?: string } | null })?.error;
      if (insertError) {
        const { data: existing } = await supabase
          .from("requests")
          .select("id")
          .eq("id", requestId)
          .eq("user_id", activeUser.id)
          .maybeSingle();
        if (!existing) throw insertError;
      }

      try {
        localStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // ignore
      }
      try {
        sessionStorage.setItem("lastCaseId", newCaseId);
        localStorage.setItem("lastLawsuitCaseId", newCaseId);
      } catch {
        /* optional browser storage */
      }
      setCaseId(newCaseId);
      setIsSubmitted(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
      if (followViaWhatsApp.current)
        window.open(
          lawsuitWhatsApp(WHATSAPP, { caseId: newCaseId, docLabel, court, plaintiff, defendant }),
          "_blank",
          "noopener,noreferrer",
        );
    } catch (err) {
      setFormFeedback({
        tone: "error",
        title: "تعذّر إرسال الطلب",
        message: lawsuitFailure(err),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await submitRequest();
  };

  const handleReset = () => {
    setDocType("lawsuit");
    setCourt("");
    setPlaintiff("");
    setPlaintiffAddress("");
    setDefendant("");
    setDefendantAddress("");
    setSubject("");
    setAttachedFiles([]);
    setReceiptFile(null);
    setPaymentMode("later");
    setErrors({});
    setFormFeedback(null);
    setIsSubmitted(false);
    requestIdRef.current = null;
    uploadedRef.current.clear();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="w-full mx-auto">
      {/* البطاقة الرئيسية بنمط المنصة الموحد */}
      <div className="bg-card text-card-foreground border border-border rounded-2xl p-4 sm:p-6 shadow-[var(--soft-shadow)] relative overflow-hidden">
        {/* شريط الهوية الملكي العلوي */}
        <div className="absolute top-0 right-0 left-0 h-[3px] bg-gradient-to-r from-[#0F2E36] via-[#C9A24A] to-[#0F2E36]" />

        {/* رأس البطاقة */}
        <div className="border-b border-border pb-4 mb-5 space-y-3">
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold text-foreground mb-1">
              طلب صياغة الدعاوي والدفوع والطعون
            </h1>
          </div>
        </div>

        {/* شاشة النجاح */}
        {isSubmitted ? (
          <div className="text-center py-5 px-2 space-y-4 animate-in fade-in duration-300">
            <div className="w-16 h-16 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <Check className="h-8 w-8 stroke-[2.5]" />
            </div>
            <h2 className="text-lg font-extrabold text-foreground">تم استلام طلبك بنجاح</h2>
            <p className="text-xs sm:text-[13px] text-muted-foreground leading-relaxed max-w-[420px] mx-auto">
              سيتولى المستشار صياغة طلبك ومراجعته ويتواصل معك خلال ساعات.
            </p>

            <div className="inline-flex items-center gap-2.5 px-5 py-3 bg-[#C9A24A]/10 border border-dashed border-[#C9A24A] rounded-xl my-1">
              <span className="text-xs text-muted-foreground font-semibold">رقم ملف القضية:</span>
              <span
                className="text-base font-extrabold tracking-wider font-mono text-[#0F2E36] dark:text-[#C9A24A]"
                dir="ltr"
              >
                {caseId}
              </span>
            </div>

            <div className="flex flex-wrap gap-2.5 justify-center pt-2">
              <Button asChild variant="secondary">
                <a
                  href={lawsuitWhatsApp(WHATSAPP, {
                    caseId,
                    docLabel: currentDocLabel,
                    court,
                    plaintiff,
                    defendant,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MessageCircle />
                  متابعة عبر واتساب
                </a>
              </Button>
              <Button
                type="button"
                onClick={handleReset}
                className="min-h-[44px] px-4 rounded-xl border border-border text-xs sm:text-[13px] font-semibold text-foreground hover:border-[#C9A24A] hover:bg-[#C9A24A]/5 transition-colors cursor-pointer"
              >
                إنشاء طلب جديد
              </Button>
              <Button
                type="button"
                onClick={() => navigate({ to: "/my-services" })}
                className="min-h-[44px] px-4 rounded-xl bg-[#0F2E36] text-[#C9A24A] text-xs sm:text-[13px] font-bold hover:bg-[#163C46] transition-colors cursor-pointer"
              >
                متابعة الملف في «خدماتي»
              </Button>
            </div>
          </div>
        ) : (
          /* النموذج الرئيسي */
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            {/* 1. نوع المحرر أو اللائحة المطلوبة (Chips) */}
            <div>
              <label className="block text-[13px] font-bold text-foreground mb-2">
                نوع المحرر أو اللائحة المطلوبة{" "}
                <span className="text-rose-600 dark:text-rose-400">*</span>
              </label>
              <div className="flex flex-wrap gap-2">
                {DOC_TYPES.map((chip) => {
                  const isActive = docType === chip.id;
                  return (
                    <Button
                      key={chip.id}
                      type="button"
                      onClick={() => setDocType(chip.id)}
                      className={`min-h-[44px] px-3.5 py-2 text-[12.5px] rounded-xl border transition-all cursor-pointer whitespace-nowrap ${
                        isActive
                          ? "bg-[#C9A24A]/15 border-[#C9A24A] text-[#0F2E36] dark:text-[#C9A24A] font-bold shadow-xs"
                          : "bg-background border-border text-muted-foreground font-semibold hover:border-[#C9A24A] hover:text-foreground"
                      }`}
                    >
                      {chip.label}
                    </Button>
                  );
                })}
              </div>
            </div>

            {/* 2. اسم المحكمة أو الجهة */}
            <div>
              <label htmlFor="court" className="block text-[13px] font-bold text-foreground mb-2">
                اسم المحكمة أو الجهة <span className="text-rose-600 dark:text-rose-400">*</span>
              </label>
              <input
                ref={(el) => {
                  fieldRefs.current.court = el;
                }}
                type="text"
                id="court"
                value={court}
                aria-invalid={!!errors.court}
                onChange={(e) => {
                  setCourt(e.target.value);
                  if (errors.court) setErrors((prev) => ({ ...prev, court: undefined }));
                }}
                placeholder="مثال: محكمة غرب أمانة العاصمة"
                className={`w-full h-11 px-3.5 text-[13.5px] rounded-xl border bg-background text-foreground transition-all outline-none focus:border-[#C9A24A] focus:ring-2 focus:ring-[#C9A24A]/15 ${
                  errors.court ? FIELD_ERROR_RING : "border-border"
                }`}
              />
              <FieldErrorText message={errors.court} />
            </div>

            {/* 3. اسم المدعي وموطنه (محل الإقامة) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="plaintiff"
                  className="block text-[13px] font-bold text-foreground mb-2"
                >
                  اسم المدعي <span className="text-rose-600 dark:text-rose-400">*</span>
                </label>
                <input
                  ref={(el) => {
                    fieldRefs.current.plaintiff = el;
                  }}
                  type="text"
                  id="plaintiff"
                  value={plaintiff}
                  aria-invalid={!!errors.plaintiff}
                  onChange={(e) => {
                    setPlaintiff(e.target.value);
                    if (errors.plaintiff) setErrors((prev) => ({ ...prev, plaintiff: undefined }));
                  }}
                  placeholder="الاسم الكامل للمدعي"
                  className={`w-full h-11 px-3.5 text-[13.5px] rounded-xl border bg-background text-foreground transition-all outline-none focus:border-[#C9A24A] focus:ring-2 focus:ring-[#C9A24A]/15 ${
                    errors.plaintiff ? FIELD_ERROR_RING : "border-border"
                  }`}
                />
                <FieldErrorText message={errors.plaintiff} />
              </div>

              <div>
                <label
                  htmlFor="plaintiffAddress"
                  className="block text-[13px] font-bold text-foreground mb-2"
                >
                  موطن المدعي (محل الإقامة){" "}
                  <span className="text-rose-600 dark:text-rose-400">*</span>
                </label>
                <input
                  ref={(el) => {
                    fieldRefs.current.plaintiffAddress = el;
                  }}
                  type="text"
                  id="plaintiffAddress"
                  value={plaintiffAddress}
                  aria-invalid={!!errors.plaintiffAddress}
                  onChange={(e) => {
                    setPlaintiffAddress(e.target.value);
                    if (errors.plaintiffAddress) {
                      setErrors((prev) => ({ ...prev, plaintiffAddress: undefined }));
                    }
                  }}
                  placeholder="مثال: صنعاء — حدة — شارع الخمسين"
                  className={`w-full h-11 px-3.5 text-[13.5px] rounded-xl border bg-background text-foreground transition-all outline-none focus:border-[#C9A24A] focus:ring-2 focus:ring-[#C9A24A]/15 ${
                    errors.plaintiffAddress ? FIELD_ERROR_RING : "border-border"
                  }`}
                />
                <FieldErrorText message={errors.plaintiffAddress} />
              </div>
            </div>

            {/* 4. اسم المدعى عليه وموطنه (محل الإقامة) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="defendant"
                  className="block text-[13px] font-bold text-foreground mb-2"
                >
                  اسم المدعى عليه <span className="text-rose-600 dark:text-rose-400">*</span>
                </label>
                <input
                  ref={(el) => {
                    fieldRefs.current.defendant = el;
                  }}
                  type="text"
                  id="defendant"
                  value={defendant}
                  aria-invalid={!!errors.defendant}
                  onChange={(e) => {
                    setDefendant(e.target.value);
                    if (errors.defendant) setErrors((prev) => ({ ...prev, defendant: undefined }));
                  }}
                  placeholder="الاسم الكامل للمدعى عليه"
                  className={`w-full h-11 px-3.5 text-[13.5px] rounded-xl border bg-background text-foreground transition-all outline-none focus:border-[#C9A24A] focus:ring-2 focus:ring-[#C9A24A]/15 ${
                    errors.defendant ? FIELD_ERROR_RING : "border-border"
                  }`}
                />
                <FieldErrorText message={errors.defendant} />
              </div>

              <div>
                <label
                  htmlFor="defendantAddress"
                  className="block text-[13px] font-bold text-foreground mb-2"
                >
                  موطن المدعى عليه (محل الإقامة){" "}
                  <span className="text-rose-600 dark:text-rose-400">*</span>
                </label>
                <input
                  ref={(el) => {
                    fieldRefs.current.defendantAddress = el;
                  }}
                  type="text"
                  id="defendantAddress"
                  value={defendantAddress}
                  aria-invalid={!!errors.defendantAddress}
                  onChange={(e) => {
                    setDefendantAddress(e.target.value);
                    if (errors.defendantAddress) {
                      setErrors((prev) => ({ ...prev, defendantAddress: undefined }));
                    }
                  }}
                  placeholder="مثال: صنعاء — التحرير — جوار البريد"
                  className={`w-full h-11 px-3.5 text-[13.5px] rounded-xl border bg-background text-foreground transition-all outline-none focus:border-[#C9A24A] focus:ring-2 focus:ring-[#C9A24A]/15 ${
                    errors.defendantAddress ? FIELD_ERROR_RING : "border-border"
                  }`}
                />
                <FieldErrorText message={errors.defendantAddress} />
              </div>
            </div>

            {/* 5. تفاصيل الموضوع والوقائع والطلبات */}
            <div>
              <label htmlFor="subject" className="block text-[13px] font-bold text-foreground mb-2">
                تفاصيل الموضوع والوقائع والطلبات{" "}
                <span className="text-rose-600 dark:text-rose-400">*</span>
              </label>
              <textarea
                ref={(el) => {
                  fieldRefs.current.subject = el;
                }}
                id="subject"
                rows={5}
                value={subject}
                aria-invalid={!!errors.subject}
                onChange={(e) => {
                  setSubject(e.target.value);
                  if (errors.subject) setErrors((prev) => ({ ...prev, subject: undefined }));
                }}
                placeholder="اكتب ملخص النزاع، تاريخ الواقعة، وما هي طلباتك المحددة من المحكمة..."
                className={`w-full p-3.5 text-[13.5px] leading-relaxed rounded-xl border bg-background text-foreground transition-all outline-none focus:border-[#C9A24A] focus:ring-2 focus:ring-[#C9A24A]/15 min-h-[110px] resize-y ${
                  errors.subject ? FIELD_ERROR_RING : "border-border"
                }`}
              />
              <FieldErrorText message={errors.subject} />
            </div>

            {/* 6. إرفاق مستند أو صورة (اختياري) */}
            <div>
              <label className="block text-[13px] font-bold text-foreground mb-2">
                إرفاق مستند أو صورة للدعوى (اختياري)
              </label>
              <div
                onDragOver={(e: DragEvent<HTMLDivElement>) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={(e: DragEvent<HTMLDivElement>) => {
                  e.preventDefault();
                  setIsDragOver(false);
                  handleAddFiles(e.dataTransfer.files);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`flex flex-col items-center justify-center p-5 border-2 border-dashed rounded-xl cursor-pointer text-center transition-all ${
                  isDragOver
                    ? "border-[#C9A24A] bg-[#C9A24A]/10"
                    : "border-border bg-background/60 hover:border-[#C9A24A] hover:bg-[#C9A24A]/5"
                }`}
              >
                <Upload className="w-6 h-6 text-muted-foreground mb-2" />
                <span className="text-xs text-foreground font-semibold">
                  اضغط لاختيار صورة، بصيرة، عقد، أو ملف PDF
                </span>
                <span className="text-[11px] text-muted-foreground mt-1">
                  الحد الأقصى ١٠ ميجابايت للملف الواحد
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/*,.pdf,.doc,.docx"
                  className="hidden"
                  onChange={(e: ChangeEvent<HTMLInputElement>) => {
                    handleAddFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
              </div>

              {attachedFiles.length > 0 && (
                <div className="mt-2.5 flex flex-col gap-1.5">
                  {attachedFiles.map((file, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2 px-3 py-2 bg-[#C9A24A]/10 border border-[#C9A24A]/30 rounded-xl text-xs text-foreground"
                    >
                      <FileText className="w-4 h-4 text-[#C9A24A] shrink-0" />
                      <span className="flex-1 truncate font-semibold">{file.name}</span>
                      <span className="text-muted-foreground text-[11px] whitespace-nowrap">
                        {formatSize(file.size)}
                      </span>
                      <Button
                        type="button"
                        onClick={() => handleRemoveFile(idx)}
                        aria-label="حذف"
                        className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] grid place-items-center text-muted-foreground hover:text-rose-600 cursor-pointer transition-colors"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 7. نظام الدفع الموحد ذو الخيارين */}
            <TwoOptionPaymentSelector
              title="طرق السداد المعتمدة"
              subtitle="يُنسّق السداد مع المكتب"
              reassuranceText="يمكنك إرسال طلب الصياغة فوراً ومراجعة الأتعاب وتنسيق السداد لاحقاً مع المكتب."
              paymentMode={paymentMode}
              selectedWalletId={selectedPaymentId}
              onPaymentModeChange={setPaymentMode}
              onSelectWallet={setSelectedPaymentId}
              receiptFile={receiptFile}
              onReceiptSelect={handleReceiptSelect}
              onReceiptClear={() => setReceiptFile(null)}
              receiptLabel="رفع إيصال السداد (اختياري)"
              receiptHint="أرفق صورة أو ملف إشعار التحويل (اختياري) في حال التحويل المسبق"
              receiptButtonText="إرفاق صورة أو ملف إشعار التحويل (اختياري)"
              receiptAriaLabel="رفع إيصال السداد"
            />

            {/* 8. ملاحظة استرشادية حول الكلفة ومدة المراجعة */}
            <div className="flex gap-2.5 p-3.5 sm:p-4 border border-[#F3D896] dark:border-amber-700/50 bg-[#FEF9EB]/90 dark:bg-amber-950/20 rounded-xl text-xs leading-relaxed">
              <div className="space-y-1">
                <h3 className="text-[12.5px] font-extrabold text-foreground">
                  ملاحظة استرشادية حول الخدمة والكلفة التقديرية
                </h3>
                <div className="text-muted-foreground text-xs leading-[1.8] space-y-0.5">
                  <p>
                    • يخضع الطلب للمراجعة والصياغة القانونية المتخصصة خلال{" "}
                    <strong className="text-foreground font-bold">ساعات</strong>.
                  </p>
                  <p>
                    • الكلفة التقديرية للصياغة:{" "}
                    <strong className="text-foreground font-bold">
                      ١٠,٠٠٠ إلى ٥٠,٠٠٠ ريال يمني
                    </strong>{" "}
                    بحسب درجة المحكمة ونوع القضية، ويتم تنسيق السداد مع المكتب بعد مراجعة الوقائع.
                  </p>
                </div>
              </div>
            </div>

            {formFeedback && (
              <InlineFeedbackBanner
                tone={formFeedback.tone}
                title={formFeedback.title}
                message={formFeedback.message}
                onRetry={
                  formFeedback.title === "تعذّر إرسال الطلب" ? () => void submitRequest() : undefined
                }
                onDismiss={() => setFormFeedback(null)}
              />
            )}

            <div className="grid gap-2 pt-1">
              <Button
                type="submit"
                disabled={isSubmitting}
                onClick={() => {
                  followViaWhatsApp.current = false;
                }}
                className="min-h-12 h-auto whitespace-normal py-3"
              >
                <ArrowLeft />
                {isSubmitting ? "جارٍ إرسال الطلب…" : "إرسال الطلب للمستشار"}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting}
                onClick={() => {
                  followViaWhatsApp.current = true;
                  void submitRequest();
                }}
                className="min-h-12 h-auto whitespace-normal py-3"
              >
                <MessageCircle />
                إرسال ومتابعة عبر واتساب
              </Button>
            </div>
          </form>
        )}
      </div>

      <SmartAuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        title="تسجيل الدخول لإرسال طلب الصياغة"
        description="سجّل الدخول لإرسال الطلب؛ بياناتك ومرفقاتك محفوظة في هذه الصفحة."
        actionLabel="تسجيل الدخول وإرسال الطلب"
        onAuthenticated={(authedUser) => submitRequest(authedUser)}
      />
    </div>
  );
}

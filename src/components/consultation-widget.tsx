import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowUpLeft,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Gift,
  Info,
  MessageCircle,
  Scale,
  Send,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useAuth } from "@/hooks/useAuth";
import { useUserProfileInfo } from "@/hooks/useUserProfileInfo";
import { useConsultations } from "@/hooks/useConsultations";
import { supabase } from "@/integrations/supabase/client";
import { authJsonHeaders } from "@/lib/auth-headers";
import { FilePreview } from "@/components/consultation-files";
import {
  ALLOWED_CONSULTATION_FILE_TYPES,
  CONSULTATION_WHATSAPP,
  MAX_ATTACHMENTS,
  MAX_FILE_BYTES,
  MAX_WORDS,
  wordCount,
} from "@/lib/consultation-rules";
import { useConsultationModal } from "@/hooks/useConsultationModal";
import {
  DEFAULT_PAYMENT_METHODS,
  appendConsultationPaymentTag,
  formatPaymentChoiceLabel,
  usePaymentMethods,
} from "@/lib/payment-methods";
import { getIcon } from "@/lib/icons";

const inputCls =
  "w-full rounded-xl border border-border bg-card p-3 text-sm outline-none transition-colors focus:border-[#C9A24A]";

export function ConsultationWidget() {
  const { isOpen: open, prefill, setIsOpen } = useConsultationModal();
  const [step, setStep] = useState<"form" | "success">("form");
  const { fullName: accountName, phone: accountPhone } = useUserProfileInfo();
  const [question, setQuestion] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [receipt, setReceipt] = useState<File | null>(null);
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(null);
  const [paid, setPaid] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [tracking, setTracking] = useState("");
  const [selectedMethodId, setSelectedMethodId] = useState<string>("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [submittedWhatsappUrl, setSubmittedWhatsappUrl] = useState<string>("");
  const receiptInputRef = useRef<HTMLInputElement>(null);

  const { user, ready } = useAuth();
  const query = useConsultations(user?.id);
  const { data: fetchedMethods } = usePaymentMethods();
  const qc = useQueryClient();
  const path = useRouterState({ select: (s) => s.location.pathname });

  const activeMethods = useMemo(() => {
    const source =
      fetchedMethods && fetchedMethods.length > 0 ? fetchedMethods : DEFAULT_PAYMENT_METHODS;
    return [...source]
      .filter((method) => method.is_active)
      .sort((a, b) => a.display_order - b.display_order);
  }, [fetchedMethods]);

  const usedFree = (query.data?.length ?? 0) > 0;
  const isPaidConsultation = paid || usedFree;
  const words = wordCount(question);

  useEffect(() => {
    if (
      isPaidConsultation &&
      activeMethods.length > 0 &&
      !activeMethods.some((m) => m.id === selectedMethodId)
    ) {
      setSelectedMethodId(activeMethods[0].id);
    }
  }, [isPaidConsultation, activeMethods, selectedMethodId]);

  useEffect(() => {
    if (receipt && receipt.type.startsWith("image/")) {
      const url = URL.createObjectURL(receipt);
      setReceiptPreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    }
    setReceiptPreviewUrl(null);
    return undefined;
  }, [receipt]);

  useEffect(() => {
    if (!open) return;
    if (prefill?.question) {
      setQuestion(prefill.question);
    }
    if (user) {
      setPaid(usedFree);
      setStep("form");
      setReceipt(null);
      setSubmittedWhatsappUrl("");
    }
  }, [open, prefill, user, usedFree]);

  function addFiles(next: File[]) {
    if (files.length + next.length > MAX_ATTACHMENTS) {
      setError("يمكن إرفاق ٥ ملفات كحد أقصى.");
      return;
    }
    if (
      next.some((f) => f.size > MAX_FILE_BYTES || !ALLOWED_CONSULTATION_FILE_TYPES.includes(f.type))
    ) {
      setError("المرفق صورة JPG أو PNG أو WEBP أو PDF، بحجم لا يتجاوز ٥ ميجابايت.");
      return;
    }
    setFiles([...files, ...next]);
    setError("");
  }

  function handleReceiptSelect(f: File) {
    if (f.size > MAX_FILE_BYTES || !ALLOWED_CONSULTATION_FILE_TYPES.includes(f.type)) {
      setError("الإيصال صورة أو PDF حتى ٥ ميجابايت.");
      return;
    }
    setReceipt(f);
    setError("");
  }

  async function handleCopyAccount(accountNumber: string, methodId: string, methodName: string) {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(accountNumber);
      }
      setCopiedId(methodId);
      toast.success(`تم نسخ رقم حساب «${methodName}» (${accountNumber})`);
      setTimeout(() => {
        setCopiedId((curr) => (curr === methodId ? null : curr));
      }, 2000);
    } catch {
      toast.error("تعذّر النسخ؛ انسخ الرقم يدوياً.");
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!user || busy) return;
    let invalid: string | null = null;
    if (words < 10) invalid = "اكتب تفاصيل سؤالك في ١٠ كلمات على الأقل.";
    else if (words > MAX_WORDS) invalid = "الحد الأعلى للسؤال ٧٠٠ كلمة.";
    else if (files.length > MAX_ATTACHMENTS) invalid = "يمكن إرفاق ٥ ملفات كحد أقصى.";
    else if (isPaidConsultation && !receipt) {
      invalid = "يرجى إرفاق إيصال سند الدفع لإرسال الاستشارة.";
    }
    if (invalid) {
      setError(invalid);
      return;
    }
    setBusy(true);
    setError("");
    const uploaded: string[] = [];
    try {
      async function upload(file: File) {
        const ext = file.type === "application/pdf" ? "pdf" : file.type.split("/")[1];
        const p = `${user?.id}/${crypto.randomUUID()}.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from("consultations")
          .upload(p, file, { contentType: file.type });
        if (uploadError) throw uploadError;
        uploaded.push(p);
        return p;
      }
      const attachments: string[] = [];
      for (const f of files) attachments.push(await upload(f));
      const activeReceipt = isPaidConsultation ? receipt : null;
      const payment_receipt = activeReceipt ? await upload(activeReceipt) : null;

      const selectedWallet = isPaidConsultation
        ? (activeMethods.find((m) => m.id === selectedMethodId) ?? activeMethods[0])
        : undefined;
      const paymentChoiceLabel = formatPaymentChoiceLabel("now", selectedWallet);
      const questionToStore = isPaidConsultation
        ? appendConsultationPaymentTag(question, paymentChoiceLabel)
        : question.trim();

      const res = await fetch("/api/consultations", {
        method: "POST",
        headers: await authJsonHeaders(),
        body: JSON.stringify({
          fullName: accountName || user.email || "مستخدم مسجل",
          phone: accountPhone || "700000000",
          question: questionToStore,
          attachments,
          paymentReceipt: payment_receipt,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        tracking_number?: string;
      };
      if (!res.ok || data?.ok === false || !data?.tracking_number) {
        throw new Error(data?.error || "تعذّر إرسال الاستشارة؛ حاول مرة أخرى.");
      }

      const waLines = [
        "السلام عليكم، أرجو متابعة الاستشارة القانونية المرسلة عبر المنصة:",
        `رقم التتبع: ${data.tracking_number}`,
        accountName ? `الاسم: ${accountName}` : "",
        accountPhone ? `الجوال: ${accountPhone}` : "",
        isPaidConsultation ? `الرسوم: ٢٬٠٠٠ ريال يمني` : "نوع الاستشارة: استشارة أولى مجانية",
        isPaidConsultation ? `طريقة السداد المختارة: ${paymentChoiceLabel}` : "",
        activeReceipt ? `إيصال التحويل المرفق: ${activeReceipt.name}` : "",
        "— منصة المستشار القانوني اليمني",
      ]
        .filter(Boolean)
        .join("\n");

      setSubmittedWhatsappUrl(
        `https://wa.me/${CONSULTATION_WHATSAPP}?text=${encodeURIComponent(waLines)}`,
      );
      setTracking(data.tracking_number);
      setStep("success");
      setQuestion("");
      setFiles([]);
      setReceipt(null);
      await qc.invalidateQueries({ queryKey: ["consultations"] });
    } catch (err) {
      if (uploaded.length) await supabase.storage.from("consultations").remove(uploaded);
      setError(
        typeof err === "object" && err !== null && "code" in err && err.code === "23505"
          ? "سبق استخدام الاستشارة المجانية؛ يلزم إرفاق إيصال سند الدفع."
          : "تعذّر إرسال الاستشارة. لم يتم تأكيد الطلب؛ حاول مجددًا.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (path.startsWith("/admin") || path.startsWith("/api")) {
    return null;
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!busy) {
          setIsOpen(v);
          if (v) {
            setStep("form");
            setPaid(false);
            setReceipt(null);
            setSubmittedWhatsappUrl("");
            setError("");
          }
        }
      }}
    >
      <DialogContent
        dir="rtl"
        className="max-h-[88dvh] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto rounded-2xl p-5 pt-11"
      >
        <DialogTitle className="text-right tracking-normal text-[#0F2E36] dark:text-[#C9A24A]">
          استشارتك القانونية
        </DialogTitle>
        <DialogDescription className="text-right">
          مكتب المحامي عصام عبدالله مرفق — صنعاء
        </DialogDescription>

        {/* شريط توجيه علوي لمتابعة الاستشارات السابقة في صفحة خدماتي */}
        <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 px-3.5 py-2.5 text-xs">
          <div className="flex min-w-0 items-center gap-2 text-muted-foreground">
            <Info className="h-4 w-4 shrink-0 text-[#C9A24A]" />
            <span className="leading-5">تُعرض الاستشارات السابقة والردود في شاشة خدماتي.</span>
          </div>
          <Link
            to="/my-services"
            onClick={() => setIsOpen(false)}
            className="inline-flex min-h-[44px] sm:min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-[#0F2E36] px-3 py-1.5 font-bold text-[#C9A24A] transition-colors hover:bg-[#163C46]"
          >
            <span>خدماتي</span>
            <ArrowUpLeft className="h-3.5 w-3.5" />
          </Link>
        </div>

        {!ready ? (
          <p className="py-4 text-center text-sm text-muted-foreground">جارٍ التحقق…</p>
        ) : !user ? (
          <div className="space-y-4 py-2 text-center">
            <Scale className="mx-auto h-12 w-12 text-[#C9A24A]" />
            <p className="font-bold">استشارتك الأولى مجاناً</p>
            <p className="text-sm text-muted-foreground">
              سجّل الدخول لإرسال سؤالك ومتابعة رد المكتب بسرية.
            </p>
            <Button asChild variant="secondary" className="min-h-[44px] w-full">
              <Link to="/account" onClick={() => setIsOpen(false)}>
                تسجيل الدخول
              </Link>
            </Button>
          </div>
        ) : query.isPending ? (
          <p className="py-4 text-center text-sm text-muted-foreground">جارٍ تجهيز النموذج…</p>
        ) : query.isError ? (
          <div className="space-y-3 py-2 text-center">
            <p role="alert" className="text-sm text-destructive">
              تعذّر التحقق من سجل الاستشارات.
            </p>
            <Button variant="outline" className="min-h-[44px]" onClick={() => query.refetch()}>
              إعادة المحاولة
            </Button>
          </div>
        ) : step === "success" ? (
          <div className="space-y-4 py-2 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-[#C9A24A]" />
            <h3 className="font-bold">تم إرسال الاستشارة إلى المكتب</h3>
            <p dir="ltr" className="break-all font-mono text-base font-bold tabular-nums">
              {tracking}
            </p>
            <p className="text-sm text-muted-foreground">
              تابع الحالة والرد في «خدماتي»؛ لا يوجد رأي معتمد حتى يرد المكتب.
            </p>
            {submittedWhatsappUrl && (
              <Button
                asChild
                variant="outline"
                className="min-h-[44px] w-full border-[#25D366] text-[#25D366] hover:bg-[#25D366]/10"
              >
                <a href={submittedWhatsappUrl} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="h-4 w-4" />
                  <span>متابعة الاستشارة عبر واتساب</span>
                </a>
              </Button>
            )}
            <Button
              asChild
              className="min-h-[44px] w-full bg-[#0F2E36] text-[#C9A24A] hover:bg-[#163C46]"
            >
              <Link to="/my-services" onClick={() => setIsOpen(false)}>
                متابعة الاستشارة في خدماتي
              </Link>
            </Button>
            <Button
              variant="outline"
              className="min-h-[44px] w-full"
              onClick={() => {
                setPaid(true);
                setReceipt(null);
                setStep("form");
              }}
            >
              استشارة تفصيلية — ٢٬٠٠٠ ريال
            </Button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-border bg-card p-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#0F2E36] text-[#C9A24A]">
                {isPaidConsultation ? <Scale className="h-4 w-4" /> : <Gift className="h-4 w-4" />}
              </span>
              <div className="min-w-0 space-y-0.5">
                <p className="text-sm font-bold text-foreground">
                  {isPaidConsultation
                    ? "طلب استشارة تفصيلية — ٢٬٠٠٠ ريال يمني"
                    : "الاستشارة الأولى المجانية"}
                </p>
                <p className="text-xs leading-5 text-muted-foreground">
                  من ١٠ إلى ٧٠٠ كلمة وحتى ٥ مرفقات. الرأي الأولي استرشادي وخلال ٢٤ ساعة.
                </p>
              </div>
            </div>

            <label className="block space-y-1.5 text-sm">
              <span className="font-bold">السؤال القانوني</span>
              <textarea
                required
                rows={5}
                className={inputCls}
                placeholder="اكتب وقائع الاستشارة وسؤالك القانوني بوضوح..."
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
              />
            </label>
            <p
              className={`text-xs tabular-nums ${words > MAX_WORDS ? "text-destructive" : words >= 650 ? "text-[#C9A24A]" : "text-muted-foreground"}`}
            >
              {words.toLocaleString("ar")} / ٧٠٠ كلمة
            </p>

            <label className="block space-y-2 text-sm">
              <span className="font-bold">المرفقات — حتى ٥ ملفات، ٥ ميجابايت للملف</span>
              <span className="relative block min-h-[44px] cursor-pointer rounded-xl border border-dashed border-border bg-card p-3 text-center text-sm font-medium text-[#0F2E36] transition-colors hover:border-[#C9A24A] dark:text-[#C9A24A]">
                اختيار صور أو ملفات PDF
                <input
                  aria-label="اختيار المرفقات"
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  onChange={(e) => {
                    addFiles(Array.from(e.target.files ?? []));
                    e.target.value = "";
                  }}
                />
              </span>
            </label>
            {files.map((f, i) => (
              <FilePreview
                key={`${f.name}-${i}`}
                file={f}
                remove={() => setFiles(files.filter((_, n) => n !== i))}
              />
            ))}

            {isPaidConsultation && (
              <div className="space-y-3 rounded-2xl border border-border bg-muted/30 p-3.5 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs sm:text-[13px] font-black text-foreground">
                    <Sparkles className="h-4 w-4 text-[#C9A24A] shrink-0" />
                    <span>طرق الدفع المعتمدة</span>
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    رسوم الاستشارة: ٢٬٠٠٠ ريال يمني
                  </span>
                </div>

                {activeMethods.length > 0 && (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {activeMethods.map((method) => {
                      const MethodIcon = getIcon(method.icon);
                      const isSelected = selectedMethodId === method.id;
                      const isCopied = copiedId === method.id;

                      return (
                        <div
                          key={method.id}
                          role="button"
                          tabIndex={0}
                          aria-pressed={isSelected}
                          onClick={() => setSelectedMethodId(method.id)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setSelectedMethodId(method.id);
                            }
                          }}
                          className={`flex cursor-pointer flex-col justify-between gap-2 rounded-xl border p-3 transition ${
                            isSelected
                              ? "border-[#C9A24A] bg-[#C9A24A]/15 text-foreground shadow-xs"
                              : "border-border bg-background/85 text-muted-foreground hover:border-[#C9A24A]/50 hover:text-foreground"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2">
                              {method.logo_url ? (
                                <img
                                  src={method.logo_url}
                                  alt={method.name}
                                  referrerPolicy="no-referrer"
                                  className="h-7 w-7 shrink-0 rounded-lg object-cover"
                                />
                              ) : (
                                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#0F2E36] text-[#C9A24A]">
                                  <MethodIcon className="h-4 w-4" />
                                </span>
                              )}
                              <div className="min-w-0">
                                <span className="block truncate text-xs font-bold text-foreground">
                                  {method.name}
                                </span>
                                {method.description && (
                                  <span className="block truncate text-[10px] text-muted-foreground">
                                    {method.description}
                                  </span>
                                )}
                              </div>
                            </div>

                            <span
                              className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border ${
                                isSelected
                                  ? "border-[#C9A24A] bg-[#C9A24A] text-[#0F2E36]"
                                  : "border-muted-foreground"
                              }`}
                            >
                              {isSelected && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-2 border-t border-border/50 pt-1.5 text-xs">
                            <span
                              className="truncate font-mono font-bold tabular-nums text-[#0F2E36] dark:text-[#C9A24A]"
                              dir="ltr"
                            >
                              {method.account_number}
                            </span>
                            <button
                              type="button"
                              aria-label={`نسخ رقم ${method.name}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleCopyAccount(
                                  method.account_number,
                                  method.id,
                                  method.name,
                                );
                              }}
                              className="inline-flex min-h-[28px] shrink-0 items-center gap-1 rounded-md bg-[#C9A24A]/20 px-2 py-0.5 text-[10px] font-bold text-[#0F2E36] dark:text-[#C9A24A] transition hover:bg-[#C9A24A]/30 cursor-pointer"
                            >
                              {isCopied ? (
                                <>
                                  <Check className="h-3 w-3 text-emerald-600" />
                                  <span>تم النسخ</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  <span>نسخ</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="space-y-1.5 rounded-xl border border-border bg-background/75 p-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-foreground">
                      إيصال سند الدفع <span className="text-destructive">*</span>
                    </label>
                    {receipt && (
                      <button
                        type="button"
                        onClick={() => setReceipt(null)}
                        className="text-[11px] font-semibold text-destructive hover:underline cursor-pointer"
                      >
                        حذف الإيصال
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    حوّل رسوم الاستشارة (٢٬٠٠٠ ريال يمني) إلى الحساب المختار ثم أرفق إيصال سند الدفع
                    لإرسال الاستشارة.
                  </p>

                  <input
                    ref={receiptInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    aria-label="اختيار إيصال السداد"
                    className="hidden"
                    onChange={(e: ChangeEvent<HTMLInputElement>) => {
                      const f = e.target.files?.[0];
                      if (f) handleReceiptSelect(f);
                      e.target.value = "";
                    }}
                  />

                  {!receipt ? (
                    <button
                      type="button"
                      onClick={() => receiptInputRef.current?.click()}
                      className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-card px-3 py-2 text-xs font-semibold text-muted-foreground transition hover:border-[#C9A24A] hover:text-foreground cursor-pointer"
                    >
                      <Upload className="h-4 w-4 text-[#C9A24A]" />
                      <span>اختيار إيصال السداد</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-2 rounded-xl border border-[#C9A24A]/40 bg-[#C9A24A]/10 p-2 text-xs">
                      {receiptPreviewUrl ? (
                        <img
                          src={receiptPreviewUrl}
                          alt="إيصال سند الدفع"
                          className="h-8 w-8 rounded-lg object-cover"
                        />
                      ) : (
                        <FileText className="h-5 w-5 text-[#C9A24A]" />
                      )}
                      <span className="flex-1 truncate text-[11px] font-semibold text-foreground">
                        {receipt.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => setReceipt(null)}
                        aria-label="إزالة إيصال السداد"
                        className="p-1 text-muted-foreground hover:text-destructive cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {error && (
              <p role="alert" className="text-sm font-medium text-destructive">
                {error}
              </p>
            )}

            <Button
              disabled={busy || words > MAX_WORDS}
              className="min-h-[48px] w-full bg-[#0F2E36] font-bold text-[#C9A24A] hover:bg-[#163C46]"
            >
              <Send className="h-4 w-4" />
              <span>{busy ? "جارٍ الإرسال…" : "إرسال الاستشارة"}</span>
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

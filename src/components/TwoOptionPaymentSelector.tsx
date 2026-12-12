import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { Check, Copy, FileText, Sparkles, Upload, Wallet, X } from "lucide-react";
import { toast } from "sonner";
import {
  DEFAULT_PAYMENT_METHODS,
  usePaymentMethods,
  type PaymentMethod,
} from "@/lib/payment-methods";
import { getIcon } from "@/lib/icons";

export type TwoOptionPaymentMode = "later" | "now";

interface TwoOptionPaymentSelectorProps {
  title?: string;
  subtitle?: string;
  reassuranceText?: string;
  paymentMode: TwoOptionPaymentMode;
  selectedWalletId: string;
  onPaymentModeChange: (mode: TwoOptionPaymentMode) => void;
  onSelectWallet: (walletId: string) => void;
  receiptFile: File | null;
  onReceiptSelect: (file: File) => void;
  onReceiptClear: () => void;
  receiptLabel?: string;
  receiptHint?: string;
  receiptButtonText?: string;
  receiptAriaLabel?: string;
  acceptTypes?: string;
}

export function TwoOptionPaymentSelector({
  title = "طرق السداد المعتمدة",
  subtitle,
  reassuranceText = "يمكنك إرسال الطلب فوراً دون دفع مسبق، وسيتواصل معك المكتب لتنسيق السداد لاحقاً.",
  paymentMode,
  selectedWalletId,
  onPaymentModeChange,
  onSelectWallet,
  receiptFile,
  onReceiptSelect,
  onReceiptClear,
  receiptLabel = "إيصال السداد (اختياري)",
  receiptHint = "أرفق صورة أو ملف إشعار التحويل لتسريع مراجعة وتأكيد طلبك",
  receiptButtonText = "انقر لرفع صورة إشعار التحويل (JPG / PNG / PDF)",
  receiptAriaLabel = "رفع إيصال السداد",
  acceptTypes = "image/jpeg,image/png,image/webp,application/pdf",
}: TwoOptionPaymentSelectorProps) {
  const { data: fetchedMethods } = usePaymentMethods();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(null);
  const receiptInputRef = useRef<HTMLInputElement>(null);

  const activeMethods: PaymentMethod[] = useMemo(() => {
    const source =
      fetchedMethods && fetchedMethods.length > 0 ? fetchedMethods : DEFAULT_PAYMENT_METHODS;
    return [...source]
      .filter((method) => method.is_active)
      .sort((a, b) => a.display_order - b.display_order);
  }, [fetchedMethods]);

  // تحديد أول محفظة نشطة تلقائياً عند اختيار "طرق الدفع والتحويل الآن"
  useEffect(() => {
    if (
      paymentMode === "now" &&
      activeMethods.length > 0 &&
      !activeMethods.some((m) => m.id === selectedWalletId)
    ) {
      onSelectWallet(activeMethods[0].id);
    }
  }, [paymentMode, activeMethods, selectedWalletId, onSelectWallet]);

  useEffect(() => {
    if (receiptFile && receiptFile.type.startsWith("image/")) {
      const url = URL.createObjectURL(receiptFile);
      setReceiptPreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    }
    setReceiptPreviewUrl(null);
    return undefined;
  }, [receiptFile]);

  const handleSelectLater = () => {
    onPaymentModeChange("later");
    if (receiptFile) {
      onReceiptClear();
    }
  };

  const handleSelectNow = () => {
    onPaymentModeChange("now");
    if (activeMethods.length > 0 && !activeMethods.some((m) => m.id === selectedWalletId)) {
      onSelectWallet(activeMethods[0].id);
    }
  };

  const handleCopyAccount = async (accountNumber: string, methodId: string, methodName: string) => {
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
  };

  return (
    <div className="space-y-3 rounded-2xl border border-border bg-muted/30 p-3.5 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs sm:text-[13px] font-black text-foreground">
          <Sparkles className="h-4 w-4 text-[#C9A24A] shrink-0" />
          <span>{title}</span>
        </span>
        {subtitle && <span className="text-[11px] text-muted-foreground">{subtitle}</span>}
      </div>

      {/* مجموعتا الاختيار الثنائي (Radio Options) */}
      <div role="radiogroup" aria-label="خيار السداد" className="space-y-2.5">
        {/* الخيار الأول (الافتراضي): لاحقاً بعد التواصل مع المكتب */}
        <button
          type="button"
          role="radio"
          aria-checked={paymentMode === "later"}
          onClick={handleSelectLater}
          className={`flex min-h-[48px] w-full items-start justify-between gap-3 rounded-xl border p-3 text-right transition cursor-pointer ${
            paymentMode === "later"
              ? "border-[#C9A24A] bg-[#C9A24A]/15 text-foreground shadow-xs"
              : "border-border bg-background/80 text-muted-foreground hover:border-[#C9A24A]/50 hover:text-foreground"
          }`}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <span
              className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border transition ${
                paymentMode === "later"
                  ? "border-[#C9A24A] bg-[#0F2E36] text-[#C9A24A]"
                  : "border-muted-foreground"
              }`}
            >
              {paymentMode === "later" && <Check className="h-3 w-3 stroke-[3]" />}
            </span>
            <div className="min-w-0">
              <span className="block text-xs font-black text-foreground">
                لاحقاً بعد التواصل مع المكتب (افتراضي)
              </span>
              <span className="mt-0.5 block text-[11px] leading-relaxed text-muted-foreground">
                {reassuranceText}
              </span>
            </div>
          </div>
          <span className="shrink-0 whitespace-nowrap rounded-lg border border-[#C9A24A]/40 bg-[#C9A24A]/20 px-2 py-0.5 text-[10px] font-extrabold text-[#0F2E36] dark:text-[#C9A24A]">
            افتراضي
          </span>
        </button>

        {/* الخيار الثاني: طرق الدفع والتحويل الآن */}
        <button
          type="button"
          role="radio"
          aria-checked={paymentMode === "now"}
          onClick={handleSelectNow}
          className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border p-3 text-right transition cursor-pointer ${
            paymentMode === "now"
              ? "border-[#C9A24A] bg-[#0F2E36] text-[#C9A24A] shadow-xs"
              : "border-border bg-background/80 text-foreground hover:border-[#C9A24A]/50"
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border transition ${
                paymentMode === "now"
                  ? "border-[#C9A24A] bg-[#C9A24A] text-[#0F2E36]"
                  : "border-muted-foreground"
              }`}
            >
              {paymentMode === "now" && <Check className="h-3 w-3 stroke-[3]" />}
            </span>
            <div className="min-w-0">
              <span className="flex items-center gap-1.5 text-xs font-black">
                <Wallet className="h-3.5 w-3.5 shrink-0 text-[#C9A24A]" />
                <span>طرق الدفع والتحويل الآن</span>
              </span>
              <span
                className={`mt-0.5 block text-[11px] ${
                  paymentMode === "now" ? "text-slate-200/85" : "text-muted-foreground"
                }`}
              >
                استعراض أرقام الحسابات والمحافظ المعتمدة وإرفاق إشعار التحويل
              </span>
            </div>
          </div>
        </button>
      </div>

      {/* الكشف الشرطي: شبكة الحسابات + حقل رفع الإيصال تظهر فقط عند اختيار التحويل الآن */}
      {paymentMode === "now" && (
        <div className="space-y-3 border-t border-border/80 pt-3 animate-in fade-in duration-200">
          {activeMethods.length > 0 ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {activeMethods.map((method) => {
                const MethodIcon = getIcon(method.icon);
                const isSelected = selectedWalletId === method.id;
                const isCopied = copiedId === method.id;

                return (
                  <div
                    key={method.id}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isSelected}
                    onClick={() => onSelectWallet(method.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectWallet(method.id);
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
                          void handleCopyAccount(method.account_number, method.id, method.name);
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
          ) : (
            <p className="text-xs text-muted-foreground">
              لا توجد حسابات مفعلة حالياً؛ يمكنك اختيار الدفع لاحقاً والتنسيق عبر الواتساب.
            </p>
          )}

          {/* حقل رفع صورة إشعار التحويل (اختياري) */}
          <div className="space-y-1.5 rounded-xl border border-border bg-background/75 p-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-foreground">{receiptLabel}</label>
              {receiptFile && (
                <button
                  type="button"
                  onClick={onReceiptClear}
                  className="text-[11px] font-semibold text-destructive hover:underline cursor-pointer"
                >
                  حذف الإيصال
                </button>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground">{receiptHint}</p>

            <input
              ref={receiptInputRef}
              type="file"
              accept={acceptTypes}
              aria-label={receiptAriaLabel}
              className="hidden"
              onChange={(e: ChangeEvent<HTMLInputElement>) => {
                const f = e.target.files?.[0];
                if (f) onReceiptSelect(f);
                e.target.value = "";
              }}
            />

            {!receiptFile ? (
              <button
                type="button"
                onClick={() => receiptInputRef.current?.click()}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-card px-3 py-2 text-xs font-semibold text-muted-foreground transition hover:border-[#C9A24A] hover:text-foreground cursor-pointer"
              >
                <Upload className="h-4 w-4 text-[#C9A24A]" />
                <span>{receiptButtonText}</span>
              </button>
            ) : (
              <div className="flex items-center gap-2 rounded-xl border border-[#C9A24A]/40 bg-[#C9A24A]/10 p-2 text-xs">
                {receiptPreviewUrl ? (
                  <img
                    src={receiptPreviewUrl}
                    alt="إشعار التحويل"
                    className="h-8 w-8 rounded-lg object-cover"
                  />
                ) : (
                  <FileText className="h-5 w-5 text-[#C9A24A]" />
                )}
                <span className="flex-1 truncate text-[11px] font-semibold text-foreground">
                  {receiptFile.name}
                </span>
                <button
                  type="button"
                  onClick={onReceiptClear}
                  aria-label="إزالة إشعار التحويل"
                  className="p-1 text-muted-foreground hover:text-destructive cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

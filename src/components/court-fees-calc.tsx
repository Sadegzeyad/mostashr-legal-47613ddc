import { useEffect, useState, type FormEvent } from "react";
import { Calculator, RotateCcw } from "lucide-react";
import { computeCourtFees2025, type CourtFeeResult } from "@/lib/court-fees-2025";
import { CalculatorHeaderCard } from "@/components/calculator-shell";

const inputClass =
  "min-h-[44px] w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-base font-medium tabular-nums text-foreground outline-hidden transition-colors duration-150 placeholder:text-muted-foreground/70 focus:border-secondary focus-visible:ring-2 focus-visible:ring-secondary/30";

const ARABIC_DIGITS: Record<string, string> = {
  "٠": "0",
  "١": "1",
  "٢": "2",
  "٣": "3",
  "٤": "4",
  "٥": "5",
  "٦": "6",
  "٧": "7",
  "٨": "8",
  "٩": "9",
  "۰": "0",
  "۱": "1",
  "۲": "2",
  "۳": "3",
  "۴": "4",
  "۵": "5",
  "۶": "6",
  "۷": "7",
  "۸": "8",
  "۹": "9",
};

function extractDigits(raw: string): string {
  const normalized = raw.replace(/[٠-٩۰-۹]/g, (d) => ARABIC_DIGITS[d] ?? d);
  return normalized.replace(/[^\d]/g, "");
}

function formatNumberInput(raw: string): string {
  const digits = extractDigits(raw);
  if (!digits) return "";
  const cleaned = digits.replace(/^0+(?=\d)/, "");
  return Number(cleaned).toLocaleString("en-US");
}

function parseAmount(raw: string): number {
  const digits = extractDigits(raw);
  if (!digits) return 0;
  return Number(digits);
}

function formatYer(value: number): string {
  return `${value.toLocaleString("ar-YE")} ريال`;
}

export function CourtFeesCalc({
  initialInputs,
}: {
  initialInputs?: Record<string, unknown> | null;
} = {}) {
  const [amountInput, setAmountInput] = useState("");
  const [result, setResult] = useState<CourtFeeResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!initialInputs) return;
    if (initialInputs.amount != null) {
      setAmountInput(formatNumberInput(String(initialInputs.amount)));
      setResult(null);
      setError(null);
    }
  }, [initialInputs]);

  const handleAmountChange = (raw: string) => {
    setAmountInput(formatNumberInput(raw));
    if (error) setError(null);
    if (result) setResult(null);
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const numericValue = parseAmount(amountInput);
    if (!Number.isFinite(numericValue) || numericValue <= 0) {
      setResult(null);
      setError("يرجى إدخال قيمة دعوى صحيحة أكبر من الصفر بالريال اليمني.");
      return;
    }
    setError(null);
    setResult(computeCourtFees2025(numericValue));
  };

  const handleReset = () => {
    setAmountInput("");
    setResult(null);
    setError(null);
  };

  return (
    <div className="space-y-4">
      <CalculatorHeaderCard
        title="حاسبة الرسوم القضائية"
        subtitle="احتساب الرسم القضائي المستحق بالريال اليمني وفق قرار رئيس مجلس القضاء الأعلى رقم (41) لسنة 2025م"
      />

      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5"
      >
        <label className="block space-y-2">
          <span className="block text-sm font-bold text-foreground">
            قيمة الدعوى (بالريال اليمني)
          </span>
          <input
            type="text"
            inputMode="numeric"
            dir="ltr"
            className={`${inputClass} text-right`}
            value={amountInput}
            onChange={(e) => handleAmountChange(e.target.value)}
            placeholder="مثال: 5,000,000"
            aria-label="قيمة الدعوى (بالريال اليمني)"
            aria-invalid={Boolean(error)}
          />
        </label>

        {error && (
          <p role="alert" className="text-xs font-medium text-destructive">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="submit"
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground transition-opacity duration-150 hover:opacity-95 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-secondary sm:flex-none"
          >
            <Calculator className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>احتساب الرسم القضائي</span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-semibold text-foreground transition-colors duration-150 hover:bg-muted/60 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-secondary"
          >
            <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>إعادة ضبط</span>
          </button>
        </div>
      </form>

      {result && (
        <section
          aria-live="polite"
          aria-label="نتيجة احتساب الرسم القضائي"
          className="overflow-hidden rounded-2xl border border-border bg-card"
        >
          <div className="bg-primary px-5 py-5 text-center text-primary-foreground">
            <p className="text-xs font-bold text-secondary">إجمالي الرسم القضائي المستحق</p>
            <p className="mt-1.5 text-3xl font-extrabold tracking-tight tabular-nums">
              {formatYer(result.total)}
            </p>
            {result.minimumApplied && (
              <p className="mt-1 text-xs text-primary-foreground/80">
                شامل تطبيق الحد الأدنى الإلزامي للرسم (20,000 ريال)
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 divide-y divide-border sm:grid-cols-2 sm:divide-x sm:divide-x-reverse sm:divide-y-0">
            <div className="px-5 py-4 text-right">
              <p className="text-xs font-medium text-muted-foreground">سداد 80% عند قيد الدعوى</p>
              <p className="mt-1 text-xl font-extrabold tabular-nums text-foreground">
                {formatYer(result.atFiling)}
              </p>
            </div>
            <div className="px-5 py-4 text-right">
              <p className="text-xs font-medium text-muted-foreground">
                سداد 20% المتبقية عند صدور الحكم
              </p>
              <p className="mt-1 text-xl font-extrabold tabular-nums text-foreground">
                {formatYer(result.atJudgment)}
              </p>
            </div>
          </div>

          <div className="border-t border-border bg-muted/30 px-5 py-3.5 text-xs leading-relaxed text-muted-foreground">
            تنبيه قانوني: يُحتسب الرسم استناداً إلى قرار رئيس مجلس القضاء الأعلى رقم (41) لسنة 2025م
            بشأن الرسوم القضائية (بحد أدنى 20,000 ريال)، مع سداد 80% عند قيد الدعوى و20% عند صدور
            الحكم.
          </div>
        </section>
      )}
    </div>
  );
}

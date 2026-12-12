import { useEffect, useState, type FormEvent } from "react";
import { CalendarClock, RotateCcw } from "lucide-react";
import {
  YEMENI_APPEAL_TYPES,
  computeYemeniAppealDeadline,
  formatArabicGregorianDate,
  type YemeniAppealDeadlineResult,
  type YemeniAppealTypeId,
} from "@/lib/appeal-deadlines-yemen";
import { CalculatorHeaderCard } from "@/components/calculator-shell";

const fieldClass =
  "min-h-[44px] w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-base font-medium text-foreground outline-hidden transition-colors duration-150 focus:border-secondary focus-visible:ring-2 focus-visible:ring-secondary/30";

function formatRemainingText(result: YemeniAppealDeadlineResult): string {
  if (result.status === "last_day") {
    return "اليوم هو آخر موعد لتقديم الطعن";
  }
  if (result.status === "active") {
    return result.remainingDays === 1
      ? "متبقٍ يوم واحد فقط"
      : `متبقٍ ${result.remainingDays.toLocaleString("ar-YE")} يوماً`;
  }
  const overdue = Math.abs(result.remainingDays);
  return overdue === 1
    ? "انتهى الميعاد قبل يوم واحد"
    : `انتهى الميعاد قبل ${overdue.toLocaleString("ar-YE")} يوماً`;
}

export function AppealDeadlinesCalc({
  initialInputs,
}: {
  initialInputs?: Record<string, unknown> | null;
} = {}) {
  const [appealTypeId, setAppealTypeId] = useState<YemeniAppealTypeId>("civil_appeal");
  const [startDate, setStartDate] = useState("");
  const [result, setResult] = useState<YemeniAppealDeadlineResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!initialInputs) return;
    const rawType = initialInputs.appealType ?? initialInputs.type;
    if (typeof rawType === "string" && YEMENI_APPEAL_TYPES.some((t) => t.id === rawType)) {
      setAppealTypeId(rawType as YemeniAppealTypeId);
    }
    const rawDate = initialInputs.startDate ?? initialInputs.date;
    if (typeof rawDate === "string" && rawDate.trim()) {
      setStartDate(rawDate.trim());
    }
    setResult(null);
    setError(null);
  }, [initialInputs]);

  const selectedType =
    YEMENI_APPEAL_TYPES.find((t) => t.id === appealTypeId) ?? YEMENI_APPEAL_TYPES[0]!;

  const handleTypeChange = (nextType: YemeniAppealTypeId) => {
    setAppealTypeId(nextType);
    if (result) setResult(null);
    if (error) setError(null);
  };

  const handleDateChange = (nextDate: string) => {
    setStartDate(nextDate);
    if (result) setResult(null);
    if (error) setError(null);
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!startDate.trim()) {
      setResult(null);
      setError("يرجى اختيار تاريخ بدء الميعاد أولاً.");
      return;
    }
    const computed = computeYemeniAppealDeadline(startDate, appealTypeId);
    if (!computed) {
      setResult(null);
      setError("التاريخ المدخل غير صالح؛ يرجى اختيار تاريخ صحيح.");
      return;
    }
    setError(null);
    setResult(computed);
  };

  const handleReset = () => {
    setAppealTypeId("civil_appeal");
    setStartDate("");
    setResult(null);
    setError(null);
  };

  return (
    <div className="space-y-4">
      <CalculatorHeaderCard
        title="حاسبة مواعيد الطعن"
        subtitle="احتساب آخر موعد نظامي للطعن وفق قانون المرافعات اليمني وقانون الإجراءات الجزائية"
      />

      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5"
      >
        <label className="block space-y-2">
          <span className="block text-sm font-bold text-foreground">نوع الطعن</span>
          <select
            className={fieldClass}
            value={appealTypeId}
            onChange={(e) => handleTypeChange(e.target.value as YemeniAppealTypeId)}
            aria-label="نوع الطعن"
          >
            {YEMENI_APPEAL_TYPES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label} — {item.days} يوماً
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-2">
          <span className="block text-sm font-bold text-foreground">
            {selectedType.startDateLabel}
          </span>
          <input
            type="date"
            dir="ltr"
            className={`${fieldClass} text-right tabular-nums`}
            value={startDate}
            onChange={(e) => handleDateChange(e.target.value)}
            aria-label={selectedType.startDateLabel}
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
            <CalendarClock className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>احتساب آخر موعد للطعن</span>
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
          aria-label="نتيجة احتساب موعد الطعن"
          className="overflow-hidden rounded-2xl border border-border bg-card"
        >
          <div className="bg-primary px-5 py-5 text-center text-primary-foreground">
            <p className="text-xs font-bold text-secondary">آخر موعد لتقديم الطعن</p>
            <p className="mt-1.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
              {formatArabicGregorianDate(result.finalDeadlineIso)}
            </p>
            <p className="mt-1 text-xs font-medium tabular-nums text-primary-foreground/80">
              {result.finalDeadlineIso}
            </p>
            {result.extendedForWeekend && result.originalWeekendDayName && (
              <p className="mt-2 text-xs text-secondary">
                تم التمديد تلقائياً إلى يوم الأحد لمصادفة نهاية الميعاد العطلة الأسبوعية (
                {result.originalWeekendDayName})
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 divide-y divide-border sm:grid-cols-2 sm:divide-x sm:divide-x-reverse sm:divide-y-0">
            <div className="px-5 py-4 text-right">
              <p className="text-xs font-medium text-muted-foreground">مدة الميعاد القانوني</p>
              <p className="mt-1 text-xl font-extrabold tabular-nums text-foreground">
                {result.appealType.days.toLocaleString("ar-YE")} يوماً
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                يبدأ السريان من اليوم التالي ({result.effectiveStartIso})
              </p>
            </div>
            <div className="px-5 py-4 text-right">
              <p className="text-xs font-medium text-muted-foreground">حالة الميعاد</p>
              <p
                className={`mt-1 text-lg font-extrabold tabular-nums ${
                  result.status === "expired"
                    ? "text-destructive"
                    : result.status === "last_day"
                      ? "text-secondary"
                      : "text-foreground"
                }`}
              >
                {formatRemainingText(result)}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">{result.appealType.label}</p>
            </div>
          </div>

          <div className="border-t border-border bg-muted/30 px-5 py-3.5 text-xs leading-relaxed text-muted-foreground">
            تنبيه قانوني: السند ({result.appealType.legalBasis}). لا يُحسب يوم البدء ضمن المدة، وتمتد
            نهاية الميعاد لأول يوم عمل إذا صادفت عطلة رسمية (الجمعة أو السبت أو الأعياد الرسمية
            والعطلة القضائية).
          </div>
        </section>
      )}
    </div>
  );
}

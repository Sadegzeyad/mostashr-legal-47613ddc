import { useEffect, useRef, useState } from "react";
import { Check, Copy, MessageCircle, Printer, RotateCcw } from "lucide-react";
import { computeDiya, INJURIES, type Victim } from "@/lib/diya";
import { copyTextSafely, scrollToElement } from "@/lib/form-feedback";
import {
  CalculatorDisclaimerBox,
  CalculatorHeaderCard,
  CalculatorLegalRefBox,
  CalculatorBreakdownTable,
  type BreakdownRow,
} from "@/components/calculator-shell";
import { InlineConfirmBox, InlineFeedbackBanner } from "@/components/ui/action-feedback";

const box =
  "min-h-[44px] w-full rounded-xl border border-border bg-background px-3 py-2 text-base outline-none transition focus:border-secondary";
const fmt = (v: number) => v.toLocaleString("ar-YE") + " ريال";

const VICTIM_LABELS: Record<Victim, string> = {
  male: "ذكر",
  female: "أنثى",
  fetus: "جنين (الغرة)",
};

export function DiyaCalc({
  initialInputs,
}: {
  initialInputs?: Record<string, unknown> | null;
} = {}) {
  const [crime, setCrime] = useState<"intentional" | "accidental">("intentional");
  const [victim, setVictim] = useState<Victim>("male");
  const [injury, setInjury] = useState("full_diya");
  const [r, setR] = useState<ReturnType<typeof computeDiya> | null>(null);
  const [confirmWa, setConfirmWa] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<"copied" | "error" | null>(null);
  const resultRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!initialInputs || typeof initialInputs !== "object") return;
    const nextCrime: "intentional" | "accidental" =
      initialInputs.crime === "accidental" ? "accidental" : "intentional";
    const nextVictim: Victim =
      initialInputs.victim === "female" || initialInputs.victim === "fetus"
        ? initialInputs.victim
        : "male";
    const nextInjury =
      typeof initialInputs.injury === "string" && INJURIES.some(([k]) => k === initialInputs.injury)
        ? initialInputs.injury
        : "full_diya";
    setCrime(nextCrime);
    setVictim(nextVictim);
    setInjury(nextInjury);
    setR(computeDiya(nextCrime, nextVictim, nextInjury));
  }, [initialInputs]);

  const run = () => {
    const out = computeDiya(crime, victim, injury);
    setR(out);
    setConfirmWa(false);
    setCopyFeedback(null);
    requestAnimationFrame(() => scrollToElement(resultRef.current, "start"));
  };

  const reset = () => {
    setR(null);
    setCrime("intentional");
    setVictim("male");
    setInjury("full_diya");
    setConfirmWa(false);
    setCopyFeedback(null);
  };

  const selectedInjury = INJURIES.find(([v]) => v === injury) ?? INJURIES[0];

  const breakdownRows: BreakdownRow[] = r
    ? [
        {
          item: `الدية الكاملة الأساسية (${crime === "intentional" ? "عمد / شبه عمد" : "خطأ"})`,
          basis: "القانون رقم 32 لسنة 2006م",
          value: fmt(r.base),
        },
        {
          item: `نوع الإصابة / الأرش (${victim === "fetus" ? "غرة الجنين" : selectedInjury[1]})`,
          basis:
            victim === "fetus"
              ? "المادة 239 عقوبات (عُشر الدية)"
              : `نسبة الأرش الأصلية ${(selectedInjury[2] * 100).toFixed(2)}%`,
          value: victim === "fetus" ? "10.00%" : `${(selectedInjury[2] * 100).toFixed(2)}%`,
        },
        {
          item: `معامل صفة المجني عليه (${VICTIM_LABELS[victim]})`,
          basis:
            victim === "female"
              ? "المادة 40 عقوبات: تساوي الذكر حتى الثلث وما زاد يُنصّف"
              : victim === "fetus"
                ? "غرة الجنين المقررة شرعاً"
                : "النسبة الكاملة للذكر",
          value: `${(r.ratio * 100).toFixed(2)}%`,
        },
        {
          item: "المستحق التقديري النهائي",
          basis: "الدية الكاملة × النسبة المقررة",
          value: fmt(r.amount),
          highlight: true,
        },
      ]
    : [];

  const summaryText = () =>
    r
      ? [
          "حاسبة الدية والأروش (نتيجة تقديرية)",
          `نوع الجناية: ${crime === "intentional" ? "عمد / شبه عمد" : "خطأ"}`,
          `المجني عليه: ${VICTIM_LABELS[victim]}`,
          `الإصابة: ${victim === "fetus" ? "غرة الجنين" : selectedInjury[1]}`,
          `الدية الكاملة: ${fmt(r.base)}`,
          `النسبة المقررة: ${(r.ratio * 100).toFixed(2)}%`,
          `المستحق التقديري: ${fmt(r.amount)}`,
        ].join("\n")
      : "";

  const handleCopy = async () => {
    const ok = await copyTextSafely(summaryText());
    setCopyFeedback(ok ? "copied" : "error");
  };

  return (
    <div className="space-y-4">
      <CalculatorHeaderCard
        title="حاسبة الدية والأروش"
        subtitle="حساب الديات الشرعية وأروش الجراح وفق قانون الجرائم والعقوبات اليمني وتعديلاته."
        kicker="المواد 40، 41، 42، 239 عقوبات"
      />

      <div className="space-y-3.5 rounded-2xl border border-border bg-card p-4 shadow-sm">
        <label className="block space-y-1">
          <span className="text-sm font-bold text-primary dark:text-secondary">نوع الجناية</span>
          <select
            className={box}
            value={crime}
            onChange={(e) => {
              setCrime(e.target.value as typeof crime);
              setR(null);
            }}
          >
            <option value="intentional">عمد / شبه عمد (5,500,000 ريال)</option>
            <option value="accidental">خطأ (1,600,000 ريال)</option>
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-sm font-bold text-primary dark:text-secondary">المجني عليه</span>
          <select
            className={box}
            value={victim}
            onChange={(e) => {
              setVictim(e.target.value as Victim);
              setR(null);
            }}
          >
            <option value="male">ذكر</option>
            <option value="female">أنثى</option>
            <option value="fetus">جنين (الغرة)</option>
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-sm font-bold text-primary dark:text-secondary">
            نوع الإصابة / الأرش
          </span>
          <select
            className={`${box} disabled:cursor-not-allowed disabled:opacity-60`}
            value={injury}
            onChange={(e) => {
              setInjury(e.target.value);
              setR(null);
            }}
            disabled={victim === "fetus"}
          >
            {INJURIES.map(([v, l, p]) => (
              <option key={v} value={v}>
                {l} ({(p * 100).toFixed(2)}%)
              </option>
            ))}
          </select>
          {victim === "fetus" && (
            <span className="block text-xs text-muted-foreground">
              تُحسب للجنين «الغرة» بنسبة ثابتة (عُشر الدية) بغض النظر عن قائمة الإصابات.
            </span>
          )}
        </label>

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={run}
            className="min-h-[48px] rounded-xl bg-secondary px-4 font-bold text-primary-foreground shadow-xs transition hover:opacity-95"
          >
            احسب
          </button>
          <button
            type="button"
            onClick={reset}
            className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-4 font-bold text-foreground transition hover:bg-muted"
          >
            <RotateCcw className="h-4 w-4" />
            <span>إعادة تعيين</span>
          </button>
        </div>
      </div>

      {r && (
        <div
          ref={resultRef}
          className="space-y-4 rounded-2xl border-2 border-secondary/40 bg-card p-4 shadow-sm"
        >
          <div className="rounded-2xl bg-primary p-4 text-center text-primary-foreground">
            <p className="text-xs font-bold text-secondary">المبلغ المستحق التقديري</p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums">{fmt(r.amount)}</p>
            <p className="mt-1 text-xs opacity-85 tabular-nums">
              الدية الكاملة: {fmt(r.base)} · النسبة المقررة: {(r.ratio * 100).toFixed(2)}%
            </p>
          </div>

          <CalculatorBreakdownTable rows={breakdownRows} />

          {copyFeedback === "copied" && (
            <InlineFeedbackBanner
              tone="success"
              message="تم نسخ ملخص حسبة الدية والأرش إلى الحافظة."
              onDismiss={() => setCopyFeedback(null)}
            />
          )}

          {confirmWa && (
            <InlineConfirmBox
              title="تأكيد التواصل مع المحامي"
              message="سيُفتح تطبيق واتساب لإرسال ملخص حسبة الدية والأرش إلى المحامي لمراجعتها وتأكيد التكييف القانوني."
              confirmLabel="إرسال عبر واتساب"
              onConfirm={() => {
                setConfirmWa(false);
                window.open(
                  "https://wa.me/967770313875?text=" + encodeURIComponent(summaryText()),
                  "_blank",
                  "noopener,noreferrer",
                );
              }}
              onCancel={() => setConfirmWa(false)}
            />
          )}

          <div className="grid grid-cols-1 gap-2 text-xs font-bold sm:grid-cols-3 print:hidden">
            <button
              type="button"
              onClick={() => setConfirmWa(true)}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-primary px-3 text-primary-foreground transition hover:opacity-95"
            >
              <MessageCircle className="h-4 w-4" />
              <span>إرسال للمحامي</span>
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3 text-foreground transition hover:bg-muted"
            >
              {copyFeedback === "copied" ? (
                <Check className="h-4 w-4 text-emerald-600" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              <span>{copyFeedback === "copied" ? "تم النسخ" : "نسخ الملخص"}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-secondary/60 bg-background px-3 text-secondary transition hover:bg-secondary/10"
            >
              <Printer className="h-4 w-4" />
              <span>طباعة / حفظ PDF</span>
            </button>
          </div>
        </div>
      )}

      <CalculatorLegalRefBox>
        المادة 40 (معدلة بالقانون 32 لسنة 2006م) والمواد 41 و42 و239 من قانون الجرائم والعقوبات. دية
        المرأة في النفس نصف دية الرجل، وأرشها يساوي أرش الرجل حتى ثلث الدية وما زاد يُنصّف. النتيجة
        استرشادية ولا تغني عن تقدير المحكمة أو الطبيب الشرعي.
      </CalculatorLegalRefBox>

      <CalculatorDisclaimerBox />
    </div>
  );
}

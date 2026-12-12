import { useEffect, useRef, useState } from "react";
import { Calendar, Check, Copy, MessageCircle, Printer, RotateCcw } from "lucide-react";
import { computeEB, type EBInput, type EBResult } from "@/lib/employee-benefits";
import { copyTextSafely, scrollToElement, scrollToFirstError } from "@/lib/form-feedback";
import {
  CalculatorBreakdownTable,
  CalculatorDisclaimerBox,
  CalculatorHeaderCard,
  CalculatorLegalRefBox,
  type BreakdownRow,
} from "@/components/calculator-shell";
import {
  FIELD_ERROR_RING,
  FieldErrorText,
  InlineConfirmBox,
  InlineFeedbackBanner,
} from "@/components/ui/action-feedback";

const init = {
  start: "",
  end: "",
  contract: "unspecified",
  reason: "dismissal",
  wage: "",
  freq: "monthly",
  insured: "no",
  notified: "yes",
  leave: "0",
  otDay: "0",
  otNight: "0",
  deductions: "0",
};

const fmt = (v: number) => Math.round(v).toLocaleString("ar-YE") + " ريال";
const box =
  "min-h-[44px] w-full rounded-xl border border-border bg-background px-3 py-2 text-base outline-none transition focus:border-secondary";

const F = ({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) => (
  <label className="block space-y-1">
    <span className="text-xs font-bold text-primary dark:text-secondary sm:text-sm">{label}</span>
    {children}
    <FieldErrorText message={error} />
  </label>
);

const H = ({ t }: { t: string }) => (
  <h3 className="border-b border-secondary/30 pb-1.5 text-sm font-extrabold text-primary dark:text-secondary">
    {t}
  </h3>
);

export function EmployeeBenefitsCalc({
  initialInputs,
}: {
  initialInputs?: Record<string, unknown> | null;
} = {}) {
  const [f, setF] = useState(init);
  const [r, setR] = useState<EBResult | null>(null);
  const [fieldErrs, setFieldErrs] = useState<Record<string, string>>({});
  const [confirmWa, setConfirmWa] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<"copied" | "error" | null>(null);
  const [focusedDates, setFocusedDates] = useState<Record<string, boolean>>({});

  const fieldRefs = useRef<Record<string, HTMLElement | null>>({});
  const dateInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const resultRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!initialInputs || typeof initialInputs !== "object") return;
    const next = { ...init };
    let changed = false;
    for (const k of Object.keys(init) as Array<keyof typeof init>) {
      const val = initialInputs[k];
      if (val !== undefined && val !== null) {
        next[k] = String(val);
        changed = true;
      }
    }
    if (changed) {
      setF(next);
      setFieldErrs({});
    }
  }, [initialInputs]);

  const set =
    (k: keyof typeof init) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      setF({ ...f, [k]: e.target.value });
      if (fieldErrs[k]) setFieldErrs({ ...fieldErrs, [k]: "" });
      setConfirmWa(false);
      setCopyFeedback(null);
    };

  const n = (v: string) => Math.max(0, Number(v) || 0);

  const calc = () => {
    setConfirmWa(false);
    setCopyFeedback(null);

    const nextErrs: Record<string, string> = {};
    if (!f.start) nextErrs.start = "أدخل تاريخ بدء العمل.";
    if (!f.end) nextErrs.end = "أدخل تاريخ انتهاء العلاقة.";
    if (f.start && f.end && new Date(f.end) <= new Date(f.start)) {
      nextErrs.end = "تاريخ انتهاء العلاقة يجب أن يكون بعد تاريخ البدء.";
    }
    const wageNum = Number(f.wage);
    if (!f.wage.trim() || Number.isNaN(wageNum) || wageNum <= 0) {
      nextErrs.wage = "أدخل الأجر الشهري الأخير برقم موجب صحيح.";
    }

    if (Object.keys(nextErrs).length > 0) {
      setFieldErrs(nextErrs);
      setR(null);
      scrollToFirstError(["start", "end", "wage"], fieldRefs.current);
      return;
    }

    setFieldErrs({});
    const out = computeEB({
      start: f.start,
      end: f.end,
      reason: f.reason,
      wage: wageNum,
      freq: f.freq as EBInput["freq"],
      insured: f.insured === "yes",
      notified: f.notified === "yes",
      leave: n(f.leave),
      otDay: n(f.otDay),
      otNight: n(f.otNight),
      deductions: n(f.deductions),
    });
    setR(out);
    if (out.ok) {
      requestAnimationFrame(() => scrollToElement(resultRef.current, "start"));
    }
  };

  const reset = () => {
    setF(init);
    setR(null);
    setFieldErrs({});
    setConfirmWa(false);
    setCopyFeedback(null);
  };

  const S = (k: keyof typeof init, opts: [string, string][]) => (
    <select className={box} value={f[k]} onChange={set(k)}>
      {opts.map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </select>
  );

  const I = (k: keyof typeof init, type = "number", placeholder?: string) => (
    <input
      ref={(el) => {
        fieldRefs.current[k] = el;
      }}
      className={`${box} tabular-nums ${fieldErrs[k] ? FIELD_ERROR_RING : ""}`}
      type={type}
      min={0}
      placeholder={placeholder}
      aria-invalid={!!fieldErrs[k]}
      inputMode={type === "number" ? "decimal" : undefined}
      value={f[k]}
      onChange={set(k)}
    />
  );

  const D = (k: "start" | "end", placeholder: string) => {
    const isFocused = focusedDates[k] || Boolean(f[k]);
    return (
      <div className="relative">
        <input
          ref={(el) => {
            fieldRefs.current[k] = el;
            dateInputRefs.current[k] = el;
          }}
          type={isFocused ? "date" : "text"}
          placeholder={placeholder}
          aria-invalid={!!fieldErrs[k]}
          value={f[k]}
          onFocus={() => setFocusedDates((prev) => ({ ...prev, [k]: true }))}
          onBlur={(e) => {
            if (!e.target.value) setFocusedDates((prev) => ({ ...prev, [k]: false }));
          }}
          onClick={() => {
            try {
              dateInputRefs.current[k]?.showPicker?.();
            } catch {
              // ignore
            }
          }}
          onChange={set(k)}
          className={`${box} pl-10 pr-3 tabular-nums cursor-pointer ${
            fieldErrs[k] ? FIELD_ERROR_RING : ""
          }`}
        />
        <button
          type="button"
          onClick={() => {
            dateInputRefs.current[k]?.focus();
            try {
              dateInputRefs.current[k]?.showPicker?.();
            } catch {
              // ignore
            }
          }}
          aria-label="فتح التقويم"
          className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary hover:text-primary transition-colors cursor-pointer p-1"
          tabIndex={-1}
        >
          <Calendar className="h-4 w-4" />
        </button>
      </div>
    );
  };

  const breakdownRows: BreakdownRow[] =
    r && r.ok
      ? [
          ...r.items.map((it) => ({
            item: it.label,
            basis: it.note ?? "وفق أحكام قانون العمل اليمني",
            value:
              it.note && it.value === 0
                ? it.note
                : it.value < 0
                  ? `- ${fmt(-it.value)}`
                  : fmt(it.value),
            isDanger: it.value < 0,
          })),
          {
            item: "الإجمالي قبل الخصم",
            basis: "مجموع المستحقات الأولية",
            value: fmt(r.gross),
          },
          {
            item: "صافي المستحقات التقديرية",
            basis: `عن مدة خدمة ${r.years.toFixed(2)} سنة (${r.days} يوم)`,
            value: fmt(r.net),
            highlight: true,
          },
        ]
      : [];

  const summaryText = () =>
    r && r.ok
      ? [
          "حاسبة مستحقات نهاية الخدمة (تقديرية)",
          `مدة الخدمة: ${r.years.toFixed(2)} سنة (${r.days} يوماً)`,
          ...r.items.map(
            (it) =>
              `${it.label}: ${it.note && it.value === 0 ? it.note : it.value < 0 ? `- ${fmt(-it.value)}` : fmt(it.value)}`,
          ),
          `صافي المستحقات: ${fmt(r.net)}`,
        ].join("\n")
      : "";

  const handleCopy = async () => {
    const ok = await copyTextSafely(summaryText());
    setCopyFeedback(ok ? "copied" : "error");
  };

  return (
    <div className="space-y-4">
      <CalculatorHeaderCard
        title="حاسبة مستحقات نهاية الخدمة والعامل"
        subtitle="حساب المكافأة، بدل الإشعار، رصيد الإجازات، وساعات العمل الإضافي وفق قانون العمل اليمني رقم (5) لسنة 1995م."
        kicker="قانون العمل رقم 5 لسنة 1995م"
      />

      <div className="space-y-4 rounded-2xl border border-border bg-card p-4 shadow-sm">
        <div className="space-y-3">
          <H t="١. فترة العمل والعقد" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <F label="تاريخ بدء العمل" error={fieldErrs.start}>
              {D("start", "مثال: 2020/01/01")}
            </F>
            <F label="تاريخ انتهاء العلاقة" error={fieldErrs.end}>
              {D("end", "مثال: 2026/01/01")}
            </F>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <F label="نوع العقد">
              {S("contract", [
                ["unspecified", "غير محدد المدة"],
                ["specified", "محدد المدة"],
              ])}
            </F>
            <F label="سبب انتهاء العلاقة">
              {S("reason", [
                ["resignation", "استقالة"],
                ["dismissal", "فصل من صاحب العمل"],
                ["expiry", "انتهاء مدة العقد"],
                ["death", "وفاة أو عجز"],
                ["arbitrary", "فصل تعسفي"],
                ["other", "أخرى"],
              ])}
            </F>
          </div>
        </div>

        <div className="space-y-3">
          <H t="٢. الأجر والتأمينات" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <F label="الأجر الشهري الأخير (أساسي + بدلات ثابتة)" error={fieldErrs.wage}>
              {I("wage", "number", "مثال: 180000")}
            </F>
            <F label="دورية الدفع">
              {S("freq", [
                ["monthly", "شهري"],
                ["biweekly", "نصف شهري"],
                ["weekly", "أسبوعي / يومي / بالقطعة"],
              ])}
            </F>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <F label="مشمول بالتأمينات؟">
              {S("insured", [
                ["no", "لا"],
                ["yes", "نعم"],
              ])}
            </F>
            <F label="تم الإشعار؟">
              {S("notified", [
                ["yes", "نعم"],
                ["no", "لا"],
              ])}
            </F>
          </div>
        </div>

        <div className="space-y-3">
          <H t="٣. الإجازات والإضافي والخصومات" />
          <div className="grid grid-cols-2 gap-3">
            <F label="رصيد الإجازات (يوم)">{I("leave")}</F>
            <F label="الخصومات (اختياري)">{I("deductions")}</F>
            <F label="إضافي نهاري (ساعة)">{I("otDay")}</F>
            <F label="إضافي ليلي/عطل (ساعة)">{I("otNight")}</F>
          </div>
        </div>

        {Object.keys(fieldErrs).length > 0 && (
          <InlineFeedbackBanner
            tone="error"
            title="حقول مطلوبة"
            message="يرجى إكمال الحقول المحددة باللون الأحمر قبل الحساب."
          />
        )}

        {r && !r.ok && (
          <InlineFeedbackBanner tone="error" title="تعذّر إجراء الحساب" message={r.error} />
        )}

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={calc}
            className="min-h-[48px] rounded-xl bg-secondary px-4 font-bold text-secondary-foreground shadow-xs transition hover:opacity-95"
          >
            احسب المستحقات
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

      {r?.ok && (
        <div
          ref={resultRef}
          className="space-y-4 rounded-2xl border-2 border-secondary/40 bg-card p-4 shadow-sm"
        >
          <div className="rounded-2xl bg-primary p-4 text-center text-primary-foreground">
            <p className="text-xs font-bold text-secondary">صافي المستحقات التقديرية</p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums">{fmt(r.net)}</p>
            <p className="mt-1 text-xs opacity-85 tabular-nums">
              مدة الخدمة: {r.years.toFixed(2)} سنة ({r.days} يوماً)
            </p>
          </div>

          {r.warnings.map((w) => (
            <InlineFeedbackBanner key={w} tone="warning" title="ملاحظة قانونية" message={w} />
          ))}

          <CalculatorBreakdownTable
            title="جدول تفاصيل حساب مستحقات العامل"
            headers={["البند المستحق", "الأساس / الملاحظة", "المبلغ"]}
            rows={breakdownRows}
          />

          {copyFeedback === "copied" && (
            <InlineFeedbackBanner
              tone="success"
              message="تم نسخ ملخص مستحقات العامل إلى الحافظة."
              onDismiss={() => setCopyFeedback(null)}
            />
          )}

          {confirmWa && (
            <InlineConfirmBox
              title="تأكيد إرسال الحسبة للمحامي"
              message="سيُفتح تطبيق واتساب لإرسال ملخص مستحقات نهاية الخدمة إلى المستشار القانوني لمراجعتها."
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
        هذه النتيجة استرشادية وفقاً لقانون العمل اليمني رقم (5) لسنة 1995 وتعديلاته، ولا تُعد قراراً
        نهائياً. وقد تختلف بحسب تقدير جهة فض النزاع المختصة، ولا تشمل مستحقات التأمينات الاجتماعية.
      </CalculatorLegalRefBox>

      <CalculatorDisclaimerBox />
    </div>
  );
}

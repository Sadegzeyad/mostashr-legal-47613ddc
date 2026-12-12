// صيغ ثابتة ومختبرة؛ الإدارة تعدّل المعاملات فقط ولا تُنفَّذ أي تعابير حرة.
export type Field = {
  key: string;
  label: string;
  type: "number" | "date" | "select";
  unit?: string;
  help?: string;
  options?: { value: string; label: string }[];
};
export type Param = {
  key: string;
  label: string;
  unit?: string;
  value: number | null;
  source?: string;
};
export type Ref = {
  law: string;
  number?: string;
  year?: string;
  article: string;
  text: string;
  source?: string;
  reviewed?: string;
};
export type Test = { inputs: Record<string, string>; expect: number };
export type Config = {
  engine: string;
  kind: "formula" | "estimate" | "info";
  currency?: string;
  rounding?: number;
  fields: Field[];
  params: Param[];
  assumptions: string[];
  disclaimer?: string;
  refs: Ref[];
  tests: Test[];
  effective_date?: string;
  reviewed_at?: string;
  holidays?: string[];
};
export type Line = { label: string; value: string };
export type Result =
  | { ok: true; lines: Line[]; total?: number; totalLabel?: string; steps: string[] }
  | { ok: false; error: string };

export const DISCLAIMER =
  "هذه النتيجة تقديرية وإرشادية، وقد لا تطابق نتيجة حالتك. تعتمد على المعلومات التي أدخلتها وعلى القواعد والمراجع المعروضة. راجع محامياً قبل اتخاذ أي إجراء قانوني.";

const P = (c: Config, k: string = "") => c.params.find((p) => p.key === k)?.value ?? null;
const num = (v?: string) => (v === undefined || v === "" ? NaN : Number(v));
export const round = (v: number, d = 0) => Math.round(v * 10 ** d) / 10 ** d;
export const money = (v: number, c: Config) =>
  round(v, c.rounding ?? 0).toLocaleString("ar-YE") + " " + (c.currency ?? "");
const fmtDate = (d: Date) =>
  d.toLocaleDateString("ar-YE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

export function missingParams(c: Config) {
  return c.params
    .filter((p) => p.value === null || p.value === undefined || Number.isNaN(Number(p.value)))
    .map((p) => p.label);
}

export function validateInputs(c: Config, inp: Record<string, string>) {
  const e: Record<string, string> = {};
  for (const f of c.fields) {
    const v = inp[f.key];
    if (!v) e[f.key] = "هذا الحقل مطلوب";
    else if (f.type === "number" && (Number.isNaN(Number(v)) || Number(v) < 0))
      e[f.key] = "أدخل رقمًا موجبًا صحيحًا";
    else if (f.type === "date" && Number.isNaN(new Date(v).getTime())) e[f.key] = "تاريخ غير صالح";
  }
  return e;
}

export function compute(c: Config, inputs: Record<string, string>): Result {
  const i = inputs as any; // eslint-disable-line @typescript-eslint/no-explicit-any
  const miss = missingParams(c);
  if (miss.length) return { ok: false, error: "لم تُعتمد بعد: " + miss.join("، ") };
  const m = (v: number) => money(v, c);
  switch (c.engine) {
    case "deadline": {
      const key = i.action ?? i.kind;
      const days = P(c, key)!;
      const start = new Date(i.date);
      const end = new Date(start);
      end.setDate(end.getDate() + days);
      const steps = [`المدة ${days} يومًا تقويميًا تبدأ من اليوم التالي لتاريخ البدء.`];
      const iso = (d: Date) => d.toISOString().slice(0, 10);
      const hol = (d: Date) =>
        (c.holidays ?? []).some((h) => h === iso(d) || h === iso(d).slice(5));
      let moved = 0;
      while ((P(c, "skip_friday") === 1 && end.getDay() === 5) || hol(end)) {
        end.setDate(end.getDate() + 1);
        moved++;
      }
      if (moved)
        steps.push(`صادف آخر يوم عطلة (جمعة أو عطلة رسمية) فرُحّل ${moved} يومًا إلى أول يوم عمل.`);
      const lines = [
        { label: "تاريخ البدء", value: fmtDate(start) },
        { label: "آخر موعد تقديري", value: fmtDate(end) },
        { label: "المدة", value: `${days} يوم` },
      ];
      return { ok: true, lines, steps, total: days, totalLabel: "عدد الأيام" };
    }
    case "end_service": {
      const w = num(i.wage),
        y = num(i.years),
        l = num(i.leave);
      const g = w * P(c, "months_per_year")! * y;
      const lp = (w / P(c, "days_in_month")!) * l;
      return {
        ok: true,
        total: g + lp,
        lines: [
          { label: "مكافأة نهاية الخدمة", value: m(g) },
          { label: "بدل الإجازات", value: m(lp) },
        ],
        steps: [
          `${m(w)} × ${P(c, "months_per_year")} × ${y} سنة`,
          `(${m(w)} ÷ ${P(c, "days_in_month")}) × ${l} يوم`,
        ],
      };
    }
    case "range": {
      const inc = num(i.income),
        n = num(i.count);
      const lo = (inc * P(c, "min_pct")! * n) / 100,
        hi = Math.min(inc, (inc * P(c, "max_pct")! * n) / 100);
      return {
        ok: true,
        lines: [{ label: "النطاق الإرشادي", value: `${m(lo)} — ${m(hi)}` }],
        steps: [`الدخل × النسبة × ${n} مستحق، ولا يتجاوز الدخل.`],
        total: lo,
        totalLabel: "الحد الأدنى الإرشادي",
      };
    }
    case "fraction": {
      const t = (P(c, "base")! * P(c, i.type)!) / 100;
      return {
        ok: true,
        total: t,
        lines: [
          { label: "قيمة الدية الكاملة", value: m(P(c, "base")!) },
          { label: "النسبة المطبقة", value: P(c, i.type) + "%" },
        ],
        steps: ["القيمة المعتمدة × نسبة الحالة"],
      };
    }
    case "zakat": {
      const base = num(i.goods) + num(i.cash) + num(i.receivables) - num(i.debts);
      const due = base >= P(c, "nisab")! ? (base * P(c, "rate")!) / 100 : 0;
      return {
        ok: true,
        total: due,
        lines: [
          { label: "الوعاء الزكوي", value: m(base) },
          { label: "النصاب المعتمد", value: m(P(c, "nisab")!) },
          { label: "تاريخ السعر المرجعي", value: String(P(c, "price_date")) },
        ],
        steps: [
          base >= P(c, "nisab")!
            ? `${m(base)} × ${P(c, "rate")}%`
            : "لم يبلغ الوعاء النصاب فلا زكاة.",
        ],
      };
    }
    case "percent": {
      const amount = num(i.amount);
      const rate = P(c, "rate")!;
      const fee = (amount * rate) / 100;
      return {
        ok: true,
        total: fee,
        totalLabel: "الرسم القضائي المستحق",
        lines: [
          { label: "قيمة المطالبة المالية", value: m(amount) },
          { label: "نسبة الرسوم القضائية المعتمدة", value: `${rate}%` },
          { label: "الرسم القضائي المستحق", value: m(fee) },
        ],
        steps: [`${m(amount)} × ${rate}% = ${m(fee)}`],
      };
    }
  }
  return { ok: false, error: "صيغة غير معروفة" };
}

export const DEFAULT_COURT_FEES_CONFIG: Config = {
  engine: "percent",
  kind: "formula",
  currency: "ريال",
  rounding: 0,
  fields: [
    {
      key: "amount",
      label: "قيمة المطالبة المالية",
      type: "number",
      unit: "ريال",
      help: "أدخل إجمالي المبلغ المالي المطالب به في الدعوى القضائية.",
    },
  ],
  params: [
    {
      key: "rate",
      label: "نسبة الرسوم القضائية",
      unit: "%",
      value: 2,
      source: "قانون الرسوم القضائية اليمني",
    },
  ],
  assumptions: [
    "يُحتسب الرسم القضائي بنسبة مئوية من إجمالي قيمة المطالبة المالية المحددة في عريضة الدعوى.",
  ],
  disclaimer: DISCLAIMER,
  refs: [
    {
      law: "قانون الرسوم القضائية اليمني",
      number: "43",
      year: "1991",
      article: "المادة (12)",
      text: "تُستوفى الرسوم القضائية النسبية على الدعاوى معلومة القيمة بنسبة مئوية من قيمة المطالبة المالية.",
    },
  ],
  tests: [{ inputs: { amount: "1000000" }, expect: 20000 }],
};

// شروط النشر: معاملات معتمدة + مرجع كامل + اختبارات ناجحة
export function publishCheck(c: Config): string[] {
  const errs: string[] = [];
  const miss = missingParams(c);
  if (miss.length) errs.push("معاملات ناقصة: " + miss.join("، "));
  if (!c.refs.length || c.refs.some((r) => !r.law || !r.article || !r.text))
    errs.push("السند القانوني ناقص (القانون والمادة والنص إلزامية).");
  if (c.kind !== "info" && !c.tests.length) errs.push("أضف اختبارًا واحدًا على الأقل.");
  c.tests.forEach((t, k) => {
    const r = compute(c, t.inputs);
    if (!r.ok || Math.abs((r.total ?? NaN) - t.expect) > 0.01) errs.push(`فشل الاختبار ${k + 1}`);
  });
  return errs;
}

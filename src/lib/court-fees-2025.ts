// الرسوم القضائية اليمنية — قرار رئيس مجلس القضاء الأعلى رقم (41) لسنة 2025م
// المعدل للقانون رقم (26) لسنة 2013م. الحساب بالريال اليمني فقط.

export const COURT_FEE_BASES = [
  { value: "money_claim", label: "مطالبة مالية" },
  { value: "property", label: "عين" },
  { value: "contracts", label: "عقود" },
  { value: "rent", label: "إيجار" },
  { value: "preemption", label: "شفعة" },
  { value: "mortgage", label: "رهن" },
  { value: "compensation", label: "تعويض" },
] as const;

export type CourtFeeBasis = (typeof COURT_FEE_BASES)[number]["value"];

export const COURT_FEE_MINIMUM = 20_000;

export const COURT_FEE_TIERS = [
  { from: 0, to: 10_000_000, rate: 3, label: "الشريحة الأولى (حتى 10,000,000)" },
  { from: 10_000_000, to: 100_000_000, rate: 2, label: "الشريحة الثانية (10 – 100 مليون)" },
  { from: 100_000_000, to: 200_000_000, rate: 1.5, label: "الشريحة الثالثة (100 – 200 مليون)" },
  { from: 200_000_000, to: Infinity, rate: 1.5, label: "الشريحة الرابعة (ما زاد عن 200 مليون)" },
] as const;

export interface CourtFeeTierResult {
  label: string;
  rate: number;
  taxable: number;
  fee: number;
}

export interface CourtFeeResult {
  amount: number;
  tiers: CourtFeeTierResult[];
  rawTotal: number;
  minimumApplied: boolean;
  total: number;
  atFiling: number;
  atJudgment: number;
  judiciaryFundShare: number;
}

export function computeCourtFees2025(amount: number): CourtFeeResult {
  const value = Number.isFinite(amount) && amount > 0 ? amount : 0;
  const tiers = COURT_FEE_TIERS.map((t) => {
    const taxable = Math.max(0, Math.min(value, t.to) - t.from);
    return { label: t.label, rate: t.rate, taxable, fee: Math.round((taxable * t.rate) / 100) };
  });
  const rawTotal = tiers.reduce((s, t) => s + t.fee, 0);
  const minimumApplied = value > 0 && value <= 10_000_000 && rawTotal < COURT_FEE_MINIMUM;
  const total = minimumApplied ? COURT_FEE_MINIMUM : rawTotal;
  const atFiling = Math.round(total * 0.8);
  return {
    amount: value,
    tiers,
    rawTotal,
    minimumApplied,
    total,
    atFiling,
    atJudgment: total - atFiling,
    judiciaryFundShare: Math.round(total * 0.5),
  };
}

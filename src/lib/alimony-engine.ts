/**
 * محرك حاسبة النفقة الشرعية والتقديرية وفق قانون الأحوال الشخصية اليمني
 * (القانون رقم 20 لسنة 1992م وتعديلاته — المواد 148 إلى 167)
 */

export type FinancialStatus = "wealthy" | "moderate" | "limited";

export interface AlimonyInput {
  monthlyIncome: number;
  monthlyObligations: number;
  financialStatus: FinancialStatus;
  includeWife: boolean;
  includeHousing: boolean;
  includeClothing: boolean;
  childrenCount: number;
  schoolChildrenCount: number;
  relativesCount: number;
}

export interface AlimonyItemBreakdown {
  id: string;
  label: string;
  basis: string;
  minMonthly: number;
  recommendedMonthly: number;
  maxMonthly: number;
}

export interface AlimonyResult {
  netDisposableIncome: number;
  totalBeneficiaries: number;
  minMonthly: number;
  recommendedMonthly: number;
  maxMonthly: number;
  annualRecommended: number;
  incomeSharePct: number;
  cappedByCeiling: boolean;
  ceilingAmount: number;
  statusLabel: string;
  items: AlimonyItemBreakdown[];
  notes: string[];
}

export const FINANCIAL_STATUS_META: Record<
  FinancialStatus,
  { label: string; factor: number; maxCeilingPct: number; description: string }
> = {
  wealthy: {
    label: "ميسور الحال",
    factor: 1.15,
    maxCeilingPct: 0.6,
    description: "دخل مرتفع وقدرة مالية واسعة تتيح نفقة كفاية كاملة مع السكن والكسوة.",
  },
  moderate: {
    label: "متوسط الحال",
    factor: 1.0,
    maxCeilingPct: 0.55,
    description: "دخل منتظم متوسط تُقدّر فيه النفقة بالمعروف دون إجحاف أو تقصير.",
  },
  limited: {
    label: "محدود الدخل / معسر نسبياً",
    factor: 0.78,
    maxCeilingPct: 0.45,
    description: "دخل محدود تُراعى فيه الضروريات الأساسية وفق حال المنفق ويساره.",
  },
};

export const ALIMONY_LEGAL_REFS = [
  {
    article: "المادة (148) و(149)",
    text: "النفقة تشمل الغذاء والكسوة والمسكن والتطبيب والخدمة لمن تخدم أمثالها، وتُقدّر بحسب حال المنفق يسراً وعسراً.",
  },
  {
    article: "المادة (150) و(152)",
    text: "تجب نفقة الزوجة على زوجها بالعقد الصحيح، وتجوز زيادتها أو إنقاصها بتبدل حال المنفق أو تغير الأسعار.",
  },
  {
    article: "المادة (158) و(161)",
    text: "نفقة الولد المعسر الصغير أو الطالب العاجز عن الكسب على أبيه، وكذا نفقة الوالدين المعسرين على الولد الموسر.",
  },
] as const;

const roundToHundred = (value: number) => Math.max(0, Math.round(value / 100) * 100);

export function computeAlimony(raw: AlimonyInput): AlimonyResult {
  const monthlyIncome = Math.max(0, Number(raw.monthlyIncome) || 0);
  const monthlyObligations = Math.max(0, Number(raw.monthlyObligations) || 0);
  const childrenCount = Math.max(0, Math.floor(Number(raw.childrenCount) || 0));
  const schoolChildrenCount = Math.min(
    childrenCount,
    Math.max(0, Math.floor(Number(raw.schoolChildrenCount) || 0)),
  );
  const relativesCount = Math.max(0, Math.floor(Number(raw.relativesCount) || 0));

  const statusMeta = FINANCIAL_STATUS_META[raw.financialStatus] ?? FINANCIAL_STATUS_META.moderate;
  const netDisposableIncome = Math.max(0, monthlyIncome - monthlyObligations);
  const totalBeneficiaries = (raw.includeWife ? 1 : 0) + childrenCount + relativesCount;

  const items: AlimonyItemBreakdown[] = [];
  const notes: string[] = [];

  if (monthlyObligations >= monthlyIncome && monthlyIncome > 0) {
    notes.push(
      "تنبيه: الالتزامات الشهرية المدخلة تعادل أو تتجاوز إجمالي الدخل؛ يُرجى مراجعة الأرقام أو عرض حالة الإعسار على القاضي.",
    );
  }

  if (netDisposableIncome > 0 && totalBeneficiaries > 0) {
    const f = statusMeta.factor;

    if (raw.includeWife) {
      const wifeMin = roundToHundred(netDisposableIncome * 0.14 * f);
      const wifeRec = roundToHundred(netDisposableIncome * 0.18 * f);
      const wifeMax = roundToHundred(netDisposableIncome * 0.22 * f);
      items.push({
        id: "wife_food",
        label: "نفقة الزوجة الأساسية (قوت ومعيشة)",
        basis: "المادة 149–150 أحوال شخصية (14%–22% حسب اليسار)",
        minMonthly: wifeMin,
        recommendedMonthly: wifeRec,
        maxMonthly: wifeMax,
      });

      if (raw.includeHousing) {
        const houseMin = roundToHundred(netDisposableIncome * 0.06 * f);
        const houseRec = roundToHundred(netDisposableIncome * 0.08 * f);
        const houseMax = roundToHundred(netDisposableIncome * 0.1 * f);
        items.push({
          id: "housing",
          label: "بدل السكن الشرعي التقديري",
          basis: "المادة 149 أحوال شخصية (في حال عدم توفير مسكن مستقل)",
          minMonthly: houseMin,
          recommendedMonthly: houseRec,
          maxMonthly: houseMax,
        });
      }

      if (raw.includeClothing) {
        const clothMin = roundToHundred(netDisposableIncome * 0.03 * f);
        const clothRec = roundToHundred(netDisposableIncome * 0.04 * f);
        const clothMax = roundToHundred(netDisposableIncome * 0.05 * f);
        items.push({
          id: "clothing_medical",
          label: "بدل الكسوة والتطبيب الشهري (مقسّط)",
          basis: "المادة 149 أحوال شخصية (معدل شهري تقديري للكسوة والعلاج)",
          minMonthly: clothMin,
          recommendedMonthly: clothRec,
          maxMonthly: clothMax,
        });
      }
    }

    if (childrenCount > 0) {
      const childMin = roundToHundred(netDisposableIncome * 0.065 * childrenCount * f);
      const childRec = roundToHundred(netDisposableIncome * 0.085 * childrenCount * f);
      const childMax = roundToHundred(netDisposableIncome * 0.105 * childrenCount * f);
      items.push({
        id: "children_base",
        label: `نفقة الأولاد (${childrenCount} ${childrenCount === 1 ? "ولد" : "أولاد"})`,
        basis: "المادة 158 أحوال شخصية (6.5%–10.5% لكل ولد بحسب الحال)",
        minMonthly: childMin,
        recommendedMonthly: childRec,
        maxMonthly: childMax,
      });

      if (schoolChildrenCount > 0) {
        const eduMin = roundToHundred(netDisposableIncome * 0.02 * schoolChildrenCount * f);
        const eduRec = roundToHundred(netDisposableIncome * 0.03 * schoolChildrenCount * f);
        const eduMax = roundToHundred(netDisposableIncome * 0.04 * schoolChildrenCount * f);
        items.push({
          id: "children_schooling",
          label: `مستلزمات التعليم (${schoolChildrenCount} في سن الدراسة)`,
          basis: "تقدير إضافي لمستلزمات الدراسة والنقل والكتب",
          minMonthly: eduMin,
          recommendedMonthly: eduRec,
          maxMonthly: eduMax,
        });
      }
    }

    if (relativesCount > 0) {
      const relMin = roundToHundred(netDisposableIncome * 0.045 * relativesCount * f);
      const relRec = roundToHundred(netDisposableIncome * 0.06 * relativesCount * f);
      const relMax = roundToHundred(netDisposableIncome * 0.08 * relativesCount * f);
      items.push({
        id: "relatives",
        label: `نفقة الوالدين / الأقارب (${relativesCount})`,
        basis: "المادة 161 أحوال شخصية (عند الإعسار مع يسار المنفق)",
        minMonthly: relMin,
        recommendedMonthly: relRec,
        maxMonthly: relMax,
      });
    }
  }

  const rawMin = items.reduce((sum, item) => sum + item.minMonthly, 0);
  const rawRec = items.reduce((sum, item) => sum + item.recommendedMonthly, 0);
  const rawMax = items.reduce((sum, item) => sum + item.maxMonthly, 0);

  const ceilingAmount = roundToHundred(netDisposableIncome * statusMeta.maxCeilingPct);
  let cappedByCeiling = false;

  let minMonthly = rawMin;
  let recommendedMonthly = rawRec;
  let maxMonthly = rawMax;

  if (ceilingAmount > 0 && rawRec > ceilingAmount) {
    cappedByCeiling = true;
    const scale = ceilingAmount / rawRec;
    recommendedMonthly = ceilingAmount;
    minMonthly = Math.min(ceilingAmount, roundToHundred(rawMin * scale));
    maxMonthly = Math.min(
      roundToHundred(netDisposableIncome * (statusMeta.maxCeilingPct + 0.05)),
      rawMax,
    );
    notes.push(
      `تم تطبيق سقف التوازن القضائي (${Math.round(statusMeta.maxCeilingPct * 100)}% من صافي الدخل) حتى يبقى للمنفق ما يكفي معيشته الأصلية.`,
    );
  } else if (ceilingAmount > 0 && rawMax > ceilingAmount) {
    maxMonthly = ceilingAmount;
  }

  if (totalBeneficiaries === 0) {
    notes.push("يرجى تحديد مستحق واحد على الأقل (الزوجة أو الأولاد أو الأقارب) لاحتساب النفقة.");
  }

  const annualRecommended = recommendedMonthly * 12;
  const incomeSharePct =
    netDisposableIncome > 0
      ? Math.round((recommendedMonthly / netDisposableIncome) * 1000) / 10
      : 0;

  return {
    netDisposableIncome,
    totalBeneficiaries,
    minMonthly,
    recommendedMonthly,
    maxMonthly,
    annualRecommended,
    incomeSharePct,
    cappedByCeiling,
    ceilingAmount,
    statusLabel: statusMeta.label,
    items,
    notes,
  };
}

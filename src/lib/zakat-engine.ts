/**
 * محرك حاسبة الزكاة الشرعية الشاملة بالريال اليمني
 * يغطي: (1) النقد وعروض التجارة، (2) الذهب والفضة بنصاب 85 جم / 595 جم،
 * (3) زكاة الزروع والثمار، (4) زكاة الأنعام (الإبل والبقر والغنم).
 */

export const GOLD_NISAB_GRAMS = 85;
export const SILVER_NISAB_GRAMS = 595;
export const CROPS_NISAB_KG = 653;
export const HIJRI_ZAKAT_RATE = 0.025; // 2.5% (ربع العشر)
export const GREGORIAN_ZAKAT_RATE = 0.02577; // 2.577% للسنة الميلادية

export type ZakatCategory = "cash_trade" | "gold_silver" | "crops" | "livestock";
export type NisabBasis = "gold" | "silver";
export type CalendarYear = "hijri" | "gregorian";
export type IrrigationType = "natural" | "artificial" | "mixed";
export type LivestockSpecies = "camels" | "cattle" | "sheep";

export interface ZakatBreakdownLine {
  item: string;
  basis: string;
  value: string;
  highlight?: boolean;
}

// =========================================================================
// 1. زكاة النقد وعروض التجارة بالريال اليمني
// =========================================================================
export interface CashTradeZakatInput {
  nisabBasis: NisabBasis;
  gramPriceYer: number; // سعر جرام الذهب عيار 24 أو الفضة بالريال اليمني (إدخال يدوي)
  cash: number;
  tradeGoods: number;
  receivables: number;
  debts: number;
  calendar: CalendarYear;
}

export interface CashTradeZakatResult {
  grossAssets: number;
  netZakatable: number;
  nisabGrams: number;
  nisabYer: number;
  ratePct: number;
  isDue: boolean;
  zakatDueYer: number;
  shortfallYer: number;
  lines: ZakatBreakdownLine[];
}

export function computeCashTradeZakat(raw: CashTradeZakatInput): CashTradeZakatResult {
  const gramPriceYer = Math.max(0, Number(raw.gramPriceYer) || 0);
  const cash = Math.max(0, Number(raw.cash) || 0);
  const tradeGoods = Math.max(0, Number(raw.tradeGoods) || 0);
  const receivables = Math.max(0, Number(raw.receivables) || 0);
  const debts = Math.max(0, Number(raw.debts) || 0);

  const nisabGrams = raw.nisabBasis === "silver" ? SILVER_NISAB_GRAMS : GOLD_NISAB_GRAMS;
  const nisabYer = Math.round(nisabGrams * gramPriceYer);
  const grossAssets = cash + tradeGoods + receivables;
  const netZakatable = Math.max(0, grossAssets - debts);

  const rate = raw.calendar === "gregorian" ? GREGORIAN_ZAKAT_RATE : HIJRI_ZAKAT_RATE;
  const ratePct = raw.calendar === "gregorian" ? 2.577 : 2.5;
  const isDue = nisabYer > 0 && netZakatable >= nisabYer;
  const zakatDueYer = isDue ? Math.round(netZakatable * rate) : 0;
  const shortfallYer = nisabYer > netZakatable ? nisabYer - netZakatable : 0;

  const fmt = (n: number) => `${Math.round(n).toLocaleString("ar-YE")} ريال`;

  const lines: ZakatBreakdownLine[] = [
    {
      item: "النقد والأرصدة البنكية والمحافظ",
      basis: "النقود السائلة الحالة عليها الحول",
      value: fmt(cash),
    },
    {
      item: "قيمة عروض التجارة والبضائع",
      basis: "تُقوّم بسعر البيع السوقي يوم الوجوب",
      value: fmt(tradeGoods),
    },
    {
      item: "الديون المرجو تحصيلها",
      basis: "المستحقات الموثوقة لدى الغير",
      value: fmt(receivables),
    },
    {
      item: "تُخصم الديون الحالّة عليك",
      basis: "الالتزامات المستحقة السداد فوراً",
      value: debts > 0 ? `- ${fmt(debts)}` : fmt(0),
    },
    {
      item: "صافي الوعاء الزكوي",
      basis: "(النقد + البضائع + الديون المرجوة) − الديون الحالّة",
      value: fmt(netZakatable),
    },
    {
      item: `النصاب الشرعي (${raw.nisabBasis === "silver" ? "595 جم فضة" : "85 جم ذهب عيار 24"})`,
      basis: `${nisabGrams} جم × ${fmt(gramPriceYer)} / جم`,
      value: fmt(nisabYer),
    },
    {
      item: isDue ? `مقدار الزكاة الواجبة (${ratePct}%)` : "النتيجة الشرعية",
      basis: isDue
        ? `بلغ الوعاء النصاب: صافي الوعاء × ${ratePct}%`
        : "لم يبلغ صافي الوعاء النصاب الشرعي فلا تجب الزكاة",
      value: isDue ? fmt(zakatDueYer) : "لا زكاة (دون النصاب)",
      highlight: true,
    },
  ];

  return {
    grossAssets,
    netZakatable,
    nisabGrams,
    nisabYer,
    ratePct,
    isDue,
    zakatDueYer,
    shortfallYer,
    lines,
  };
}

// =========================================================================
// 2. زكاة الذهب والفضة (نصاب 85 جم ذهب عيار 24 / 595 جم فضة)
// =========================================================================
export interface GoldSilverZakatInput {
  gold24Grams: number;
  gold21Grams: number;
  gold18Grams: number;
  gold24GramPriceYer: number;
  silverGrams: number;
  silverGramPriceYer: number;
  calendar: CalendarYear;
}

export interface GoldSilverZakatResult {
  pureGoldGrams: number;
  goldIsDue: boolean;
  goldZakatGrams: number;
  goldValueYer: number;
  goldZakatYer: number;
  silverGrams: number;
  silverIsDue: boolean;
  silverZakatGrams: number;
  silverValueYer: number;
  silverZakatYer: number;
  totalZakatYer: number;
  lines: ZakatBreakdownLine[];
}

export function computeGoldSilverZakat(raw: GoldSilverZakatInput): GoldSilverZakatResult {
  const g24 = Math.max(0, Number(raw.gold24Grams) || 0);
  const g21 = Math.max(0, Number(raw.gold21Grams) || 0);
  const g18 = Math.max(0, Number(raw.gold18Grams) || 0);
  const goldPrice = Math.max(0, Number(raw.gold24GramPriceYer) || 0);

  const silverGrams = Math.max(0, Number(raw.silverGrams) || 0);
  const silverPrice = Math.max(0, Number(raw.silverGramPriceYer) || 0);

  const rate = raw.calendar === "gregorian" ? GREGORIAN_ZAKAT_RATE : HIJRI_ZAKAT_RATE;
  const ratePct = raw.calendar === "gregorian" ? 2.577 : 2.5;

  const pureGoldGrams = Math.round((g24 + g21 * (21 / 24) + g18 * (18 / 24)) * 100) / 100;
  const goldIsDue = pureGoldGrams >= GOLD_NISAB_GRAMS;
  const goldZakatGrams = goldIsDue ? Math.round(pureGoldGrams * rate * 100) / 100 : 0;
  const goldValueYer = Math.round(pureGoldGrams * goldPrice);
  const goldZakatYer = goldIsDue ? Math.round(goldValueYer * rate) : 0;

  const silverIsDue = silverGrams >= SILVER_NISAB_GRAMS;
  const silverZakatGrams = silverIsDue ? Math.round(silverGrams * rate * 100) / 100 : 0;
  const silverValueYer = Math.round(silverGrams * silverPrice);
  const silverZakatYer = silverIsDue ? Math.round(silverValueYer * rate) : 0;

  const totalZakatYer = goldZakatYer + silverZakatYer;
  const fmt = (n: number) => `${Math.round(n).toLocaleString("ar-YE")} ريال`;

  const lines: ZakatBreakdownLine[] = [
    {
      item: "إجمالي الذهب الصافي (مكافئ عيار 24)",
      basis: `عيار 24 (${g24} جم) + عيار 21 (${g21} جم × 21/24) + عيار 18 (${g18} جم × 18/24)`,
      value: `${pureGoldGrams.toLocaleString("ar-YE")} جم`,
    },
    {
      item: "نصاب الذهب وحالة الوجوب",
      basis: `النصاب ${GOLD_NISAB_GRAMS} جرام ذهب خالص عيار 24`,
      value: goldIsDue ? `بلغ النصاب — واجب ${goldZakatGrams} جم` : "لم يبلغ النصاب (85 جم)",
    },
    ...(goldIsDue
      ? [
          {
            item: `قيمة زكاة الذهب نقداً (${ratePct}%)`,
            basis: `${pureGoldGrams} جم × ${fmt(goldPrice)} × ${ratePct}%`,
            value: fmt(goldZakatYer),
          },
        ]
      : []),
    ...(silverGrams > 0
      ? [
          {
            item: "إجمالي الفضة وحالة النصاب",
            basis: `النصاب ${SILVER_NISAB_GRAMS} جرام فضة خالصة`,
            value: silverIsDue
              ? `${silverGrams.toLocaleString("ar-YE")} جم — واجب ${silverZakatGrams} جم`
              : `${silverGrams.toLocaleString("ar-YE")} جم (دون 595 جم)`,
          },
          ...(silverIsDue
            ? [
                {
                  item: `قيمة زكاة الفضة نقداً (${ratePct}%)`,
                  basis: `${silverGrams} جم × ${fmt(silverPrice)} × ${ratePct}%`,
                  value: fmt(silverZakatYer),
                },
              ]
            : []),
        ]
      : []),
    {
      item: "إجمالي الزكاة المستحقة بالريال اليمني",
      basis: "مجموع زكاة الذهب والفضة البالغَين للنصاب",
      value: goldIsDue || silverIsDue ? fmt(totalZakatYer) : "لا زكاة مستحقة",
      highlight: true,
    },
  ];

  return {
    pureGoldGrams,
    goldIsDue,
    goldZakatGrams,
    goldValueYer,
    goldZakatYer,
    silverGrams,
    silverIsDue,
    silverZakatGrams,
    silverValueYer,
    silverZakatYer,
    totalZakatYer,
    lines,
  };
}

// =========================================================================
// 3. زكاة الزروع والثمار
// =========================================================================
export interface CropsZakatInput {
  weightKg: number;
  irrigation: IrrigationType;
  pricePerKgYer?: number;
}

export interface CropsZakatResult {
  weightKg: number;
  nisabKg: number;
  ratePct: number;
  rateLabel: string;
  isDue: boolean;
  zakatDueKg: number;
  zakatDueYer: number | null;
  lines: ZakatBreakdownLine[];
}

export const IRRIGATION_META: Record<
  IrrigationType,
  { label: string; rate: number; ratePct: number; basis: string }
> = {
  natural: {
    label: "سقي طبيعي بغير كلفة (مطر / عيون / سيول)",
    rate: 0.1,
    ratePct: 10,
    basis: "العُشر الكامل (10%) — فيما سقت السماء والعيون العُشر",
  },
  artificial: {
    label: "سقي بكلفة ومؤونة (آبار / مضخات / ديزل)",
    rate: 0.05,
    ratePct: 5,
    basis: "نصف العُشر (5%) — وفيما سُقي بالنضح والآلات نصف العشر",
  },
  mixed: {
    label: "سقي مشترك (مطر ومضخات بالتساوي)",
    rate: 0.075,
    ratePct: 7.5,
    basis: "ثلاثة أرباع العُشر (7.5%) — عند استواء السقي الطبيعي والمكلف",
  },
};

export function computeCropsZakat(raw: CropsZakatInput): CropsZakatResult {
  const weightKg = Math.max(0, Number(raw.weightKg) || 0);
  const pricePerKgYer = Math.max(0, Number(raw.pricePerKgYer) || 0);
  const meta = IRRIGATION_META[raw.irrigation] ?? IRRIGATION_META.natural;

  const isDue = weightKg >= CROPS_NISAB_KG;
  const zakatDueKg = isDue ? Math.round(weightKg * meta.rate * 100) / 100 : 0;
  const zakatDueYer = isDue && pricePerKgYer > 0 ? Math.round(zakatDueKg * pricePerKgYer) : null;

  const fmtYer = (n: number) => `${Math.round(n).toLocaleString("ar-YE")} ريال`;

  const lines: ZakatBreakdownLine[] = [
    {
      item: "إجمالي وزن المحصول الصافي",
      basis: "يُخرج يوم الحصاد ولا يُشترط له حولان الحول",
      value: `${weightKg.toLocaleString("ar-YE")} كجم`,
    },
    {
      item: "نصاب الزروع والثمار",
      basis: "خمسة أوسق (≈ 653 كيلوجراماً من الحبوب والثمار اليابسة)",
      value: `${CROPS_NISAB_KG} كجم`,
    },
    {
      item: "نسبة الزكاة حسب طريقة السقي",
      basis: meta.basis,
      value: `${meta.ratePct}%`,
    },
    {
      item: "المقدار الواجب إخراجه عيناً",
      basis: isDue
        ? `${weightKg.toLocaleString("ar-YE")} كجم × ${meta.ratePct}%`
        : "المحصول دون النصاب الشرعي (653 كجم)",
      value: isDue ? `${zakatDueKg.toLocaleString("ar-YE")} كجم` : "لا زكاة (دون النصاب)",
      highlight: zakatDueYer === null,
    },
    ...(zakatDueYer !== null
      ? [
          {
            item: "القيمة التقديرية بالريال اليمني",
            basis: `${zakatDueKg.toLocaleString("ar-YE")} كجم × ${fmtYer(pricePerKgYer)} / كجم`,
            value: fmtYer(zakatDueYer),
            highlight: true,
          },
        ]
      : []),
  ];

  return {
    weightKg,
    nisabKg: CROPS_NISAB_KG,
    ratePct: meta.ratePct,
    rateLabel: meta.label,
    isDue,
    zakatDueKg,
    zakatDueYer,
    lines,
  };
}

// =========================================================================
// 4. زكاة الأنعام (الإبل، البقر، الغنم والماعز)
// =========================================================================
export interface LivestockZakatInput {
  species: LivestockSpecies;
  count: number;
  freeGrazing: boolean; // السائمة (ترعى الكلأ المباح أكثر السنة)
}

export interface LivestockZakatResult {
  species: LivestockSpecies;
  speciesLabel: string;
  count: number;
  nisab: number;
  isDue: boolean;
  dueDescription: string;
  ruleExplanation: string;
  lines: ZakatBreakdownLine[];
}

function solveCamelsOver120(count: number): { bintLabun: number; hiqqah: number } {
  // في كل 40 بنت لبون وفي كل 50 حقة — اختيار التوليفة الأقل باقياً والأكثر دقة
  let best = { bintLabun: 0, hiqqah: 0, remainder: count };
  for (let h = 0; h * 50 <= count; h++) {
    const remAfterH = count - h * 50;
    const b = Math.floor(remAfterH / 40);
    const remainder = remAfterH - b * 40;
    if (remainder < best.remainder) {
      best = { bintLabun: b, hiqqah: h, remainder };
    }
  }
  return { bintLabun: best.bintLabun, hiqqah: best.hiqqah };
}

function solveCattleOver69(count: number): { tabi: number; musinnah: number } {
  // في كل 30 تبيع وفي كل 40 مسنة — اختيار التوليفة الأقل باقياً
  let best = { tabi: 0, musinnah: 0, remainder: count };
  for (let m = 0; m * 40 <= count; m++) {
    const remAfterM = count - m * 40;
    const t = Math.floor(remAfterM / 30);
    const remainder = remAfterM - t * 30;
    if (remainder < best.remainder) {
      best = { tabi: t, musinnah: m, remainder };
    }
  }
  return { tabi: best.tabi, musinnah: best.musinnah };
}

export function computeLivestockZakat(raw: LivestockZakatInput): LivestockZakatResult {
  const count = Math.max(0, Math.floor(Number(raw.count) || 0));
  const freeGrazing = Boolean(raw.freeGrazing);

  const speciesMap: Record<LivestockSpecies, { label: string; nisab: number }> = {
    camels: { label: "الإبل", nisab: 5 },
    cattle: { label: "البقر والجواميس", nisab: 30 },
    sheep: { label: "الغنم والماعز", nisab: 40 },
  };
  const meta = speciesMap[raw.species] ?? speciesMap.sheep;

  if (!freeGrazing) {
    return {
      species: raw.species,
      speciesLabel: meta.label,
      count,
      nisab: meta.nisab,
      isDue: false,
      dueDescription: "لا تجب زكاة الأنعام في المعلوفة (غير السائمة)",
      ruleExplanation:
        "يشترط الجمهور لوجوب زكاة الأنعام أن تكون سائمة ترعى المراعي المباحة أكثر الحول، إلا إذا كانت مُعدّة للتجارة فتُزكّى زكاة عروض التجارة بنسبة 2.5%.",
      lines: [
        { item: "نوع الأنعام", basis: "فئة بهيمة الأنعام", value: meta.label },
        { item: "العدد المدخل", basis: "إجمالي الرؤوس", value: `${count} رأس` },
        {
          item: "حالة السوم",
          basis: "شرط السوم (الرعي المباح أكثر السنة)",
          value: "معلوفة — لا زكاة أنعام (تُزكّى كعروض تجارة إن كانت للبيع)",
          highlight: true,
        },
      ],
    };
  }

  let isDue = false;
  let dueDescription = "لا زكاة (دون النصاب الشرعي)";
  let ruleExplanation = `أدنى نصاب لـ ${meta.label} هو ${meta.nisab} رؤوس.`;

  if (raw.species === "camels") {
    if (count >= 5) {
      isDue = true;
      if (count <= 9) {
        dueDescription = "شاة واحدة (من الغنم)";
        ruleExplanation = "من 5 إلى 9 من الإبل: شاة واحدة.";
      } else if (count <= 14) {
        dueDescription = "شاتان (من الغنم)";
        ruleExplanation = "من 10 إلى 14 من الإبل: شاتان.";
      } else if (count <= 19) {
        dueDescription = "3 شياه (من الغنم)";
        ruleExplanation = "من 15 إلى 19 من الإبل: ثلاث شياه.";
      } else if (count <= 24) {
        dueDescription = "4 شياه (من الغنم)";
        ruleExplanation = "من 20 إلى 24 من الإبل: أربع شياه.";
      } else if (count <= 35) {
        dueDescription = "بنت مخاض (أنثى إبل أتمت سنة)";
        ruleExplanation = "من 25 إلى 35 من الإبل: بنت مخاض.";
      } else if (count <= 45) {
        dueDescription = "بنت لبون (أنثى إبل أتمت سنتين)";
        ruleExplanation = "من 36 إلى 45 من الإبل: بنت لبون.";
      } else if (count <= 60) {
        dueDescription = "حِقّة (أنثى إبل أتمت 3 سنوات)";
        ruleExplanation = "من 46 إلى 60 من الإبل: حِقّة.";
      } else if (count <= 75) {
        dueDescription = "جَذَعة (أنثى إبل أتمت 4 سنوات)";
        ruleExplanation = "من 61 إلى 75 من الإبل: جذعة.";
      } else if (count <= 90) {
        dueDescription = "بنتا لبون (اثنتان أتمتا سنتين)";
        ruleExplanation = "من 76 إلى 90 من الإبل: بنتا لبون.";
      } else if (count <= 120) {
        dueDescription = "حِقّتان (اثنتان أتمتا 3 سنوات)";
        ruleExplanation = "من 91 إلى 120 من الإبل: حقتان.";
      } else {
        const { bintLabun, hiqqah } = solveCamelsOver120(count);
        const parts: string[] = [];
        if (hiqqah > 0) parts.push(`${hiqqah} حِقّة`);
        if (bintLabun > 0) parts.push(`${bintLabun} بنت لبون`);
        dueDescription = parts.join(" + ");
        ruleExplanation = "فيما زاد على 120 من الإبل: في كل 40 بنت لبون وفي كل 50 حِقّة.";
      }
    }
  } else if (raw.species === "cattle") {
    if (count >= 30) {
      isDue = true;
      if (count <= 39) {
        dueDescription = "تبيع أو تبيعة (ما أتم سنة من البقر)";
        ruleExplanation = "من 30 إلى 39 من البقر: تبيع أو تبيعة.";
      } else if (count <= 59) {
        dueDescription = "مُسنّة (أنثى بقر أتمت سنتين)";
        ruleExplanation = "من 40 إلى 59 من البقر: مسنة.";
      } else if (count <= 69) {
        dueDescription = "تبيعان أو تبيعتان (اثنان أتما سنة)";
        ruleExplanation = "من 60 إلى 69 من البقر: تبيعان.";
      } else {
        const { tabi, musinnah } = solveCattleOver69(count);
        const parts: string[] = [];
        if (musinnah > 0) parts.push(`${musinnah} مُسنّة`);
        if (tabi > 0) parts.push(`${tabi} تبيع/تبيعة`);
        dueDescription = parts.join(" + ");
        ruleExplanation = "فيما زاد على 69 من البقر: في كل 30 تبيع وفي كل 40 مُسنّة.";
      }
    }
  } else {
    // الغنم والماعز
    if (count >= 40) {
      isDue = true;
      if (count <= 120) {
        dueDescription = "شاة واحدة";
        ruleExplanation = "من 40 إلى 120 من الغنم: شاة واحدة.";
      } else if (count <= 200) {
        dueDescription = "شاتان";
        ruleExplanation = "من 121 إلى 200 من الغنم: شاتان.";
      } else if (count <= 399) {
        dueDescription = "3 شياه";
        ruleExplanation = "من 201 إلى 399 من الغنم: ثلاث شياه.";
      } else {
        const sheepDue = Math.floor(count / 100);
        dueDescription = `${sheepDue} شياه`;
        ruleExplanation = "فيما بلغ 400 فأكثر من الغنم: في كل مئة شاة واحدة.";
      }
    }
  }

  return {
    species: raw.species,
    speciesLabel: meta.label,
    count,
    nisab: meta.nisab,
    isDue,
    dueDescription,
    ruleExplanation,
    lines: [
      { item: "نوع الأنعام", basis: "سائمة حال عليها الحول", value: meta.label },
      {
        item: "عدد الرؤوس",
        basis: `النصاب الشرعي يبدأ من ${meta.nisab} رؤوس`,
        value: `${count} رأس`,
      },
      {
        item: "الزكاة الواجبة شرعاً",
        basis: ruleExplanation,
        value: dueDescription,
        highlight: true,
      },
    ],
  };
}

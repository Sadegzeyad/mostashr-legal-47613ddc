export type EvidenceType =
  "official_docs" | "customary_docs" | "witness_testimony" | "presumptions_oath";

export interface EvidenceCategoryMeta {
  id: EvidenceType;
  title: string;
  examples: string;
  legalArticle: string;
  baseWeight: number;
}

export const EVIDENCE_CATEGORIES: EvidenceCategoryMeta[] = [
  {
    id: "official_docs",
    title: "محررات رسمية",
    examples: "أحكام قضائية، بصائر معمدة، وثائق صادرة عن جهة رسمية",
    legalArticle: "المادتان (97 – 98) من قانون الإثبات اليمني",
    baseWeight: 32,
  },
  {
    id: "customary_docs",
    title: "محررات عرفية",
    examples: "عقود بيع/إيجار، سندات قبض، مراسلات خطية موقعة",
    legalArticle: "المادة (103) من قانون الإثبات اليمني",
    baseWeight: 22,
  },
  {
    id: "witness_testimony",
    title: "شهادة شهود",
    examples: "شهود عدول، شاهد ويمين، بينة سماع مستفيضة",
    legalArticle: "المواد (27 – 45) من قانون الإثبات اليمني",
    baseWeight: 18,
  },
  {
    id: "presumptions_oath",
    title: "قرائن وأمارات / يمين",
    examples: "قرائن قضائية، كشوف حوالات، يمين حاسمة أو متممة",
    legalArticle: "المواد (131 – 155) من قانون الإثبات اليمني",
    baseWeight: 12,
  },
];

export interface EvidenceEvaluation {
  score: number;
  tierLabel: string;
  strengths: string[];
  weaknesses: string[];
  legalBasis: string;
}

export function evaluateEvidenceStrength(
  selectedTypes: EvidenceType[],
  factsText = "",
): EvidenceEvaluation {
  const unique = Array.from(new Set(selectedTypes));
  const detailBonus = factsText.trim().length >= 80 ? 6 : factsText.trim().length >= 25 ? 3 : 0;

  if (unique.length === 0) {
    return {
      score: Math.min(48, 36 + detailBonus),
      tierLabel: "بانتظار تحديد البينات — الاعتماد على اليمين أو الاستجواب",
      strengths: [
        "يتاح للمدعي أو المدعى عليه طلب استجواب الخصم وتوجيه اليمين الحاسمة عند تعذر البينة الخطية.",
      ],
      weaknesses: [
        "غياب المحررات الكتابية أو الشهادة يرفع عبء الإثبات ويضعف الترجيح القضائي وفق المادة (2) إثبات.",
        "قد يدفع الخصم بإنكار أصل الحق مع عدم وجود سند مكتوب يقطع النزاع.",
      ],
      legalBasis: "المادة (2) و(131) من قانون الإثبات الشرعي اليمني رقم (21) لسنة 1992م وتعديلاته",
    };
  }

  let score = 34 + detailBonus;
  const strengths: string[] = [];
  const weaknesses: string[] = [];

  for (const id of unique) {
    const meta = EVIDENCE_CATEGORIES.find((c) => c.id === id);
    if (meta) score += meta.baseWeight;
  }

  if (unique.includes("official_docs")) {
    strengths.push(
      "المحررات الرسمية المعمدة حجة قاطعة على الكافة بما دُوّن فيها ولا يُطعن فيها إلا بالتزوير (المادة 98 إثبات).",
    );
  } else {
    weaknesses.push(
      "لا تتوفر محررات رسمية معمدة من محكمة أو مصلحة عقارية، ما قد يتيح للخصم الطعن في التوقيع أو التاريخ.",
    );
  }

  if (unique.includes("customary_docs")) {
    strengths.push(
      "المحررات العرفية الموقعة تعتبر حجة على من وقّعها ما لم ينكر خطه أو توقيعه صراحة (المادة 103 إثبات).",
    );
    if (!unique.includes("witness_testimony") && !unique.includes("official_docs")) {
      weaknesses.push(
        "المحررات العرفية غير المعمدة قد يطعن الخصم في توقيعها، ويُستحسن تعزيزها بشهود العقد أو مضاهاة الخطوط.",
      );
    }
  }

  if (unique.includes("witness_testimony")) {
    strengths.push(
      "توافر شهادة الشهود العدول يعزز الإثبات ويسد فجوات المستندات عند اكتمال النصاب الشرعي.",
    );
    weaknesses.push(
      "يشترط لقبول الشهادة عدم وجود مانع قرابة أو عداوة، والاتفاق التام في الزمان والمكان والمقدار.",
    );
  }

  if (unique.includes("presumptions_oath")) {
    strengths.push(
      "اليمين الحاسمة أو المتممة والقرائن الرقمية (كالحوالات والمراسلات) تسهم في ترجيح جانب البينة الناقصة.",
    );
    if (unique.length === 1) {
      weaknesses.push(
        "الاعتماد على القرائن وحدها لا يكفي في المطالبات المالية الكبيرة ما لم تقترن ببينة مبدأ ثبوت بالكتابة.",
      );
    }
  }

  score = Math.max(25, Math.min(94, score));

  const tierLabel =
    score >= 78
      ? "بينة قوية وراجحة قضائياً"
      : score >= 58
        ? "موقف متوسط قابل للتعزيز"
        : "بينة أولية تحتاج تدعيماً";

  const legalBasis = unique
    .map((id) => EVIDENCE_CATEGORIES.find((c) => c.id === id)?.legalArticle)
    .filter(Boolean)
    .join(" · ");

  return {
    score,
    tierLabel,
    strengths,
    weaknesses:
      weaknesses.length > 0
        ? weaknesses
        : ["يُنصح بإبراز أصول جميع المحررات والتأكد من استيفاء الاختصاص المكاني والصفة قبل القيد."],
    legalBasis: legalBasis || "قانون الإثبات اليمني رقم (21) لسنة 1992م وتعديلاته",
  };
}

export function inferDisputeCategory(facts: string, opponentDefenses = ""): string {
  const text = `${facts} ${opponentDefenses}`.trim();
  if (/إيجار|مؤجر|مستأجر|عقار|أرض|بصيرة|شقة|محل تجاري|إخلاء|تمليك/.test(text)) {
    return "نزاع عقاري وإيجارات";
  }
  if (/عامل|راتب|أجر|مكافأة|فصل تعسفي|نهاية خدمة|موظف|عقد عمل/.test(text)) {
    return "حقوق عمالية وموظفين";
  }
  if (/نفقة|طلاق|حضانة|خلع|تركة|ميراث|ورثة|وصية|زوجية/.test(text)) {
    return "أحوال شخصية وتركات";
  }
  if (/شركة|شراكة|تجاري|بضاعة|مقاولة|مورد|توريد|سجل تجاري|مؤسسة/.test(text)) {
    return "نزاع تجاري وشركات";
  }
  if (/دين|قرض|مبلغ|سداد|كمبيالة|شيك|حوالة|سند|تعاقد|عقد|بيع|ثمن/.test(text)) {
    return "مطالبة مالية وتعاقدية";
  }
  return "قضايا مدنية عامة";
}

export function inferEvidenceTypes(
  facts: string,
  opponentDefenses = "",
  attachments: Array<{ name: string; mimeType?: string }> = [],
): EvidenceType[] {
  const text = `${facts} ${opponentDefenses}`.trim();
  const names = attachments.map((a) => a.name.toLowerCase()).join(" ");
  const hasPdf = attachments.some(
    (a) => a.mimeType === "application/pdf" || a.name.toLowerCase().endsWith(".pdf"),
  );
  const hasImage = attachments.some((a) => (a.mimeType || "").startsWith("image/"));
  const hasTextFile = attachments.some(
    (a) => (a.mimeType || "").startsWith("text/") || /\.(txt|md|csv|rtf|log)$/i.test(a.name),
  );

  const inferred = new Set<EvidenceType>();

  if (
    /بصيرة|صك|حكم|سجل تجاري|معمد|تعميد|محكمة|توثيق|رسمي|قلم التوثيق|شهر عقاري/.test(
      `${text} ${names}`,
    ) ||
    hasPdf
  ) {
    inferred.add("official_docs");
  }

  if (
    /عقد|سند|كمبيالة|شيك|إيصال|فاتورة|مخالصة|اتفاقية|اتفاق|ورقة|خطي|موقع|توقيع/.test(
      `${text} ${names}`,
    ) ||
    hasTextFile
  ) {
    inferred.add("customary_docs");
  }

  if (/شاهد|شهود|شهادة|حضر|معاينة/.test(text)) {
    inferred.add("witness_testimony");
  }

  if (
    /يمين|استجواب|قرينة|قرائن|حوالة|تحويل|بنكي|واتساب|رسالة|رسائل|محادثة|بريد|صورة/.test(
      `${text} ${names}`,
    ) ||
    hasImage
  ) {
    inferred.add("presumptions_oath");
  }

  return Array.from(inferred);
}

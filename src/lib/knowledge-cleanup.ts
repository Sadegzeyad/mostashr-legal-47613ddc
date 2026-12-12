import { KNOWLEDGE_CATEGORIES } from "@/lib/ai-config";
import {
  chunkLegalTextWithMetadata,
  classifyKnowledgeSourceStatus,
  normalizeArabicText,
  type KnowledgeSourceRecord,
  type KnowledgeSourceStatus,
} from "@/lib/rag-engine";

export type JurisdictionScopeOption = "صنعاء" | "عدن" | "موحّد";

const PRESENTATION_LAM_ALEF_MAP: Array<[RegExp, string]> = [
  [/[\uFEFB\uFEFC]/g, "لا"],
  [/[\uFEF7\uFEF8]/g, "لأ"],
  [/[\uFEF9\uFEFA]/g, "لإ"],
  [/[\uFEF5\uFEF6]/g, "لآ"],
];

/**
 * توحيد أشكال العرض العربية (Arabic Presentation Forms U+FB50–U+FEFC) وإزالة محارف الضبط المخفية
 */
export function normalizeArabicPresentationForms(input: string): string {
  let text = input || "";
  for (const [re, rep] of PRESENTATION_LAM_ALEF_MAP) {
    text = text.replace(re, rep);
  }
  // NFKC يحوّل معظم حروف العرض المعزولة والمتصلة إلى أشكالها القياسية
  text = text.normalize("NFKC");
  // إزالة محارف الاتجاه الصفرية ومحارف الربط غير المرئية
  text = text.replace(/[\u200B-\u200F\u202A-\u202E\uFEFF\u0640]/g, "");
  return text;
}

const STANDALONE_PAGE_NO_RE =
  /^\s*(?:[-–—*•]?\s*(?:صفحة|ص|Page)\s*[0-9٠-٩]+(?:\s*(?:من|\/|of)\s*[0-9٠-٩]+)?\s*[-–—*•]?|[-–—]?\s*[0-9٠-٩]{1,4}\s*[-–—]?|[0-9٠-٩]{1,4}\s*\/\s*[0-9٠-٩]{1,4})\s*$/i;

/**
 * تنظيف النصوص القانونية المستخرجة من PDF وWord:
 * - إصلاح أشكال العرض العربية
 * - حذف الرؤوس والتذييلات المتكررة عبر الصفحات
 * - حذف أرقام الصفحات المعزولة وفواصل الصفحات
 * - الحفاظ على فواصل المواد والفقرات
 */
export function cleanLegalDocumentText(raw: string): string {
  const normalizedForms = normalizeArabicPresentationForms(raw || "")
    .replace(/\r\n?/g, "\n")
    .replace(/=== فاصل صفحة ===/g, "\n");

  const lines = normalizedForms.split("\n").map((l) => l.replace(/[ \t]{2,}/g, " ").trim());

  // رصد الأسطر القصيرة المتكررة أكثر من 3 مرات (غالباً رأس/تذييل صفحة متكرر مثل اسم الوزارة أو الجريدة)
  const lineFreq = new Map<string, number>();
  for (const line of lines) {
    if (!line || line.length > 85) continue;
    if (/^(?:المادة|مادة|الباب|الفصل)\b/.test(line)) continue;
    const key = normalizeArabicText(line);
    if (!key) continue;
    lineFreq.set(key, (lineFreq.get(key) ?? 0) + 1);
  }

  const repeatedHeaderKeys = new Set<string>();
  if (lines.length > 25) {
    for (const [k, count] of lineFreq.entries()) {
      if (count >= 3 && k.length >= 3 && k.length <= 70) {
        repeatedHeaderKeys.add(k);
      }
    }
  }

  const kept: string[] = [];
  for (const line of lines) {
    if (!line) {
      if (kept.length > 0 && kept[kept.length - 1] !== "") {
        kept.push("");
      }
      continue;
    }
    if (STANDALONE_PAGE_NO_RE.test(line)) continue;
    const key = normalizeArabicText(line);
    if (key && repeatedHeaderKeys.has(key)) continue;
    kept.push(line);
  }

  return kept
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export interface TextQualityAssessment {
  acceptable: boolean;
  reason: string | null;
  arabicRatio: number;
  meaningfulLength: number;
  articleCount: number;
}

/**
 * فحص جودة النص المستخرج لاكتشاف ملفات PDF المصوّرة (بدون طبقة نصية) أو مخرجات OCR المشوّهة
 */
export function assessTextQuality(cleanedText: string, totalPages = 1): TextQualityAssessment {
  const text = (cleanedText || "").trim();
  const nonSpace = text.replace(/\s+/g, "");
  const meaningfulLength = nonSpace.length;

  const chunks = chunkLegalTextWithMetadata(text);
  const articleCount = chunks.filter((c) => Boolean(c.articleNumber)).length;

  if (meaningfulLength < 40) {
    return {
      acceptable: false,
      reason:
        "النص المستخرج شبه فارغ؛ يرجّح أن الملف عبارة عن صور ممسوحة ضوئياً (Scanned PDF) بلا طبقة نصية. يُرجى تحويله عبر OCR أو لصق النص الصحيح.",
      arabicRatio: 0,
      meaningfulLength,
      articleCount,
    };
  }

  if (totalPages >= 3 && meaningfulLength / totalPages < 35) {
    return {
      acceptable: false,
      reason: `كثافة النص منخفضة جداً (${Math.round(meaningfulLength / totalPages)} حرفاً للصفحة عبر ${totalPages} صفحات)؛ يرجّح أن الملف مصوّر ويحتاج OCR.`,
      arabicRatio: 0,
      meaningfulLength,
      articleCount,
    };
  }

  const replacementChars = (nonSpace.match(/\uFFFD/g) || []).length;
  const arabicChars = (nonSpace.match(/[\u0600-\u06FF]/g) || []).length;
  const validTextChars = (nonSpace.match(/[\u0600-\u06FFA-Za-z0-9٠-٩]/g) || []).length;
  const arabicRatio = Number((arabicChars / meaningfulLength).toFixed(2));
  const validRatio = validTextChars / meaningfulLength;

  if (replacementChars / meaningfulLength > 0.05 || validRatio < 0.45) {
    return {
      acceptable: false,
      reason:
        "النص المستخرج يحتوي على رموز مشوّهة أو ترميز خط غير قياسي (OCR/Font Encoding تالف). لا يُنصح بحفظه في قاعدة المعرفة قبل المراجعة.",
      arabicRatio,
      meaningfulLength,
      articleCount,
    };
  }

  if (arabicRatio < 0.25 && meaningfulLength > 80) {
    return {
      acceptable: false,
      reason:
        "نسبة الأحرف العربية السليمة في النص منخفضة جداً؛ يرجى التأكد من أن الملف باللغة العربية وليس مخرجات OCR مشوّهة.",
      arabicRatio,
      meaningfulLength,
      articleCount,
    };
  }

  return {
    acceptable: true,
    reason: null,
    arabicRatio,
    meaningfulLength,
    articleCount,
  };
}

const CATEGORY_KEYWORD_SIGNALS: Array<{
  category: (typeof KNOWLEDGE_CATEGORIES)[number];
  keywords: string[];
}> = [
  {
    category: "قانون مدني",
    keywords: [
      "المدني",
      "بيع",
      "ايجار",
      "قرض",
      "رهن",
      "تملك",
      "شفعه",
      "تعويض",
      "التزامات",
      "تقادم",
      "عقار",
      "بصيره",
      "سجل عقاري",
    ],
  },
  {
    category: "قانون إثبات",
    keywords: ["الاثبات", "شهاده", "يمين", "اقرار", "قرائن", "محرر", "خبره", "بصمه", "توقيع"],
  },
  {
    category: "مرافعات وتنفيذ",
    keywords: [
      "مرافعات",
      "تنفيذ",
      "اختصاص",
      "استئناف",
      "نقض",
      "التماس",
      "اعلان",
      "تبليغ",
      "حجز",
      "دعوي",
      "رسوم قضائيه",
    ],
  },
  {
    category: "أحوال شخصية",
    keywords: [
      "احوال شخصيه",
      "زواج",
      "طلاق",
      "خلع",
      "فسخ",
      "نفقه",
      "حضانه",
      "مواريث",
      "ارث",
      "تركه",
      "وصيه",
      "وقف",
    ],
  },
  {
    category: "تجاري وشركات",
    keywords: [
      "تجاري",
      "شركات",
      "شيك",
      "كمبياله",
      "افلاس",
      "استثمار",
      "بنك",
      "ربويه",
      "سجل تجاري",
      "مصرف",
    ],
  },
  {
    category: "عمل وتأمينات",
    keywords: ["عمل", "عامل", "اجور", "فصل تعسفي", "نهايه خدمه", "تامينات", "اصابه عمل", "عقد عمل"],
  },
  {
    category: "جرائم وعقوبات",
    keywords: [
      "جرائم",
      "عقوبات",
      "جزائيه",
      "سرقه",
      "تزوير",
      "ديه",
      "ارش",
      "نيابه",
      "قصاص",
      "حبس",
      "تشهير",
      "ابتزاز",
    ],
  },
  {
    category: "اجتهادات المحكمة العليا",
    keywords: ["المحكمه العليا", "طعن رقم", "مبدا قضائي", "هيئه عامه", "نقض", "المكتب الفني"],
  },
  {
    category: "لوائح وإجراءات",
    keywords: [
      "لائحه",
      "قرار",
      "تعليمات",
      "اجراءات",
      "ضرائب",
      "زكاه",
      "جمارك",
      "امناء شرعيين",
      "توثيق",
    ],
  },
];

/**
 * اقتراح تصنيف آلي للمصادر غير المصنفة (يُلزَم بموافقة المشرف قبل الحفظ)
 */
export function suggestCategoryFromList(
  title: string,
  content: string,
): {
  category: (typeof KNOWLEDGE_CATEGORIES)[number];
  confidence: "high" | "medium" | "low";
  matchedKeywords: string[];
} {
  const normTitle = normalizeArabicText(title || "");
  const normBody = normalizeArabicText((content || "").slice(0, 6000));
  const combined = `${normTitle} ${normTitle} ${normBody}`;

  let bestCat: (typeof KNOWLEDGE_CATEGORIES)[number] = KNOWLEDGE_CATEGORIES[0];
  let bestScore = -1;
  let bestHits: string[] = [];

  for (const group of CATEGORY_KEYWORD_SIGNALS) {
    let score = 0;
    const hits: string[] = [];
    for (const kw of group.keywords) {
      const normKw = normalizeArabicText(kw);
      if (normTitle.includes(normKw)) {
        score += 4;
        hits.push(kw);
      } else if (combined.includes(normKw)) {
        score += 1.5;
        hits.push(kw);
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestCat = group.category;
      bestHits = Array.from(new Set(hits)).slice(0, 4);
    }
  }

  return {
    category: bestCat,
    confidence: bestScore >= 6 ? "high" : bestScore >= 2.5 ? "medium" : "low",
    matchedKeywords: bestHits,
  };
}

/**
 * استخراج تلميحات البيانات الوصفية للقانون (رقم القانون، سنة الصدور، آخر تعديل، النطاق الجغرافي)
 */
export function extractLawMetadataHints(
  title: string,
  content: string,
): {
  lawNumber: string;
  lawYear: string;
  lastAmended: string;
  jurisdictionScope: JurisdictionScopeOption;
} {
  const sample = `${title || ""}\n${(content || "").slice(0, 3000)}`;
  const numMatch = sample.match(
    /(?:القانون|قانون|قرار|المرسوم)\s+(?:رقم\s*)?\(?\s*([0-9٠-٩]+)\s*\)?/,
  );
  const yearMatches = Array.from(
    sample.matchAll(/(?:لسنة|سنة)\s*\(?\s*((?:19|20|14)[0-9]{2}[مـهـ]?)\s*\)?/g),
  ).map((m) => m[1] || "");
  const amendMatch = sample.match(
    /(?:تعديل|تعديلات|المعدل)\s+(?:لسنة|سنة|حتى)?\s*\(?\s*((?:19|20|14)[0-9]{2}[مـهـ]?)\s*\)?/,
  );

  const hasAdenOnly = /عدن فقط|البنك المركزي بعدن|حكومة عدن/.test(sample);
  const hasSanaaOnly = /صنعاء|مجلس القضاء الأعلى بصنعاء|144[0-9]هـ/.test(sample);

  const lawNumber = numMatch?.[1]
    ? `رقم (${numMatch[1]})${yearMatches[0] ? ` لسنة ${yearMatches[0]}` : ""}`
    : "";

  return {
    lawNumber,
    lawYear: yearMatches[0] || "",
    lastAmended:
      amendMatch?.[1] || (yearMatches.length > 1 ? yearMatches[yearMatches.length - 1]! : ""),
    jurisdictionScope: hasAdenOnly ? "عدن" : hasSanaaOnly ? "صنعاء" : "موحّد",
  };
}

export interface DuplicateSourceGroup {
  groupId: string;
  reason: string;
  similarityScore: number;
  recommendedPrimaryId: string;
  sources: KnowledgeSourceRecord[];
  duplicateIds: string[];
}

function stripGenericLawWords(norm: string): string[] {
  return norm
    .replace(/[_-]+/g, " ")
    .split(/\s+/)
    .filter(
      (w) =>
        w.length >= 3 &&
        ![
          "قانون",
          "القانون",
          "اليمني",
          "وفق",
          "تعديلات",
          "رقم",
          "لسنه",
          "الجمهوريه",
          "rag",
          "pdf",
          "txt",
        ].includes(w),
    );
}

function jaccardSetSimilarity(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const setA = new Set(a);
  const setB = new Set(b);
  let inter = 0;
  for (const item of setA) {
    if (setB.has(item)) inter += 1;
  }
  const union = setA.size + setB.size - inter;
  return union > 0 ? inter / union : 0;
}

function buildTextShingles(text: string): string[] {
  const norm = normalizeArabicText((text || "").slice(0, 8000));
  if (!norm) return [];
  const words = norm.split(/\s+/).filter(Boolean);
  if (words.length <= 4) return words;
  const shingles: string[] = [];
  for (let i = 0; i < words.length - 2; i += 2) {
    shingles.push(`${words[i]}_${words[i + 1]}_${words[i + 2]}`);
  }
  return shingles.slice(0, 350);
}

/**
 * كاشف التكرارات والتطابقات القريبة في مكتبة knowledge_sources
 * يقترح النسخة الأساسية الأحق بالبقاء (الأطول والأحدث والأكثر بيانات) ولا يحذف تلقائياً.
 */
export function findDuplicateSourceGroups(
  sources: KnowledgeSourceRecord[],
): DuplicateSourceGroup[] {
  const items = (sources || []).map((src) => {
    const titleWords = stripGenericLawWords(normalizeArabicText(src.title || ""));
    const content = (src.content || "").trim();
    return {
      src,
      len: content.length,
      titleWords,
      shingles: buildTextShingles(content),
    };
  });

  const visited = new Set<string>();
  const groups: DuplicateSourceGroup[] = [];

  for (let i = 0; i < items.length; i += 1) {
    const base = items[i]!;
    if (visited.has(base.src.id)) continue;

    const members = [base];
    const reasons = new Set<string>();
    let maxSim = 0;

    for (let j = i + 1; j < items.length; j += 1) {
      const other = items[j]!;
      if (visited.has(other.src.id)) continue;

      const titleSim = jaccardSetSimilarity(base.titleWords, other.titleWords);
      const textSim =
        base.len >= 200 && other.len >= 200
          ? jaccardSetSimilarity(base.shingles, other.shingles)
          : 0;
      const sizeExactOrNear =
        base.len >= 200 &&
        other.len >= 200 &&
        Math.abs(base.len - other.len) <= Math.max(80, Math.min(base.len, other.len) * 0.02);

      let matched = false;
      if (sizeExactOrNear && (textSim >= 0.75 || titleSim >= 0.35)) {
        matched = true;
        reasons.add("تطابق الحجم والمحتوى");
        maxSim = Math.max(maxSim, textSim || 0.96);
      } else if (textSim >= 0.72) {
        matched = true;
        reasons.add("تشابه النص");
        maxSim = Math.max(maxSim, textSim);
      } else if (titleSim >= 0.7) {
        matched = true;
        reasons.add("تشابه العنوان");
        maxSim = Math.max(maxSim, titleSim);
      }

      if (matched) {
        members.push(other);
      }
    }

    if (members.length > 1) {
      members.forEach((m) => visited.add(m.src.id));
      // ترتيب التوصية: النص الأطول والأغنى بالبيانات الوصفية ثم الأحدث
      const ranked = [...members].sort((a, b) => {
        if (Math.abs(b.len - a.len) > 120) return b.len - a.len;
        const aMeta = (a.src.law_number ? 1 : 0) + (a.src.category ? 1 : 0);
        const bMeta = (b.src.law_number ? 1 : 0) + (b.src.category ? 1 : 0);
        if (bMeta !== aMeta) return bMeta - aMeta;
        return String(b.src.created_at || "").localeCompare(String(a.src.created_at || ""));
      });

      const primary = ranked[0]!.src;
      groups.push({
        groupId: `dup_${primary.id}`,
        reason: Array.from(reasons).join(" + ") || "تشابه مرجعي",
        similarityScore: Number((maxSim * 100).toFixed(0)),
        recommendedPrimaryId: primary.id,
        sources: ranked.map((m) => m.src),
        duplicateIds: ranked.slice(1).map((m) => m.src.id),
      });
    }
  }

  return groups;
}

export interface MissingLawPriorityItem {
  source: KnowledgeSourceRecord;
  status: KnowledgeSourceStatus;
  contentLength: number;
  queryHits: number;
  coreLawPriority: number;
}

const CORE_LAW_PRIORITY_RULES: Array<[RegExp, number]> = [
  [/المدني/, 100],
  [/أحوال|شخصية/, 95],
  [/إيجار|مؤجر|إيجارات/, 90],
  [/تجاري|الشركات|التجارة/, 85],
  [/سجل عقاري|العقاري|الأمناء/, 80],
  [/مرافعات|التنفيذ/, 78],
  [/إثبات/, 75],
  [/العمل/, 70],
  [/جرائم|عقوبات|إجراءات جزائية/, 65],
];

/**
 * قائمة «قوانين تحتاج نصاً» مرتّبة حسب تكرار الأسئلة المسجل ثم القوانين الأساسية
 */
export function getMissingLawsPriorityList(
  sources: KnowledgeSourceRecord[],
  queryHitCounts: Record<string, number> = {},
): MissingLawPriorityItem[] {
  const items: MissingLawPriorityItem[] = [];

  for (const src of sources || []) {
    const status = classifyKnowledgeSourceStatus(src);
    if (status === "complete") continue;

    const title = (src.title || "").trim();
    const contentLength = (src.content || "").trim().length;
    const queryHits = Number(queryHitCounts[title] || 0);

    let coreLawPriority = 10;
    for (const [re, weight] of CORE_LAW_PRIORITY_RULES) {
      if (re.test(title)) {
        coreLawPriority = Math.max(coreLawPriority, weight);
      }
    }

    items.push({
      source: src,
      status,
      contentLength,
      queryHits,
      coreLawPriority,
    });
  }

  return items.sort((a, b) => {
    if (b.queryHits !== a.queryHits) return b.queryHits - a.queryHits;
    if (a.status !== b.status) {
      return a.status === "title_only" ? -1 : 1;
    }
    if (b.coreLawPriority !== a.coreLawPriority) {
      return b.coreLawPriority - a.coreLawPriority;
    }
    return a.contentLength - b.contentLength;
  });
}

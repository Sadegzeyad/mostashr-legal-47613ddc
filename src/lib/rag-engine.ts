export interface KnowledgeSourceRecord {
  id: string;
  title: string | null;
  category: string | null;
  content: string | null;
  file_url: string | null;
  source_type: string | null;
  chunks_count: number | null;
  indexed: boolean | null;
  created_at: string | null;
  law_number?: string | null;
  effective_date?: string | null;
  amendment_status?: string | null;
  jurisdiction_scope?: string | null;
  source_citation?: string | null;
  content_hash?: string | null;
  verification_status?: string | null;
}

export type KnowledgeSourceStatus = "complete" | "incomplete" | "title_only";

export interface LegalChunkMetadata {
  content: string;
  chunkIndex: number;
  lawName: string | null;
  articleNumber: string | null;
  sectionHeading: string | null;
  partTitle?: string | null;
  chapterTitle?: string | null;
  isStatute: boolean;
  tokenCount: number;
  contentHash: string;
}

export interface RagMatch {
  sourceId: string;
  title: string;
  category?: string | null;
  excerpt: string;
  score: number;
  chunkIndex: number;
  matchedTerms?: string[];
  articleNumber?: string | null;
  sectionHeading?: string | null;
  lawNumber?: string | null;
  jurisdictionScope?: string | null;
  retrievalMethod?: "lexical" | "vector" | "hybrid";
}

export interface RagRetrievalResult {
  matches: RagMatch[];
  contextBlock: string;
}

export const TITLE_ONLY_MAX_CHARS = 200;
export const INCOMPLETE_MAX_CHARS = 800;
export const STATUTE_ARTICLE_MAX_CHARS = 1500;
export const DEFAULT_RAG_TOP_K = 8;
export const MAX_RAG_CONTEXT_CHARS = 9500;

const ARABIC_STOP_WORDS = new Set([
  "من",
  "في",
  "على",
  "الى",
  "عن",
  "مع",
  "او",
  "و",
  "ثم",
  "ان",
  "أن",
  "ما",
  "لا",
  "لم",
  "لن",
  "قد",
  "هل",
  "هو",
  "هي",
  "هم",
  "هذا",
  "هذه",
  "ذلك",
  "تلك",
  "التي",
  "الذي",
  "الذين",
  "كل",
  "بين",
  "عند",
  "بعد",
  "قبل",
  "وفق",
  "حسب",
  "ضد",
  "كان",
  "يكون",
  "تكون",
  "ماهي",
  "ماذا",
  "كيف",
  "متى",
  "اين",
  "حول",
  "بشان",
  "وفقا",
]);

/**
 * معجم المرادفات والمصطلحات القانونية اليمنية لتحسين الاسترجاع الدلالي
 */
const YEMENI_LEGAL_SYNONYM_GROUPS: string[][] = [
  ["بصيرة", "حجة", "محرر", "وثيقة", "عقد", "صك", "مبيع", "ملكية"],
  ["تعميد", "تصديق", "توثيق", "قلم التوثيق", "امين شرعي", "ختم", "رسمية"],
  ["شفعة", "جوار", "خليط", "شريك", "تملك بالشفعة"],
  ["ايجار", "اجرة", "مستاجر", "مؤجر", "اخلاء", "اجرة المثل", "عين مؤجرة"],
  ["غبن", "تغرير", "تدليس", "ابطال", "فسخ", "عيب ارادة"],
  ["يمين", "حلف", "نكول", "تحليف", "يمين حاسمة", "يمين متممة"],
  ["اختصاص", "مكاني", "نوعي", "قيمي", "ولاية قضائية", "دفع شكلي"],
  ["صفة", "مصلحة", "اهلية", "وكالة", "توكيل", "انعدام الصفة"],
  ["تقادم", "سقوط", "مضي المدة", "عدم سماع الدعوى", "مرور الزمان"],
  ["دية", "ارش", "جراح", "عمد", "خطأ", "شبه عمد", "قسامة"],
  ["شيك", "كمبيالة", "سند لامر", "وفاء", "امتناع عن الدفع", "رصيد"],
  ["استئناف", "نقض", "طعن", "ميعاد", "تبليغ", "اعلان", "مهلة"],
  ["تحكيم", "شرط التحكيم", "اتفاق التحكيم", "محكم", "ابطال حكم"],
  ["عمل", "عامل", "فصل تعسفي", "نهاية خدمة", "اجور", "مستحقات", "مكافأة"],
  [
    "نفقة",
    "زوجية",
    "عدة",
    "حضانة",
    "موسر",
    "معسر",
    "طلاق",
    "خلع",
    "فسخ نكاح",
    "ارث",
    "تركة",
    "ميراث",
  ],
  ["ربا", "فائدة", "فوائد", "ربوية", "قرض", "بنك", "مصرف", "صيرفة اسلامية", "مرابحة", "تمويل"],
  [
    "استثمار",
    "مستثمر",
    "مشروع استثماري",
    "نافذة واحدة",
    "سجل تجاري",
    "سجل صناعي",
    "حوافز",
    "اعفاء",
  ],
  ["رسوم قضائية", "رسم قضائي", "قيد دعوى", "طوابع", "توثيق", "اعسار", "صندوق دعم القضاء"],
  [
    "عملة",
    "طبعة قديمة",
    "طبعة جديدة",
    "ريال الكتروني",
    "سعر الصرف",
    "عملة معدنية",
    "حوالة",
    "وفاء",
  ],
  ["زكاة", "ضرائب", "جمارك", "دولار جمركي", "رسوم دعم", "وعاء زكوي", "تهرب ضريبي"],
  ["شركة", "شركات", "شريك", "حصة", "تصفية", "مدير", "جمعية عمومية", "ذمة مالية"],
  ["سجل عقاري", "امناء شرعيين", "امين شرعي", "قلم توثيق", "وقف", "وصية", "موصى به"],
  ["تفتيش", "قبض", "توقيف", "حبس احتياطي", "كفالة", "افراج", "نيابة عامة", "ضبط قضائي"],
];

const NORMALIZED_SYNONYM_MAP: Map<string, string[]> = (() => {
  const map = new Map<string, string[]>();
  for (const group of YEMENI_LEGAL_SYNONYM_GROUPS) {
    const normGroup = group.map((g) => normalizeArabicText(g)).filter(Boolean);
    for (const term of normGroup) {
      const others = normGroup.filter((o) => o !== term);
      const existing = map.get(term) ?? [];
      map.set(term, Array.from(new Set([...existing, ...others])));
    }
  }
  return map;
})();

const HINDI_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

export function normalizeHindiNumerals(input: string): string {
  return (input || "")
    .replace(/[٠-٩]/g, (d) => String(HINDI_DIGITS.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)));
}

const LEGAL_SPELLING_DICTIONARY: ReadonlyArray<readonly [RegExp, string]> = [
  [/(^|[^\p{L}\p{N}])(?:الماه|الماده|ماده)(?=[^\p{L}\p{N}]|$)/gu, "$1المادة"],
  [/(^|[^\p{L}\p{N}])م\s*[./]\s*(?=\d)/gu, "$1المادة "],
  [/(^|[^\p{L}\p{N}])(?:المرفعات|مرفعات)(?=[^\p{L}\p{N}]|$)/gu, "$1المرافعات"],
  [/(^|[^\p{L}\p{N}])(?:الجزايه|الجزائيه)(?=[^\p{L}\p{N}]|$)/gu, "$1الجزائية"],
  [/(^|[^\p{L}\p{N}])(?:جزايه|جزائيه)(?=[^\p{L}\p{N}]|$)/gu, "$1جزائية"],
  [/(^|[^\p{L}\p{N}])الاثبات(?=[^\p{L}\p{N}]|$)/gu, "$1الإثبات"],
  [/(^|[^\p{L}\p{N}])اثبات(?=[^\p{L}\p{N}]|$)/gu, "$1إثبات"],
  [/(^|[^\p{L}\p{N}])الاحوال(?=[^\p{L}\p{N}]|$)/gu, "$1الأحوال"],
  [/(^|[^\p{L}\p{N}])احوال(?=[^\p{L}\p{N}]|$)/gu, "$1أحوال"],
];

/**
 * تطبيع موحد لاستعلام المستخدم: يحول الأرقام المشرقية والفارسية إلى أرقام عربية قياسية
 * ويصحح الأخطاء الإملائية الشائعة للمفردات القانونية دون المساس بسياق الجملة.
 */
export function normalizeLegalQueryInput(input: string): string {
  let out = normalizeHindiNumerals(input || "")
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[ \t]+/g, " ")
    .trim();
  if (!out) return "";
  for (const [pattern, replacement] of LEGAL_SPELLING_DICTIONARY) {
    out = out.replace(pattern, replacement);
  }
  return out.replace(/[ \t]+/g, " ").trim();
}

/**
 * بصمة نصية سريعة وحتمية (تعمل في المتصفح والخادم) لاكتشاف تغيّر المحتوى قبل إعادة التضمين
 */
export function computeContentHash(input: string): string {
  const clean = (input || "").replace(/\r\n/g, "\n").trim();
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < clean.length; i += 1) {
    const c = clean.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `fnv1a_${(h1 >>> 0).toString(16).padStart(8, "0")}${(h2 >>> 0).toString(16).padStart(8, "0")}_${clean.length}`;
}

/**
 * تطبيع النص العربي لتحسين دقة البحث الدلالي والكلمات المفتاحية في محرك RAG
 */
export function normalizeArabicText(input: string): string {
  return normalizeHindiNumerals(input || "")
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "") // إزالة التشكيل والمد
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function extractQueryTerms(query: string): string[] {
  const normalized = normalizeArabicText(normalizeLegalQueryInput(query));
  if (!normalized) return [];
  const rawTerms = normalized.split(" ");
  const unique = new Set<string>();
  for (const term of rawTerms) {
    if (term.length < 2) continue;
    if (ARABIC_STOP_WORDS.has(term)) continue;
    unique.add(term);
    if (term.startsWith("ال") && term.length > 4) {
      unique.add(term.slice(2));
    } else if (
      (term.startsWith("وال") || term.startsWith("بال") || term.startsWith("لل")) &&
      term.length > 5
    ) {
      unique.add(term.slice(3));
    }
  }
  return Array.from(unique);
}

/**
 * توسيع مصطلحات الاستعلام بمرادفاتها القانونية اليمنية المعتمدة
 */
export function expandYemeniLegalTerms(primaryTerms: string[], normalizedQuery = ""): string[] {
  const expanded = new Set<string>();
  for (const term of primaryTerms) {
    const syns = NORMALIZED_SYNONYM_MAP.get(term);
    if (syns) {
      for (const s of syns) {
        if (!primaryTerms.includes(s)) expanded.add(s);
      }
    }
  }
  if (normalizedQuery) {
    for (const [key, syns] of NORMALIZED_SYNONYM_MAP.entries()) {
      if (key.includes(" ") && normalizedQuery.includes(key)) {
        for (const s of syns) {
          if (!primaryTerms.includes(s)) expanded.add(s);
        }
      }
    }
  }
  return Array.from(expanded);
}

/**
 * تصنيف اكتمال نص المصدر القانوني: مكتمل / ناقص / عنوان فقط
 */
export function classifyKnowledgeSourceStatus(
  src: Pick<KnowledgeSourceRecord, "title" | "content">,
): KnowledgeSourceStatus {
  const content = (src.content || "").trim();
  if (content.length < TITLE_ONLY_MAX_CHARS) {
    return "title_only";
  }
  if (content.length < INCOMPLETE_MAX_CHARS) {
    return "incomplete";
  }
  return "complete";
}

const TITLE_ONLY_PLACEHOLDER_RE =
  /(?:عنوان فقط|لا يوجد نص|بدون نص|يحتاج نص|قيد الإضافة|سيتم إضافة النص|ملف مرفق فقط)/i;

/**
 * تحديد ما إذا كان المصدر مجرد عنوان أو نص غير صالح للاسترجاع
 */
export function isTitleOnlyStub(
  src: Pick<KnowledgeSourceRecord, "title" | "content" | "verification_status">,
  strictMinChars = 0,
): boolean {
  if (src.verification_status === "title_only") return true;
  const content = (src.content || "").trim();
  if (!content) return true;
  if (TITLE_ONLY_PLACEHOLDER_RE.test(content) && content.length < 300) return true;
  if (strictMinChars > 0 && content.length < strictMinChars) return true;

  if (content.length < TITLE_ONLY_MAX_CHARS) {
    // إذا كان النص يحتوي على رقم مادة صريح فهو مادة صالحة في الاختبارات أو المقتطفات المركزة
    if (/(?:^|\s)(?:المادة|مادة|م\/)\s*\(?\s*[0-9٠-٩]+/.test(content)) {
      return false;
    }
    const normTitle = normalizeArabicText(src.title || "");
    const normContent = normalizeArabicText(content);
    if (!normContent) return true;
    if (normTitle && (normContent === normTitle || normTitle.includes(normContent))) {
      return true;
    }
    if (normTitle) {
      const titleWords = normTitle.split(" ").filter((w) => w.length > 2);
      const contentWords = normContent.split(" ").filter((w) => w.length > 2);
      if (titleWords.length > 0 && contentWords.length > 0) {
        const overlap = contentWords.filter((w) => titleWords.includes(w)).length;
        if (overlap / contentWords.length >= 0.72 && contentWords.length <= 14) {
          return true;
        }
      }
    }
  }
  return false;
}

/**
 * اكتشاف ما إذا كان السؤال يشير إلى قانون مسجل في المكتبة كـ «عنوان فقط – يحتاج نصاً»
 */
export function findMentionedTitleOnlySources(
  query: string,
  sources: KnowledgeSourceRecord[],
): KnowledgeSourceRecord[] {
  const normQ = normalizeArabicText(query);
  if (!normQ) return [];
  const qTerms = extractQueryTerms(query).filter((t) => t.length >= 3);
  if (qTerms.length === 0) return [];

  const matched: KnowledgeSourceRecord[] = [];
  for (const src of sources || []) {
    if (classifyKnowledgeSourceStatus(src) !== "title_only") continue;
    const normTitle = normalizeArabicText(src.title || "");
    if (!normTitle || normTitle.length < 5) continue;

    // تجاهل الكلمات العامة جداً مثل "قانون" و"اليمني" عند التحقق من تطابق اسم القانون
    const distinctiveTitleTerms = extractQueryTerms(src.title || "").filter(
      (t) =>
        t.length >= 3 &&
        ![
          "قانون",
          "القانون",
          "يمني",
          "اليمني",
          "اليمنيه",
          "الجمهوريه",
          "لسنه",
          "رقم",
          "تعديلات",
          "لائحه",
        ].includes(t),
    );
    if (distinctiveTitleTerms.length === 0) continue;

    const hitCount = distinctiveTitleTerms.filter(
      (t) => qTerms.includes(t) || normQ.includes(t),
    ).length;
    if (hitCount >= Math.min(2, distinctiveTitleTerms.length) || normQ.includes(normTitle)) {
      matched.push(src);
    }
  }
  return matched;
}

const ARTICLE_HEADER_LINE_RE =
  /^\s*(?:[#>*•\-–—"«]+)?\s*(?:المادة|مادة|م\s*\/)\s*\(?\s*([0-9٠-٩]+(?:\s*(?:مكرر(?:\s*[0-9٠-٩]+|\s*[أ-ي])?|أ|ب|ج))?)\s*\)?(?:["»*]+)?(?:\s*[:：\-–—.])?/i;

const PART_HEADING_LINE_RE =
  /^\s*(?:[#>*•-]+)?\s*(?:الكتاب|الباب)\s+(?:الأول|الثاني|الثالث|الرابع|الخامس|السادس|السابع|الثامن|التاسع|العاشر|[0-9٠-٩]+|\([^)]+\))[^\n]{0,120}$/;

const CHAPTER_HEADING_LINE_RE =
  /^\s*(?:[#>*•-]+)?\s*(?:الفصل|الفرع|المبحث)\s+(?:الأول|الثاني|الثالث|الرابع|الخامس|السادس|السابع|الثامن|التاسع|العاشر|[0-9٠-٩]+|\([^)]+\))[^\n]{0,120}$/;

const SECTION_HEADING_LINE_RE =
  /^\s*(?:[#>*•-]+)?\s*(?:الكتاب|الباب|الفصل|الفرع|المبحث)\s+(?:الأول|الثاني|الثالث|الرابع|الخامس|السادس|السابع|الثامن|التاسع|العاشر|[0-9٠-٩]+|\([^)]+\))[^\n]{0,120}$/;

const INLINE_PROSE_BEFORE_ARTICLE_RE =
  /(?:إلى|الى|من|وفق|وفقا|وفقاً|حسب|بحسب|نص|أحكام|احكام|تطبيق|تعديل|بموجب|بدلالة|تحت|عملاً|عملا|في|على|عن|ضد|بـ)\s*$/;

function stripHeadingDecoration(line: string): string {
  return line
    .replace(/^\s*(?:[#>*•]+|\*\*)+/, "")
    .replace(/\*\*\s*$/, "")
    .trim();
}

function formatPartAndChapter(
  partTitle: string | null,
  chapterTitle: string | null,
): string | null {
  if (partTitle && chapterTitle) return `${partTitle} — ${chapterTitle}`;
  return partTitle || chapterTitle || null;
}

function splitLongTextOnParagraphs(text: string, maxChars: number, overlap: number): string[] {
  const clean = text.trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const doubleNewlineParas = clean
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  // إذا كانت المادة مكتوبة بأسطر مفردة طويلة (> maxChars)، نقسّمها أولاً عند الأسطر قبل اللجوء للجمل
  const paragraphs: string[] = [];
  for (const para of doubleNewlineParas) {
    if (para.length > maxChars && para.includes("\n")) {
      paragraphs.push(
        ...para
          .split(/\n+/)
          .map((l) => l.trim())
          .filter(Boolean),
      );
    } else {
      paragraphs.push(para);
    }
  }

  const pieces: string[] = [];
  let current = "";

  const pushPiece = (val: string) => {
    const trimmed = val.trim();
    if (trimmed) pieces.push(trimmed);
  };

  for (const para of paragraphs) {
    if (para.length > maxChars) {
      if (current) {
        pushPiece(current);
        current = "";
      }
      // محاولة التقسيم عند حدود الجمل أولاً قبل المسافات
      let start = 0;
      while (start < para.length) {
        let end = Math.min(start + maxChars, para.length);
        if (end < para.length) {
          const sliceWindow = para.slice(start, end);
          const sentenceBreak = Math.max(
            sliceWindow.lastIndexOf("."),
            sliceWindow.lastIndexOf("؛"),
            sliceWindow.lastIndexOf("\n"),
          );
          if (sentenceBreak > maxChars * 0.45) {
            end = start + sentenceBreak + 1;
          } else {
            const lastSpace = para.lastIndexOf(" ", end);
            if (lastSpace > start + maxChars * 0.5) {
              end = lastSpace;
            }
          }
        }
        pushPiece(para.slice(start, end));
        if (end >= para.length) break;
        start = Math.max(end - overlap, start + 1);
      }
      continue;
    }

    if (!current) {
      current = para;
    } else if (current.length + para.length + 2 <= maxChars) {
      current = `${current}\n\n${para}`;
    } else {
      pushPiece(current);
      const tail = overlap > 0 ? current.slice(-overlap).trim() : "";
      current = tail && tail.length + para.length + 2 <= maxChars ? `${tail}\n${para}` : para;
    }
  }

  if (current) pushPiece(current);
  return pieces;
}

export interface ChunkLegalOptions {
  lawName?: string | null;
  statuteMaxChars?: number;
  maxChars?: number;
  overlap?: number;
}

/**
 * تقسيم هيكلي متقدم للوثائق القانونية مع استخراج البيانات الوصفية لكل مقطع:
 * - القوانين واللوائح: تقسيم صارم على حدود المواد (مادة/المادة/م/) بالأرقام العربية والهندية،
 *   كل مقطع = مادة كاملة، وإذا تجاوزت 1500 حرف تُقسَّم عند الفقرات مع تكرار «اسم القانون – رقم المادة».
 * - النصوص غير القانونية (أبحاث/مقالات/أحكام): تقسيم بالفقرات والتداخل القياسي (650 / 90).
 */
export function chunkLegalTextWithMetadata(
  text: string,
  options: ChunkLegalOptions = {},
): LegalChunkMetadata[] {
  const clean = (text || "").replace(/\r\n?/g, "\n").trim();
  if (!clean) return [];

  const maxChars = options.maxChars ?? 650;
  const overlap = options.overlap ?? 90;
  const statuteMaxChars = options.statuteMaxChars ?? STATUTE_ARTICLE_MAX_CHARS;
  const lawName = options.lawName?.trim() || null;

  // إدخال فاصل سطر واضح فقط قبل بداية مادة حقيقية ملتصقة بسطر سابق (لا قبل الإشارات النثرية مثل «وفق المادة 12»)
  const lineReady = clean.replace(
    /([^\n]{1,60})\s+(?=(?:المادة|مادة|م\s*\/)\s*\(?\s*[0-9٠-٩]+(?:\s*(?:مكرر(?:\s*[0-9٠-٩]+|\s*[أ-ي])?|أ|ب|ج))?\s*\)?\s*[:：\-–—.])/g,
    (full, prefix: string) => {
      if (INLINE_PROSE_BEFORE_ARTICLE_RE.test(prefix)) {
        return full;
      }
      return `${prefix}\n`;
    },
  );

  const lines = lineReady.split("\n");
  const articleStartIndices: number[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    if (ARTICLE_HEADER_LINE_RE.test(lines[i] || "")) {
      articleStartIndices.push(i);
    }
  }

  const isStatute = articleStartIndices.length >= 1;

  if (!isStatute) {
    const rawChunks = splitLongTextOnParagraphs(clean, maxChars, overlap);
    let currentPart: string | null = null;
    let currentChapter: string | null = null;
    return rawChunks.map((content, chunkIndex) => {
      for (const l of content.split("\n")) {
        const cleanLine = stripHeadingDecoration(l);
        if (PART_HEADING_LINE_RE.test(l.trim())) {
          currentPart = cleanLine;
          currentChapter = null;
        } else if (CHAPTER_HEADING_LINE_RE.test(l.trim())) {
          currentChapter = cleanLine;
        }
      }
      const norm = normalizeArabicText(content);
      return {
        content,
        chunkIndex,
        lawName,
        articleNumber: null,
        sectionHeading: formatPartAndChapter(currentPart, currentChapter),
        partTitle: currentPart,
        chapterTitle: currentChapter,
        isStatute: false,
        tokenCount: Math.max(1, norm ? norm.split(" ").length : 1),
        contentHash: computeContentHash(content),
      };
    });
  }

  // مسار القوانين: بناء كل مادة بوصفها وحدة مستقلة مع الباب والفصل الحاكمين لها
  interface ArticleBlock {
    articleNumber: string | null;
    sectionHeading: string | null;
    partTitle: string | null;
    chapterTitle: string | null;
    lines: string[];
  }

  const blocks: ArticleBlock[] = [];
  let activePart: string | null = null;
  let activeChapter: string | null = null;
  let currentBlock: ArticleBlock | null = null;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    const artMatch = trimmed.match(ARTICLE_HEADER_LINE_RE);

    if (artMatch) {
      if (currentBlock && currentBlock.lines.join("\n").trim()) {
        blocks.push(currentBlock);
      }
      const normalizedNum = normalizeHindiNumerals(artMatch[1] || "")
        .replace(/\s+/g, " ")
        .trim();
      currentBlock = {
        articleNumber: normalizedNum,
        sectionHeading: formatPartAndChapter(activePart, activeChapter),
        partTitle: activePart,
        chapterTitle: activeChapter,
        lines: [rawLine],
      };
      continue;
    }

    if (SECTION_HEADING_LINE_RE.test(trimmed)) {
      const cleanHeading = stripHeadingDecoration(trimmed);
      if (PART_HEADING_LINE_RE.test(trimmed)) {
        activePart = cleanHeading;
        activeChapter = null;
      } else if (CHAPTER_HEADING_LINE_RE.test(trimmed)) {
        activeChapter = cleanHeading;
      }
      if (!currentBlock) {
        continue;
      }
      // عنوان باب أو فصل جديد بعد نهاية مادة ينتمي للمادة التالية وليس السابقة
      const hasBody = currentBlock.lines.length > 1;
      if (hasBody) {
        blocks.push(currentBlock);
        currentBlock = null;
        continue;
      }
    }

    if (!currentBlock) {
      if (!trimmed) continue;
      currentBlock = {
        articleNumber: null,
        sectionHeading: formatPartAndChapter(activePart, activeChapter),
        partTitle: activePart,
        chapterTitle: activeChapter,
        lines: [rawLine],
      };
    } else {
      currentBlock.lines.push(rawLine);
    }
  }

  if (currentBlock && currentBlock.lines.join("\n").trim()) {
    blocks.push(currentBlock);
  }

  const result: LegalChunkMetadata[] = [];
  let chunkIndex = 0;

  for (const block of blocks) {
    const body = block.lines.join("\n").trim();
    if (!body) continue;

    // تجاهل المقدمات شديدة القصر (< 20 حرفاً) ما لم تكن المادة نفسها
    if (!block.articleNumber && body.length < 20 && blocks.length > 1) {
      continue;
    }

    if (!block.articleNumber) {
      const subParts = splitLongTextOnParagraphs(body, maxChars, overlap);
      for (const part of subParts) {
        const norm = normalizeArabicText(part);
        result.push({
          content: part,
          chunkIndex,
          lawName,
          articleNumber: null,
          sectionHeading: block.sectionHeading,
          partTitle: block.partTitle,
          chapterTitle: block.chapterTitle,
          isStatute: true,
          tokenCount: Math.max(1, norm ? norm.split(" ").length : 1),
          contentHash: computeContentHash(part),
        });
        chunkIndex += 1;
      }
      continue;
    }

    const headerPrefix = lawName
      ? `${lawName} – المادة (${block.articleNumber})`
      : `المادة (${block.articleNumber})`;

    if (body.length <= statuteMaxChars) {
      const norm = normalizeArabicText(body);
      result.push({
        content: body,
        chunkIndex,
        lawName,
        articleNumber: block.articleNumber,
        sectionHeading: block.sectionHeading,
        partTitle: block.partTitle,
        chapterTitle: block.chapterTitle,
        isStatute: true,
        tokenCount: Math.max(1, norm ? norm.split(" ").length : 1),
        contentHash: computeContentHash(body),
      });
      chunkIndex += 1;
    } else {
      // مادة أطول من 1500 حرف: تقسيم على حدود الفقرات مع تكرار «اسم القانون – رقم المادة» في بداية كل جزء
      const headerBudget = headerPrefix.length + 18;
      const effectivePartCap = Math.max(400, statuteMaxChars - headerBudget);
      const subParts = splitLongTextOnParagraphs(body, effectivePartCap, 0);
      subParts.forEach((part, idx) => {
        const cleanPart = part.trim();
        const needsHeader = idx > 0 || (lawName ? !cleanPart.includes(lawName) : false);
        const formatted = needsHeader
          ? `${headerPrefix}${idx > 0 ? ` (تابع ${idx + 1}/${subParts.length})` : ""}:\n${cleanPart}`
          : cleanPart;
        const norm = normalizeArabicText(formatted);
        result.push({
          content: formatted,
          chunkIndex,
          lawName,
          articleNumber: block.articleNumber,
          sectionHeading: block.sectionHeading,
          partTitle: block.partTitle,
          chapterTitle: block.chapterTitle,
          isStatute: true,
          tokenCount: Math.max(1, norm ? norm.split(" ").length : 1),
          contentHash: computeContentHash(formatted),
        });
        chunkIndex += 1;
      });
    }
  }

  return result;
}

/**
 * تقسيم النصوص القانونية على حدود المواد (مادة/المادة/م/) مع الحفاظ على التوافق الكامل.
 */
export function chunkLegalText(
  text: string,
  maxChars = 650,
  overlap = 90,
  options?: { lawName?: string | null; statuteMaxChars?: number },
): string[] {
  return chunkLegalTextWithMetadata(text, {
    maxChars,
    overlap,
    lawName: options?.lawName,
    statuteMaxChars: options?.statuteMaxChars ?? STATUTE_ARTICLE_MAX_CHARS,
  }).map((c) => c.content);
}

function countOccurrences(haystack: string, needle: string): number {
  if (!needle) return 0;
  let count = 0;
  let pos = 0;
  while ((pos = haystack.indexOf(needle, pos)) !== -1) {
    count += 1;
    pos += needle.length;
  }
  return count;
}

export interface ScoreChunkOptions {
  idfMap?: Map<string, number>;
  avgChunkTokens?: number;
  synonymTerms?: string[];
  category?: string | null;
  preferredCategory?: string | null;
  articleNumber?: string | null;
}

const CANONICAL_LAW_ALIASES: ReadonlyArray<{ pattern: RegExp; canonical: string }> = [
  {
    pattern: /(?:^|[^\p{L}\p{N}])(?:الإجراءات\s+الجزائية|الاجراءات\s+الجزائية)(?=[^\p{L}\p{N}]|$)/u,
    canonical: "الإجراءات الجزائية",
  },
  {
    pattern:
      /(?:^|[^\p{L}\p{N}])(?:المرافعات(?:\s+والتنفيذ(?:\s+المدني)?)?|مرافعات)(?=[^\p{L}\p{N}]|$)/u,
    canonical: "المرافعات",
  },
  {
    pattern: /(?:^|[^\p{L}\p{N}])(?:الجرائم\s+والعقوبات|العقوبات|عقوبات)(?=[^\p{L}\p{N}]|$)/u,
    canonical: "العقوبات",
  },
  { pattern: /(?:^|[^\p{L}\p{N}])(?:الجزائية|جزائية)(?=[^\p{L}\p{N}]|$)/u, canonical: "الجزائية" },
  {
    pattern: /(?:^|[^\p{L}\p{N}])(?:الإثبات(?:\s+الشرعي)?|إثبات)(?=[^\p{L}\p{N}]|$)/u,
    canonical: "الإثبات",
  },
  {
    pattern: /(?:^|[^\p{L}\p{N}])(?:الأحوال(?:\s+الشخصية)?|أحوال(?:\s+شخصية)?)(?=[^\p{L}\p{N}]|$)/u,
    canonical: "الأحوال",
  },
  {
    pattern: /(?:^|[^\p{L}\p{N}])(?:القانون\s+المدني|من\s+المدني|مدني)(?=[^\p{L}\p{N}]|$)/u,
    canonical: "المدني",
  },
  {
    pattern: /(?:^|[^\p{L}\p{N}])(?:التجارة|التجاري|تجاري|تجارة)(?=[^\p{L}\p{N}]|$)/u,
    canonical: "التجاري",
  },
  {
    pattern: /(?:^|[^\p{L}\p{N}])(?:قانون\s+العمل|من\s+العمل)(?=[^\p{L}\p{N}]|$)/u,
    canonical: "العمل",
  },
  { pattern: /(?:^|[^\p{L}\p{N}])(?:التحكيم|تحكيم)(?=[^\p{L}\p{N}]|$)/u, canonical: "التحكيم" },
  { pattern: /(?:^|[^\p{L}\p{N}])(?:الشركات|شركات)(?=[^\p{L}\p{N}]|$)/u, canonical: "الشركات" },
  {
    pattern: /(?:^|[^\p{L}\p{N}])(?:السجل\s+العقاري|سجل\s+عقاري)(?=[^\p{L}\p{N}]|$)/u,
    canonical: "السجل العقاري",
  },
  {
    pattern: /(?:^|[^\p{L}\p{N}])(?:الاستثمار|استثمار)(?=[^\p{L}\p{N}]|$)/u,
    canonical: "الاستثمار",
  },
  { pattern: /(?:^|[^\p{L}\p{N}])(?:الزكاة|زكاة)(?=[^\p{L}\p{N}]|$)/u, canonical: "الزكاة" },
  {
    pattern: /(?:^|[^\p{L}\p{N}])(?:الرسوم\s+القضائية|رسوم\s+قضائية)(?=[^\p{L}\p{N}]|$)/u,
    canonical: "الرسوم القضائية",
  },
  {
    pattern:
      /(?:^|[^\p{L}\p{N}])(?:منع\s+المعاملات\s+الربوية|المعاملات\s+الربوية)(?=[^\p{L}\p{N}]|$)/u,
    canonical: "منع المعاملات الربوية",
  },
  {
    pattern: /(?:^|[^\p{L}\p{N}])(?:المصارف\s+الإسلامية|مصارف\s+إسلامية)(?=[^\p{L}\p{N}]|$)/u,
    canonical: "المصارف الإسلامية",
  },
  {
    pattern: /(?:^|[^\p{L}\p{N}])(?:السلطة\s+القضائية)(?=[^\p{L}\p{N}]|$)/u,
    canonical: "السلطة القضائية",
  },
  {
    pattern: /(?:^|[^\p{L}\p{N}])(?:المؤجر\s+والمستأجر|الإيجارات)(?=[^\p{L}\p{N}]|$)/u,
    canonical: "المؤجر والمستأجر",
  },
  {
    pattern: /(?:^|[^\p{L}\p{N}])(?:القضاء\s+الإداري)(?=[^\p{L}\p{N}]|$)/u,
    canonical: "القضاء الإداري",
  },
];

const ADJACENT_LAW_NAMES_GROUP =
  "الإجراءات\\s+الجزائية|الاجراءات\\s+الجزائية|المرافعات(?:\\s+والتنفيذ(?:\\s+المدني)?)?|مرافعات|الجرائم\\s+والعقوبات|العقوبات|عقوبات|الجزائية|جزائية|الإثبات(?:\\s+الشرعي)?|إثبات|الأحوال(?:\\s+الشخصية)?|أحوال(?:\\s+شخصية)?|المدني|مدني|التجارة|التجاري|تجاري|العمل|التحكيم|تحكيم|الشركات|السجل\\s+العقاري|الاستثمار|الزكاة|الرسوم\\s+القضائية|القضاء\\s+الإداري";

function escapeRegExp(val: string): string {
  return val.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * استخراج أرقام المواد وأسماء القوانين الصريحة من سؤال المستخدم لتعزيز المطابقة
 * (يدعم الأرقام المشرقية والفارسية، الصيغ العامية/الأخطاء الإملائية الشائعة، والصيغ المختصرة)
 */
export function extractExplicitArticleAndLawHints(query: string): {
  articleNumbers: string[];
  lawHints: string[];
} {
  const norm = normalizeLegalQueryInput(query);
  if (!norm) {
    return { articleNumbers: [], lawHints: [] };
  }

  const articleNumbers: string[] = [];
  const pushArticle = (raw: string | undefined) => {
    const val = (raw || "").replace(/\s+/g, " ").trim();
    if (val && !articleNumbers.includes(val)) {
      articleNumbers.push(val);
    }
  };

  // 1. صيغة صريحة: المادة 86 / مادة (86) / م/86 / م. 86 / 86 مكرر
  const artRe =
    /(?:^|[^\p{L}\p{N}])(?:المادة|مادة|م\s*\/)\s*\(?\s*(\d+(?:\s*مكرر(?:\s*\d+|\s*[أ-ي])?|[أبج])?)\s*\)?/gu;
  let match: RegExpExecArray | null;
  while ((match = artRe.exec(norm)) !== null) {
    pushArticle(match[1]);
  }

  // 2. رقم متبوع مباشرة باسم القانون: "86 من المرافعات" أو "86 مكرر من قانون العقوبات"
  const numBeforeLawRe = new RegExp(
    `(?:^|[^\\p{L}\\p{N}])(\\d+(?:\\s*مكرر)?)\\s+من\\s+(?:قانون\\s+)?(?:${ADJACENT_LAW_NAMES_GROUP})(?=[^\\p{L}\\p{N}]|$)`,
    "gu",
  );
  while ((match = numBeforeLawRe.exec(norm)) !== null) {
    pushArticle(match[1]);
  }

  // 3. اسم قانون متبوع مباشرة برقم المادة: "المرافعات 86" أو "مرافعات 86"
  const lawBeforeNumRe = new RegExp(
    `(?:^|[^\\p{L}\\p{N}])(?:قانون\\s+)?(?:${ADJACENT_LAW_NAMES_GROUP})\\s+(\\d+(?:\\s*مكرر)?)(?=[^\\p{L}\\p{N}]|$)`,
    "gu",
  );
  while ((match = lawBeforeNumRe.exec(norm)) !== null) {
    pushArticle(match[1]);
  }

  const lawHints: string[] = [];
  const pushLawHint = (hint: string) => {
    const cleaned = hint.trim();
    if (cleaned.length >= 3 && !lawHints.includes(cleaned)) {
      lawHints.push(cleaned);
    }
  };

  for (const alias of CANONICAL_LAW_ALIASES) {
    if (alias.pattern.test(norm)) {
      pushLawHint(alias.canonical);
    }
  }

  // التقط اسم القانون بعد "قانون ..." أو "من ..." إذا لم يكن من الأسماء الموحدة أعلاه
  const explicitLawRe =
    /(?:قانون|من)\s+([^\s،.؛:؟\d]+(?:\s+(?!المادة|مادة|\d)[^\s،.؛:؟\d]+){0,2})/g;
  while ((match = explicitLawRe.exec(norm)) !== null) {
    const candidate = (match[1] || "").trim();
    if (!candidate || /^(?:المادة|مادة|قانون)$/.test(candidate)) continue;
    const normCand = normalizeArabicText(candidate);
    const alreadyCovered = lawHints.some((h) => {
      const nh = normalizeArabicText(h);
      return nh === normCand || normCand.includes(nh) || nh.includes(normCand);
    });
    if (!alreadyCovered && normCand.length >= 4) {
      pushLawHint(candidate);
    }
  }

  return { articleNumbers, lawHints };
}

function isChunkMatchingLawHint(
  normTitle: string,
  normChunkHead: string,
  lawHints: string[],
): boolean {
  for (const hint of lawHints) {
    const nh = normalizeArabicText(hint);
    if (!nh) continue;
    const bare = nh.startsWith("ال") ? nh.slice(2) : nh;
    if (normTitle.includes(nh) || (bare.length >= 4 && normTitle.includes(bare))) {
      return true;
    }
    if (normChunkHead.includes(nh) || (bare.length >= 4 && normChunkHead.includes(bare))) {
      return true;
    }
    if (
      nh === "الجزائيه" &&
      (normTitle.includes("العقوبات") || normTitle.includes("الاجراءات الجزائيه"))
    ) {
      return true;
    }
  }
  return false;
}

function isArticleDefinitionChunk(
  rawChunk: string,
  explicitArt: string,
  articleNumberMeta?: string | null,
): boolean {
  const normMeta = normalizeArabicText(articleNumberMeta || "");
  const normExplicit = normalizeArabicText(explicitArt);
  if (normMeta && normMeta === normExplicit) {
    return true;
  }
  const normalizedChunkText = normalizeHindiNumerals(rawChunk || "");
  const headerRe = new RegExp(
    `(?:^|\\n)\\s*(?:[#>*•\\-–—"«]+)?\\s*(?:المادة|مادة|م\\s*\\/)\\s*\\(?\\s*${escapeRegExp(explicitArt)}\\s*\\)?(?:["»*]+)?\\s*(?:[:：\\-–—.]|\\n|$)`,
    "i",
  );
  return headerRe.test(normalizedChunkText);
}

/**
 * حساب درجة مطابقة المقطع للاستعلام القانوني بمعادلة هجينة (BM25 + تطابق العبارة + أرقام المواد + اسم القانون + التصنيف)
 */
export function scoreLegalChunk(
  queryTerms: string[],
  normalizedQuery: string,
  chunk: string,
  title?: string | null,
  options?: ScoreChunkOptions,
): number {
  if (queryTerms.length === 0 && !normalizedQuery) return 0;
  const normChunk = normalizeArabicText(chunk);
  const normTitle = normalizeArabicText(title || "");
  const canonicalNormQuery = normalizeArabicText(normalizeLegalQueryInput(normalizedQuery));
  const chunkTokenLen = Math.max(1, normChunk.split(" ").length);
  const avgLen = Math.max(1, options?.avgChunkTokens ?? 65);
  const k1 = 1.4;
  const b = 0.65;

  let score = 0;

  if (canonicalNormQuery.length >= 6 && normChunk.includes(canonicalNormQuery)) {
    score += 18;
  }

  for (const term of queryTerms) {
    const tf = countOccurrences(normChunk, term);
    if (tf > 0) {
      const idf = options?.idfMap?.get(term) ?? (term.length >= 5 ? 1.8 : 1.2);
      const bm25 = (tf * (k1 + 1)) / (tf + k1 * (1 - b + b * (chunkTokenLen / avgLen)));
      score += bm25 * idf * 4;
    }
    if (normTitle.includes(term)) {
      score += 4.5;
    }
  }

  // مساهمة المرادفات القانونية اليمنية بوزن متدرج أقل من التطابق الأصلي
  if (options?.synonymTerms && options.synonymTerms.length > 0) {
    for (const syn of options.synonymTerms) {
      if (normChunk.includes(syn)) {
        score += 2.2;
      } else if (normTitle.includes(syn)) {
        score += 1.5;
      }
    }
  }

  // تعزيز أرقام المواد القانونية + وزن حاسم (+50) عند تطابق بداية المادة المطلوبة مع اسم القانون
  const { articleNumbers, lawHints } = extractExplicitArticleAndLawHints(normalizedQuery);
  const numbersInQuery = canonicalNormQuery.match(/\d+/g) || [];
  for (const num of numbersInQuery) {
    if (normChunk.includes(num)) score += 6.5;
  }

  const lawMatched =
    lawHints.length > 0 && isChunkMatchingLawHint(normTitle, normChunk.slice(0, 140), lawHints);

  for (const explicitArt of articleNumbers) {
    const isStartOfTargetArticle = isArticleDefinitionChunk(
      chunk,
      explicitArt,
      options?.articleNumber,
    );
    const normArtOnly = normalizeArabicText(explicitArt);
    if (isStartOfTargetArticle) {
      score += 18;
      if (lawMatched) {
        score += 50;
      }
    } else if (new RegExp(`(?:الماده|ماده|م)\\s*${escapeRegExp(normArtOnly)}\\b`).test(normChunk)) {
      score += 10;
    }
  }

  for (const lawHint of lawHints) {
    const nh = normalizeArabicText(lawHint);
    const bare = nh.startsWith("ال") ? nh.slice(2) : nh;
    if (normTitle.includes(nh) || (bare.length >= 4 && normTitle.includes(bare))) {
      score += 10;
    }
  }

  // تعزيز أولوية التصنيف عند تطابقه مع نوع القضية أو الفلتر المختار
  if (options?.preferredCategory && options?.category) {
    const normPref = normalizeArabicText(options.preferredCategory);
    const normCat = normalizeArabicText(options.category);
    if (normPref && normCat && (normPref.includes(normCat) || normCat.includes(normPref))) {
      score += 7;
    }
  }

  return Number(score.toFixed(3));
}

/**
 * دمج ترتيبين (الاسترجاع الحرفي BM25 + الاسترجاع الدلالي Vector) باستخدام خوارزمية Reciprocal Rank Fusion
 */
export function reciprocalRankFusion<
  T extends { sourceId: string; chunkIndex: number; score: number },
>(rankedLists: Array<{ items: T[]; weight?: number }>, rrfK = 60): T[] {
  const fused = new Map<string, { item: T; rrfScore: number }>();

  for (const list of rankedLists) {
    const weight = list.weight ?? 1;
    list.items.forEach((item, rankIdx) => {
      const key = `${item.sourceId}::${item.chunkIndex}`;
      const contribution = weight / (rrfK + rankIdx + 1);
      const existing = fused.get(key);
      if (existing) {
        existing.rrfScore += contribution;
        if (item.score > existing.item.score) {
          existing.item = {
            ...existing.item,
            ...item,
          };
        }
      } else {
        fused.set(key, {
          item: { ...item },
          rrfScore: contribution,
        });
      }
    });
  }

  return Array.from(fused.values())
    .sort((a, b) => b.rrfScore - a.rrfScore)
    .map((entry) => ({
      ...entry.item,
      score: Number((entry.rrfScore * 1000).toFixed(3)),
    }));
}

/**
 * بناء استعلام RAG يراعي آخر دورتين في المحادثة لفهم أسئلة المتابعة
 */
export function buildMultiTurnRagQuery(
  messages: Array<{ role: "user" | "assistant"; content: string }>,
): string {
  const clean = (messages || []).filter((m) => m.content?.trim());
  if (clean.length === 0) return "";
  const latest = clean[clean.length - 1]!;
  if (clean.length === 1) return latest.content.trim();

  // أخذ آخر دورتين (بحد أقصى 4 رسائل: سؤال + جواب + سؤال + جواب/سؤال حالي)
  const tail = clean.slice(-4, -1);
  const contextSnippets = tail
    .map((m) =>
      m.content
        .replace(/^#{1,4}\s+/gm, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, m.role === "user" ? 220 : 180),
    )
    .filter(Boolean);

  if (contextSnippets.length === 0) return latest.content.trim();
  return `${latest.content.trim()} | سياق المحادثة القريب: ${contextSnippets.join(" — ")}`;
}

export interface RetrieveKnowledgeOptions {
  preferredCategory?: string | null;
  strictExcludeTitleOnly?: boolean;
  maxContextChars?: number;
}

/**
 * استرجاع أفضل المقاطع المعرفية من قاعدة knowledge_sources وصياغة كتلة السياق (RAG Context)
 */
export function retrieveRelevantKnowledge(
  query: string,
  sources: KnowledgeSourceRecord[],
  topK = DEFAULT_RAG_TOP_K,
  options?: RetrieveKnowledgeOptions,
): RagRetrievalResult {
  const strictMinChars = options?.strictExcludeTitleOnly ? TITLE_ONLY_MAX_CHARS : 0;
  const indexedSources = (sources || []).filter(
    (s) => s.indexed !== false && Boolean(s.content?.trim()) && !isTitleOnlyStub(s, strictMinChars),
  );
  if (indexedSources.length === 0 || !query.trim()) {
    return { matches: [], contextBlock: "" };
  }

  const cleanQuery = normalizeLegalQueryInput(query);
  const normalizedQuery = normalizeArabicText(cleanQuery);
  const queryTerms = extractQueryTerms(cleanQuery);
  const synonymTerms = expandYemeniLegalTerms(queryTerms, normalizedQuery);

  const chunkEntries: Array<{
    src: KnowledgeSourceRecord;
    excerpt: string;
    normExcerpt: string;
    tokenLen: number;
    chunkIndex: number;
    articleNumber: string | null;
    sectionHeading: string | null;
  }> = [];

  for (const src of indexedSources) {
    const chunks = chunkLegalTextWithMetadata(src.content || "", {
      lawName: src.title,
      statuteMaxChars: STATUTE_ARTICLE_MAX_CHARS,
    });
    chunks.forEach((meta) => {
      const normExcerpt = normalizeArabicText(meta.content);
      chunkEntries.push({
        src,
        excerpt: meta.content,
        normExcerpt,
        tokenLen: Math.max(1, normExcerpt.split(" ").length),
        chunkIndex: meta.chunkIndex,
        articleNumber: meta.articleNumber,
        sectionHeading: meta.sectionHeading,
      });
    });
  }

  const N = Math.max(1, chunkEntries.length);
  const avgChunkTokens =
    chunkEntries.reduce((sum, item) => sum + item.tokenLen, 0) / Math.max(1, chunkEntries.length);

  const idfMap = new Map<string, number>();
  for (const term of queryTerms) {
    let df = 0;
    for (const item of chunkEntries) {
      if (item.normExcerpt.includes(term)) df += 1;
    }
    const idf = Math.log((N - df + 0.5) / (df + 0.5) + 1);
    idfMap.set(term, Math.max(0.6, idf));
  }

  const candidates: RagMatch[] = [];

  for (const item of chunkEntries) {
    const score = scoreLegalChunk(queryTerms, normalizedQuery, item.excerpt, item.src.title, {
      idfMap,
      avgChunkTokens,
      synonymTerms,
      category: item.src.category,
      preferredCategory: options?.preferredCategory,
      articleNumber: item.articleNumber,
    });
    if (score > 0) {
      const matchedTerms = [
        ...queryTerms.filter((t) => item.normExcerpt.includes(t)),
        ...synonymTerms.filter((s) => item.normExcerpt.includes(s)).map((s) => `مرادف: ${s}`),
      ].slice(0, 6);
      candidates.push({
        sourceId: item.src.id,
        title: item.src.title || "مرجع قانوني",
        category: item.src.category ?? null,
        excerpt: item.excerpt,
        score,
        chunkIndex: item.chunkIndex,
        matchedTerms,
        articleNumber: item.articleNumber,
        sectionHeading: item.sectionHeading,
        lawNumber: item.src.law_number ?? null,
        jurisdictionScope: item.src.jurisdiction_scope ?? null,
        retrievalMethod: "lexical",
      });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  const matches = candidates.slice(0, topK);

  if (matches.length === 0) {
    return { matches: [], contextBlock: "" };
  }

  const maxTotalChars = options?.maxContextChars ?? MAX_RAG_CONTEXT_CHARS;
  const lines: string[] = [];
  let charBudget = 0;

  for (let i = 0; i < matches.length; i += 1) {
    const m = matches[i]!;
    const catLabel = m.category ? ` (${m.category})` : "";
    const scopeLabel = m.jurisdictionScope ? ` — النطاق: ${m.jurisdictionScope}` : "";
    const entry = `[مرجع RAG #${i + 1} — ${m.title}${catLabel}${scopeLabel}]:\n${m.excerpt}`;
    if (lines.length > 0 && charBudget + entry.length > maxTotalChars) {
      break;
    }
    lines.push(entry);
    charBudget += entry.length;
  }

  const contextBlock = `=== سياق معرفي مسترجع من قاعدة المعرفة القانونية (RAG) ===
استند عند الاقتضاء إلى النصوص والمواد المرجعية المعتمدة أدناه واذكر اسم المصدر أو رقم المادة بوضوح:

${lines.join("\n\n")}`;

  return { matches, contextBlock };
}

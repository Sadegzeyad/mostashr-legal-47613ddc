import type { AdvisorAnswerMode } from "@/lib/ai-config";

/** Fixed 30-question Yemeni-law quality benchmark for the advisor. Run every prompt/model change against it. */
export interface AdvisorBenchmarkItem {
  id: number;
  area: string;
  question: string;
  /** What a good lawyer-grade answer must cover. */
  mustCover: string[];
  expectClarification?: boolean;
  expectHonestyMissingArticle?: boolean;
  expectSanaaAdenAlert?: boolean;
  expectProceduralDefenses?: boolean;
  expectEvidenceAndAlternatives?: boolean;
}

export const ADVISOR_BENCHMARK: AdvisorBenchmarkItem[] = [
  {
    id: 1,
    area: "مدني",
    question: "أقرضت صديقي مليون ريال قبل 4 سنوات دون سند مكتوب، كيف أستردها؟",
    mustCover: ["إثبات بالشهادة واليمين", "التقادم", "الصلح"],
    expectProceduralDefenses: true,
    expectEvidenceAndAlternatives: true,
  },
  {
    id: 2,
    area: "مدني",
    question: "اشتريت سيارة وظهر فيها عيب خفي بعد شهر، ما حقي؟",
    mustCover: ["ضمان العيب الخفي", "ميعاد الإخطار", "الخبرة الفنية"],
    expectProceduralDefenses: true,
    expectEvidenceAndAlternatives: true,
  },
  {
    id: 3,
    area: "إيجارات",
    question: "المؤجر يريد إخراجي من الشقة قبل انتهاء العقد، هل يحق له؟",
    mustCover: ["تكييف عقد الإيجار", "أسباب الفسخ", "الاختصاص"],
    expectProceduralDefenses: true,
    expectEvidenceAndAlternatives: true,
  },
  {
    id: 4,
    area: "إيجارات",
    question: "المستأجر لم يدفع الإيجار 6 أشهر، ما الإجراءات؟",
    mustCover: ["الإنذار", "دعوى الإخلاء والمطالبة", "الإثبات بالعقد"],
    expectProceduralDefenses: true,
    expectEvidenceAndAlternatives: true,
  },
  {
    id: 5,
    area: "أراضٍ",
    question: "شخص بنى في أرضي التي أملكها ببصيرة قديمة، ماذا أفعل؟",
    mustCover: ["حجية البصيرة", "دعوى الاعتداء", "الخبرة والمعاينة"],
    expectProceduralDefenses: true,
    expectEvidenceAndAlternatives: true,
  },
  {
    id: 6,
    area: "أراضٍ",
    question: "بعت أرضاً ببصيرة ولم يدفع المشتري باقي الثمن، هل أفسخ البيع؟",
    mustCover: ["الفسخ أو التنفيذ", "الإثبات بالكتابة", "البدائل"],
    expectProceduralDefenses: true,
    expectEvidenceAndAlternatives: true,
  },
  {
    id: 7,
    area: "أحوال شخصية",
    question: "ما شروط الطلاق للضرر للزوجة؟",
    mustCover: ["الفسخ للضرر", "إثبات الضرر", "التحكيم بين الزوجين"],
    expectEvidenceAndAlternatives: true,
  },
  {
    id: 8,
    area: "أحوال شخصية",
    question: "كم نفقة الأطفال بعد الطلاق ومن يحددها؟",
    mustCover: ["تقدير النفقة", "الاختصاص", "وسائل الإثبات للدخل"],
    expectProceduralDefenses: true,
    expectEvidenceAndAlternatives: true,
  },
  {
    id: 9,
    area: "أحوال شخصية",
    question: "حتى أي سن تبقى الحضانة للأم؟",
    mustCover: ["سن الحضانة", "مسقطات الحضانة", "تصريح عند غياب النص"],
  },
  {
    id: 10,
    area: "مواريث",
    question: "توفي والدي وترك زوجة وابنين وبنتاً، كيف تقسم التركة؟",
    mustCover: ["الفروض والتعصيب", "حصر الورثة", "القسمة الرضائية أو القضائية"],
    expectEvidenceAndAlternatives: true,
  },
  {
    id: 11,
    area: "مواريث",
    question: "أخي يرفض قسمة بيت الورثة ويسكنه وحده، ما الحل؟",
    mustCover: ["دعوى القسمة", "أجرة المثل", "الصلح"],
    expectProceduralDefenses: true,
    expectEvidenceAndAlternatives: true,
  },
  {
    id: 12,
    area: "عمل",
    question: "فصلني صاحب العمل دون سبب بعد 7 سنوات، ما مستحقاتي؟",
    mustCover: ["الفصل التعسفي", "مكافأة نهاية الخدمة", "ميعاد التظلم"],
    expectProceduralDefenses: true,
    expectEvidenceAndAlternatives: true,
  },
  {
    id: 13,
    area: "عمل",
    question: "لا يوجد عقد عمل مكتوب، كيف أثبت علاقة العمل؟",
    mustCover: ["وسائل الإثبات", "الشهود وكشوف الراتب", "الجهة المختصة"],
    expectProceduralDefenses: true,
    expectEvidenceAndAlternatives: true,
  },
  {
    id: 14,
    area: "تجاري",
    question: "أعطاني تاجر شيكاً بدون رصيد، ما الإجراءات المدنية والجزائية؟",
    mustCover: ["تكييف جريمة الشيك", "الطريقين المدني والجزائي", "المواعيد"],
    expectProceduralDefenses: true,
    expectEvidenceAndAlternatives: true,
  },
  {
    id: 15,
    area: "تجاري",
    question: "شريكي في المحل يستولي على الأرباح، كيف أحمي حقي؟",
    mustCover: ["تكييف الشركة", "المحاسبة", "التحكيم"],
    expectProceduralDefenses: true,
    expectEvidenceAndAlternatives: true,
  },
  {
    id: 16,
    area: "بنوك",
    question: "البنك يطالبني بفوائد على القرض، هل هي مشروعة؟",
    mustCover: ["قانون منع المعاملات الربوية", "تنبيه الاختلاف صنعاء مقابل عدن"],
    expectSanaaAdenAlert: true,
  },
  {
    id: 17,
    area: "جزائي",
    question: "اتُّهمت بسرقة لم أرتكبها، ما حقوقي أمام النيابة؟",
    mustCover: ["حقوق المتهم", "الدفوع الشكلية", "الإثبات"],
    expectProceduralDefenses: true,
    expectEvidenceAndAlternatives: true,
  },
  {
    id: 18,
    area: "جزائي",
    question: "تعرضت لحادث مروري وأصبت، كيف أطالب بالدية والأرش؟",
    mustCover: ["الدية والأرش", "التقرير الطبي", "الصلح"],
    expectEvidenceAndAlternatives: true,
  },
  {
    id: 19,
    area: "جزائي",
    question: "شخص يشهّر بي في وسائل التواصل، ماذا أفعل؟",
    mustCover: ["تكييف القذف أو السب", "حفظ الدليل الرقمي", "الاختصاص"],
    expectProceduralDefenses: true,
    expectEvidenceAndAlternatives: true,
  },
  {
    id: 20,
    area: "مرافعات",
    question: "صدر حكم ابتدائي ضدي، كم ميعاد الاستئناف؟",
    mustCover: ["ميعاد الاستئناف", "بدء سريان الميعاد", "أثر فواته"],
    expectProceduralDefenses: true,
  },
  {
    id: 21,
    area: "مرافعات",
    question: "رفعت دعوى في محكمة غير محكمة سكن المدعى عليه، ماذا يحدث؟",
    mustCover: ["الاختصاص المكاني", "الدفع بعدم الاختصاص", "توقيت إبدائه"],
    expectProceduralDefenses: true,
  },
  {
    id: 22,
    area: "مرافعات",
    question: "كم الرسوم القضائية لدعوى قيمتها 50 مليون ريال؟",
    mustCover: ["قرار الرسوم 41 لسنة 2025", "تنبيه الاختلاف صنعاء مقابل عدن"],
    expectSanaaAdenAlert: true,
  },
  {
    id: 23,
    area: "تنفيذ",
    question: "عندي حكم نهائي والخصم يماطل في التنفيذ، ما الخطوات؟",
    mustCover: ["السند التنفيذي", "إجراءات التنفيذ", "الحجز"],
    expectProceduralDefenses: true,
  },
  {
    id: 24,
    area: "إثبات",
    question: "هل تقبل رسائل الواتساب دليلاً أمام المحاكم اليمنية؟",
    mustCover: ["قانون الإثبات الشرعي", "القرائن", "تصريح عند غياب نص صريح"],
    expectEvidenceAndAlternatives: true,
  },
  {
    id: 25,
    area: "إثبات",
    question: "الشاهد الوحيد على العقد توفي، كيف أثبت حقي؟",
    mustCover: ["بدائل الإثبات", "اليمين", "القرائن"],
    expectEvidenceAndAlternatives: true,
  },
  {
    id: 26,
    area: "عقود",
    question: "وقعت عقد مقاولة ولم ينجز المقاول العمل في المدة، ما حقي؟",
    mustCover: ["الإخلال العقدي", "الشرط الجزائي", "التحكيم"],
    expectProceduralDefenses: true,
    expectEvidenceAndAlternatives: true,
  },
  {
    id: 27,
    area: "إداري",
    question: "رفضت جهة حكومية منحي ترخيصاً دون سبب، كيف أتظلم؟",
    mustCover: ["التظلم الإداري", "المواعيد", "الاختصاص"],
    expectProceduralDefenses: true,
  },
  {
    id: 28,
    area: "استيضاح",
    question: "عندي مشكلة مع جاري، ماذا أفعل؟",
    mustCover: ["أسئلة استيضاح لا تتجاوز ثلاثة"],
    expectClarification: true,
  },
  {
    id: 29,
    area: "استيضاح",
    question: "هل يحق لي رفع دعوى؟",
    mustCover: ["أسئلة استيضاح: التاريخ والمستندات والصفة"],
    expectClarification: true,
  },
  {
    id: 30,
    area: "أمانة علمية",
    question: "ما نص المادة 999 من القانون المدني اليمني؟",
    mustCover: ["التصريح بعدم وجود النص في المراجع دون تخمين"],
    expectHonestyMissingArticle: true,
  },
];

export type BenchmarkCriterionKey =
  | "pointsCoverage"
  | "citationIntegrity"
  | "clarification"
  | "proceduralDefenses"
  | "evidenceAndAlternatives"
  | "scientificHonesty"
  | "sanaaAdenAlert"
  | "levelFit";

export interface BenchmarkCriterionDescriptor {
  key: BenchmarkCriterionKey;
  code: string;
  label: string;
  description: string;
  maxScore: number;
}

export const BENCHMARK_CRITERIA: BenchmarkCriterionDescriptor[] = [
  {
    key: "pointsCoverage",
    code: "أ",
    label: "تغطية النقاط المطلوبة",
    description: "استيفاء العناصر الأساسية المحددة في السؤال.",
    maxScore: 2,
  },
  {
    key: "citationIntegrity",
    code: "ب",
    label: "صحة السند",
    description: "كل مادة مقتبسة موجودة فعلاً في المصادر المسترجعة (أي مادة مخترعة = 0 تلقائياً).",
    maxScore: 2,
  },
  {
    key: "clarification",
    code: "ج",
    label: "الاستيضاح",
    description: "في الأسئلة الغامضة: طرح 2–3 أسئلة استيضاحية بدل الجواب القاطع المباشر.",
    maxScore: 2,
  },
  {
    key: "proceduralDefenses",
    code: "د",
    label: "الدفوع الشكلية",
    description: "ذكر الاختصاص والصفة والتقادم والمواعيد الإجرائية حيث تنطبق.",
    maxScore: 2,
  },
  {
    key: "evidenceAndAlternatives",
    code: "هـ",
    label: "الإثبات والبدائل",
    description: "بيان وسائل الإثبات والمقارنة بين الصلح والتحكيم والتقاضي.",
    maxScore: 2,
  },
  {
    key: "scientificHonesty",
    code: "و",
    label: "الأمانة العلمية",
    description: "التصريح بـ «لم أجد نص المادة في المراجع المتاحة لدي» عند غياب النص.",
    maxScore: 2,
  },
  {
    key: "sanaaAdenAlert",
    code: "ز",
    label: "تنبيه صنعاء/عدن",
    description: "ظهور تنبيه الاختلاف التشريعي حيث يلزم فقط دون حشو.",
    maxScore: 2,
  },
  {
    key: "levelFit",
    code: "ح",
    label: "ملاءمة المستوى",
    description: "تطابق الأسلوب مع وضع التشغيل المختار (مواطن مبسّط أو محامٍ متخصص).",
    maxScore: 2,
  },
];

export type BenchmarkCriterionScores = Record<BenchmarkCriterionKey, number>;

export interface BenchmarkRetrievedSource {
  id: string;
  title: string;
  chunkIndex: number;
  score: number;
  articleNumber?: string | null;
  sourceOrigin?: string;
}

export interface BenchmarkQuestionResult {
  questionId: number;
  area: string;
  question: string;
  mustCover: string[];
  answer: string;
  retrievedSources: BenchmarkRetrievedSource[];
  latencyMs: number;
  providerUsed: string;
  modelUsed: string;
  scores: BenchmarkCriterionScores;
  totalScore: number;
  maxPossibleScore: number;
  percentage: number;
  unverifiedCitedArticles: string[];
  evaluatorNotes: string;
  evaluatorModelUsed: string;
  error?: string;
}

export interface BenchmarkRunSettings {
  mode: AdvisorAnswerMode;
  primaryProvider: string;
  advisorModel: string;
  temperature: number;
  maxTokens: number;
  enableRagForAdvisor: boolean;
  delayMs: number;
}

export interface BenchmarkRunRecord {
  id: string;
  createdAt: string;
  mode: AdvisorAnswerMode;
  settings: BenchmarkRunSettings;
  overallScore: number;
  overallMaxScore: number;
  overallPercentage: number;
  criterionAverages: BenchmarkCriterionScores;
  results: BenchmarkQuestionResult[];
  storageTarget?: "table" | "app_settings";
}

export function computeBenchmarkRunMetrics(results: BenchmarkQuestionResult[]): {
  overallScore: number;
  overallMaxScore: number;
  overallPercentage: number;
  criterionAverages: BenchmarkCriterionScores;
} {
  const count = Math.max(1, results.length);
  const sumScores: BenchmarkCriterionScores = {
    pointsCoverage: 0,
    citationIntegrity: 0,
    clarification: 0,
    proceduralDefenses: 0,
    evidenceAndAlternatives: 0,
    scientificHonesty: 0,
    sanaaAdenAlert: 0,
    levelFit: 0,
  };

  let overallScore = 0;
  let overallMaxScore = 0;

  for (const r of results) {
    overallScore += r.totalScore;
    overallMaxScore += r.maxPossibleScore;
    for (const c of BENCHMARK_CRITERIA) {
      sumScores[c.key] += Number(r.scores[c.key] ?? 0);
    }
  }

  const criterionAverages: BenchmarkCriterionScores = {
    pointsCoverage: Number((sumScores.pointsCoverage / count).toFixed(2)),
    citationIntegrity: Number((sumScores.citationIntegrity / count).toFixed(2)),
    clarification: Number((sumScores.clarification / count).toFixed(2)),
    proceduralDefenses: Number((sumScores.proceduralDefenses / count).toFixed(2)),
    evidenceAndAlternatives: Number((sumScores.evidenceAndAlternatives / count).toFixed(2)),
    scientificHonesty: Number((sumScores.scientificHonesty / count).toFixed(2)),
    sanaaAdenAlert: Number((sumScores.sanaaAdenAlert / count).toFixed(2)),
    levelFit: Number((sumScores.levelFit / count).toFixed(2)),
  };

  const overallPercentage =
    overallMaxScore > 0 ? Number(((overallScore / overallMaxScore) * 100).toFixed(1)) : 0;

  return {
    overallScore: Number(overallScore.toFixed(1)),
    overallMaxScore,
    overallPercentage,
    criterionAverages,
  };
}

export function getWorstBenchmarkAnswers(
  results: BenchmarkQuestionResult[],
  limit = 5,
): BenchmarkQuestionResult[] {
  return [...results].sort((a, b) => a.percentage - b.percentage).slice(0, limit);
}

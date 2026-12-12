import { DEFAULT_COURT_FEES_CONFIG } from "@/lib/calc-engines";

export const APPROVED_CALCULATORS = [
  {
    id: "inheritance",
    title: "حاسبة المواريث الشرعية",
    description: "تقسيم التركة وفق الأنصبة الشرعية والعول والرد والحجب.",
    reference: "الأنصبة الشرعية؛ سورة النساء",
    engine: "inheritance-engine",
  },
  {
    id: "nafaqa",
    title: "حاسبة النفقة الشرعية",
    description: "نطاق إرشادي بحسب الدخل وعدد المستحقين؛ النسب ليست مقررة قانونًا.",
    reference: "قانون الأحوال الشخصية رقم 20 لسنة 1992؛ التقدير النهائي للقاضي",
    engine: "simple-alimony",
  },
  {
    id: "zakat",
    title: "حاسبة الزكاة الشاملة",
    description: "زكاة الأموال والذهب والفضة والتجارة والزروع والأنعام.",
    reference: "أحكام النصاب والحول بحسب نوع المال",
    engine: "zakat-engine",
  },
  {
    id: "diya",
    title: "حاسبة الدية والأروش",
    description: "حساب الدية والأروش حسب الإصابة والمعاملات المعتمدة.",
    reference: "قانون الجرائم والعقوبات اليمني؛ أساس الدية قابل للتحديث",
    engine: "diya",
  },
  {
    id: "end_service",
    title: "حاسبة مستحقات العامل",
    description: "مكافأة نهاية الخدمة وبدل الإجازات وفق المدخلات.",
    reference: "قانون العمل اليمني رقم 5 لسنة 1995",
    engine: "employee-benefits",
  },
  {
    id: "court_fees",
    title: "حاسبة الرسوم القضائية",
    description: "حساب الرسوم من قيمة المطالبة وفق المعاملات المنشورة.",
    reference: "قانون الرسوم القضائية؛ راجع المعاملات المعتمدة قبل النشر",
    engine: "court_fees",
  },
] as const;

export const APPROVED_CALCULATOR_IDS = new Set<string>(APPROVED_CALCULATORS.map((c) => c.id));

export function buildStaticCalculatorRows() {
  const nowIso = new Date().toISOString();
  return APPROVED_CALCULATORS.map((calc) => ({
    id: calc.id,
    title: calc.title,
    description: calc.description,
    category: calc.engine,
    status: "published",
    visible: true,
    ...(calc.id === "court_fees"
      ? {
          draft: DEFAULT_COURT_FEES_CONFIG,
          published: DEFAULT_COURT_FEES_CONFIG,
        }
      : {}),
    published_at: nowIso,
    updated_at: nowIso,
  }));
}

export function formatCalculatorResultSaveError(
  error: { message?: string; code?: string } | null | undefined,
  fallbackMessage: string,
): string {
  const raw = error?.message ?? "";
  const code = error?.code ?? "";
  if (/calculator_results_calculator_id_fkey/i.test(raw) || code === "23503") {
    return "تعذّر حفظ النتيجة لأن سجل هذه الحاسبة غير مهيأ بعد في قاعدة البيانات؛ يرجى إبلاغ الإدارة بتهيئة الحاسبات المعتمدة.";
  }
  return fallbackMessage;
}
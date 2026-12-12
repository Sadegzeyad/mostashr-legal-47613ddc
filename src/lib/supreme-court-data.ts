export interface MockCaseRecord {
  id: string;
  caseNumber: string;
  year: string;
  appealType: "ordinary" | "humanitarian";
  appealTypeLabel: string;
  court: string;
  appellant: string;
  respondent: string;
  status: "pending" | "decided" | "remanded" | "under_review";
  statusLabel: string;
  statusBadgeClass: string;
  circuit: string;
  appellateJudgmentNo?: string;
  lastUpdate: string;
  summary: string;
}

export const MOCK_SUPREME_CASES: MockCaseRecord[] = [
  {
    id: "case-01",
    caseNumber: "١٢٣ / ط.ع",
    year: "١٤٤٥هـ",
    appealType: "ordinary",
    appealTypeLabel: "طعن عادي",
    court: "محكمة استئناف أمانة العاصمة",
    appellant: "شركة سبأ للتجارة والاستيراد المحدودة",
    respondent: "مؤسسة النور للصناعات الغذائية",
    status: "pending",
    statusLabel: "منظورة أمام الدائرة",
    statusBadgeClass: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30",
    circuit: "الدائرة التجارية بالمحكمة العليا",
    appellateJudgmentNo: "٧٨٤ / تجاري استئنافي",
    lastUpdate: "٢٠ رجب ١٤٤٥هـ",
    summary: "طعن بالنقض في حكم تجاري استئنافي حول بطلان شرط تحكيم وفسخ عقد وكالة تجارية حصرية.",
  },
  {
    id: "case-02",
    caseNumber: "٤٥٨ / ط.ع",
    year: "١٤٤٥هـ",
    appealType: "ordinary",
    appealTypeLabel: "طعن عادي",
    court: "محكمة استئناف محافظة صنعاء",
    appellant: "عصام عبدالله صالح القاسمي",
    respondent: "ورثة الحاج يحيى محمد الحيمي",
    status: "decided",
    statusLabel: "محكوم فيها — قبول الطعن ونقض الحكم",
    statusBadgeClass:
      "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    circuit: "الدائرة المدنية الأولى",
    appellateJudgmentNo: "٢١٥ / مدني استئناف",
    lastUpdate: "٥ شعبان ١٤٤٥هـ",
    summary:
      "قضت الدائرة بنقض الحكم الاستئنافي المطعون فيه لمخالفته المادة (١٢٩٤) مدني وقواعد استقرار الحيازة.",
  },
  {
    id: "case-03",
    caseNumber: "٨٩ / ط.إ",
    year: "١٤٤٥هـ",
    appealType: "humanitarian",
    appealTypeLabel: "طعن إنساني (مستعجل)",
    court: "محكمة استئناف أمانة العاصمة",
    appellant: "فاطمة محمد علي الشامي",
    respondent: "عبدالرحمن علي مهدي",
    status: "under_review",
    statusLabel: "قيد فحص شروط القبول الشكلي",
    statusBadgeClass: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30",
    circuit: "دائرة الأحوال الشخصية والطعون الإنسانية",
    appellateJudgmentNo: "١١٢ / شخصي استئناف",
    lastUpdate: "١٥ شعبان ١٤٤٥هـ",
    summary: "طلب نقض ووقف نفاذ معجل لحكم حضانة ونفقة مشمول بالحماية العاجلة لمصلحة المحضونين.",
  },
  {
    id: "case-04",
    caseNumber: "٦٠٢ / ط.ج",
    year: "١٤٤٤هـ",
    appealType: "ordinary",
    appealTypeLabel: "طعن عادي (جزائي)",
    court: "محكمة استئناف أمانة العاصمة",
    appellant: "النيابة العامة (نيابة استئناف جنوب الأمانة)",
    respondent: "طارق سيف أحمد ومعه آخرون",
    status: "remanded",
    statusLabel: "معادة للاستئناف لإعادة المحاكمة",
    statusBadgeClass: "bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30",
    circuit: "الدائرة الجزائية بالمحكمة العليا",
    appellateJudgmentNo: "٤٤٠ / جزائي",
    lastUpdate: "١٢ محرم ١٤٤٥هـ",
    summary:
      "نقض الحكم المطعون فيه وإعادة القضية إلى محكمة استئناف الأمانة لنظرها بهيئة قضائية أخرى لقصور التسبيب.",
  },
];

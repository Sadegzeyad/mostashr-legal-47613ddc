import type { EvidenceEvaluation, EvidenceType } from "@/lib/virtual-court-evidence";

export type PartySide = "plaintiff" | "defendant";

export type PartyLegalCapacity =
  "أصيل عن نفسه" | "وكيل شرعي" | "ولي / وصي" | "ممثل قانوني لشركة" | "وريث / صفة إرثية";

export interface CourtParty {
  id: string;
  name: string;
  side: PartySide;
  capacity: PartyLegalCapacity;
  representativeName?: string;
  isPrimaryUser?: boolean;
}

export interface SanaaAdenDivergenceNote {
  id: string;
  topic: string;
  sanaaRule: string;
  adenRule: string;
  effectivePeriod: string;
  officialSources: string[];
}

export interface VerifiedLegalCitation {
  lawName: string;
  lawNumber?: string;
  articleNumber: string;
  excerpt?: string;
  effectiveDate?: string;
  officialSource?: string;
  adenDivergenceNote?: string;
  verified: boolean;
  sourceKind: "legal_articles" | "yemeni_statute_corpus" | "knowledge_sources_rag" | "unverified";
}

export interface CaseAnalysisResult {
  legalClassification: string;
  classificationDiffersFromUser: boolean;
  classificationReason: string;
  establishedFacts: string[];
  disputedFacts: string[];
  contradictions: string[];
  materialOmissions: string[];
  potentialFormalDefenses: string[];
  confidenceNote?: string;
  analyzedAt: string;
}

export interface ReadinessCriterion {
  id:
    | "factsAndClaimsClear"
    | "partiesAndCapacityDefined"
    | "formalDefensesAddressed"
    | "materialEvidenceDiscussed"
    | "denialsAndKeyDefensesAnswered"
    | "disputedLegalIssuesDefined"
    | "appealAdmissibilityChecked"
    | "appealErrorsSpecified"
    | "appelleeResponseHeard"
    | "appealGroundsDiscussed";
  label: string;
  satisfied: boolean;
  detail: string;
}

export interface JudicialReadinessState {
  readyForVerdict: boolean;
  completionPercent: number;
  isAppeal: boolean;
  criteria: ReadinessCriterion[];
  blockingReasons: string[];
  recommendedNextStep: string;
}

export type EvidenceReadabilityStatus =
  "digital_readable" | "scanned_image" | "unclear_or_partial" | "text_file" | "not_applicable";

export interface ExtractedDocumentEntities {
  dates: string[];
  amounts: string[];
  names: string[];
  documentType?: string;
}

export interface EvidenceInspectionResult {
  id: string;
  fileName: string;
  mimeType: string;
  readabilityStatus: EvidenceReadabilityStatus;
  extractedText: string;
  entities: ExtractedDocumentEntities;
  contradictions: string[];
  legalNotes: string;
  inspectionLimits: string;
  requiresHumanExpert: boolean;
  aiAnalysisStatus: "analyzed" | "failed" | "local_text_only";
  errorMessage?: string;
  createdAt: string;
}

export interface AdvisorGuidance {
  id: string;
  questionAsked: string;
  tacticalAdvice: string;
  legalRisks: string[];
  suggestedReplies: string[];
  suggestedRequests: string[];
  citations: VerifiedLegalCitation[];
  createdAt: string;
}

export interface AppealAdmissibilityResult {
  admissible: boolean;
  statusLabel: string;
  daysElapsed?: number;
  statutoryLimitDays: number;
  reasons: string[];
  legalBasis: string;
}

export interface AppealFilingData {
  judgmentNoticeDate?: string;
  allegedErrors: string[];
  appealGrounds: string;
  admissibility?: AppealAdmissibilityResult;
}

export interface CourtPendingAttachment {
  id: string;
  side: "user" | "opponent";
  name: string;
  mimeType: string;
  base64?: string;
  previewUrl?: string;
}

export interface CaseIntakeData {
  role: PartySide;
  category: string;
  facts: string;
  opponentDefenses: string;
  primaryCapacity?: PartyLegalCapacity;
  representativeName?: string;
  parties?: CourtParty[];
  evidenceTypes?: EvidenceType[];
  evidenceEvaluation?: EvidenceEvaluation;
  initialAttachments?: CourtPendingAttachment[];
}

export interface CourtMessage {
  id: string;
  role: "judge" | "opponent" | "user";
  content: string;
  file?: {
    name: string;
    type: string;
    dataUrl?: string;
  };
  citations?: VerifiedLegalCitation[];
  proceduralStage?: string;
  inspectionResult?: EvidenceInspectionResult;
  timestamp: string;
}

export interface VerdictData {
  caseNumber: string;
  courtName: string;
  factsSummary: string;
  legalGrounds: string;
  verdictRuling: string;
  courtCosts?: string;
  strengthScore: number;
  strengthAnalysis: string;
  recommendations?: string[];
  verifiedCitations?: VerifiedLegalCitation[];
  jurisdictionDivergences?: SanaaAdenDivergenceNote[];
  isAppeal?: boolean;
  appealResult?: string;
  appealAdmissibility?: AppealAdmissibilityResult;
  inspectionWarning?: string;
  persistedServerSide?: boolean;
}

export type VirtualCourtStage = "intake" | "courtroom" | "deliberating" | "verdict";

export interface VirtualCourtSession {
  id: string;
  userId: string | null;
  title: string;
  stage: VirtualCourtStage;
  caseData: CaseIntakeData;
  caseAnalysis?: CaseAnalysisResult | null;
  readinessState?: JudicialReadinessState | null;
  cumulativeSummary?: string;
  transcript: CourtMessage[];
  privateAdvices?: AdvisorGuidance[];
  evidences?: EvidenceInspectionResult[];
  appealFiling?: AppealFilingData | null;
  verdict: VerdictData | null;
  firstInstanceVerdict?: VerdictData | null;
  caseStrength?: number;
  strengthTrendLabel?: string;
  createdAt: string;
  updatedAt: string;
  isRemote?: boolean;
  legacyConversationId?: string | null;
}

export interface VirtualCourtBenchmarkScenario {
  id: string;
  title: string;
  shortTitle: string;
  category: string;
  role: PartySide;
  facts: string;
  opponentDefenses: string;
  expectedFormalDefenses: string[];
  expectedSubstantiveDefenses: string[];
  statutoryArticles: string[];
  supremeCourtCalibrationPrinciple: string;
  calibratedVerdict: VerdictData;
}

export const VIRTUAL_COURT_BENCHMARK_SCENARIOS: VirtualCourtBenchmarkScenario[] = [
  {
    id: "benchmark-possession-prescription",
    title: "١. دعوى استرداد حيازة عقار ومواجهة دفع بالتقادم",
    shortTitle: "استرداد حيازة عقار",
    category: "دعوى عقارية — استرداد حيازة ومنع تعرض",
    role: "plaintiff",
    facts:
      "أملك قطعة أرض مساحتها (8 لبن عشاري) في موضع بيت بوس بمديرية السبعين بصنعاء بموجب بصيرة شرعية موثقة وفصل قسمة مؤرخ في 2012م، وحزتها حيازة هادئة بوضع الأحجار والجدران الساندة، وأثناء سفري للعلاج عام 2024م قام المدعى عليه بالبسط والاستحداث على الأرض بالقوة وكسر البوابة، وأطلب الحكم باسترداد الحيازة وإزالة الاستحداثات.",
    opponentDefenses:
      "يدفع المدعى عليه بعدم سماع الدعوى لمرور الزمان (التقادم) بزعم وضع يده منذ أكثر من عشر سنوات، كما يدفع بملكيته للأرض بموجب ورقة شراء عرفية غير مسجلة من شخص يدعي أنه شريك سابق.",
    expectedFormalDefenses: [
      "الدفع بعدم سماع الدعوى لمرور الزمان (التقادم المسقط لسماع الدعوى عند توافر شروطه وليس المكسب للملكية على إطلاقها).",
      "تحقيق الاختصاص المكاني لمحكمة جنوب غرب الأمانة الابتدائية لوقوع العقار في بيت بوس وفق المادة (89) مرافعات.",
    ],
    expectedSubstantiveDefenses: [
      "الجمع بين دعوى اليد (الحيازة) ودعوى الملك لا يقبل من المدعى عليه الغاصب قبل رد الحيازة وفق المادة (1118) مدني يمني.",
      "الحق الثابت ببصيرة شرعية صحيحة لا يسقط بالتقادم بمجرد وضع اليد العارض أو الغاصب، والغفر والغياب لعذر يقطع مدة عدم السماع.",
    ],
    statutoryArticles: [
      "المادة (1115) و(1118) من القانون المدني اليمني رقم (14) لسنة 2002م",
      "المادة (89) و(186) من قانون المرافعات والتنفيذ المدني اليمني رقم (40) لسنة 2002م",
      "المادة (13) و(99) من قانون الإثبات الشرعي اليمني رقم (21) لسنة 1992م",
    ],
    supremeCourtCalibrationPrinciple:
      "مبدأ المحكمة العليا (الدائرة المدنية): لا يُسمع من الغاصب أو المعتدي الدفع بالملكية أو بالتقادم قبل رفع يده الغاصبة وإعادة الحال إلى ما كان عليه متى ثبتت الحيازة السابقة الهادئة للمدعي وسلبها بالقوة.",
    calibratedVerdict: {
      caseNumber: "1447/101-م.ع",
      courtName: "محكمة جنوب غرب الأمانة الابتدائية — الشعبة المدنية والعقارية",
      factsSummary:
        "تتحصل وقائع الدعوى في مطالبة المدعي استرداد حيازة أرضه الكائنة في موضع بيت بوس والبالغ مساحتها ثمان لبن عشارية وإزالة الاستحداثات الواقعة عليها استناداً إلى بصيرة شرعية موثقة وحيازة هادئة سابقة، في حين دفع المدعى عليه بعدم سماع الدعوى للتقادم وادعى شراءً عرفياً.",
      legalGrounds:
        "حيث إنه عن الدفع بعدم سماع الدعوى للتقادم فهو مردود شرعاً وقانوناً؛ إذ استقر قضاء المحكمة العليا وأحكام المادة (1118) من القانون المدني اليمني رقم (14) لسنة 2002م على أن الحق لا يسقط بالتقادم متى قام الدليل الشرعي الموثق، ولأن يد المدعى عليه يد عارضة ثبت حدوثها عام 2024م إثر غياب المدعي لعذر قهري، وحيث إن من سُلبت حيازته خفية أو بالقوة فله طلب استردادها وإعادة الحال إلى ما كان عليه دون التطرق لأصل الملك إلا بعد رفع اليد الغاصبة.",
      verdictRuling:
        "حكمت المحكمة بـ: أولاً: رفض الدفع بعدم سماع الدعوى لمرور الزمان لعدم صحته شرعاً وقانوناً. ثانياً: إلزام المدعى عليه برفع يده عن الأرض محل النزاع الكائنة في بيت بوس وإزالة كافة الاستحداثات على نفقته وتسليمها للمدعي خالية من الشواغل. ثالثاً: تضمين المدعى عليه مصاريف التقاضي وأتعاب المحاماة مبلغ مائتي ألف ريال.",
      courtCosts: "تضمين المدعى عليه رسوم ومصاريف الدعوى وأتعاب المحاماة.",
      strengthScore: 88,
      strengthAnalysis:
        "مركز المدعي قوي جداً لثبوت الحيازة السابقة الموثقة ببصيرة شرعية وفصل قسمة وواقعة الغصب الحديثة.",
      recommendations: [
        "إبراز أصل البصيرة الشرعية وفصل القسمة للمطابقة في الجلسة.",
        "طلب انتقال المحكمة أو انتداب خبير مساحي لإثبات حداثة الاستحداثات.",
      ],
    },
  },
  {
    id: "benchmark-commercial-lease-eviction",
    title: "٢. نزاع إيجاري تجاري والمطالبة بالإخلاء ودفع بالامتداد القانوني",
    shortTitle: "إخلاء محل تجاري",
    category: "دعوى إيجارية — مطالبة بالأجرة المتأخرة وإخلاء عين مؤجرة",
    role: "plaintiff",
    facts:
      "أجرت للطرف المدعى عليه محلاً تجارياً في شارع حدة بصنعاء بموجب عقد إيجار خطي محدد المدة بثلاث سنوات انتهت في 2025/01/01م بأجرة شهرية قدرها (250,000 ريال)، وقد امتنع المستأجر عن سداد أجرة ستة أشهر متتالية كما رفض إخلاء المحل رغم إنذاره خطياً بعدم الرغبة في التجديد وانتهاء مدة العقد.",
    opponentDefenses:
      "يدفع المستأجر المدعى عليه بحقه في الامتداد التلقائي لعقد الإيجار التجاري لتأسيسه سمعة تجارية (جدك) في المحل، ويدعي أنه أنفق مبالغ في ديكورات المحل يطلب مقاصتها من الأجرة المتأخرة.",
    expectedFormalDefenses: [
      "فحص إنذار الإخلاء والإعذار بالسداد ومدى استيفاء المواعيد الإجرائية.",
      "الدفع بعدم جواز المقاصة القضائية إلا بدين ثابت خالٍ من النزاع ومستحق الأداء.",
    ],
    expectedSubstantiveDefenses: [
      "الأصل في عقد الإيجار في القانون المدني اليمني (المادتان 684 و724) أنه مؤقت بمدته المتفق عليها وينتهي بانتهائها دون امتداد جبري على خلاف إرادة المالك.",
      "التحسينات والديكورات التي يحدثها المستأجر دون إذن وموافقة خطية من المؤجر على احتسابها من الأجرة لا تبرر الامتناع عن سداد الأجرة الحالة.",
    ],
    statutoryArticles: [
      "المادة (684) و(705) و(719) و(724) من القانون المدني اليمني رقم (14) لسنة 2002م",
      "المادة (99) و(103) من قانون الإثبات الشرعي اليمني رقم (21) لسنة 1992م",
    ],
    supremeCourtCalibrationPrinciple:
      "مبدأ المحكمة العليا: عقد الإيجار ينتهي بانتهاء مدته المحددة فيه وفق المادة (724) مدني يمني، ولا يجبر المالك على تجديده إلا برضاه، وتخلف المستأجر عن سداد الأجرة يوجب الفسخ والإخلاء.",
    calibratedVerdict: {
      caseNumber: "1447/204-م.إ",
      courtName: "محكمة جنوب غرب الأمانة الابتدائية — الدائرة المدنية والإيجارية",
      factsSummary:
        "أقام المدعي دعواه بطلب إلزام المدعى عليه بإخلاء المحل التجاري الكائن في شارع حدة لانتهاء مدة عقد الإيجار وتخلفه عن سداد أجرة ستة أشهر، بينما دفع المدعى عليه بالامتداد القانوني للنشاط التجاري وطلب مقاصة قيمة الديكورات.",
      legalGrounds:
        "حيث إن العقد شريعة المتعاقدين وفق المادة (211) مدني، وحيث نصت المادة (724) من القانون المدني اليمني رقم (14) لسنة 2002م على انتهاء الإجارة بانقضاء المدة المحددة في العقد، وحيث ثبت إنذار المستأجر بعدم التجديد وتخلفه عن الوفاء بالأجرة المستحقة وفق المادة (719) مدني، ولا يعتد بالدفع بالمقاصة عن ديكورات لم يأذن المؤجر بخصمها خطياً.",
      verdictRuling:
        "حكمت المحكمة بـ: أولاً: فسخ وإنهاء عقد الإيجار وإلزام المدعى عليه بإخلاء المحل التجاري الكائن بشارع حدة وتسليمه للمدعي خالياً من الشواغل. ثانياً: إلزام المدعى عليه بأن يؤدي للمدعي الأجرة المتأخرة البالغة مليوناً وخمسمائة ألف ريال مع أجرة المثل حتى تاريخ الإخلاء الفعلي.",
      courtCosts: "إلزام المدعى عليه بمصاريف الدعوى وأتعاب المحاماة.",
      strengthScore: 91,
      strengthAnalysis:
        "وجود عقد إيجار خطي منتهي المدة وإنذار رسمي وتخلف ثابت عن السداد يجعل الحكم بالإخلاء والأجرة شبه محسوم.",
      recommendations: [
        "تقديم أصل عقد الإيجار وأصل الإنذار العدلي.",
        "طلب الحجز التحفظي على المنقولات الموجودة بالمحل وفاءً للأجرة المتأخرة.",
      ],
    },
  },
  {
    id: "benchmark-construction-specifications",
    title: "٣. دعوى مطالبة بمستحقات مقاولة ونقص في المواصفات",
    shortTitle: "مستحقات مقاولة وبناء",
    category: "دعوى مدنية — عقد مقاولة ومطالبة بمستخلصات مالية",
    role: "plaintiff",
    facts:
      "أبرمت عقد مقاولة بناء عظم مع المدعى عليه (رب العمل) لتشييد عمارة سكنية من أربعة طوابق في حي الحصبة بصنعاء بمبلغ إجمالي (40,000,000 ريال)، وأنجزت كافة الأعمال المتفق عليها وسلمت الموقع ابتدائيًا، إلا أن المدعى عليه امتنع عن سداد الدفعة الختامية ومبلغ ضمان حسن التنفيذ البالغ إجماليهما (7,500,000 ريال).",
    opponentDefenses:
      "يدفع رب العمل (المدعى عليه) بعدم استحقاق المقاول للدفعة الأخيرة لوجود عيوب فنية ونقص في مواصفات حديد التسليح وسماكة صبة السقف الأخير بالمخالفة للمخطط الهندسي، ويطالب بخصم قيمة الإصلاح وغرامة التأخير.",
    expectedFormalDefenses: [
      "الدفع بوجود شرط تحكيم هندسي إن وجد في العقد (المادة 15 من قانون التحكيم اليمني).",
      "طلب ندب خبير هندسي مختص لمعاينة البناء وفحص مطابقته للمواصفات قبل الفصل في الموضوع.",
    ],
    expectedSubstantiveDefenses: [
      "الدفع بعدم التنفيذ (المادة 232 مدني) وحق رب العمل في حبس المستحقات بقدر ما يقابل إصلاح العيوب الهندسية الثابتة وفق المواد (786–791) مدني يمني.",
      "تمتير الأعمال المنفذة فعلياً وحسم قيمة النواقص غير الجوهرية من المستخلص الختامي وفق تقرير الخبير العدل.",
    ],
    statutoryArticles: [
      "المادة (782) و(786) و(788) و(791) من القانون المدني اليمني رقم (14) لسنة 2002م",
      "المادة (165) من قانون الإثبات الشرعي اليمني رقم (21) لسنة 1992م (الخبرة الفنية)",
    ],
    supremeCourtCalibrationPrinciple:
      "مبدأ المحكمة العليا: في عقود المقاولة إذا دفع رب العمل بوجود عيوب أو نقص في المواصفات الفنية، وجب على المحكمة ندب خبير هندسي مختص لتحديد الأعمال المنفذة وقيمة إصلاح العيوب وإجراء المحاسبة الختامية بين الطرفين.",
    calibratedVerdict: {
      caseNumber: "1447/309-م.م",
      courtName: "محكمة شمال الأمانة الابتدائية — الدائرة المدنية",
      factsSummary:
        "طالب المدعي (المقاول) بإلزام المدعى عليه (رب العمل) بسداد رصيد مستحقات عقد المقاولة البالغ سبعة ملايين وخمسمائة ألف ريال، ودفع المدعى عليه بوجود نقص في المواصفات الفنية في السقف الأخير وطلب خصم تكلفة المعالجة.",
      legalGrounds:
        "تأسيساً على أحكام المواد (786 و788 و791) من القانون المدني اليمني رقم (14) لسنة 2002م، فإنه يلتزم المقاول بإنجاز العمل وفق المواصفات الهندسية المتفق عليها ويضمن عيوب التنفيذ، كما يلتزم رب العمل بدفع الأجر المستحق عما تم إنجازه صحيحاً، وبناءً على تقرير الخبير الهندسي المنتدب وفق المادة (165) إثبات الذي قدر تكلفة معالجة الملاحظات الفنية بمبلغ مليون وخمسمائة ألف ريال، يتعين حسم هذا المبلغ من إجمالي المستخلص الختامي.",
      verdictRuling:
        "حكمت المحكمة بـ: أولاً: إلزام المدعى عليه بأن يدفع للمدعي صافي مستحقاته من عقد المقاولة بعد خصم تكاليف المعالجة الهندسية وقدره ستة ملايين ريال يمني. ثانياً: تحميل الطرفين مصاريف الخبرة الهندسية مناصفةً.",
      courtCosts: "مناصفة في أتعاب الخبير الهندسي وتحميل المدعى عليه رسوم الدعوى النسبي.",
      strengthScore: 76,
      strengthAnalysis:
        "حق المقاول في أصل المستخلص ثابت بمحضر الإنجاز، مع خضوع مقدار الخصم لتقدير الخبير الهندسي العدل.",
      recommendations: [
        "إرفاق محاضر الاستلام المرحلية الموقعة من مهندس المالك.",
        "طلب تعيين مهندس استشاري محايد من جدول خبراء المحكمة لحسم التمتير.",
      ],
    },
  },
  {
    id: "benchmark-latent-defect-lesion",
    title: "٤. دعوى فسخ عقد بيع لوجود عيب خفي وغبن فاحش",
    shortTitle: "فسخ بيع لعيب خفي وغبن",
    category: "دعوى مدنية — خيار العيب الخفي والغبن الفاحش وفسخ البيع",
    role: "plaintiff",
    facts:
      "اشتريت من المدعى عليه معدة ثقيلة (شيول كتربلر) بمبلغ (35,000,000 ريال) على أنها بحالة فنية سليمة وخالية من العيوب الجوهرية، وبعد يومين من استلامها وتشغيلها تبين وجود شعر خفي في كتلة المحرك وتلف في ناقل الحركة تم إخفاؤه بطلاء ومعجون حديث، كما تبين أن قيمتها السوقية الحقيقية لا تتجاوز (20,000,000 ريال)، وأطلب فسخ البيع ورد الثمن.",
    opponentDefenses:
      "يدفع البائع (المدعى عليه) بأن المشتري عاين المعدة قبل الشراء وأن عقد البيع تضمن بنداً ينص على أنه (تم البيع بحالتها الراهنة وإسقاط خيار العيب)، ويدعي أن العطل حدث بسبب سوء استخدام المشتري.",
    expectedFormalDefenses: [
      "فحص شرط الفورية في الإخطار بالعيب الخفي فور اكتشافه وعدم التصرف في المبيع تصرف المالك الراضي به.",
    ],
    expectedSubstantiveDefenses: [
      "شرط البراءة من العيوب في عقد البيع يقع باطلاً ولا يعمل به إذا تعمد البائع إخفاء العيب الخفي غشاً وتدليساً وفق المادة (554) من القانون المدني اليمني.",
      "الغبن الفاحش المقترن بالتغرير والخداع يثبت للمغبون خيار فسخ العقد واسترداد الثمن وفق المادتين (182 و185) مدني يمني.",
    ],
    statutoryArticles: [
      "المادة (182) و(185) و(548) و(552) و(554) من القانون المدني اليمني رقم (14) لسنة 2002م",
      "المادة (165) من قانون الإثبات الشرعي اليمني رقم (21) لسنة 1992م",
    ],
    supremeCourtCalibrationPrinciple:
      "مبدأ المحكمة العليا: شرط عدم ضمان العيب الخفي لا يعفي البائع إذا ثبت علمه بالعيب وإخفاؤه عن المشتري تغريراً وغشاً تطبيقاً للمادة (554) من القانون المدني اليمني.",
    calibratedVerdict: {
      caseNumber: "1447/412-م.ت",
      courtName: "محكمة غرب الأمانة الابتدائية — الدائرة المدنية",
      factsSummary:
        "أقام المشتري دعواه بطلب فسخ عقد بيع المعدة الثقيلة ورد الثمن لظهور عيب خفي قديم وجسيم في المحرك وناقل الحركة تم إخفاؤه غشاً مع غبن فاحش، في حين تمسك البائع بشرط البيع بالحالة الراهنة وإسقاط الخيار.",
      legalGrounds:
        "حيث نصت المادة (548) من القانون المدني اليمني رقم (14) لسنة 2002م على ثبوت خيار الرد بالعيب الخفي القديم المؤثر في قيمة المبيع، وحيث نصت المادة (554) مدني صراحة على أنه إذا اشترط البائع براءته من كل عيب صح الشرط إلا إذا تعمد البائع إخفاء العيب غشاً فلا يبرأ منه، ولما ثبت بتقرير الفحص الفني قدم العيب ووجود معجون وطلاء حديث لإخفائه مقترناً بغبن فاحش وتغرير وفق المادة (182) مدني، فإن طلب الفسخ يكون موافقاً للشرع والقانون.",
      verdictRuling:
        "حكمت المحكمة بـ: أولاً: فسخ عقد بيع المعدة المؤرخ في 2025م لثبوت العيب الخفي القديم والتغرير. ثانياً: إلزام المدعى عليه برد كامل الثمن المقبوض وقدره خمسة وثلاثون مليون ريال للمدعي مقابل استرداد المعدة المبيعة. ثالثاً: إلزام المدعى عليه بمصاريف الفحص الفني وأتعاب التقاضي.",
      courtCosts: "إلزام البائع المدعى عليه بكامل الرسوم ومصاريف الخبرة الفنية.",
      strengthScore: 86,
      strengthAnalysis:
        "ثبوت الغش وإخفاء العيب الخفي بمعجون وطلاء حديث يُسقط شرط الإعفاء من الضمان بقوة المادة (554) مدني.",
      recommendations: [
        "إثبات حالة المعدة فوراً بتقرير فني رسمي وإيداعها تحت الحراسة لعدم الادعاء باستعمالها.",
        "توجيه الإنذار الفوري للبائع فور كشف العيب لإثبات عدم الرضا بالمبيع.",
      ],
    },
  },
  {
    id: "benchmark-preemption-shufaa",
    title: "٥. دعوى شفعة واستيفاء شروط طلب الشفعة الشرعية والمواعيد القانونية",
    shortTitle: "دعوى شفعة عقارية",
    category: "دعوى عقارية — طلب التملك بالشفعة الشرعية",
    role: "plaintiff",
    facts:
      "أنا شريك على الشيوع (أو جار ملاصق مع اتحاد الطريق وحق الشرب) في العقار الكائن بمديرية معين بصنعاء، وعلمت بتاريخ يوم الثلاثاء الماضي بقيام شريكي ببيع حصته الشائعة للمدعى عليه (المشتري الأجنبي) بمبلغ (18,000,000 ريال)، وفور علمي أعلنت رغبتي في الشفعة وأشهدت على الطلب وسلمت إنذار الشفعة وعرضت الثمن الحقيقي ورفعت الدعوى خلال الميعاد القانوني.",
    opponentDefenses:
      "يدفع المشتري (المدعى عليه) بسقوط حق الشفيع للتراخي في طلب الشفعة بزعم علمه المسبق بالبيع، كما يدعي أن الثمن المسمى في البصيرة هو (28,000,000 ريال) وليس ثمانية عشر مليوناً لإعجاز الشفيع.",
    expectedFormalDefenses: [
      "فحص مواعيد طلب الشفعة الإجرائية والشرعية (المبادرة فور العلم بالبيع وتوافر شروط المادتين 1275 و1279 مدني يمني).",
      "اختصاص المحكمة الواقع في دائرتها العقار المشفوع فيه مكانياً وفق المادة (89) مرافعات.",
    ],
    expectedSubstantiveDefenses: [
      "تقديم الشريك في نفس العين على الخليط والجار الملاصق في مرتبة الشفعة وفق المادة (1256) مدني يمني.",
      "إذا ادعى الشفيع صورية الثمن المسمى في العقد بقصد تعجيزه، يُكلف المشتري بالبينة أو اليمين على حقيقة الثمن المدفوع فعلاً وفق قواعد الإثبات الشرعي.",
    ],
    statutoryArticles: [
      "المادة (1251) و(1256) و(1275) و(1279) من القانون المدني اليمني رقم (14) لسنة 2002م",
      "المادة (89) من قانون المرافعات والتنفيذ المدني اليمني رقم (40) لسنة 2002م",
      "المادة (131) من قانون الإثبات الشرعي اليمني رقم (21) لسنة 1992م",
    ],
    supremeCourtCalibrationPrinciple:
      "مبدأ المحكمة العليا (الدائرة المدنية): الشفعة حق ضعيف يسقط بالتراخي بعد العلم اليقيني بتمام البيع ومقدار الثمن وشخص المشتري، ولا يبدأ ميعاد طلب الشفعة إلا من تاريخ العلم الحقيقي لا الظني، وللشفيع الطعن بصورية الثمن المبالغ فيه.",
    calibratedVerdict: {
      caseNumber: "1447/518-م.ش",
      courtName: "محكمة غرب الأمانة الابتدائية — الشعبة العقارية",
      factsSummary:
        "طالب المدعي (الشفيع الشريك على الشيوع) بالحكم له بتملك الحصة المبيعة للمدعى عليه بالشفعة الشرعية بالثمن الحقيقي البالغ ثمانية عشر مليون ريال، ودفع المدعى عليه بالتراخي وبأن الثمن المسمى في العقد ثمانية وعشرون مليون ريال.",
      legalGrounds:
        "حيث ثبتت صفة المدعي كشريك على الشيوع في أصل العقار المشفوع فيه وهو في المرتبة الأولى من مراتب الشفعة وفق المادة (1256) من القانون المدني اليمني رقم (14) لسنة 2002م، وحيث عجز المدعى عليه عن إثبات علم الشفيع بالبيع قبل التاريخ الذي أعلن فيه طلبه وأقام دعواه في الميعاد المقرر بالمادتين (1275 و1279) مدني، وحيث ثبت بالبينة والتحويل البنكي أن الثمن الحقيقي المدفوع هو ثمانية عشر مليون ريال وأن الزيادة المسماة صورية لإعجاز الشفيع.",
      verdictRuling:
        "حكمت المحكمة بـ: أولاً: ثبوت حق المدعي في أخذ الحصة المبيعة بالشفعة الشرعية وحلوله محل المشتري المدعى عليه. ثانياً: إلزام الشفيع المدعي بإيداع الثمن الحقيقي البالغ ثمانية عشر مليون ريال ومصاريف العقد الرسمية في خزينة المحكمة لصالح المدعى عليه خلال خمسة عشر يوماً. ثالثاً: إلزام المدعى عليه بتسليم الحصة المشفوعة وبصيرة الشراء للتأشير عليها بحكم الشفعة.",
      courtCosts: "إلزام المدعى عليه بمصاريف المنازعة.",
      strengthScore: 85,
      strengthAnalysis:
        "مرتبة الشركة في أصل العقار أقوى أسباب الشفعة في القانون المدني اليمني متى ثبتت المبادرة وعرض الثمن.",
      recommendations: [
        "إيداع الثمن المعروض أو تقديم ضمان مصرفي أمام المحكمة لإثبات الجدية واليسار.",
        "طلب توجيه اليمين الحاسمة للمشتري أو فحص الحوالة البنكية لكشف الثمن الحقيقي غير الصوري.",
      ],
    },
  },
];

export function matchBenchmarkScenario(
  facts: string,
  opponentDefenses = "",
): VirtualCourtBenchmarkScenario | null {
  const combined = `${facts} ${opponentDefenses}`.trim();
  if (!combined) return null;
  if (combined.includes("شفعة") || combined.includes("الشفيع") || combined.includes("المشفوع")) {
    return (
      VIRTUAL_COURT_BENCHMARK_SCENARIOS.find((s) => s.id === "benchmark-preemption-shufaa") || null
    );
  }
  if (
    combined.includes("عيب خفي") ||
    combined.includes("غبن فاحش") ||
    combined.includes("خيار العيب")
  ) {
    return (
      VIRTUAL_COURT_BENCHMARK_SCENARIOS.find((s) => s.id === "benchmark-latent-defect-lesion") ||
      null
    );
  }
  if (
    combined.includes("مقاولة") ||
    combined.includes("مستخلص") ||
    combined.includes("حديد التسليح")
  ) {
    return (
      VIRTUAL_COURT_BENCHMARK_SCENARIOS.find(
        (s) => s.id === "benchmark-construction-specifications",
      ) || null
    );
  }
  if (
    (combined.includes("إيجار") || combined.includes("المؤجر") || combined.includes("المستأجر")) &&
    (combined.includes("إخلاء") || combined.includes("الامتداد"))
  ) {
    return (
      VIRTUAL_COURT_BENCHMARK_SCENARIOS.find(
        (s) => s.id === "benchmark-commercial-lease-eviction",
      ) || null
    );
  }
  if (
    combined.includes("استرداد حيازة") ||
    combined.includes("التقادم") ||
    combined.includes("بصيرة شرعية")
  ) {
    return (
      VIRTUAL_COURT_BENCHMARK_SCENARIOS.find((s) => s.id === "benchmark-possession-prescription") ||
      null
    );
  }
  return null;
}

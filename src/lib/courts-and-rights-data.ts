// بيانات ومحركات دليل المحاكم والنيابات، اعرف حقك، مختبر البصائر، والملف الرقمي للقضايا
// مرجعية قانونية مستندة لقانون المرافعات، القانون المدني، قانون الإجراءات الجزائية، وقانون التوثيق اليمني

// ==========================================
// 1. دليل المحاكم والنيابات (صنعاء وأمانة العاصمة)
// ==========================================

export type JudicialEntityType =
  "first_instance" | "appeal" | "commercial" | "prosecution" | "specialized" | "other";

export type VerificationStatus = "unreviewed" | "verifying" | "needs_review" | "verified";

export type WorkingHoursStatus = "verified" | "unconfirmed" | "needs_review";

export interface JudicialEntity {
  id: string;
  name: string;
  previousName?: string;
  type: JudicialEntityType;
  typeLabel: string;
  typeColor: string;
  governorate: string;
  district: string;
  spatialJurisdiction: string;
  specializations: string[];
  temporalJurisdiction: string;
  workingHoursStatus: WorkingHoursStatus;
  address: string;
  nearestLandmark?: string;
  officialContact?: string;
  notarizationSchedule?: string;
  latitude: number | null;
  longitude: number | null;
  sourceReference?: string | null;
  verificationStatus: VerificationStatus;
  lastReviewedAt?: string | null;
  reviewedBy?: string | null;
  mapsQuery: string;
  notes?: string;
  isPublished: boolean;
  isArchived: boolean;
  orderNum: number;
  updatedAt?: string | null;
}

export const ENTITY_TYPE_META: Record<
  JudicialEntityType,
  { label: string; badgeClass: string; markerColor: string }
> = {
  first_instance: {
    label: "محكمة ابتدائية",
    badgeClass: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30",
    markerColor: "#2563eb",
  },
  appeal: {
    label: "محكمة استئناف",
    badgeClass: "bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30",
    markerColor: "#7c3aed",
  },
  commercial: {
    label: "محكمة تجارية",
    badgeClass: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30",
    markerColor: "#d97706",
  },
  prosecution: {
    label: "نيابة عامة",
    badgeClass: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    markerColor: "#059669",
  },
  specialized: {
    label: "محكمة متخصصة",
    badgeClass: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    markerColor: "#059669",
  },
  other: {
    label: "جهة قضائية أخرى",
    badgeClass: "bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30",
    markerColor: "#475569",
  },
};

export const VERIFICATION_STATUS_META: Record<
  VerificationStatus,
  { label: string; shortLabel: string; badgeClass: string; description: string }
> = {
  verified: {
    label: "بيانات مراجعة ومؤكدة بمصدر",
    shortLabel: "مؤكدة بمصدر",
    badgeClass: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    description: "تمت مراجعة بيانات هذه الجهة وتوثيق مرجعها.",
  },
  verifying: {
    label: "قيد التحقق والمراجعة",
    shortLabel: "قيد التحقق",
    badgeClass: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30",
    description: "البيانات قيد المطابقة والتحقق الميداني أو المرجعي.",
  },
  needs_review: {
    label: "إرشادية — تحتاج مراجعة رسمية",
    shortLabel: "تحتاج مراجعة",
    badgeClass: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30",
    description: "بيانات أولية إرشادية؛ يُنصح بالتأكد قبل المراجعة.",
  },
  unreviewed: {
    label: "غير مراجعة بعد",
    shortLabel: "غير مراجعة",
    badgeClass: "bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30",
    description: "لم تتم مراجعة هذا السجل بعد.",
  },
};

export const WORKING_HOURS_STATUS_META: Record<
  WorkingHoursStatus,
  { label: string; badgeClass: string }
> = {
  verified: {
    label: "ساعات دوام مؤكدة",
    badgeClass: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  },
  unconfirmed: {
    label: "ساعات الدوام غير مؤكدة",
    badgeClass: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30",
  },
  needs_review: {
    label: "مواعيد الدوام تحتاج مراجعة",
    badgeClass: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30",
  },
};

export function getTypeColorClass(type: JudicialEntityType): string {
  return ENTITY_TYPE_META[type]?.badgeClass ?? ENTITY_TYPE_META.other.badgeClass;
}

export const SANA_JUDICIAL_ENTITIES: JudicialEntity[] = [
  {
    id: "appeal_capital",
    name: "محكمة استئناف أمانة العاصمة",
    previousName: "محكمة استئناف صنعاء والأمانة سابقاً",
    type: "appeal",
    typeLabel: "محكمة استئناف",
    typeColor: getTypeColorClass("appeal"),
    governorate: "أمانة العاصمة",
    district: "الصافية",
    spatialJurisdiction:
      "كامل النطاق الجغرافي لأمانة العاصمة صنعاء بمديرياتها العشر والشوارع والأحياء والمحاكم الابتدائية التابعة لها",
    specializations: [
      "طعون الاستئناف",
      "مراجعة أحكام المحاكم الابتدائية",
      "الشعبة المدنية",
      "الشعبة التجارية",
      "الشعبة الجزائية",
      "الشعبة الشخصية",
      "الشعبة الإدارية",
    ],
    temporalJurisdiction:
      "السبت إلى الأربعاء (8:30 ص – 1:30 م) | جلسات المرافعة: السبت–الثلاثاء (9:00 ص – 12:30 م) | التصديق على الوثائق والأحكام: يومياً (9:00 ص – 1:00 م)",
    workingHoursStatus: "needs_review",
    address: "صنعاء — شارع العدل، جوار وزارة العدل ومصلحة أراضي وعقارات الدولة (حي الصافية)",
    nearestLandmark: "جوار مبنى ديوان عام وزارة العدل — تقاطع شارع العدل مع شارع القيادة",
    officialContact:
      "سنترال المجمع القضائي بشارع العدل (01-274440 / مكتب خدمة الجمهور والاستعلام القضائي)",
    notarizationSchedule:
      "قلم التوثيق الاستئنافي والتصديقات: السبت إلى الأربعاء (9:00 ص – 12:30 م)",
    latitude: null,
    longitude: null,
    sourceReference: null,
    verificationStatus: "needs_review",
    mapsQuery: "محكمة استئناف أمانة العاصمة صنعاء شارع العدل",
    notes:
      "تختص بنظر الطعون بالاستئناف ضد كافة الأحكام والقرارات الصادرة عن المحاكم الابتدائية بالأمانة، وتضم الشعب المدنية والتجارية والجزائية والأحوال الشخصية والشعبة الإدارية. أقرب معلم: جوار وزارة العدل بشارع العدل.",
    isPublished: true,
    isArchived: false,
    orderNum: 1,
  },
  {
    id: "south_west_primary",
    name: "محكمة جنوب غرب الأمانة الابتدائية",
    previousName: "محكمة جنوب الأمانة الابتدائية سابقاً",
    type: "first_instance",
    typeLabel: "محكمة ابتدائية",
    typeColor: getTypeColorClass("first_instance"),
    governorate: "أمانة العاصمة",
    district: "السبعين والوحدة",
    spatialJurisdiction:
      "مديريات السبعين والوحدة والصافية والتحرير (أحياء وشوارع: حدة، بيت بوس، الأصبحي، شارع الخمسين، شارع تعز، شارع الزبيري الجنوبي، شارع الجزائر، الصافية، والميدان)",
    specializations: ["مدني", "أحوال شخصية", "جزائي", "مستعجل", "توثيق عقاري"],
    temporalJurisdiction:
      "السبت إلى الأربعاء (8:30 ص – 1:30 م) | جلسات التوثيق العقاري والوكالات: يومياً (8:30 ص – 12:30 م)",
    workingHoursStatus: "needs_review",
    address: "صنعاء — منطقة بيت بوس، جوار جولة بيت بوس وشارع الخمسين الجنوبي",
    nearestLandmark: "جوار جولة بيت بوس — مدخل حي الشباب وشارع الخمسين",
    officialContact: "قلم كتاب المحكمة ومكتب الاستعلام القضائي (بوابة المجمع القضائي — بيت بوس)",
    notarizationSchedule:
      "جلسات التوثيق العقاري وفحص البصائر والوكالات الشرعية: السبت إلى الأربعاء (8:30 ص – 12:30 م)",
    latitude: null,
    longitude: null,
    sourceReference: null,
    verificationStatus: "needs_review",
    mapsQuery: "محكمة جنوب الأمانة الابتدائية صنعاء بيت بوس",
    notes:
      "تضم الشعب المدنية والشخصية والجزائية والمستعجلة وقلم توثيق المعاملات العقارية والوكالات لمديريات جنوب وغرب الأمانة (السبعين، الوحدة، الصافية).",
    isPublished: true,
    isArchived: false,
    orderNum: 2,
  },
  {
    id: "north_primary",
    name: "محكمة شمال الأمانة الابتدائية",
    previousName: "محكمة شمال الأمانة سابقاً",
    type: "first_instance",
    typeLabel: "محكمة ابتدائية",
    typeColor: getTypeColorClass("first_instance"),
    governorate: "أمانة العاصمة",
    district: "الثورة والحصبة",
    spatialJurisdiction:
      "مديرية الثورة وشمال العاصمة (أحياء وشوارع: الحصبة، الجراف، خط المطار، شارع التلفزيون، شارع مازدا، النهضة، صوفان، والروضة)",
    specializations: ["مدني", "أحوال شخصية", "جزائي", "توثيق", "توثيق عقاري"],
    temporalJurisdiction:
      "السبت إلى الأربعاء (8:30 ص – 1:30 م) | جلسات التوثيق وإشهار المحررات: يومياً (9:00 ص – 12:30 م)",
    workingHoursStatus: "needs_review",
    address: "صنعاء — حي الحصبة، خط المطار، جوار اللجنة الدائمة ومجمع الثورة",
    nearestLandmark: "حي الحصبة — خط المطار الرئيسي بالقرب من تقاطع شارع التلفزيون",
    officialContact: "إدارة قلم الكتاب والتوثيق بمحكمة شمال الأمانة (الحصبة)",
    notarizationSchedule:
      "جلسات التوثيق والوكالات وإثبات العقود: السبت إلى الأربعاء (9:00 ص – 12:30 م)",
    latitude: null,
    longitude: null,
    sourceReference: null,
    verificationStatus: "needs_review",
    mapsQuery: "محكمة شمال الأمانة الابتدائية صنعاء الحصبة",
    notes:
      "تختص بالدعاوى المدنية والشخصية والجزائية وقلم التوثيق العقاري والشرعي لنطاق مديرية الثورة والحصبة والجراف وخط المطار.",
    isPublished: true,
    isArchived: false,
    orderNum: 3,
  },
  {
    id: "west_primary",
    name: "محكمة غرب الأمانة الابتدائية",
    previousName: "محكمة معين الابتدائية سابقاً",
    type: "first_instance",
    typeLabel: "محكمة ابتدائية",
    typeColor: getTypeColorClass("first_instance"),
    governorate: "أمانة العاصمة",
    district: "معين",
    spatialJurisdiction:
      "مديرية معين بالكامل (أحياء وشوارع: الدائري الغربي، جامعة صنعاء، شارع الستين الغربي، جولة مذبح، حي عصر، السنينة، شارع هائل، وشارع الرقاص)",
    specializations: ["منازعات عقارية", "مدني", "أحوال شخصية", "جزائي", "توثيق عقاري"],
    temporalJurisdiction:
      "السبت إلى الأربعاء (8:30 ص – 1:30 م) | جلسات التوثيق العقاري والأحوال الشخصية: السبت–الأربعاء (8:30 ص – 12:30 م)",
    workingHoursStatus: "needs_review",
    address: "صنعاء — شارع الستين الغربي، قرب جولة مذبح ومدخل السنينة",
    nearestLandmark: "شارع الستين الغربي — بالقرب من جولة مذبح وجسر مذبح",
    officialContact: "قلم الكتاب وقسم التوثيق الشرعي بمحكمة غرب الأمانة (معين)",
    notarizationSchedule:
      "جلسات توثيق البصائر والوكالات وانحصار الورثة: السبت إلى الأربعاء (8:30 ص – 12:30 م)",
    latitude: null,
    longitude: null,
    sourceReference: null,
    verificationStatus: "needs_review",
    mapsQuery: "محكمة غرب الأمانة الابتدائية معين صنعاء",
    notes:
      "تختص بقضايا النزاعات العقارية والمدنية وقضايا الأحوال الشخصية والجزائية وقلم التوثيق لمديرية معين والأحياء الغربية.",
    isPublished: true,
    isArchived: false,
    orderNum: 4,
  },
  {
    id: "east_primary",
    name: "محكمة شرق الأمانة الابتدائية",
    previousName: "محكمة بني الحارث وشعوب الابتدائية سابقاً",
    type: "first_instance",
    typeLabel: "محكمة ابتدائية",
    typeColor: getTypeColorClass("first_instance"),
    governorate: "أمانة العاصمة",
    district: "شعوب وبني الحارث وآزال",
    spatialJurisdiction:
      "مديريات شعوب وبني الحارث وآزال وصنعاء القديمة (أحياء وشوارع: خط مأرب، جولة آية، سعوان، شيراتون، نقم، الحشيشية، هبرة، باب شعوب، وحي الجراف الشرقي)",
    specializations: ["منازعات أراضٍ وعقارات", "مدني", "جزائي", "أحوال شخصية", "توثيق عقاري"],
    temporalJurisdiction:
      "السبت إلى الأربعاء (8:30 ص – 1:30 م) | جلسات توثيق البصائر وفصول القسمة: يومياً (8:30 ص – 12:30 م)",
    workingHoursStatus: "needs_review",
    address: "صنعاء — خط مأرب، قرب جولة آية ومدخل سعوان",
    nearestLandmark: "تقاطع خط مأرب بالقرب من جولة آية — شرق أمانة العاصمة",
    officialContact: "قلم الكتاب وقسم التوثيق العقاري بمحكمة شرق الأمانة",
    notarizationSchedule:
      "جلسات توثيق البصائر العقارية والوكالات: السبت إلى الأربعاء (8:30 ص – 12:30 م)",
    latitude: null,
    longitude: null,
    sourceReference: null,
    verificationStatus: "needs_review",
    mapsQuery: "محكمة بني الحارث الابتدائية شرق الأمانة صنعاء",
    notes:
      "تختص بنزاعات الأراضي الزراعية والعقارية والدعاوى المدنية والجزائية والأحوال الشخصية في نطاق شرق الأمانة (شعوب، بني الحارث، سعوان، وآزال).",
    isPublished: true,
    isArchived: false,
    orderNum: 5,
  },
  {
    id: "commercial_primary",
    name: "المحكمة التجارية الابتدائية بالأمانة",
    previousName: "الدائرة التجارية الابتدائية بالأمانة",
    type: "commercial",
    typeLabel: "محكمة تجارية",
    typeColor: getTypeColorClass("commercial"),
    governorate: "أمانة العاصمة",
    district: "الوحدة",
    spatialJurisdiction:
      "كافة النزاعات التجارية والشركات والأوراق المالية والبنوك والوكالات التجارية في جميع مديريات وشوارع أمانة العاصمة صنعاء",
    specializations: ["منازعات تجارية", "شركات", "أوراق تجارية وشيكات", "إفلاس", "عقود وكالة"],
    temporalJurisdiction:
      "السبت إلى الأربعاء (8:30 ص – 1:30 م) | جلسات الدوائر التجارية والتنفيذ التجاري: السبت–الأربعاء (9:00 ص – 12:30 م)",
    workingHoursStatus: "needs_review",
    address: "صنعاء — شارع بغداد، قرب جسر كنتاكي وتقاطع شارع الزبيري",
    nearestLandmark: "شارع بغداد — بالقرب من جولة كنتاكي (جولة عصر سابقاً بشارع الزبيري)",
    officialContact: "قلم الكتاب التجاري وقسم السجل والتوثيق التجاري — شارع بغداد",
    notarizationSchedule:
      "توثيق العقود التجارية ومحاضر الشركات والرهن التجاري: السبت إلى الأربعاء (9:00 ص – 12:30 م)",
    latitude: null,
    longitude: null,
    sourceReference: null,
    verificationStatus: "needs_review",
    mapsQuery: "المحكمة التجارية الابتدائية صنعاء شارع بغداد",
    notes:
      "تختص ولائياً ونوعياً بدعاوى البنوك، الإفلاس، الشيكات والسندات لأمر، الشركات، البيوع التجارية، العلامات التجارية، وعقود الوكالة والتوريد في نطاق الأمانة.",
    isPublished: true,
    isArchived: false,
    orderNum: 6,
  },
  {
    id: "specialized_penal",
    name: "المحكمة الجزائية الابتدائية المتخصصة بالأمانة",
    previousName: "محكمة أمن الدولة وقضايا الاختطاف والقرصنة سابقاً",
    type: "specialized",
    typeLabel: "محكمة نوعية متخصصة",
    typeColor: getTypeColorClass("specialized"),
    governorate: "أمانة العاصمة",
    district: "شعوب",
    spatialJurisdiction:
      "اختصاص نوعي ومكاني شامل للجرائم الماسة بأمن الدولة وجرائم الحرابة والتقطع والاختطاف وقرصنة البحار وتزييف العملة في نطاق الأمانة والمحافظات التابعة",
    specializations: ["قضايا جزائية متخصصة", "الجرائم الجسيمة"],
    temporalJurisdiction:
      "السبت إلى الأربعاء (8:30 ص – 1:30 م) | جلسات المحاكمة الجزائية: السبت–الثلاثاء (9:00 ص – 1:00 م)",
    workingHoursStatus: "needs_review",
    address: "صنعاء — جولة سبأ، بالقرب من مجمع الدفاع وشارع مأرب",
    nearestLandmark: "بالقرب من جولة سبأ — بداية شارع مأرب من جهة شعوب",
    officialContact: "أمانة سر المحكمة الجزائية المتخصصة — مجمع جولة سبأ",
    latitude: null,
    longitude: null,
    sourceReference: null,
    verificationStatus: "needs_review",
    mapsQuery: "المحكمة الجزائية المتخصصة صنعاء جولة سبأ",
    notes:
      "محكمة نوعية ذات اختصاص ولائي محدد بالجرائم الجسيمة المنصوص عليها في قانون إنشائها، وتجاورها الشعبة الجزائية الاستئنافية المتخصصة والنيابة الجزائية المتخصصة.",
    isPublished: true,
    isArchived: false,
    orderNum: 7,
  },
  {
    id: "public_funds_primary",
    name: "محكمة الأموال العامة الابتدائية بالأمانة",
    previousName: "محكمة قضايا الاعتداء على المال العام والرشوة",
    type: "specialized",
    typeLabel: "محكمة أموال عامة",
    typeColor: getTypeColorClass("specialized"),
    governorate: "أمانة العاصمة",
    district: "الثورة",
    spatialJurisdiction:
      "كامل مديريات أمانة العاصمة صنعاء في قضايا الاعتداء على أراضي وعقارات الدولة والأوقاف وأموال الوزارات والمؤسسات العامة والتهرب الضريبي والجمركي",
    specializations: ["أموال عامة", "أراضي وعقارات الدولة", "قضايا ضريبية وجمركية كبرى"],
    temporalJurisdiction:
      "السبت إلى الأربعاء (8:30 ص – 1:30 م) | جلسات نظر قضايا المال العام: السبت–الأربعاء (9:00 ص – 12:30 م)",
    workingHoursStatus: "needs_review",
    address: "صنعاء — شارع التلفزيون، جوار الجهاز المركزي للرقابة والمحاسبة",
    nearestLandmark:
      "شارع التلفزيون — جوار مبنى الجهاز المركزي للرقابة والمحاسبة ونيابة الأموال العامة",
    officialContact: "قلم كتاب محكمة ونيابة الأموال العامة — شارع التلفزيون",
    latitude: null,
    longitude: null,
    sourceReference: null,
    verificationStatus: "needs_review",
    mapsQuery: "محكمة الأموال العامة صنعاء شارع التلفزيون",
    notes:
      "تختص بجرائم الاختلاس، الاستيلاء على المال العام، التعدي على أراضي الدولة والأوقاف، وقضايا التهرب الجمركي والضريبي الكبير.",
    isPublished: true,
    isArchived: false,
    orderNum: 8,
  },
  {
    id: "prosecution_appeal_south",
    name: "نيابة استئناف جنوب أمانة العاصمة",
    previousName: "رئاسة نيابة استئناف جنوب الأمانة",
    type: "prosecution",
    typeLabel: "نيابة استئناف",
    typeColor: getTypeColorClass("prosecution"),
    governorate: "أمانة العاصمة",
    district: "السبعين والوحدة والتحرير",
    spatialJurisdiction:
      "الإشراف القضائي والولائي على النيابات الابتدائية في مديريات السبعين، الوحدة، الصافية، والتحرير (شوارع حدة، الزبيري، تعز، الخمسين، بيت بوس، والأصبحي)",
    specializations: ["تظلمات قرارات النيابة", "إشراف قضائي جزائي"],
    temporalJurisdiction:
      "السبت إلى الأربعاء (8:30 ص – 2:00 م) + وكيل نيابة مناوب للطوارئ والبلاغات الجسيمة",
    workingHoursStatus: "needs_review",
    address: "صنعاء — حي حدة، شارع الأصفهاني، المتفرع من شارع حدة الرئيسي",
    nearestLandmark: "حي حدة — شارع الأصفهاني بالقرب من جولة المصباحي وشارع حدة",
    officialContact: "مكتب رئيس نيابة استئناف جنوب الأمانة وقلم التظلمات والشكاوى — حي حدة",
    latitude: null,
    longitude: null,
    sourceReference: null,
    verificationStatus: "needs_review",
    mapsQuery: "نيابة استئناف جنوب أمانة العاصمة صنعاء حدة",
    notes:
      "تختص بنظر التظلمات من قرارات النيابات الابتدائية بجنوب الأمانة، والطعن في الأوامر الجزائية وأوامر الحفظ، والرقابة على مشروعية الحبس الاحتياطي.",
    isPublished: true,
    isArchived: false,
    orderNum: 9,
  },
  {
    id: "prosecution_appeal_north",
    name: "نيابة استئناف شمال أمانة العاصمة",
    previousName: "رئاسة نيابة استئناف شمال الأمانة",
    type: "prosecution",
    typeLabel: "نيابة استئناف",
    typeColor: getTypeColorClass("prosecution"),
    governorate: "أمانة العاصمة",
    district: "الثورة ومعين وشعوب",
    spatialJurisdiction:
      "الإشراف القضائي على النيابات الابتدائية في مديريات الثورة، الحصبة، معين، شعوب، بني الحارث، وآزال (شوارع المطار، الستين الغربي، الدائري، مأرب، وسعوان)",
    specializations: ["شكاوى جزائية", "تظلمات الحبس الاحتياطي", "الرقابة على الضبط القضائي"],
    temporalJurisdiction:
      "السبت إلى الأربعاء (8:30 ص – 2:00 م) + مناوبة مسائية للبلاغات الجنائية العاجلة",
    workingHoursStatus: "needs_review",
    address: "صنعاء — شارع الجامعة الجديدة، قرب جولة القادسية والدائري الغربي",
    nearestLandmark: "قرب جولة القادسية وجامعة صنعاء الجديدة — مديرية معين",
    officialContact: "إدارة الشكاوى والتظلمات بنيابة استئناف شمال الأمانة",
    latitude: null,
    longitude: null,
    sourceReference: null,
    verificationStatus: "needs_review",
    mapsQuery: "نيابة استئناف شمال أمانة العاصمة صنعاء",
    notes:
      "تتلقى شكاوى المواطنين وتظلمات الحبس الاحتياطي وتشرف على أعمال مأموري الضبط القضائي في أقسام الشرطة الواقعة بشمال وغرب وشرق العاصمة.",
    isPublished: true,
    isArchived: false,
    orderNum: 10,
  },
  {
    id: "prosecution_commercial",
    name: "نيابة الأمور والجرائم التجارية بالأمانة",
    previousName: "نيابة التجارة والصناعة والغش التجاري",
    type: "prosecution",
    typeLabel: "نيابة نوعية",
    typeColor: getTypeColorClass("prosecution"),
    governorate: "أمانة العاصمة",
    district: "الوحدة",
    spatialJurisdiction:
      "كافة أسواق وشوارع ومديريات أمانة العاصمة في جرائم الشيكات بدون رصيد، قضايا الغش التجاري، تقليد العلامات التجارية، ومخالفات التموين والسجل التجاري",
    specializations: ["بلاغات الشيكات المرتجعة", "الغش التجاري", "مخالفات السجل التجاري"],
    temporalJurisdiction:
      "السبت إلى الأربعاء (8:30 ص – 1:30 م) | جلسات التحقيق في الشيكات والمخالفات: يومياً (9:00 ص – 1:00 م)",
    workingHoursStatus: "needs_review",
    address: "صنعاء — شارع بغداد، قرب المحكمة التجارية الابتدائية",
    nearestLandmark: "شارع بغداد — بجوار مبنى المحكمة التجارية الابتدائية بالأمانة",
    officialContact: "قلم البلاغات الجنائية التجارية وشعبة الشيكات — شارع بغداد",
    latitude: null,
    longitude: null,
    sourceReference: null,
    verificationStatus: "needs_review",
    mapsQuery: "نيابة الشيكات والجرائم التجارية صنعاء شارع بغداد",
    notes:
      "جهة التحقيق المختصة ببلاغات الشيكات المرتجعة بدون رصيد (المادة 457 عقوبات) وقضايا الغش التجاري وحماية المستهلك وإحالتها للمحكمة المختصة.",
    isPublished: true,
    isArchived: false,
    orderNum: 11,
  },
  {
    id: "prosecution_traffic",
    name: "نيابة المرور والمخالفات الابتدائية بالأمانة",
    previousName: "نيابة المرور وحوادث السير",
    type: "prosecution",
    typeLabel: "نيابة متخصصة",
    typeColor: getTypeColorClass("prosecution"),
    governorate: "أمانة العاصمة",
    district: "الصافية",
    spatialJurisdiction:
      "حوادث السير والقتل والإصابة الخطأ والتلفيات المرورية في كافة الشوارع الرئيسية والفرعية والجسور والأنفاق بأمانة العاصمة صنعاء",
    specializations: ["حوادث السير", "الديات والأروش المرورية", "المخالفات المرورية"],
    temporalJurisdiction:
      "السبت إلى الأربعاء (8:30 ص – 2:00 م) + مكتب تحقيق مناوب على مدار 24 ساعة لحوادث السير الجسيمة",
    workingHoursStatus: "needs_review",
    address: "صنعاء — شارع خولان، داخل مبنى الإدارة العامة للمرور (حي الصافية)",
    nearestLandmark: "شارع خولان الرئيسي — داخل حرم الإدارة العامة للمرور جوار جولة خولان",
    officialContact: "عمليات نيابة المرور ومكتب تحقيق الحوادث المناوب — شارع خولان",
    latitude: null,
    longitude: null,
    sourceReference: null,
    verificationStatus: "needs_review",
    mapsQuery: "نيابة المرور صنعاء شارع خولان",
    notes:
      "تختص بالتحقيق الفوري في محاضر حوادث السير، تقدير نسب الخطأ الفني، الإفراج بالضمان عن المركبات والسائقين، وإحالة مطالبات الديات والأروش المرورية للمحكمة.",
    isPublished: true,
    isArchived: false,
    orderNum: 12,
  },
  {
    id: "sanaa_province_appeal",
    name: "محكمة استئناف محافظة صنعاء",
    previousName: "محكمة استئناف صنعاء (ريف)",
    type: "appeal",
    typeLabel: "محكمة استئناف",
    typeColor: getTypeColorClass("appeal"),
    governorate: "محافظة صنعاء",
    district: "مديريات محافظة صنعاء",
    spatialJurisdiction:
      "نطاق مديريات طوق ومحافظة صنعاء الست عشرة (سنحان وبني بهلول، بني مطر، همدان، بني حشيش، أرحب، نهم، الحيمة الداخلية والخارجية، مناخة، صعفان، بلاد الروس، خولان، جحانة، الطيال، وبني ضبيان)",
    specializations: ["طعون الاستئناف لمحاكم المحافظة", "مدني وجزائي وشخصي"],
    temporalJurisdiction:
      "السبت إلى الأربعاء (8:30 ص – 1:30 م) | جلسات الشعب الاستئنافية: السبت–الثلاثاء (9:00 ص – 12:30 م)",
    workingHoursStatus: "needs_review",
    address: "صنعاء — شارع العدل، مبنى المجمع القضائي لمحافظة صنعاء جوار وزارة العدل",
    nearestLandmark: "شارع العدل — المجمع القضائي المقابل لوزارة العدل",
    officialContact: "قلم كتاب استئناف محافظة صنعاء — المجمع القضائي بشارع العدل",
    notarizationSchedule:
      "التصديق على الأحكام والوثائق الصادرة من محاكم المحافظة: يومياً (9:00 ص – 1:00 م)",
    latitude: null,
    longitude: null,
    sourceReference: null,
    verificationStatus: "needs_review",
    mapsQuery: "محكمة استئناف محافظة صنعاء شارع العدل",
    notes:
      "المرجع الاستئنافي الأعلى بالمحافظة لنظر الطعون في أحكام محاكم سنحان، همدان، بني مطر، بني حشيش، وكافة المحاكم الابتدائية بمحافظة صنعاء.",
    isPublished: true,
    isArchived: false,
    orderNum: 13,
  },
  {
    id: "sanhan_primary",
    name: "محكمة سنحان وبني بهلول الابتدائية",
    previousName: "محكمة سنحان الابتدائية",
    type: "first_instance",
    typeLabel: "محكمة ابتدائية",
    typeColor: getTypeColorClass("first_instance"),
    governorate: "محافظة صنعاء",
    district: "سنحان وبني بهلول",
    spatialJurisdiction:
      "مديرية سنحان وبني بهلول والامتداد العمراني الجنوبي والشرقي للعاصمة (حزيز، دار سلم، الجرداء، وادي الأجبار، قاع القيضي، ريمة حميد، خط المائة، ومحطة أرتل)",
    specializations: ["مدني", "توثيق عقاري", "أحوال شخصية", "جزائي"],
    temporalJurisdiction:
      "السبت إلى الأربعاء (8:30 ص – 1:30 م) | جلسات قلم التوثيق العقاري والأمناء: يومياً (8:30 ص – 12:30 م)",
    workingHoursStatus: "needs_review",
    address: "صنعاء — مديرية سنحان، خط حزيز – ريمة حميد جنوب العاصمة",
    nearestLandmark: "جنوب جولة دار سلم وحزيز — باتجاه المجمع الحكومي بسنحان",
    officialContact: "قلم التوثيق العقاري وقلم الكتاب بمحكمة سنحان الابتدائية",
    notarizationSchedule:
      "جلسات توثيق البصائر وفصول القسمة واعتماد محررات الأمناء الشرعيين: السبت إلى الأربعاء (8:30 ص – 12:30 م)",
    latitude: null,
    longitude: null,
    sourceReference: null,
    verificationStatus: "needs_review",
    mapsQuery: "محكمة سنحان الابتدائية صنعاء",
    notes:
      "تعد من أهم المحاكم العقارية في طوق صنعاء الجنوبي نظراً لامتداد التوسع العمراني في حزيز ودار سلم ووادي الأجبار، وتضم قلماً واسعاً للتوثيق العقاري.",
    isPublished: true,
    isArchived: false,
    orderNum: 14,
  },
  {
    id: "hamdan_primary",
    name: "محكمة همدان الابتدائية",
    previousName: "محكمة همدان الابتدائية",
    type: "first_instance",
    typeLabel: "محكمة ابتدائية",
    typeColor: getTypeColorClass("first_instance"),
    governorate: "محافظة صنعاء",
    district: "همدان",
    spatialJurisdiction:
      "مديرية همدان والامتداد الشمالي الغربي لطوق العاصمة (شملان، ضلاع همدان، وادي ظهر، قابل، الصباحة، خط صنعاء–عمران–المحويت، والقرى التابعة)",
    specializations: ["منازعات عقارية", "مدني", "جزائي", "توثيق البصائر", "توثيق عقاري"],
    temporalJurisdiction:
      "السبت إلى الأربعاء (8:30 ص – 1:30 م) | جلسات التوثيق العقاري والشرعي: يومياً (8:30 ص – 12:30 م)",
    workingHoursStatus: "needs_review",
    address: "صنعاء — منطقة ضلاع همدان، بعد جولة شملان باتجاه وادي ظهر",
    nearestLandmark: "منطقة ضلاع همدان — بعد سوق شملان الرئيسي شمال غرب صنعاء",
    officialContact: "قلم الكتاب وقلم توثيق البصائر بمحكمة همدان الابتدائية",
    notarizationSchedule:
      "جلسات توثيق البصائر الزراعية والسكنية والوكالات: السبت إلى الأربعاء (8:30 ص – 12:30 م)",
    latitude: null,
    longitude: null,
    sourceReference: null,
    verificationStatus: "needs_review",
    mapsQuery: "محكمة همدان الابتدائية ضلاع صنعاء",
    notes:
      "تختص بفصل المنازعات العقارية والمدنية والجنائية والأحوال الشخصية لمديرية همدان وشملان ووادي ظهر وتوثيق البصائر والفصول الإرثية.",
    isPublished: true,
    isArchived: false,
    orderNum: 15,
  },
];

// التحقق من أن الإحداثيات تقع داخل النطاق الجغرافي المعقول للجمهورية اليمنية
export function isValidYemenCoordinates(
  lat: number | null | undefined,
  lng: number | null | undefined,
): boolean {
  if (typeof lat !== "number" || typeof lng !== "number") return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  return lat >= 12.0 && lat <= 19.5 && lng >= 41.0 && lng <= 55.0;
}

// فحص هل الجهة تحتوي على إحداثيات موثقة صالحة للعرض على الخريطة
export function hasVerifiedMapCoordinates(entity: JudicialEntity): boolean {
  return isValidYemenCoordinates(entity.latitude, entity.longitude);
}

// حساب المسافة التقريبية بالكيلومتر (صيغة هافرساين) لميزة "المحاكم بالقرب مني"
export function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

// تحويل صف قاعدة البيانات إلى كائن JudicialEntity
export interface JudicialEntityDbRow {
  id: string;
  name: string;
  previous_name?: string | null;
  entity_type?: string | null;
  type_label?: string | null;
  governorate?: string | null;
  district?: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  spatial_jurisdiction?: string | null;
  specializations?: string[] | null;
  working_hours?: string | null;
  working_hours_status?: string | null;
  source_reference?: string | null;
  verification_status?: string | null;
  last_reviewed_at?: string | null;
  reviewed_by?: string | null;
  public_notes?: string | null;
  maps_query?: string | null;
  is_published?: boolean | null;
  is_archived?: boolean | null;
  order_num?: number | null;
  updated_at?: string | null;
}

export function mapDbRowToJudicialEntity(row: JudicialEntityDbRow): JudicialEntity {
  const validTypes: JudicialEntityType[] = [
    "first_instance",
    "appeal",
    "commercial",
    "prosecution",
    "specialized",
    "other",
  ];
  const entityType: JudicialEntityType = validTypes.includes(row.entity_type as JudicialEntityType)
    ? (row.entity_type as JudicialEntityType)
    : "first_instance";

  const validVerifications: VerificationStatus[] = [
    "unreviewed",
    "verifying",
    "needs_review",
    "verified",
  ];
  const verificationStatus: VerificationStatus = validVerifications.includes(
    row.verification_status as VerificationStatus,
  )
    ? (row.verification_status as VerificationStatus)
    : "needs_review";

  const validHoursStatus: WorkingHoursStatus[] = ["verified", "unconfirmed", "needs_review"];
  const workingHoursStatus: WorkingHoursStatus = validHoursStatus.includes(
    row.working_hours_status as WorkingHoursStatus,
  )
    ? (row.working_hours_status as WorkingHoursStatus)
    : "needs_review";

  const lat =
    typeof row.latitude === "number" && Number.isFinite(row.latitude) ? row.latitude : null;
  const lng =
    typeof row.longitude === "number" && Number.isFinite(row.longitude) ? row.longitude : null;

  return {
    id: row.id,
    name: row.name,
    previousName: row.previous_name ?? undefined,
    type: entityType,
    typeLabel: row.type_label || ENTITY_TYPE_META[entityType].label,
    typeColor: getTypeColorClass(entityType),
    governorate: row.governorate || "أمانة العاصمة",
    district: row.district || "",
    spatialJurisdiction: row.spatial_jurisdiction || "",
    specializations: Array.isArray(row.specializations) ? row.specializations : [],
    temporalJurisdiction: row.working_hours || "",
    workingHoursStatus,
    address: row.address || "",
    latitude: isValidYemenCoordinates(lat, lng) ? lat : null,
    longitude: isValidYemenCoordinates(lat, lng) ? lng : null,
    sourceReference: row.source_reference ?? null,
    verificationStatus,
    lastReviewedAt: row.last_reviewed_at ?? null,
    reviewedBy: row.reviewed_by ?? null,
    mapsQuery: row.maps_query || row.name,
    notes: row.public_notes ?? undefined,
    isPublished: row.is_published ?? true,
    isArchived: row.is_archived ?? false,
    orderNum: row.order_num ?? 0,
    updatedAt: row.updated_at ?? null,
  };
}

export interface JudicialFilterOptions {
  governorate?: string;
  district?: string;
  specialization?: string;
  onlyWithCoordinates?: boolean;
}

// فلترة المحاكم والنيابات بمعايير متعددة (متوافقة مع الاستدعاء القديم والجديد)
export function filterJudicialEntities(
  entities: JudicialEntity[],
  activeTab: "all" | JudicialEntityType,
  searchQuery: string,
  extraFilters?: JudicialFilterOptions,
): JudicialEntity[] {
  return entities.filter((item) => {
    if (item.isArchived) return false;

    const matchesTab = activeTab === "all" || item.type === activeTab;

    const govFilter = extraFilters?.governorate?.trim();
    const matchesGov = !govFilter || govFilter === "all" || item.governorate === govFilter;

    const distFilter = extraFilters?.district?.trim();
    const matchesDist = !distFilter || distFilter === "all" || item.district === distFilter;

    const specFilter = extraFilters?.specialization?.trim();
    const matchesSpec =
      !specFilter || specFilter === "all" || item.specializations.some((s) => s === specFilter);

    const matchesCoords = !extraFilters?.onlyWithCoordinates || hasVerifiedMapCoordinates(item);

    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      item.name.toLowerCase().includes(q) ||
      Boolean(item.previousName && item.previousName.toLowerCase().includes(q)) ||
      item.governorate.toLowerCase().includes(q) ||
      item.district.toLowerCase().includes(q) ||
      item.spatialJurisdiction.toLowerCase().includes(q) ||
      item.address.toLowerCase().includes(q) ||
      item.typeLabel.toLowerCase().includes(q) ||
      item.specializations.some((s) => s.toLowerCase().includes(q));

    return matchesTab && matchesGov && matchesDist && matchesSpec && matchesCoords && matchesQuery;
  });
}

// فحص الحقول المهمة الناقصة لتنبيه المسؤول في لوحة التحكم
export function getMissingEntityFields(entity: JudicialEntity): string[] {
  const missing: string[] = [];
  if (!hasVerifiedMapCoordinates(entity)) {
    missing.push("الإحداثيات الجغرافية (الموقع على الخريطة)");
  }
  if (!entity.sourceReference || !entity.sourceReference.trim()) {
    missing.push("مصدر المعلومة أو المرجع الرسمي");
  }
  if (entity.verificationStatus !== "verified") {
    missing.push("تأكيد حالة المراجعة النهائية");
  }
  if (entity.workingHoursStatus !== "verified") {
    missing.push("تأكيد مواعيد وساعات الدوام");
  }
  if (!entity.district || !entity.district.trim()) {
    missing.push("المديرية");
  }
  if (!entity.specializations || entity.specializations.length === 0) {
    missing.push("التخصصات النوعية");
  }
  return missing;
}

// التحقق من مدخلات نموذج الإدارة قبل الحفظ
export function validateJudicialEntityInput(input: {
  name: string;
  governorate: string;
  district: string;
  address: string;
  spatialJurisdiction: string;
  latitudeInput: string;
  longitudeInput: string;
}): { valid: boolean; error?: string; latitude: number | null; longitude: number | null } {
  if (!input.name.trim()) {
    return {
      valid: false,
      error: "يرجى إدخال الاسم الرسمي للجهة القضائية.",
      latitude: null,
      longitude: null,
    };
  }
  if (!input.governorate.trim()) {
    return { valid: false, error: "يرجى تحديد المحافظة.", latitude: null, longitude: null };
  }
  if (!input.district.trim()) {
    return { valid: false, error: "يرجى إدخال المديرية.", latitude: null, longitude: null };
  }
  if (!input.address.trim()) {
    return {
      valid: false,
      error: "يرجى إدخال العنوان النصي أو الوصف الإرشادي للموقع.",
      latitude: null,
      longitude: null,
    };
  }
  if (!input.spatialJurisdiction.trim()) {
    return {
      valid: false,
      error: "يرجى إدخال الاختصاص المكاني للجهة.",
      latitude: null,
      longitude: null,
    };
  }

  const latRaw = input.latitudeInput.trim();
  const lngRaw = input.longitudeInput.trim();

  if (!latRaw && !lngRaw) {
    return { valid: true, latitude: null, longitude: null };
  }

  if ((latRaw && !lngRaw) || (!latRaw && lngRaw)) {
    return {
      valid: false,
      error: "يرجى إدخال خط العرض وخط الطول معاً، أو تركهما فارغين معاً إذا لم يتحدد الموقع.",
      latitude: null,
      longitude: null,
    };
  }

  const lat = Number(latRaw);
  const lng = Number(lngRaw);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return {
      valid: false,
      error: "صيغة الإحداثيات غير صحيحة. يرجى إدخال أرقام عشرية صحيحة (مثال: 15.3547 و 44.2066).",
      latitude: null,
      longitude: null,
    };
  }

  if (!isValidYemenCoordinates(lat, lng)) {
    return {
      valid: false,
      error:
        "الإحداثيات المدخلة خارج النطاق الجغرافي للجمهورية اليمنية (خط العرض بين 12.0 و 19.5 شمالاً، وخط الطول بين 41.0 و 55.0 شرقاً).",
      latitude: null,
      longitude: null,
    };
  }

  return { valid: true, latitude: lat, longitude: lng };
}

// رابط خرائط خارجي (إحداثيات موثقة أو بحث نصي)
export function getGoogleMapsUrl(
  query: string,
  latitude?: number | null,
  longitude?: number | null,
): string {
  if (isValidYemenCoordinates(latitude, longitude)) {
    return `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

// ==========================================
// محرك تحديد الاختصاص المكاني والنوعي التفاعلي
// مستند لقانون المرافعات والتنفيذ المدني اليمني وقانون الإجراءات الجزائية
// ==========================================

export type DisputeCategory =
  | "civil_property" // نزاع عقاري ومدني عام
  | "commercial" // تجاري وشركات وأوراق تجارية
  | "personal_status" // أحوال شخصية وأسرة وتركات
  | "penal_ordinary" // جنائي وجنح عادية
  | "penal_specialized" // أمن دولة، قرصنة، إرهاب، مخدرات جسيمة
  | "appeal_challenge" // طعن بالاستئناف ضد حكم ابتدائي
  | "labor" // قضايا عمالية ومنازعات العمل
  | "administrative"; // قضايا إدارية ومنازعات الوظيفة العامة

export interface DisputeCategoryMeta {
  id: DisputeCategory;
  label: string;
  description: string;
}

export const DISPUTE_CATEGORIES: DisputeCategoryMeta[] = [
  {
    id: "civil_property",
    label: "نزاع مدني أو عقاري",
    description: "مطالبات مالية، نزاع حدود وأراضي، بيوع، وإيجارات",
  },
  {
    id: "personal_status",
    label: "أحوال شخصية وأسرة وتركات",
    description: "نفقات، حضانة، فسخ نكاح، حصر وقسمة تركات",
  },
  {
    id: "commercial",
    label: "تجاري وشركات وأوراق تجارية",
    description: "شيكات، كمبيالات، منازعات الشركاء، وعقود تجارية",
  },
  {
    id: "labor",
    label: "منازعات العمل والعمال",
    description: "فصل تعسفي، مكافآت نهاية الخدمة، مستحقات الأجور",
  },
  {
    id: "penal_ordinary",
    label: "شكوى أو قضية جنائية عامة",
    description: "اعتداء، خيانة أمانة، سرقة، شيك بدون رصيد",
  },
  {
    id: "penal_specialized",
    label: "جرائم جسيمة أو ماسة بأمن الدولة",
    description: "تزييف عملة، تهريب منظم، إرهاب، قرصنة بحار",
  },
  {
    id: "administrative",
    label: "قضايا إدارية وقرارات حكومية",
    description: "قرارات وظيفية، إلغاء قرارات إدارية معيبة، تعويضات ضد جهات عامة",
  },
  {
    id: "appeal_challenge",
    label: "طعن بالاستئناف في حكم ابتدائي",
    description: "استئناف الأحكام والقرارات الصادرة من المحاكم الابتدائية",
  },
];

export interface YemenDistrictOption {
  id: string;
  name: string;
  governorate: string;
  primaryCourtId: string;
  primaryProsecutionId: string;
  appealCourtId: string;
  appealProsecutionId: string;
}

export const SANA_DISTRICTS_MAPPING: YemenDistrictOption[] = [
  {
    id: "sabyeen_wahda",
    name: "السبعين والوحدة (حدة، بيت بوس، الأصبحي)",
    governorate: "أمانة العاصمة",
    primaryCourtId: "south_west_primary",
    primaryProsecutionId: "prosecution_appeal_south",
    appealCourtId: "appeal_capital",
    appealProsecutionId: "prosecution_appeal_south",
  },
  {
    id: "maeen",
    name: "معين (الدائري، مذبح، الستين الغربي، عصر)",
    governorate: "أمانة العاصمة",
    primaryCourtId: "west_primary",
    primaryProsecutionId: "prosecution_appeal_north",
    appealCourtId: "appeal_capital",
    appealProsecutionId: "prosecution_appeal_north",
  },
  {
    id: "thawra_hasaba",
    name: "الثورة والحصبة (خط المطار، الحصبة، الجراف)",
    governorate: "أمانة العاصمة",
    primaryCourtId: "north_primary",
    primaryProsecutionId: "prosecution_appeal_north",
    appealCourtId: "appeal_capital",
    appealProsecutionId: "prosecution_appeal_north",
  },
  {
    id: "shoob_harith_azal",
    name: "شعوب وبني الحارث وآزال وسعوان",
    governorate: "أمانة العاصمة",
    primaryCourtId: "east_primary",
    primaryProsecutionId: "prosecution_appeal_north",
    appealCourtId: "appeal_capital",
    appealProsecutionId: "prosecution_appeal_north",
  },
  {
    id: "safia_tahreer",
    name: "الصافية والتحرير وباب اليمن",
    governorate: "أمانة العاصمة",
    primaryCourtId: "south_west_primary",
    primaryProsecutionId: "prosecution_appeal_south",
    appealCourtId: "appeal_capital",
    appealProsecutionId: "prosecution_appeal_south",
  },
  {
    id: "sanhan_bahloul",
    name: "سنحان وبني بهلول ووادي الأجبار",
    governorate: "محافظة صنعاء",
    primaryCourtId: "sanhan_primary",
    primaryProsecutionId: "prosecution_appeal_south",
    appealCourtId: "sanaa_province_appeal",
    appealProsecutionId: "prosecution_appeal_south",
  },
  {
    id: "hamdan_shif",
    name: "همدان، شملان، وضلاع همدان",
    governorate: "محافظة صنعاء",
    primaryCourtId: "hamdan_primary",
    primaryProsecutionId: "prosecution_appeal_north",
    appealCourtId: "sanaa_province_appeal",
    appealProsecutionId: "prosecution_appeal_north",
  },
  {
    id: "bani_matar",
    name: "بني مطر والحيمة ومتنة",
    governorate: "محافظة صنعاء",
    primaryCourtId: "sanhan_primary",
    primaryProsecutionId: "prosecution_appeal_north",
    appealCourtId: "sanaa_province_appeal",
    appealProsecutionId: "prosecution_appeal_north",
  },
];

export interface JurisdictionResult {
  competentCourt: JudicialEntity | null;
  competentProsecution: JudicialEntity | null;
  appealCourt: JudicialEntity | null;
  primaryCourt: string;
  prosecution: string;
  legalBasis: string;
  advisoryNote: string;
  disputeTitle: string;
  districtName: string;
}

export function determineJurisdiction(
  districtIdOrName: string,
  category: DisputeCategory,
  entities: JudicialEntity[] = SANA_JUDICIAL_ENTITIES,
): JurisdictionResult | null {
  const normalizedQuery = (districtIdOrName || "").trim();
  const district =
    SANA_DISTRICTS_MAPPING.find((d) => d.id === normalizedQuery) ||
    SANA_DISTRICTS_MAPPING.find((d) => d.name.includes(normalizedQuery)) ||
    SANA_DISTRICTS_MAPPING[0]!;

  const findEntity = (id: string): JudicialEntity | null =>
    entities.find((e) => e.id === id) || SANA_JUDICIAL_ENTITIES.find((e) => e.id === id) || null;

  const categoryMeta = DISPUTE_CATEGORIES.find((c) => c.id === category);

  // 1. القضايا التجارية والشركات: المحكمة التجارية بالأمانة مختصة ولائياً بكامل الأمانة
  if (category === "commercial") {
    const commercialCourt = findEntity("commercial_primary");
    const appealCourt = findEntity("appeal_capital");
    return {
      competentCourt: commercialCourt,
      competentProsecution: null,
      appealCourt,
      primaryCourt: commercialCourt?.name ?? "المحكمة التجارية الابتدائية بالأمانة",
      prosecution: "",
      legalBasis:
        "المادة (100) من قانون المرافعات والتنفيذ المدني اليمني وقرار إنشاء المحاكم التجارية النوعية المتخصصة.",
      advisoryNote:
        "المحكمة التجارية بالأمانة (شارع بغداد) هي المختصة نوعياً ومكانياً بجميع الدعاوى التجارية ومنازعات الشركاء والأوراق التجارية في نطاق العاصمة.",
      disputeTitle: categoryMeta?.label ?? "قضية تجارية",
      districtName: district.name,
    };
  }

  // 2. الجرائم الجسيمة وأمن الدولة: المحكمة الجزائية المتخصصة بالأمانة
  if (category === "penal_specialized") {
    const specializedCourt = findEntity("specialized_penal");
    const specializedPros = findEntity("specialized_penal_prosecution");
    const appealCourt = findEntity("appeal_capital");
    return {
      competentCourt: specializedCourt,
      competentProsecution: specializedPros,
      appealCourt,
      primaryCourt: specializedCourt?.name ?? "المحكمة الجزائية الابتدائية المتخصصة بالأمانة",
      prosecution: specializedPros?.name ?? "النيابة الجزائية المتخصصة",
      legalBasis: "قانون الإجراءات الجزائية اليمني وقرار إنشاء الشعب والنيابات الجزائية المتخصصة.",
      advisoryNote:
        "تختص المحكمة الجزائية المتخصصة ولائياً بالجرائم الماسة بأمن الدولة وجرائم القرصنة وتزييف النقد والإرهاب.",
      disputeTitle: categoryMeta?.label ?? "جريمة جزائية متخصصة",
      districtName: district.name,
    };
  }

  // 3. القضايا الإدارية: الشعبة الإدارية باستئناف أمانة العاصمة
  if (category === "administrative") {
    const appealCourt = findEntity(district.appealCourtId);
    return {
      competentCourt: appealCourt,
      competentProsecution: null,
      appealCourt,
      primaryCourt: "الشعبة الإدارية بمحكمة استئناف أمانة العاصمة",
      prosecution: "",
      legalBasis:
        "المادة (30) من قانون المرافعات وقرار إنشاء الشعب الإدارية الاستئنافية لنظر الطعون في القرارات الإدارية.",
      advisoryNote:
        "تختص الشعبة الإدارية بمحكمة الاستئناف بالنظر في دعاوى إلغاء القرارات الإدارية المعيبة ودعاوى تسوية رواتب ومستحقات الموظفين العموميين والتعويض.",
      disputeTitle: categoryMeta?.label ?? "قضية إدارية",
      districtName: district.name,
    };
  }

  // 4. الطعن بالاستئناف: محكمة الاستئناف التابعة للمحافظة
  if (category === "appeal_challenge") {
    const appealCourt = findEntity(district.appealCourtId);
    const appealPros = findEntity(district.appealProsecutionId);
    return {
      competentCourt: appealCourt,
      competentProsecution: appealPros,
      appealCourt,
      primaryCourt: appealCourt?.name ?? "محكمة الاستئناف المختصة",
      prosecution: appealPros?.name ?? "",
      legalBasis:
        "المواد (273 إلى 276) من قانون المرافعات والتنفيذ المدني اليمني رقم 40 لسنة 2002م.",
      advisoryNote:
        "تُقدم عريضة الاستئناف إلى قلم كتاب محكمة الاستئناف المختصة أو عبر المحكمة الابتدائية التي أصدرت الحكم المطعون فيه خلال الميعاد القانوني.",
      disputeTitle: categoryMeta?.label ?? "طعن بالاستئناف",
      districtName: district.name,
    };
  }

  // 5. القضايا المدنية والعقارية والعمالية والأحوال الشخصية والجنح العادية: المحكمة الابتدائية بالمديرية
  const primaryCourt = findEntity(district.primaryCourtId);
  const primaryPros = findEntity(district.primaryProsecutionId);
  const appealCourt = findEntity(district.appealCourtId);

  let legalBasis =
    "المواد (92 إلى 96) من قانون المرافعات والتنفيذ المدني (الاختصاص المحلي لموقع العقار أو موطن المدعى عليه).";
  let advisoryNote = `تختص المحكمة الابتدائية لنطاق (${district.name}) بنظر الدعوى ابتدائياً، وتستأنف أحكامها أمام محكمة الاستئناف المختصة.`;

  if (category === "personal_status") {
    legalBasis =
      "المادة (97) من قانون المرافعات وقانون الأحوال الشخصية (موطن المدعية أو محل الزوجية).";
    advisoryNote = `تختص دائرة الأحوال الشخصية بمحكمة (${primaryCourt?.name ?? "الابتدائية"}) بنظر دعاوى النفقات والفسخ وحصر وقسمة التركات.`;
  } else if (category === "labor") {
    legalBasis =
      "قانون العمل اليمني رقم 5 لسنة 1995م وقانون المرافعات (لجنة التحكيم العمالية أو الدائرة العمالية بالمحكمة الابتدائية).";
    advisoryNote = `تُنظر النزاعات العمالية بعد استنفاد مساعي التوفيق لدى مكتب الشؤون الاجتماعية أمام الدائرة العمالية بمحكمة (${primaryCourt?.name ?? "الابتدائية"}).`;
  } else if (category === "penal_ordinary") {
    legalBasis =
      "المواد (117 إلى 125) من قانون الإجراءات الجزائية (مكان وقوع الجريمة أو ضبط المتهم أو محل إقامته).";
    advisoryNote = `تُقيد الشكوى الجنائية لدى نيابة (${primaryPros?.name ?? "النيابة المختصة"}) لتحقيق الواقعة قبل إحالتها للمحكمة الابتدائية.`;
  }

  return {
    competentCourt: primaryCourt,
    competentProsecution: category === "penal_ordinary" ? primaryPros : null,
    appealCourt,
    primaryCourt: primaryCourt?.name ?? "",
    prosecution: primaryPros?.name ?? "",
    legalBasis,
    advisoryNote,
    disputeTitle: categoryMeta?.label ?? "دعوى قضائية",
    districtName: district.name,
  };
}

// ==========================================
// حاسبة المواعيد والمدد القانونية للطعون والاستئناف
// مستندة للمواد (275 و 296) مرافعات وقانون الإجراءات الجزائية اليمني
// ==========================================

export type LegalAppealStage =
  | "appeal_civil" // استئناف مدني وتجاري وشخصي (30 يوماً)
  | "appeal_penal" // استئناف جزائي وجنائي (15 يوماً)
  | "cassation_civil" // طعن بالنقض أمام المحكمة العليا مدني وتجاري (40 يوماً)
  | "cassation_penal" // طعن بالنقض أمام المحكمة العليا جزائي (30 يوماً)
  | "default_opposition"; // معارضة الحكم الغيابي (8 أيام)

export interface LegalStageConfig {
  stage: LegalAppealStage;
  label: string;
  daysAllowed: number;
  courtTypeLabel: string;
  legalArticle: string;
  triggerDescription: string;
  consequenceOfExpiry: string;
}

export const LEGAL_APPEAL_STAGES_CONFIG: Record<LegalAppealStage, LegalStageConfig> = {
  appeal_civil: {
    stage: "appeal_civil",
    label: "استئناف حكم مدني أو تجاري أو شخصي",
    daysAllowed: 30,
    courtTypeLabel: "محكمة الاستئناف المختصة",
    legalArticle: "المادة (275) من قانون المرافعات والتنفيذ المدني اليمني",
    triggerDescription:
      "من تاريخ النطق بالحكم إن كان حضورياً، أو من تاريخ إعلانه رسمياً إن كان بمثابة الحضوري.",
    consequenceOfExpiry:
      "سقوط الحق في الاستئناف ويصبح الحكم الابتدائي نهائياً وواجب النفاذ الجبري.",
  },
  appeal_penal: {
    stage: "appeal_penal",
    label: "استئناف حكم جزائي / جنائي",
    daysAllowed: 15,
    courtTypeLabel: "الشعبة الجزائية بمحكمة الاستئناف",
    legalArticle: "المادة (419) من قانون الإجراءات الجزائية اليمني",
    triggerDescription: "من تاريخ النطق بالحكم للمحكوم عليه الحاضر أو من تاريخ إعلانه رسمياً.",
    consequenceOfExpiry: "سقوط الحق في الاستئناف وتأييد العقوبة الجزائية الابتدائية.",
  },
  cassation_civil: {
    stage: "cassation_civil",
    label: "طعن بالنقض أمام المحكمة العليا (مدني وتجاري)",
    daysAllowed: 40,
    courtTypeLabel: "المحكمة العليا للجمهورية",
    legalArticle: "المادة (296) من قانون المرافعات والتنفيذ المدني اليمني",
    triggerDescription: "من تاريخ النطق بالحكم الاستئنافي المطعون فيه أو إعلانه قانوناً.",
    consequenceOfExpiry: "حيازة الحكم الاستئنافي لقوة الأمر المقضي به وامتناع الطعن فيه نهائياً.",
  },
  cassation_penal: {
    stage: "cassation_penal",
    label: "طعن بالنقض أمام المحكمة العليا (جزائي)",
    daysAllowed: 30,
    courtTypeLabel: "الدائرة الجزائية بالمحكمة العليا",
    legalArticle: "المادة (437) من قانون الإجراءات الجزائية اليمني",
    triggerDescription: "من اليوم التالي لصدور الحكم الاستئنافي الجزائي.",
    consequenceOfExpiry: "صيرورة الحكم الجزائي باتاً وواجب التنفيذ النهائي.",
  },
  default_opposition: {
    stage: "default_opposition",
    label: "معارضة في حكم غيابي",
    daysAllowed: 8,
    courtTypeLabel: "المحكمة التي أصدرت الحكم الغيابي",
    legalArticle: "المادة (205) من قانون المرافعات والتنفيذ المدني",
    triggerDescription: "من تاريخ إعلان الحكم الغيابي للمحكوم عليه شخصياً أو في موطنه.",
    consequenceOfExpiry: "سقوط حق المعارضة وفتح باب الاستئناف وفق ميعاده القانوني.",
  },
};

export interface LegalDeadlineCalculation {
  stageConfig: LegalStageConfig;
  judgmentDate: string;
  deadlineDate: string;
  daysPassed: number;
  daysRemaining: number;
  isExpired: boolean;
  isUrgent: boolean; // أقل من 5 أيام
  statusLabel: string;
  statusBadgeClass: string;
}

export function calculateAppealDeadline(
  judgmentDateStr: string,
  stage: LegalAppealStage,
): LegalDeadlineCalculation | null {
  if (!judgmentDateStr) return null;
  const judgment = new Date(judgmentDateStr);
  if (Number.isNaN(judgment.getTime())) return null;

  const config = LEGAL_APPEAL_STAGES_CONFIG[stage];
  const deadline = new Date(judgment.getTime());
  deadline.setDate(deadline.getDate() + config.daysAllowed);

  const now = new Date();
  // تصفير الساعات للمقارنة اليومية المجردة
  const nowMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const deadlineMidnight = new Date(
    deadline.getFullYear(),
    deadline.getMonth(),
    deadline.getDate(),
  );
  const judgmentMidnight = new Date(
    judgment.getFullYear(),
    judgment.getMonth(),
    judgment.getDate(),
  );

  const msPerDay = 1000 * 60 * 60 * 24;
  const daysPassed = Math.max(
    0,
    Math.floor((nowMidnight.getTime() - judgmentMidnight.getTime()) / msPerDay),
  );
  const daysRemaining = Math.ceil((deadlineMidnight.getTime() - nowMidnight.getTime()) / msPerDay);

  const isExpired = daysRemaining < 0;
  const isUrgent = daysRemaining >= 0 && daysRemaining <= 5;

  let statusLabel = `متبقٍ ${daysRemaining} يوماً على انتهاء الميعاد`;
  let statusBadgeClass =
    "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30";

  if (isExpired) {
    statusLabel = `انقضى الميعاد القانوني منذ ${Math.abs(daysRemaining)} يوماً`;
    statusBadgeClass = "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30";
  } else if (daysRemaining === 0) {
    statusLabel = "اليوم هو آخر يوم في الميعاد القانوني!";
    statusBadgeClass =
      "bg-rose-500/20 text-rose-800 dark:text-rose-200 border-rose-500/50 animate-pulse";
  } else if (isUrgent) {
    statusLabel = `عاجل جداً: متبقٍ ${daysRemaining} أيام فقط`;
    statusBadgeClass = "bg-amber-500/20 text-amber-900 dark:text-amber-200 border-amber-500/40";
  }

  const deadlineDateIso = deadline.toISOString().split("T")[0]!;

  return {
    stageConfig: config,
    judgmentDate: judgmentDateStr,
    deadlineDate: deadlineDateIso,
    daysPassed,
    daysRemaining,
    isExpired,
    isUrgent,
    statusLabel,
    statusBadgeClass,
  };
}

// ==========================================
// 2. اعرف حقك إذا... (المواقف القانونية اليمنية)
// ==========================================

export interface LegalScenario {
  id: string;
  title: string;
  category: string;
  badge: string;
  summary: string;
  legalRight: {
    text: string;
    articles: string[];
    laws: string;
  };
  commonMistakes: string[];
  nextSteps: string[];
}

export const KNOW_RIGHTS_SCENARIOS: LegalScenario[] = [
  {
    id: "unlawful_eviction",
    title: "تم طردي من عقاري أو منعي من دخوله بدون حكم قضائي",
    category: "عقارات وحيازة",
    badge: "حماية الحيازة",
    summary:
      "حيازة العقار محمية قانوناً ولا يجوز سلبها بالقوة أو التدليس حتى من قِبل المالك الأصلي إلا بحكم قضائي نهائي واجب النفاذ.",
    legalRight: {
      text: "حماية واضع اليد والحائز الهادئ للعقار؛ حيث يحظر القانون المدني نزع اليد بالقوة أو التعرض المادي. يحق للحائز استرداد حيازته فوراً وطلب التعويض عن الأضرار وبطلان أي تصرف وقع خلال الاعتداء.",
      articles: [
        "المادة (1294) من القانون المدني اليمني: لحائز العقار إذا سُلبت حيازته أن يطلب استردادها خلال سنة من وقت السلب.",
        "المادة (1295) من القانون المدني: دعوى منع التعرض تحمي الحائز الذي استمرت حيازته سنة كاملة.",
        "المادة (234) من قانون المرافعات والتنفيذ المدني: إجراءات القضاء المستعجل لوقف التعدي وإعادة الحال لما كان عليه.",
      ],
      laws: "القانون المدني اليمني رقم (14) لسنة 2002م وقانون المرافعات",
    },
    commonMistakes: [
      "مبادلة القوة بالقوة أو الاستعانة بمسلحين، مما يحول القضية من مدنية إلى جريمة اعتداء جنائي وتعدٍ متبادل.",
      "السكوت والتأخر في تقديم البلاغ لأكثر من سنة، مما يسقط الحق في دعوى استرداد الحيازة المستعجلة.",
      "التنازل الشفهي أو قبول مبالغ غير موثقة دون صلح قضائي أو إثبات كتابي رسمي.",
      "عدم تحرير محضر إثبات حالة رسمي فور وقوع الطرد أو الاستيلاء.",
    ],
    nextSteps: [
      "التوجه فوراً لأقرب قسم شرطة لطلب إثبات الحالة وتثبيت واقعة التعدي ومنع إحداث أي استحداثات جديدة في العقار.",
      "تقديم طلب مستعجل أمام قاضي الأمور الوقتية والمستعجلة بالمحكمة الابتدائية المختصة (مكان العقار) بطلب استرداد الحيازة ومنع التعرض.",
      "إرفاق سندات الحيازة السابقة (عقد إيجار، بصيرة، فواتير كهرباء ومياه، أو إفادة شهود الحي وعاقل الحارة).",
      "قيد دعوى مستعجلة لوقف أي بناء أو هدم أو تأجير للغير تحت يد المعتدي لحين الفصل في أصل النزاع.",
    ],
  },
  {
    id: "wrongful_termination",
    title: "تم فصلي من العمل تعسفياً دون إنذار أو مكافأة",
    category: "قانون العمل",
    badge: "حقوق العمال",
    summary:
      "الفصل التعسفي يوجب التعويض المالي، وصرف مكافأة نهاية الخدمة، وبدل الإجازات، وبدل مهلة الإشعار القانونية كاملة.",
    legalRight: {
      text: "لا يجوز لصاحب العمل إنهاء عقد العمل غير محدد المدة دون إخطار كتابي مسبق مدته شهر كامل، وفي حالة الفصل بدون سبب مشروع يستحق العامل تعويضاً عادلاً بالإضافة لكافة مستحقاته المدخرة.",
      articles: [
        "المادة (36) من قانون العمل اليمني رقم (5) لسنة 1995م: لا يجوز فصل العامل إلا في الحالات المحددة حصراً (كالغياب المتصل 15 يوماً بعد إنذار كتابي).",
        "المادة (37): إذا فُصل العامل فصلاً تعسفياً استحق تعويضاً لا يقل عن أجر شهرين عن كل سنة خدمة بالإضافة للمكافأة.",
        "المادة (119): إلزام صاحب العمل بصرف مكافأة نهاية الخدمة بواقع أجر شهر عن كل سنة خدمة.",
      ],
      laws: "قانون العمل اليمني رقم (5) لسنة 1995م وتعديلاته",
    },
    commonMistakes: [
      "التوقيع على استمارة إبراء ذمة أو استقالة مسبقة مقابل وعود شفهية بتسليم المستحقات لاحقاً.",
      "الانقطاع عن المطالبة أو مرور أكثر من شهر على الفصل دون قيد شكوى لدى مكتب الشؤون الاجتماعية والعمل.",
      "مغادرة مقر العمل وترك العهدة دون تسليم رسمي بمحضر موقع، حتى لا يتهمك صاحب العمل بخيانة الأمانة.",
      "الاعتماد على وعود شفهية بالعودة للعمل حتى فوات مدد التقادم القانوني.",
    ],
    nextSteps: [
      "الحصول على صورة من قرار الفصل أو إثبات منعك من بصمة الدخول (شهادة زملاء، مراسلات واتساب، كشوفات مرتب).",
      "التقدم فوراً بشكوى تظلم إلى إدارة علاقات العمل بمكتب الشؤون الاجتماعية والعمل في أمانة العاصمة أو المحافظة المختصة.",
      "المطالبة ببدل إشعار شهر كامل + مكافأة نهاية الخدمة + بدل رصيد الإجازات السنوية غير المستخدمة + تعويض الفصل التعسفي.",
      "في حال تعذر الصلح الودي أمام مكتب العمل خلال أسبوعين، طلب إحالة الملف إلى اللجنة التحكيمية العمالية لصدور حكم ملزم واجب النفاذ.",
    ],
  },
  {
    id: "inheritance_refusal",
    title: "حدث نزاع على تركة ورفض أحد الورثة القسمة أو تسليم الأنصبة",
    category: "المواريث والتركات",
    badge: "القسمة الشرعية",
    summary:
      "التركة حق شائع لجميع الورثة؛ ولا يملك أي وارث أو وصي الاستئثار بأعيانها أو ريعها، ولأي وارث حق طلب القسمة الجبرية القضائية.",
    legalRight: {
      text: "التركة تنتقل بقوة الشرع والقانون إلى الورثة بحسب أنصبتهم الشرعية، ويحق لأي وارث طلب حصر التركة وغل يد واضع اليد عليها وفرض حراسة قضائية وقسمتها رضاءً أو قضاءً.",
      articles: [
        "المواد (1199–1204) من القانون المدني اليمني: يحق لكل شريك طلب قسمة المال الشائع ولا يجبر أحد على البقاء في الشيوع.",
        "المادة (440) من قانون المرافعات اليمني: إجراءات دعوى قسمة التركات والتعيين الجبري لقسام شرعي معتمد.",
        "قانون الإجراءات الجزائية وقانون الجرائم والعقوبات: تجريم الاستيلاء على مال قاصر أو تبديد أموال التركة قبل قسمتها.",
      ],
      laws: "القانون المدني اليمني وقانون المرافعات والأحوال الشخصية",
    },
    commonMistakes: [
      "تأجيل المطالبة لسنوات بداعي الحياء العائلي، مما يؤدي لضياع معالم الأصول أو بيعها أو وفاة شهود الأعيان وظهور مناسخات معقدة.",
      "الرضا بصلح شفهي غير مسجل لا يحدد نصيب الإناث بدقة ووضوح.",
      "السماح لوارث واحد بالتحكم في ريع الإيجارات والغلّة دون حساب ختامي سنوي ومستندات موثقة.",
    ],
    nextSteps: [
      "استخراج وثيقة حصر الوراثة الشرعية من المحكمة الابتدائية المختصة المتضمنة أسماء كافة الورثة وأنصبتهم الفرضية.",
      "توجيه إنذار عدلي عبر قلم التوثيق للممتنع عن القسمة يطالبه بحساب الريع وتسليم وثائق التركة لإجراء القسمة الرضائية.",
      "في حال الإصرار على المماطلة، رفع دعوى قسمة تركة جبرية وتصفية تركة أمام محكمة الأحوال الشخصية مع طلب تعيين حارس قضائي عاجل على العقارات والريع.",
    ],
  },
  {
    id: "unlawful_detention",
    title: "تم استدعائي أو احتجازي دون إذن من النيابة أو أمر قضائي",
    category: "الإجراءات الجزائية",
    badge: "الحرية الشخصية",
    summary:
      "الحرية الشخصية حق دستوري أصيل؛ ولا يجوز توقيف أو حجز أي مواطن إلا في حالات التلبس بالجريمة أو بأمر مسبب من النيابة العامة أو القضاء.",
    legalRight: {
      text: "لا يجوز لمأمور الضبط القضائي إبقاء المقبوض عليه لأكثر من 24 ساعة دون عرضه على النيابة العامة. وللمحتجز حق الاتصال بمحامٍ وذويه والامتناع عن الإدلاء بأي إفادة دون حضور محاميه.",
      articles: [
        "المادة (48) من الدستور اليمني: لا يجوز تقييد حرية أي مواطن إلا بمقتضى القانون، وكل من يقبض عليه يبلغ بالأسباب فوراً.",
        "المادة (16) من قانون الإجراءات الجزائية: تحريم التعذيب أو المعاملة القاسية أو أخذ اعتراف بالإكراه، واعتبار الاعتراف الناتج عنه باطلاً.",
        "المادة (72) من قانون الإجراءات الجزائية: وجوب إحالة المحتجز إلى النيابة خلال 24 ساعة، ولا يجوز للنيابة حبسه احتياطياً لأكثر من سبعة أيام إلا بأمر قاضٍ.",
      ],
      laws: "دستور الجمهورية اليمنية وقانون الإجراءات الجزائية رقم (13) لسنة 1994م",
    },
    commonMistakes: [
      "التوقيع أو التبصيم على أوراق أو محاضر جمع استدلالات دون قراءتها بدقة وفهم كل سطر فيها.",
      "التنازل عن حق حضور محامٍ مرخص أثناء التحقيق الأولي.",
      "الاعتراف بوقائع غير حقيقية ظناً أن ذلك سيؤدي للإفراج السريع بالضمان.",
      "دفع أي رشى أو مبالغ غير قانونية لضباط أو وسطاء تحت مسمى الرسوم.",
    ],
    nextSteps: [
      "التمسك فوراً بحق إبلاغ الأسرة وحق حضور المحامي في كافة جلسات جمع الاستدلالات والتحقيق.",
      "توجيه بلاغ عاجل من الأقارب أو المحامي إلى رئيس نيابة الاستئناف المناوبة للنزول والتفتيش على مكان الحجز والتأكد من مشروعيته.",
      "طلب الإفراج الفوري بضمانة تجارية أو حضورية لعدم وجود مبرر للحبس الاحتياطي وخلو الواقعة من خطورة هروب المتهم.",
    ],
  },
  {
    id: "bounced_cheque",
    title: "تعرضت لشيك بدون رصيد أو رفض البنك صرفه",
    category: "الأوراق التجارية",
    badge: "حماية الشيك",
    summary:
      "الشيك أداة وفاء وليس أداة ائتمان في القانون اليمني؛ وإصداره بدون رصيد قائم وقابل للسحب يعتبر جريمة جنائية فورية توجب العقوبة مع إمكانية تحصيل المبلغ عبر أمر الأداء المستعجل.",
    legalRight: {
      text: "يحق لحامل الشيك الحصول على ورقة اعتراض رسمية من البنك المسحوب عليه، ويحق له سلوك مسارين متوازيين: الشكوى الجنائية أمام النيابة، أو تقديم طلب أمر أداء تجاري مستعجل أمام المحكمة خلال 3 أيام.",
      articles: [
        "المادة (532) من القانون التجاري اليمني رقم (32) لسنة 1991م: معاقبة من أصدر بسوء نية شيكاً لا يقابله رصيد قائم.",
        "المادة (311) من قانون الجرائم والعقوبات اليمني: الحبس والغرامة على جريمة إصدار شيك بدون رصيد.",
        "المواد (227–233) من قانون المرافعات اليمني: استصدار أمر أداء مستعجل خلال 3 أيام من تاريخ التكليف بالوفاء.",
      ],
      laws: "القانون التجاري اليمني وقانون المرافعات",
    },
    commonMistakes: [
      "تأخير تقديم الشيك للبنك لما بعد ستة أشهر من تاريخ إصداره، مما يسقط صفته الصرفية والتنفيذية المستعجلة ويحوله لدين عادي.",
      "إرجاع أصل الشيك للساحر مقابل وعد شفهي أو ورقة عادية دون استلام النقد كاملاً.",
      "إهمال أخذ ورقة الاعتراض الرسمية (بروتستو عدم الدفع) المختومة من البنك.",
    ],
    nextSteps: [
      "طلب إفادة رفض الصرف الرسمية من البنك المسحوب عليه مبيناً فيها سبب الرفض (عدم كفاية الرصيد / تجميد الحساب / عدم مطابقة التوقيع).",
      "توجيه تكليف رسمي بالوفاء بواسطة قلم المحضرين أو أمين شرعي معتمد يمهل الساحر 3 أيام للسداد.",
      "في اليوم الرابع، التقدم بعريضة أمر أداء لدى رئيس المحكمة التجارية أو الابتدائية للحجز على أمواله وممتلكاته التنفيذية فوراً.",
      "تقديم بلاغ جنائي أمام نيابة الأمور والجرائم التجارية لإدراج اسمه في قائمة الممنوعين من السفر وحبسه حتى السداد.",
    ],
  },
  {
    id: "disputed_deed_sale",
    title: "اشترى شخص أرضي بادعاء ملكيتها بموجب بصيرة مشكوك فيها أو مجهولة",
    category: "عقارات وتوثيق",
    badge: "إبطال المحررات",
    summary:
      "بيع مال الغير باطل شرعاً وقانوناً، ولا ينقل الملكية للمشتري حسن النية أو سيئها، ويحق للمالك الأصلي الطعن بالتزوير أو البطلان واسترداد عقاره.",
    legalRight: {
      text: "الملكية لا تزول عن صاحبها الشرعي بغير رضاه أو بحكم قضائي، والبصيرة العرفية المجهولة لا تقوى على إسقاط البصيرة الشرعية المعمدة الموصلة للملكية المسجلة رسمياً.",
      articles: [
        "المادة (489) من القانون المدني اليمني: بيع ملك الغير لا ينفذ في حق المالك إلا بإجازته.",
        "المادتان (18 و 24) من قانون التوثيق اليمني رقم (7) لسنة 2010م: بطلان المحررات العقارية الصادرة عن غير أمين شرعي مرخص.",
        "المادة (108) من قانون الإثبات اليمني رقم (20) لسنة 1996م: حجية المحررات الرسمية وبطلان الوثائق المصطنعة أو المكشوطة.",
      ],
      laws: "القانون المدني اليمني وقانون التوثيق وقانون الإثبات",
    },
    commonMistakes: [
      "التفاوض الودي المطول دون اتخاذ إجراء قضائي فوري يمنع المشتري المعتدي من البناء وإحداث وقائع مادية يصعب إزالتها.",
      "تسليم أصول بصائرك القديمة لأي لجنة عرفية دون الاحتفاظ بنسخ طبق الأصل معتمدة رسمياً ومختومة.",
      "عدم تسجيل إشارة دعوى عينية عقارية في السجل العقاري وقلم التوثيق لتجميد التصرف في العقار.",
    ],
    nextSteps: [
      "التقدم فوراً بعريضة أمر على عريضة لدى قاضي الأمور الوقتية بالمحكمة الابتدائية لوقف أي استحداثات أو بناء فوراً وتكليف قسم الشرطة بتنفيذ الأمر وضبط المخالفين.",
      "رفع دعوى استحقاق وتثبيت ملكية وبطلان عقد البيع الصادر من غير ذي صفة، والطعن بالتزوير في البصيرة المشكوك فيها إن لزم الأمر.",
      "طلب قيد إشارة الدعوى بسجل قلم التوثيق والسجل العقاري لمنع بيع الأرض لأطراف أخرى بحسن نية.",
    ],
  },
];

// ==========================================
// 4. نظام متابعة القضايا والملف الرقمي (localStorage)
// ==========================================

export type CasePartyRole = "plaintiff" | "defendant" | "victim" | "accused" | "agent";

export type CaseStatus = "active" | "postponed" | "judgment_reserved" | "concluded";

export interface CaseRecord {
  id: string;
  courtName: string;
  caseNumber: string;
  partyRole: CasePartyRole;
  partyRoleLabel: string;
  subjectOrOpponent: string;
  nextHearingDate: string; // YYYY-MM-DD
  requirements?: string;
  status: CaseStatus;
  statusLabel: string;
  createdAt: string;
}

export const PARTY_ROLE_LABELS: Record<CasePartyRole, string> = {
  plaintiff: "مدّعٍ (صاحب الدعوى)",
  defendant: "مدّعى عليه",
  victim: "مجني عليه / شاكٍ",
  accused: "متهم",
  agent: "وكيل / محامٍ",
};

export const CASE_STATUS_CONFIG: Record<CaseStatus, { label: string; color: string }> = {
  active: { label: "منظورة في الجلسات", color: "bg-blue-100 text-blue-800 border-blue-200" },
  postponed: {
    label: "مؤجلة لتقديم مستندات/رد",
    color: "bg-amber-100 text-amber-900 border-amber-200",
  },
  judgment_reserved: {
    label: "محجوزة للحكم",
    color: "bg-purple-100 text-purple-800 border-purple-200",
  },
  concluded: {
    label: "منتهية بحكم/صلح",
    color: "bg-emerald-100 text-emerald-800 border-emerald-200",
  },
};

export const LOCAL_CASES_STORAGE_KEY = "yemen_legal_case_records";

// احتساب الأيام المتبقية على الجلسة
export function calculateDaysUntilHearing(hearingDateStr: string): {
  days: number;
  label: string;
  badgeClass: string;
  isUrgent: boolean;
} {
  if (!hearingDateStr) {
    return {
      days: 0,
      label: "لم يحدد موعد",
      badgeClass: "bg-muted text-muted-foreground",
      isUrgent: false,
    };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const hearing = new Date(hearingDateStr);
  hearing.setHours(0, 0, 0, 0);

  const diffTime = hearing.getTime() - today.getTime();
  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays === 0) {
    return {
      days: 0,
      label: "⚡ الجلسة اليوم!",
      badgeClass: "bg-rose-500 text-white font-bold animate-pulse",
      isUrgent: true,
    };
  } else if (diffDays === 1) {
    return {
      days: 1,
      label: "غداً موعد الجلسة",
      badgeClass: "bg-amber-500 text-white font-bold",
      isUrgent: true,
    };
  } else if (diffDays > 1) {
    return {
      days: diffDays,
      label: `باقي ${diffDays} أيام على الجلسة`,
      badgeClass:
        diffDays <= 3
          ? "bg-amber-100 text-amber-900 border-amber-300 font-bold"
          : "bg-secondary/15 text-secondary font-semibold",
      isUrgent: diffDays <= 3,
    };
  } else {
    return {
      days: diffDays,
      label: `انقضت الجلسة (منذ ${Math.abs(diffDays)} يوم) — يرجى التحديث`,
      badgeClass: "bg-muted text-muted-foreground",
      isUrgent: false,
    };
  }
}

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  Scale,
  Building2,
  Gavel,
  ShieldAlert,
  ArrowRight,
  MapPin,
  Compass,
  Briefcase,
  Coins,
  Leaf,
  DollarSign,
  Car,
  Baby,
  HardHat,
  RotateCcw,
  ChevronDown,
  Check,
  ExternalLink,
  Trash2,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import type { JudicialEntity } from "@/lib/courts-and-rights-data";

/**
 * أيقونة Lucide متجهة لبطاقات المحاكم في القائمة السفلية والبطاقة العائمة
 */
function renderCardVectorIcon(iconName: string, className = "h-4 w-4") {
  switch (iconName) {
    case "scale":
      return <Scale className={className} />;
    case "building":
      return <Building2 className={className} />;
    case "gavel":
      return <Gavel className={className} />;
    case "briefcase":
      return <Briefcase className={className} />;
    case "coins":
      return <Coins className={className} />;
    case "leaf":
      return <Leaf className={className} />;
    case "dollar":
      return <DollarSign className={className} />;
    case "car":
      return <Car className={className} />;
    case "baby":
      return <Baby className={className} />;
    case "hardhat":
      return <HardHat className={className} />;
    default:
      return <ShieldAlert className={className} />;
  }
}

export interface PairedProsecutionInfo {
  name: string;
  address: string;
  mapsQuery: string;
  scope?: string;
  specialization?: string;
}

export interface CourtDataRecord {
  id: string;
  type: "supreme" | "appeal" | "specialized" | "primary" | "prosecution";
  typeLabel: string;
  name: string;
  districtId: string;
  districtName: string;
  scope?: "national" | "amanat" | "gov";
  x: number;
  y: number;
  geo: string;
  subject: string;
  emoji: string;
  iconName: string;
  isProsecution?: boolean;
  prosecutionTier?: "general" | "appeal" | "specialized";
  pairedProsecution?: PairedProsecutionInfo;
}

/**
 * قاموس النيابات العامة الابتدائية والنوعية المقابلة لكل مديرية ومحكمة
 */
export const DISTRICT_PAIRED_PROSECUTIONS: Record<string, PairedProsecutionInfo> = {
  sabeen: {
    name: "نيابة السبعين الجزائية الابتدائية",
    address: "صنعاء — حي الأصبحي، شارع المقالح قرب المجمع القضائي",
    mapsQuery: "نيابة السبعين الابتدائية صنعاء",
    specialization: "التحقيق في الوقائع الجنائية والشكاوى والبلاغات بمديرية السبعين",
  },
  thawra: {
    name: "نيابة الثورة الجزائية الابتدائية",
    address: "صنعاء — الحصبة، خلف محكمة الثورة",
    mapsQuery: "نيابة الثورة الابتدائية صنعاء",
    specialization: "التحقيق والادعاء في قضايا مديرية الثورة والجراف والحصبة",
  },
  maeen: {
    name: "نيابة معين الجزائية الابتدائية",
    address: "صنعاء — الدائري الغربي، جوار جامعة العلوم والتكنولوجيا القديمة",
    mapsQuery: "نيابة معين الابتدائية صنعاء",
    specialization: "التحقيق والتصرف في قضايا ونزاعات مديرية معين ومذبح والسنينة",
  },
  wahdah: {
    name: "نيابة الوحدة الجزائية الابتدائية",
    address: "صنعاء — شارع حدة، خلف مجمع المحاكم",
    mapsQuery: "نيابة الوحدة الابتدائية صنعاء",
    specialization: "التحقيق في الوقائع الجنائية بمديرية الوحدة والحي الدبلوماسي",
  },
  tahrir: {
    name: "نيابة التحرير الجزائية الابتدائية",
    address: "صنعاء — حي التحرير، شارع علي عبدالمغني",
    mapsQuery: "نيابة التحرير الابتدائية صنعاء",
    specialization: "قضايا الشكاوى الجنائية بنطاق مديرية التحرير ووسط العاصمة",
  },
  safia: {
    name: "نيابة الصافية الجزائية الابتدائية",
    address: "صنعاء — الصافية، جوار حديقة الشعب",
    mapsQuery: "نيابة الصافية الابتدائية صنعاء",
    specialization: "التحقيق في الشكاوى الجنائية بمديرية الصافية والقادسية والنسيم",
  },
  shauob: {
    name: "نيابة شعوب الجزائية الابتدائية",
    address: "صنعاء — شارع مازدا، قرب مجمع المحاكم",
    mapsQuery: "نيابة شعوب الابتدائية صنعاء",
    specialization: "قضايا التحقيق الجنائي بمديرية شعوب وهبرة والروضة",
  },
  azal: {
    name: "نيابة آزال الجزائية الابتدائية",
    address: "صنعاء — شارع نقم، قرب محكمة آزال",
    mapsQuery: "نيابة آزال الابتدائية صنعاء",
    specialization: "التحقيق الجنائي ونظر الشكاوى بمديرية آزال ونقم",
  },
  old: {
    name: "نيابة صنعاء القديمة الابتدائية",
    address: "صنعاء — باب اليمن، مجمع محاكم صنعاء القديمة",
    mapsQuery: "نيابة صنعاء القديمة الابتدائية",
    specialization: "التحقيق الجنائي في وقائع ومنازعات صنعاء القديمة التاريخية",
  },
  "bh-east": {
    name: "نيابة شرق بني الحارث الابتدائية",
    address: "صنعاء — الروضة / خط المطار",
    mapsQuery: "نيابة شرق بني الحارث صنعاء",
    specialization: "قضايا بني الحارث الشرقية والمطار وجدار",
  },
  "bh-west": {
    name: "نيابة غرب بني الحارث الابتدائية",
    address: "صنعاء — حي الرحبة وقاع القيضي",
    mapsQuery: "نيابة غرب بني الحارث صنعاء",
    specialization: "قضايا التحقيق والشكاوى بغرب بني الحارث",
  },
  sanhan: {
    name: "نيابة سنحان وبني بهلول الابتدائية",
    address: "صنعاء — بيت بوس، شارع الخمسين، مجمع محاكم سنحان",
    mapsQuery: "نيابة سنحان الابتدائية صنعاء",
    specialization: "التحقيق والادعاء في مديرية سنحان وبني بهلول وحزيز",
  },
  "new-sanaa": {
    name: "نيابة صنعاء الجديدة الابتدائية",
    address: "صنعاء — منطقة قاع القيضي / صنعاء الجديدة",
    mapsQuery: "نيابة صنعاء الجديدة صنعاء",
    specialization: "قضايا الامتداد العمراني لمحافظة صنعاء والنزاعات العقارية",
  },
  hamdan: {
    name: "نيابة همدان الابتدائية",
    address: "محافظة صنعاء — ضلاع همدان، سوق شملان",
    mapsQuery: "نيابة همدان الابتدائية ضلاع",
    specialization: "التحقيق في الشكاوى الجنائية وقضايا الأراضي الزراعية بهمدان",
  },
  "bani-matr": {
    name: "نيابة بني مطر الابتدائية",
    address: "محافظة صنعاء — متنة / المساجد",
    mapsQuery: "نيابة بني مطر الابتدائية",
    specialization: "قضايا الشكاوى الجنائية ونزاعات الأراضي بمديرية بني مطر",
  },
  "bani-hushaish": {
    name: "نيابة بني حشيش الابتدائية",
    address: "محافظة صنعاء — سرجان / بني حشيش",
    mapsQuery: "نيابة بني حشيش الابتدائية",
    specialization: "التحقيق في وقائع وجرائم مديرية بني حشيش",
  },
  arhab: {
    name: "نيابة أرحب الابتدائية",
    address: "محافظة صنعاء — مديرية أرحب",
    mapsQuery: "نيابة أرحب الابتدائية",
    specialization: "التحقيق في قضايا مديرية أرحب الجنائية والقبلية",
  },
  nahm: {
    name: "نيابة نهم الابتدائية",
    address: "محافظة صنعاء — مركز مديرية نهم",
    mapsQuery: "نيابة نهم الابتدائية",
    specialization: "التحقيق في قضايا ونزاعات مديرية نهم",
  },
  "bilad-rus": {
    name: "نيابة بلاد الروس الابتدائية",
    address: "محافظة صنعاء — وعران / بلاد الروس",
    mapsQuery: "نيابة بلاد الروس الابتدائية",
    specialization: "الشكاوى الجنائية والتحقيق بمديرية بلاد الروس",
  },
  "al-husn": {
    name: "نيابة الحصن الابتدائية",
    address: "محافظة صنعاء — مديرية الحصن",
    mapsQuery: "نيابة الحصن الابتدائية",
    specialization: "التحقيق في الشكاوى والجرائم بمديرية الحصن",
  },
  kholan: {
    name: "نيابة خولان وجحانة والطيال الابتدائية",
    address: "محافظة صنعاء — جحانة خولان",
    mapsQuery: "نيابة خولان وجحانة الابتدائية",
    specialization: "التحقيق في قضايا خولان والطيال وبني ضبيان",
  },
  "haimah-in": {
    name: "نيابة الحيمة الداخلية الابتدائية",
    address: "محافظة صنعاء — مركز الحيمة الداخلية",
    mapsQuery: "نيابة الحيمة الداخلية الابتدائية",
    specialization: "قضايا التحقيق الجنائي بالحيمة الداخلية",
  },
  "haimah-out": {
    name: "نيابة الحيمة الخارجية الابتدائية",
    address: "محافظة صنعاء — مفحق / الحيمة الخارجية",
    mapsQuery: "نيابة الحيمة الخارجية الابتدائية",
    specialization: "التحقيق في شكاوى وجرائم الحيمة الخارجية",
  },
  manakhah: {
    name: "نيابة مناخة وصعفان الابتدائية",
    address: "محافظة صنعاء — مدينة مناخة وحراز",
    mapsQuery: "نيابة مناخة وصعفان الابتدائية",
    specialization: "التحقيق الجنائي ونظر الشكاوى بمديريتي مناخة وصعفان",
  },
};

/**
 * النيابات العامة المتخصصة والاستئنافية ككيانات قضائية مستقلة بالدليل الموحد
 */
export const SANA_PROSECUTIONS_DATA: CourtDataRecord[] = [
  {
    id: "pros-appeal-south",
    type: "prosecution",
    typeLabel: "نيابة عامة",
    iconName: "building",
    emoji: "⚖️",
    x: 480,
    y: 750,
    districtId: "sabeen",
    districtName: "جنوب الأمانة",
    scope: "amanat",
    name: "نيابة استئناف جنوب أمانة العاصمة",
    geo: "الإشراف القضائي على النيابات الابتدائية بمديريات: السبعين، الوحدة، والتحرير.",
    subject:
      "نظر التظلمات من قرارات النيابات الابتدائية، الرقابة على السجون وأماكن التوقيف والضبط.",
    isProsecution: true,
    prosecutionTier: "appeal",
  },
  {
    id: "pros-appeal-north",
    type: "prosecution",
    typeLabel: "نيابة عامة",
    iconName: "building",
    emoji: "⚖️",
    x: 520,
    y: 440,
    districtId: "thawra",
    districtName: "شمال الأمانة",
    scope: "amanat",
    name: "نيابة استئناف شمال أمانة العاصمة",
    geo: "الإشراف القضائي على النيابات الابتدائية بمديريات: الثورة، معين، شعوب، وبني الحارث.",
    subject: "التحقيق في القضايا الجسيمة، شكاوى الحبس الاحتياطي، والإشراف على السجون والنيابات.",
    isProsecution: true,
    prosecutionTier: "appeal",
  },
  {
    id: "pros-appeal-gov",
    type: "prosecution",
    typeLabel: "نيابة عامة",
    iconName: "building",
    emoji: "⚖️",
    x: 535,
    y: 455,
    districtId: "old",
    districtName: "محافظة صنعاء",
    scope: "gov",
    name: "نيابة استئناف محافظة صنعاء",
    geo: "الإشراف على كافة النيابات الابتدائية في مديريات محافظة صنعاء الـ 16.",
    subject: "التظلمات الجنائية والاستئناف والإشراف العام على سير الدعوى الجزائية في المحافظة.",
    isProsecution: true,
    prosecutionTier: "appeal",
  },
  {
    id: "pros-funds-amana",
    type: "prosecution",
    typeLabel: "نيابة عامة",
    iconName: "coins",
    emoji: "⚖️",
    x: 450,
    y: 540,
    districtId: "tahrir",
    districtName: "أمانة العاصمة",
    scope: "amanat",
    name: "نيابة الأموال العامة الابتدائية بالأمانة",
    geo: "كامل نطاق مديريات أمانة العاصمة ومؤسساتها.",
    subject: "التحقيق في جرائم المال العام، الاختلاس، الرشوة، الاستيلاء، والتهرب الجمركي والضريبي.",
    isProsecution: true,
    prosecutionTier: "specialized",
  },
  {
    id: "pros-crim-spec",
    type: "prosecution",
    typeLabel: "نيابة عامة",
    iconName: "gavel",
    emoji: "⚖️",
    x: 575,
    y: 435,
    districtId: "thawra",
    districtName: "أمانة العاصمة",
    scope: "amanat",
    name: "النيابة الجزائية الابتدائية المتخصصة",
    geo: "أمانة العاصمة والمحافظات التابعة لولاية المحكمة المتخصصة.",
    subject: "جرائم أمن الدولة، الإرهاب، القرصنة، التخابر، وتجارة المخدرات والجرائم المنظمة.",
    isProsecution: true,
    prosecutionTier: "specialized",
  },
  {
    id: "pros-traffic",
    type: "prosecution",
    typeLabel: "نيابة عامة",
    iconName: "car",
    emoji: "⚖️",
    x: 410,
    y: 660,
    districtId: "safia",
    districtName: "أمانة العاصمة",
    scope: "amanat",
    name: "نيابة المرور والمخالفات الابتدائية بالأمانة",
    geo: "كافة حوادث ومخالفات السير الواقعة في مديريات أمانة العاصمة.",
    subject: "التحقيق في حوادث السير، القتل والإصابة الخطأ، والديات والأروش ومخالفات قانون المرور.",
    isProsecution: true,
    prosecutionTier: "specialized",
  },
  {
    id: "pros-commercial",
    type: "prosecution",
    typeLabel: "نيابة عامة",
    iconName: "briefcase",
    emoji: "⚖️",
    x: 285,
    y: 545,
    districtId: "wahdah",
    districtName: "أمانة العاصمة",
    scope: "amanat",
    name: "نيابة التجارة والصناعة والغش التجاري",
    geo: "كافة الجرائم التجارية والشركات والشيكات في أمانة العاصمة.",
    subject:
      "التحقيق في بلاغات الشيكات بدون رصيد، الغش التجاري، ومخالفات السجل والعلامات التجارية.",
    isProsecution: true,
    prosecutionTier: "specialized",
  },
];

const SPECIALIZED_PAIRED_PROSECUTIONS: Record<string, PairedProsecutionInfo> = {
  "crim-spec": {
    name: "النيابة الجزائية الابتدائية المتخصصة",
    address: "صنعاء — الحصبة، مجمع النيابة الجزائية المتخصصة",
    mapsQuery: "النيابة الجزائية المتخصصة صنعاء",
    specialization: "جرائم أمن الدولة، الإرهاب، القرصنة، التخابر، وتجارة المخدرات والجرائم المنظمة",
  },
  commercial: {
    name: "نيابة التجارة والصناعة والغش التجاري",
    address: "صنعاء — شارع حدة، جوار المحكمة التجارية",
    mapsQuery: "نيابة التجارة والصناعة صنعاء",
    specialization: "التحقيق في بلاغات الشيكات بدون رصيد، الغش التجاري، ومخالفات السجل التجاري",
  },
  "public-funds": {
    name: "نيابة الأموال العامة الابتدائية بالأمانة",
    address: "صنعاء — التحرير / شارع العدل، مقر نيابة الأموال العامة",
    mapsQuery: "نيابة الأموال العامة صنعاء",
    specialization: "التحقيق في جرائم المال العام، الاختلاس، الرشوة، والتهرب الجمركي والضريبي",
  },
  traffic: {
    name: "نيابة المرور والمخالفات الابتدائية بالأمانة",
    address: "صنعاء — الصافية، جوار إدارة مرور أمانة العاصمة",
    mapsQuery: "نيابة المرور صنعاء",
    specialization: "التحقيق في حوادث السير، القتل والإصابة الخطأ، والديات والأروش المرورية",
  },
  "appeal-amana": {
    name: "نيابة استئناف شمال وجنوب أمانة العاصمة",
    address: "صنعاء — شارع العدل / السبعين والحصبة",
    mapsQuery: "نيابة استئناف أمانة العاصمة صنعاء",
    specialization: "نظر التظلمات من قرارات النيابات الابتدائية والاستئناف الجنائي بالأمانة",
  },
  "appeal-gov": {
    name: "نيابة استئناف محافظة صنعاء",
    address: "صنعاء — مجمع محاكم ونيابات محافظة صنعاء",
    mapsQuery: "نيابة استئناف محافظة صنعاء",
    specialization: "التظلمات الجنائية والاستئناف والإشراف العام على نيابات مديريات المحافظة",
  },
};

const BASE_SANA_COURTS_DATA: CourtDataRecord[] = [
  // --- عليا (1) ---
  {
    id: "supreme",
    type: "supreme",
    typeLabel: "عليا",
    iconName: "scale",
    emoji: "⚖️",
    x: 495,
    y: 765,
    districtId: "sabeen",
    districtName: "السبعين",
    scope: "national",
    name: "المحكمة العليا للجمهورية",
    geo: "اختصاص وطني شامل لجميع محافظات الجمهورية اليمنية.",
    subject: "الرقابة الدستورية، الطعون بالنقض، وفصل تنازع الاختصاص القضائي.",
  },

  // --- استئناف (2) ---
  {
    id: "appeal-amana",
    type: "appeal",
    typeLabel: "استئناف",
    iconName: "building",
    emoji: "🏛️",
    x: 465,
    y: 425,
    districtId: "thawra",
    districtName: "أمانة العاصمة",
    scope: "amanat",
    name: "محكمة استئناف أمانة العاصمة",
    geo: "كامل النطاق الجغرافي لأمانة العاصمة بمديرياتها العشر.",
    subject: "استئناف الأحكام والقرارات الصادرة من المحاكم الابتدائية بالأمانة.",
  },
  {
    id: "appeal-gov",
    type: "appeal",
    typeLabel: "استئناف",
    iconName: "building",
    emoji: "🏛️",
    x: 545,
    y: 445,
    districtId: "old",
    districtName: "محافظة صنعاء",
    scope: "gov",
    name: "محكمة استئناف محافظة صنعاء",
    geo: "كافة مديريات محافظة صنعاء الـ 16 المحيطة بالعاصمة.",
    subject: "استئناف الأحكام والقرارات الصادرة من محاكم مديريات المحافظة.",
  },

  // --- متخصصة (10) ---
  {
    id: "crim-spec",
    type: "specialized",
    typeLabel: "متخصصة",
    iconName: "gavel",
    emoji: "🔨",
    x: 565,
    y: 425,
    districtId: "thawra",
    districtName: "أمانة العاصمة",
    scope: "amanat",
    name: "المحكمة الجزائية الابتدائية المتخصصة (أمانة العاصمة)",
    geo: "أمانة العاصمة وثماني محافظات مجاورة.",
    subject: "قضايا أمن الدولة، الإرهاب، والجرائم المنظمة ذات الخطورة الجسيمة.",
  },
  {
    id: "commercial",
    type: "specialized",
    typeLabel: "متخصصة",
    iconName: "briefcase",
    emoji: "💼",
    x: 315,
    y: 445,
    districtId: "maeen",
    districtName: "أمانة العاصمة",
    scope: "amanat",
    name: "المحكمة التجارية الابتدائية بأمانة العاصمة",
    geo: "كامل نطاق أمانة العاصمة.",
    subject: "المنازعات التجارية، الأوراق التجارية، الشركات، والعمليات المصرفية.",
  },
  {
    id: "public-funds",
    type: "specialized",
    typeLabel: "متخصصة",
    iconName: "coins",
    emoji: "💰",
    x: 285,
    y: 615,
    districtId: "wahdah",
    districtName: "أمانة العاصمة",
    scope: "amanat",
    name: "محكمة الأموال العامة الابتدائية (أمانة العاصمة)",
    geo: "نطاق أمانة العاصمة.",
    subject: "جرائم المال العام، الاختلاس، الكسب غير المشروع، ومنازعات الضرائب والجمارك.",
  },
  {
    id: "agriculture",
    type: "specialized",
    typeLabel: "متخصصة",
    iconName: "leaf",
    emoji: "🌿",
    x: 365,
    y: 265,
    districtId: "bh-west",
    districtName: "أمانة العاصمة",
    scope: "amanat",
    name: "محكمة الزراعة والبيئة والمياه الابتدائية",
    geo: "نطاق أمانة العاصمة ومحافظة صنعاء.",
    subject: "نزاعات الأراضي الزراعية، الموارد المائية، وقضايا حماية البيئة.",
  },
  {
    id: "zakat",
    type: "specialized",
    typeLabel: "متخصصة",
    iconName: "dollar",
    emoji: "🕌",
    x: 415,
    y: 595,
    districtId: "tahrir",
    districtName: "أمانة العاصمة",
    scope: "amanat",
    name: "محكمة الزكاة الابتدائية",
    geo: "نطاق أمانة العاصمة.",
    subject: "الدعاوى المتعلقة بالواجبات الزكوية وحصيلة الزكاة الشرعية.",
  },
  {
    id: "traffic",
    type: "specialized",
    typeLabel: "متخصصة",
    iconName: "car",
    emoji: "🚗",
    x: 655,
    y: 585,
    districtId: "azal",
    districtName: "أمانة العاصمة",
    scope: "amanat",
    name: "محكمة المرور ومخالفات السير الابتدائية",
    geo: "كافة شوارع ومديريات أمانة العاصمة.",
    subject: "حوادث وجنح المرور والتعويضات الناشئة عن حوادث السير والوفيات والإصابات.",
  },
  {
    id: "juvenile",
    type: "specialized",
    typeLabel: "متخصصة",
    iconName: "baby",
    emoji: "👶",
    x: 535,
    y: 535,
    districtId: "old",
    districtName: "أمانة العاصمة",
    scope: "amanat",
    name: "محكمة الأحداث الابتدائية بالأمانة",
    geo: "نطاق أمانة العاصمة.",
    subject: "قضايا ورعاية الجانحين والأطفال دون سن الثامنة عشرة.",
  },
  {
    id: "labor",
    type: "specialized",
    typeLabel: "متخصصة",
    iconName: "hardhat",
    emoji: "👷",
    x: 675,
    y: 425,
    districtId: "shauob",
    districtName: "أمانة العاصمة",
    scope: "amanat",
    name: "المحكمة العمالية الابتدائية بأمانة العاصمة",
    geo: "نطاق أمانة العاصمة.",
    subject: "منازعات العمل الفردية والجماعية وحقوق ومستحقات العمال ومكافأة نهاية الخدمة.",
  },
  {
    id: "crim-gov",
    type: "specialized",
    typeLabel: "متخصصة",
    iconName: "gavel",
    emoji: "🔨",
    x: 525,
    y: 475,
    districtId: "old",
    districtName: "محافظة صنعاء",
    scope: "gov",
    name: "المحكمة الجزائية الابتدائية لمحافظة صنعاء",
    geo: "مديريات محافظة صنعاء.",
    subject: "القضايا والجرائم الجنائية الجسيمة وغير الجسيمة بالمحافظة.",
  },
  {
    id: "funds-gov",
    type: "specialized",
    typeLabel: "متخصصة",
    iconName: "coins",
    emoji: "💰",
    x: 485,
    y: 465,
    districtId: "old",
    districtName: "محافظة صنعاء",
    scope: "gov",
    name: "محكمة الأموال العامة الابتدائية بمحافظة صنعاء",
    geo: "كافة مديريات محافظة صنعاء.",
    subject: "قضايا المال العام والاعتداءات على أراضي وعقارات الدولة في المحافظة.",
  },

  // --- ابتدائي أمانة العاصمة (11) ---
  {
    id: "p-sabeen",
    type: "primary",
    typeLabel: "ابتدائي",
    iconName: "shield",
    emoji: "🛡️",
    x: 435,
    y: 785,
    districtId: "sabeen",
    districtName: "السبعين",
    name: "محكمة مديرية السبعين الابتدائية",
    geo: "نطاق مديرية السبعين بالكامل.",
    subject: "الدعاوى المدنية، العقارية، الأحوال الشخصية، والقضايا الجزائية غير الجسيمة.",
  },
  {
    id: "p-thawra",
    type: "primary",
    typeLabel: "ابتدائي",
    iconName: "shield",
    emoji: "🛡️",
    x: 515,
    y: 465,
    districtId: "thawra",
    districtName: "الثورة",
    name: "محكمة مديرية الثورة الابتدائية",
    geo: "نطاق مديرية الثورة بالكامل وأحياء الحصبة والجراف.",
    subject: "المنازعات المدنية، الإيجارية، قضايا الأسرة، والدعاوى العامة بالمديرية.",
  },
  {
    id: "p-maeen",
    type: "primary",
    typeLabel: "ابتدائي",
    iconName: "shield",
    emoji: "🛡️",
    x: 265,
    y: 385,
    districtId: "maeen",
    districtName: "معين",
    name: "محكمة مديرية معين الابتدائية",
    geo: "نطاق مديرية معين، الدائري، ومذبح والسنينة.",
    subject: "الدعاوى المدنية، العقارات، والأحوال الشخصية لأهالي المديرية.",
  },
  {
    id: "p-azal",
    type: "primary",
    typeLabel: "ابتدائي",
    iconName: "shield",
    emoji: "🛡️",
    x: 605,
    y: 605,
    districtId: "azal",
    districtName: "آزال",
    name: "محكمة مديرية آزال الابتدائية",
    geo: "نطاق مديرية آزال وأحياء نقم والمشهد.",
    subject: "الدعاوى المدنية، الإيجارات، وقضايا الأحوال الشخصية والتركات.",
  },
  {
    id: "p-shauob",
    type: "primary",
    typeLabel: "ابتدائي",
    iconName: "shield",
    emoji: "🛡️",
    x: 615,
    y: 405,
    districtId: "shauob",
    districtName: "شعوب",
    name: "محكمة مديرية شعوب الابتدائية",
    geo: "نطاق مديرية شعوب وهبرة والروضة.",
    subject: "الدعاوى المدنية، الجنائية غير الجسيمة، وقضايا الأسرة بالمديرية.",
  },
  {
    id: "p-safia",
    type: "primary",
    typeLabel: "ابتدائي",
    iconName: "shield",
    emoji: "🛡️",
    x: 395,
    y: 685,
    districtId: "safia",
    districtName: "الصافية",
    name: "محكمة مديرية الصافية الابتدائية",
    geo: "نطاق مديرية الصافية وأحياء القادسية والنسيم.",
    subject: "الدعاوى المدنية، العقود، والأحوال الشخصية والتركات الشرعية.",
  },
  {
    id: "p-wahdah",
    type: "primary",
    typeLabel: "ابتدائي",
    iconName: "shield",
    emoji: "🛡️",
    x: 265,
    y: 565,
    districtId: "wahdah",
    districtName: "الوحدة",
    name: "محكمة مديرية الوحدة الابتدائية",
    geo: "نطاق مديرية الوحدة، حدة، وبغداد والحي الدبلوماسي.",
    subject: "المنازعات المدنية، العقارات، التركات، والأحوال الشخصية.",
  },
  {
    id: "p-tahrir",
    type: "primary",
    typeLabel: "ابتدائي",
    iconName: "shield",
    emoji: "🛡️",
    x: 375,
    y: 575,
    districtId: "tahrir",
    districtName: "التحرير",
    name: "محكمة مديرية التحرير الابتدائية",
    geo: "نطاق مديرية التحرير وقلب العاصمة التجاري.",
    subject: "الدعاوى المدنية، الإيجارية، والأحوال الشخصية بالمديرية.",
  },
  {
    id: "p-old",
    type: "primary",
    typeLabel: "ابتدائي",
    iconName: "shield",
    emoji: "🛡️",
    x: 495,
    y: 565,
    districtId: "old",
    districtName: "صنعاء القديمة",
    name: "محكمة مديرية صنعاء القديمة الابتدائية",
    geo: "داخل حدود مدينة صنعاء القديمة التاريخية وأبوابها.",
    subject: "الدعاوى المدنية، عقارات المدينة التراثية، والأوقاف والأسرة.",
  },
  {
    id: "p-bh-east",
    type: "primary",
    typeLabel: "ابتدائي",
    iconName: "shield",
    emoji: "🛡️",
    x: 565,
    y: 265,
    districtId: "bh-east",
    districtName: "شرق بني الحارث",
    name: "محكمة شرق بني الحارث الابتدائية",
    geo: "الجزء الشرقي من مديرية بني الحارث ومطار صنعاء.",
    subject: "المنازعات المدنية، قضايا الأراضي الزراعية، والأسرة.",
  },
  {
    id: "p-bh-west",
    type: "primary",
    typeLabel: "ابتدائي",
    iconName: "shield",
    emoji: "🛡️",
    x: 315,
    y: 235,
    districtId: "bh-west",
    districtName: "غرب بني الحارث",
    name: "محكمة غرب بني الحارث الابتدائية",
    geo: "الجزء الغربي من مديرية بني الحارث والرحبة وقاع القيضي.",
    subject: "المنازعات المدنية، عقود البيع، وقضايا الأحوال الشخصية.",
  },

  // --- ابتدائي محافظة صنعاء (13) ---
  {
    id: "p-arhab",
    type: "primary",
    typeLabel: "ابتدائي",
    iconName: "shield",
    emoji: "🛡️",
    x: 515,
    y: 75,
    districtId: "arhab",
    districtName: "أرحب",
    name: "محكمة أرحب الابتدائية",
    geo: "كامل العزل والقرى التابعة لمديرية أرحب شمال العاصمة.",
    subject: "المنازعات المدنية، القبلية، الأراضي الزراعية، والأحوال الشخصية.",
  },
  {
    id: "p-nahm",
    type: "primary",
    typeLabel: "ابتدائي",
    iconName: "shield",
    emoji: "🛡️",
    x: 865,
    y: 185,
    districtId: "nahm",
    districtName: "نهم",
    name: "محكمة نهم الابتدائية",
    geo: "كامل النطاق الجغرافي لمديرية نهم شرق العاصمة.",
    subject: "المنازعات المدنية، أراضي المزارع، والقضايا الأسرية والجزائية.",
  },
  {
    id: "p-hamdan",
    type: "primary",
    typeLabel: "ابتدائي",
    iconName: "shield",
    emoji: "🛡️",
    x: 195,
    y: 225,
    districtId: "hamdan",
    districtName: "همدان",
    name: "محكمة همدان الابتدائية",
    geo: "مديرية همدان، ضلاع، وقرى وادي ظهر وسوق شملان.",
    subject: "المنازعات المدنية، العقارات السكنية والزراعية، والأحوال الشخصية.",
  },
  {
    id: "p-haimah-in",
    type: "primary",
    typeLabel: "ابتدائي",
    iconName: "shield",
    emoji: "🛡️",
    x: 115,
    y: 395,
    districtId: "haimah-in",
    districtName: "الحيمة الداخلية",
    name: "محكمة الحيمة الداخلية الابتدائية",
    geo: "نطاق عزل وقرى مديرية الحيمة الداخلية غرب العاصمة.",
    subject: "المنازعات المدنية، الأراضي والمساقي، وقضايا الأسرة.",
  },
  {
    id: "p-bani-matr",
    type: "primary",
    typeLabel: "ابتدائي",
    iconName: "shield",
    emoji: "🛡️",
    x: 145,
    y: 605,
    districtId: "bani-matr",
    districtName: "بني مطر",
    name: "محكمة بني مطر الابتدائية",
    geo: "مديرية بني مطر بالكامل حتى مشارف جبل النبي شعيب والمساجد.",
    subject: "المنازعات المدنية، قضايا أراضي المخططات، والميراث.",
  },
  {
    id: "p-haimah-out",
    type: "primary",
    typeLabel: "ابتدائي",
    iconName: "shield",
    emoji: "🛡️",
    x: 55,
    y: 665,
    districtId: "haimah-out",
    districtName: "الحيمة الخارجية",
    name: "محكمة الحيمة الخارجية الابتدائية",
    geo: "مديرية الحيمة الخارجية ومحاذاة طريق الحديدة.",
    subject: "المنازعات المدنية، قضايا الأسرة، والنزاعات العقارية.",
  },
  {
    id: "p-manakhah",
    type: "primary",
    typeLabel: "ابتدائي",
    iconName: "shield",
    emoji: "🛡️",
    x: 165,
    y: 865,
    districtId: "manakhah",
    districtName: "مناخة وصعفان",
    name: "محكمة مناخة وصعفان الابتدائية",
    geo: "مديريتا مناخة وصعفان وجبال حراز.",
    subject: "المنازعات المدنية، التركات والوصايا، وقضايا الأسرة والزراعة.",
  },
  {
    id: "p-bilad-rus",
    type: "primary",
    typeLabel: "ابتدائي",
    iconName: "shield",
    emoji: "🛡️",
    x: 355,
    y: 905,
    districtId: "bilad-rus",
    districtName: "بلاد الروس",
    name: "محكمة بلاد الروس الابتدائية",
    geo: "مديرية بلاد الروس جنوب محافظة صنعاء.",
    subject: "المنازعات المدنية، قضايا العقار، والأسرة والأحوال الشخصية.",
  },
  {
    id: "p-husn",
    type: "primary",
    typeLabel: "ابتدائي",
    iconName: "shield",
    emoji: "🛡️",
    x: 495,
    y: 905,
    districtId: "al-husn",
    districtName: "الحصن",
    name: "محكمة الحصن الابتدائية",
    geo: "نطاق مديرية الحصن بمحافظة صنعاء.",
    subject: "الدعاوى المدنية، الأراضي الزراعية، والأحوال الشخصية.",
  },
  {
    id: "p-sanhan",
    type: "primary",
    typeLabel: "ابتدائي",
    iconName: "shield",
    emoji: "🛡️",
    x: 495,
    y: 845,
    districtId: "sanhan",
    districtName: "سنحان وبني بهلول",
    name: "محكمة سنحان وبني بهلول الابتدائية",
    geo: "مديرية سنحان وبني بهلول وبيت بوس وحزيز.",
    subject: "المنازعات المدنية، أراضي المخططات السكنية والزراعية، وقضايا الأسرة.",
  },
  {
    id: "p-new-sanaa",
    type: "primary",
    typeLabel: "ابتدائي",
    iconName: "shield",
    emoji: "🛡️",
    x: 265,
    y: 855,
    districtId: "new-sanaa",
    districtName: "صنعاء الجديدة",
    name: "محكمة صنعاء الجديدة الابتدائية",
    geo: "الامتداد العمراني الحديث لمحافظة صنعاء (صنعاء الجديدة).",
    subject: "المنازعات المدنية والعقارية الناشئة عن المخططات الحديثة والتراخيص.",
  },
  {
    id: "p-kholan",
    type: "primary",
    typeLabel: "ابتدائي",
    iconName: "shield",
    emoji: "🛡️",
    x: 845,
    y: 665,
    districtId: "kholan",
    districtName: "خولان والطيال وجحانة",
    name: "محكمة خولان الابتدائية (جحانة والطيال)",
    geo: "مديريات خولان، جحانة، الطيال، وبني ضبيان.",
    subject: "المنازعات المدنية، الأراضي، وقضايا الأحوال الشخصية والتركات.",
  },
  {
    id: "p-bani-hushaish",
    type: "primary",
    typeLabel: "ابتدائي",
    iconName: "shield",
    emoji: "🛡️",
    x: 805,
    y: 425,
    districtId: "bani-hushaish",
    districtName: "بني حشيش",
    name: "محكمة بني حشيش الابتدائية",
    geo: "كامل نطاق مديرية بني حشيش ومزارع العنب وسرجان.",
    subject: "المنازعات المدنية، الأراضي والمساقي والري، وقضايا الأحوال الشخصية.",
  },
];

export const SANA_COURTS_DATA: CourtDataRecord[] = BASE_SANA_COURTS_DATA.map((court) => {
  // ربط المحكمة الابتدائية أو التخصصية/الاستئنافية بالنيابة العامة المقابلة لها تلقائياً
  if (court.type === "primary" && DISTRICT_PAIRED_PROSECUTIONS[court.districtId]) {
    return {
      ...court,
      pairedProsecution: DISTRICT_PAIRED_PROSECUTIONS[court.districtId],
    };
  }
  if (SPECIALIZED_PAIRED_PROSECUTIONS[court.id]) {
    return {
      ...court,
      pairedProsecution: SPECIALIZED_PAIRED_PROSECUTIONS[court.id],
    };
  }
  return court;
});

/**
 * الدليل القضائي الموحد (المحاكم + النيابات العامة)
 */
export const SANA_ALL_JUDICIAL_ENTITIES: CourtDataRecord[] = [
  ...SANA_COURTS_DATA,
  ...SANA_PROSECUTIONS_DATA,
];

interface CourtsInteractiveMapProps {
  entities?: JudicialEntity[];
  selectedId?: string | null;
  onSelectEntity?: (id: string | null) => void;
  onOpenDetails?: (entity: JudicialEntity) => void;
  onSwitchToList?: () => void;
  showBackButton?: boolean;
  onBack?: () => void;
}

export function CourtsInteractiveMap({
  selectedId,
  onSelectEntity,
  showBackButton,
  onBack,
}: CourtsInteractiveMapProps) {
  const [selectedDistrict, setSelectedDistrict] = useState<string | null>(null);
  const [expandedCardId, setExpandedCardId] = useState<string | null>(selectedId || null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const resultsSectionRef = useRef<HTMLDivElement | null>(null);

  const courts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SANA_ALL_JUDICIAL_ENTITIES.filter((item) => {
      const matchDistrict = !selectedDistrict || item.districtId === selectedDistrict;
      const matchSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.districtName.toLowerCase().includes(q) ||
        item.typeLabel.toLowerCase().includes(q) ||
        item.geo.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        Boolean(item.pairedProsecution && item.pairedProsecution.name.toLowerCase().includes(q));
      return matchDistrict && matchSearch;
    });
  }, [selectedDistrict, searchQuery]);

  const selectedDistrictLabel = useMemo(() => {
    if (!selectedDistrict) return null;
    const match = SANA_ALL_JUDICIAL_ENTITIES.find((c) => c.districtId === selectedDistrict);
    return match?.districtName ?? selectedDistrict;
  }, [selectedDistrict]);

  const getOuterDistrictPathClass = useCallback(
    (did: string) => {
      const isSelected = selectedDistrict === did;
      if (isSelected) {
        return "fill-[#e2d8c7] stroke-[#475569] stroke-[2.2] dark:fill-[#1a355d] dark:stroke-[#f1f5f9]";
      }
      if (selectedDistrict) {
        return "fill-[#eee8dd]/40 stroke-[#94a3b8]/40 dark:fill-[#0b172b]/35 dark:stroke-[#64748b]/40 stroke-[1.5] opacity-40";
      }
      return "fill-[#eee8dd]/85 stroke-[#64748b] dark:fill-[#0b172b]/70 dark:stroke-[#94a3b8] stroke-[1.8] hover:fill-[#e4dcce] hover:stroke-[#334155] dark:hover:fill-[#132542] dark:hover:stroke-[#e2e8f0]";
    },
    [selectedDistrict],
  );

  const getInnerDistrictPathClass = useCallback(
    (did: string) => {
      const isSelected = selectedDistrict === did;
      if (isSelected) {
        return "fill-[#fef3c7] stroke-[var(--gold-primary)] stroke-[2.4] dark:fill-[#1c3459]";
      }
      if (selectedDistrict) {
        return "fill-[#fffdfa]/50 stroke-[var(--gold-primary)]/40 dark:fill-[#0f1c30] opacity-40";
      }
      return "fill-[#fffdfa] stroke-[var(--gold-primary)] stroke-[2] hover:fill-[#fef9ee] dark:fill-[#0f1c30] dark:hover:fill-[#152842]";
    },
    [selectedDistrict],
  );

  const handleReset = useCallback(() => {
    setSelectedDistrict(null);
    setSearchQuery("");
    setExpandedCardId(null);
  }, []);

  const handleDistrictClick = (did: string) => {
    const next = selectedDistrict === did ? null : did;
    setSelectedDistrict(next);
    if (next && resultsSectionRef.current) {
      if (typeof resultsSectionRef.current.scrollIntoView === "function") {
        resultsSectionRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  };

  const handleCardClick = (court: CourtDataRecord) => {
    const nextId = expandedCardId === court.id ? null : court.id;
    setExpandedCardId(nextId);
    if (onSelectEntity) onSelectEntity(nextId);
  };

  return (
    <div className="flex flex-col w-full rounded-none sm:rounded-2xl border-0 sm:border border-border bg-card dark:bg-[#040812] dark:border-[var(--gold-border)]/50 text-foreground overflow-hidden shadow-sm">
      {/* الترويسة */}
      <div className="flex items-center justify-between gap-2 px-3 py-3 sm:px-4 border-b border-border bg-card dark:bg-[#0a1120] dark:border-[var(--gold-border)]/50">
        <div className="flex items-center gap-2.5 min-w-0">
          {showBackButton && (
            <button
              type="button"
              onClick={() => {
                if (onBack) onBack();
                else if (window.history.length > 1) window.history.back();
                else window.location.assign("/");
              }}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-border bg-muted/60 dark:bg-[var(--surface-2)] text-[var(--gold-primary)] hover:bg-[var(--gold-wash)] transition"
              title="رجوع"
              aria-label="رجوع"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--gold-primary)] text-[#050a15]">
            <Scale className="h-4 w-4 stroke-[2.2]" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-black text-foreground truncate">
              دليل المحاكم والنيابات العامة
            </h1>
            <p className="text-[11px] text-muted-foreground truncate">
              أمانة العاصمة ومحافظة صنعاء — اضغط على أي مديرية في الخريطة
            </p>
          </div>
        </div>

        {(selectedDistrict || searchQuery.trim()) && (
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--gold-border)] bg-background px-3 text-xs font-bold text-foreground hover:border-[var(--gold-primary)] hover:text-[var(--gold-primary)] transition"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[var(--gold-primary)]" />
            <span>عرض الكل</span>
          </button>
        )}
      </div>

      {/* بحث نصي بسيط */}
      <div className="px-3 py-2.5 sm:px-4 border-b border-border dark:border-[var(--gold-border)]/40 bg-card dark:bg-[#081020]">
        <div className="relative">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            aria-label="بحث في دليل المحاكم والنيابات"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث باسم المحكمة أو النيابة أو المديرية..."
            className="min-h-[42px] w-full rounded-xl border border-border dark:border-[var(--gold-border)]/40 bg-background dark:bg-[#0f1a2e] pr-9 pl-3 text-xs font-medium text-foreground outline-none focus:border-[var(--gold-primary)]"
          />
        </div>
      </div>

      {/* خريطة المديريات النظيفة — ترتفع ويتقلص ارتفاعها تلقائياً عند اختيار مديرية */}
      <div
        data-testid="courts-map-frame"
        data-map-compact={selectedDistrict ? "true" : "false"}
        className={`relative w-full bg-[radial-gradient(circle_at_center,#fdfbf7_0%,#f4efe6_100%)] dark:bg-[radial-gradient(circle_at_center,#0a1526_0%,#040812_100%)] border-b border-border dark:border-[var(--gold-border)]/50 transition-all duration-300 ease-out ${
          selectedDistrict
            ? "h-[220px] sm:h-[260px] max-h-[260px] px-2 py-1.5 -translate-y-0.5"
            : "aspect-[1/1.02] max-h-[540px] p-2 sm:p-4"
        }`}
      >
        <svg
          viewBox="0 0 1000 1050"
          preserveAspectRatio="xMidYMid meet"
          className="w-full h-full block select-none"
          xmlns="http://www.w3.org/2000/svg"
          aria-label="خريطة مديريات أمانة العاصمة ومحافظة صنعاء"
        >
          {/* ===== طبقة المحيط: مديريات محافظة صنعاء (13 مديرية) ===== */}
          <g id="outerLayer">
            <g className="cursor-pointer group" onClick={() => handleDistrictClick("arhab")}>
              <path
                d="M 350 50 L 700 50 L 750 150 L 700 200 L 400 200 L 250 150 Z"
                className={`transition-colors duration-200 ${getOuterDistrictPathClass("arhab")}`}
              />
              <text
                x="500"
                y="130"
                textAnchor="middle"
                className="fill-[#1e293b] dark:fill-[#e2e8f0] text-[13px] font-bold pointer-events-none"
              >
                أرحب
              </text>
            </g>

            <g className="cursor-pointer group" onClick={() => handleDistrictClick("nahm")}>
              <path
                d="M 720 50 L 950 150 L 980 400 L 850 450 L 750 200 Z"
                className={`transition-colors duration-200 ${getOuterDistrictPathClass("nahm")}`}
              />
              <text
                x="850"
                y="240"
                textAnchor="middle"
                className="fill-[#1e293b] dark:fill-[#e2e8f0] text-[13px] font-bold pointer-events-none"
              >
                نهم
              </text>
            </g>

            <g className="cursor-pointer group" onClick={() => handleDistrictClick("hamdan")}>
              <path
                d="M 50 100 L 250 150 L 400 200 L 300 350 L 100 350 Z"
                className={`transition-colors duration-200 ${getOuterDistrictPathClass("hamdan")}`}
              />
              <text
                x="180"
                y="260"
                textAnchor="middle"
                className="fill-[#1e293b] dark:fill-[#e2e8f0] text-[13px] font-bold pointer-events-none"
              >
                همدان
              </text>
            </g>

            <g className="cursor-pointer group" onClick={() => handleDistrictClick("haimah-in")}>
              <path
                d="M 20 350 L 200 350 L 250 400 L 200 500 L 20 500 Z"
                className={`transition-colors duration-200 ${getOuterDistrictPathClass("haimah-in")}`}
              />
              <text
                x="100"
                y="430"
                textAnchor="middle"
                className="fill-[#1e293b] dark:fill-[#e2e8f0] text-[13px] font-bold pointer-events-none"
              >
                الحيمة الداخلية
              </text>
            </g>

            <g className="cursor-pointer group" onClick={() => handleDistrictClick("bani-matr")}>
              <path
                d="M 50 520 L 200 520 L 220 650 L 120 750 L 50 700 Z"
                className={`transition-colors duration-200 ${getOuterDistrictPathClass("bani-matr")}`}
              />
              <text
                x="130"
                y="620"
                textAnchor="middle"
                className="fill-[#1e293b] dark:fill-[#e2e8f0] text-[13px] font-bold pointer-events-none"
              >
                بني مطر
              </text>
            </g>

            <g className="cursor-pointer group" onClick={() => handleDistrictClick("haimah-out")}>
              <path
                d="M 10 520 L 40 520 L 100 650 L 50 780 L 10 780 Z"
                className={`transition-colors duration-200 ${getOuterDistrictPathClass("haimah-out")}`}
              />
              <text
                x="40"
                y="680"
                textAnchor="middle"
                transform="rotate(-90 40 680)"
                className="fill-[#1e293b] dark:fill-[#e2e8f0] text-[12px] font-bold pointer-events-none"
              >
                الحيمة الخارجية
              </text>
            </g>

            <g className="cursor-pointer group" onClick={() => handleDistrictClick("manakhah")}>
              <path
                d="M 60 800 L 150 780 L 250 800 L 250 950 L 50 950 Z"
                className={`transition-colors duration-200 ${getOuterDistrictPathClass("manakhah")}`}
              />
              <text
                x="150"
                y="880"
                textAnchor="middle"
                className="fill-[#1e293b] dark:fill-[#e2e8f0] text-[13px] font-bold pointer-events-none"
              >
                مناخة وصعفان
              </text>
            </g>

            <g className="cursor-pointer group" onClick={() => handleDistrictClick("bilad-rus")}>
              <path
                d="M 270 850 L 400 850 L 400 950 L 270 980 Z"
                className={`transition-colors duration-200 ${getOuterDistrictPathClass("bilad-rus")}`}
              />
              <text
                x="340"
                y="920"
                textAnchor="middle"
                className="fill-[#1e293b] dark:fill-[#e2e8f0] text-[13px] font-bold pointer-events-none"
              >
                بلاد الروس
              </text>
            </g>

            <g className="cursor-pointer group" onClick={() => handleDistrictClick("al-husn")}>
              <path
                d="M 420 850 L 550 850 L 600 950 L 420 950 Z"
                className={`transition-colors duration-200 ${getOuterDistrictPathClass("al-husn")}`}
              />
              <text
                x="480"
                y="920"
                textAnchor="middle"
                className="fill-[#1e293b] dark:fill-[#e2e8f0] text-[13px] font-bold pointer-events-none"
              >
                الحصن
              </text>
            </g>

            <g className="cursor-pointer group" onClick={() => handleDistrictClick("sanhan")}>
              <path
                d="M 300 820 L 550 820 L 700 850 L 650 880 L 300 880 Z"
                className={`transition-colors duration-200 ${getOuterDistrictPathClass("sanhan")}`}
              />
              <text
                x="480"
                y="860"
                textAnchor="middle"
                className="fill-[#1e293b] dark:fill-[#e2e8f0] text-[13px] font-bold pointer-events-none"
              >
                سنحان وبني بهلول
              </text>
            </g>

            <g className="cursor-pointer group" onClick={() => handleDistrictClick("new-sanaa")}>
              <path
                d="M 250 800 L 300 820 L 300 880 L 250 950 L 220 850 Z"
                className={`transition-colors duration-200 ${getOuterDistrictPathClass("new-sanaa")}`}
              />
              <text
                x="250"
                y="870"
                textAnchor="middle"
                className="fill-[#1e293b] dark:fill-[#e2e8f0] text-[10px] font-bold pointer-events-none"
              >
                صنعاء الجديدة
              </text>
            </g>

            <g className="cursor-pointer group" onClick={() => handleDistrictClick("kholan")}>
              <path
                d="M 750 500 L 900 500 L 980 700 L 880 850 L 750 820 Z"
                className={`transition-colors duration-200 ${getOuterDistrictPathClass("kholan")}`}
              />
              <text
                x="830"
                y="680"
                textAnchor="middle"
                className="fill-[#1e293b] dark:fill-[#e2e8f0] text-[13px] font-bold pointer-events-none"
              >
                خولان والطيال وجحانة
              </text>
            </g>

            <g
              className="cursor-pointer group"
              onClick={() => handleDistrictClick("bani-hushaish")}
            >
              <path
                d="M 730 380 L 850 400 L 850 500 L 730 500 Z"
                className={`transition-colors duration-200 ${getOuterDistrictPathClass("bani-hushaish")}`}
              />
              <text
                x="790"
                y="450"
                textAnchor="middle"
                className="fill-[#1e293b] dark:fill-[#e2e8f0] text-[13px] font-bold pointer-events-none"
              >
                بني حشيش
              </text>
            </g>
          </g>

          {/* ===== طبقة المركز: مديريات أمانة العاصمة (11 مديرية) ===== */}
          <g id="innerLayer">
            <g className="cursor-pointer group" onClick={() => handleDistrictClick("bh-west")}>
              <path
                d="M 280 210 L 480 210 L 500 320 L 380 380 L 250 320 Z"
                className={`stroke-[var(--gold-primary)] stroke-[2] transition-colors duration-200 ${getInnerDistrictPathClass("bh-west")}`}
              />
              <text
                x="370"
                y="280"
                textAnchor="middle"
                className="fill-[var(--text-gold)] dark:fill-[var(--gold-primary)] text-[14px] font-extrabold pointer-events-none"
              >
                غرب بني الحارث
              </text>
            </g>

            <g className="cursor-pointer group" onClick={() => handleDistrictClick("bh-east")}>
              <path
                d="M 490 210 L 650 220 L 720 330 L 600 380 L 500 320 Z"
                className={`stroke-[var(--gold-primary)] stroke-[2] transition-colors duration-200 ${getInnerDistrictPathClass("bh-east")}`}
              />
              <text
                x="590"
                y="290"
                textAnchor="middle"
                className="fill-[var(--text-gold)] dark:fill-[var(--gold-primary)] text-[14px] font-extrabold pointer-events-none"
              >
                شرق بني الحارث
              </text>
            </g>

            <g className="cursor-pointer group" onClick={() => handleDistrictClick("thawra")}>
              <path
                d="M 390 390 L 500 330 L 610 390 L 580 490 L 420 490 Z"
                className={`stroke-[var(--gold-primary)] stroke-[2] transition-colors duration-200 ${getInnerDistrictPathClass("thawra")}`}
              />
              <text
                x="500"
                y="440"
                textAnchor="middle"
                className="fill-[var(--text-gold)] dark:fill-[var(--gold-primary)] text-[14px] font-extrabold pointer-events-none"
              >
                الثورة
              </text>
            </g>

            <g className="cursor-pointer group" onClick={() => handleDistrictClick("shauob")}>
              <path
                d="M 620 390 L 720 340 L 730 500 L 630 530 L 590 490 Z"
                className={`stroke-[var(--gold-primary)] stroke-[2] transition-colors duration-200 ${getInnerDistrictPathClass("shauob")}`}
              />
              <text
                x="660"
                y="450"
                textAnchor="middle"
                className="fill-[var(--text-gold)] dark:fill-[var(--gold-primary)] text-[14px] font-extrabold pointer-events-none"
              >
                شعوب
              </text>
            </g>

            <g className="cursor-pointer group" onClick={() => handleDistrictClick("maeen")}>
              <path
                d="M 240 340 L 370 400 L 390 540 L 220 560 L 200 420 Z"
                className={`stroke-[var(--gold-primary)] stroke-[2] transition-colors duration-200 ${getInnerDistrictPathClass("maeen")}`}
              />
              <text
                x="290"
                y="460"
                textAnchor="middle"
                className="fill-[var(--text-gold)] dark:fill-[var(--gold-primary)] text-[14px] font-extrabold pointer-events-none"
              >
                معين
              </text>
            </g>

            <g className="cursor-pointer group" onClick={() => handleDistrictClick("old")}>
              <path
                d="M 460 510 L 570 510 L 590 580 L 500 610 L 440 560 Z"
                className={`stroke-[var(--gold-primary)] stroke-[2] transition-colors duration-200 ${getInnerDistrictPathClass("old")}`}
              />
              <text
                x="510"
                y="550"
                textAnchor="middle"
                className="fill-[var(--text-gold)] dark:fill-[var(--gold-primary)] text-[12px] font-extrabold pointer-events-none"
              >
                صنعاء القديمة
              </text>
            </g>

            <g className="cursor-pointer group" onClick={() => handleDistrictClick("tahrir")}>
              <path
                d="M 370 550 L 440 560 L 480 630 L 410 670 L 340 630 Z"
                className={`stroke-[var(--gold-primary)] stroke-[2] transition-colors duration-200 ${getInnerDistrictPathClass("tahrir")}`}
              />
              <text
                x="410"
                y="610"
                textAnchor="middle"
                className="fill-[var(--text-gold)] dark:fill-[var(--gold-primary)] text-[14px] font-extrabold pointer-events-none"
              >
                التحرير
              </text>
            </g>

            <g className="cursor-pointer group" onClick={() => handleDistrictClick("azal")}>
              <path
                d="M 580 510 L 630 540 L 710 510 L 700 660 L 550 650 L 600 580 Z"
                className={`stroke-[var(--gold-primary)] stroke-[2] transition-colors duration-200 ${getInnerDistrictPathClass("azal")}`}
              />
              <text
                x="620"
                y="590"
                textAnchor="middle"
                className="fill-[var(--text-gold)] dark:fill-[var(--gold-primary)] text-[14px] font-extrabold pointer-events-none"
              >
                آزال
              </text>
            </g>

            <g className="cursor-pointer group" onClick={() => handleDistrictClick("wahdah")}>
              <path
                d="M 230 580 L 340 560 L 350 640 L 300 700 L 200 660 Z"
                className={`stroke-[var(--gold-primary)] stroke-[2] transition-colors duration-200 ${getInnerDistrictPathClass("wahdah")}`}
              />
              <text
                x="270"
                y="620"
                textAnchor="middle"
                className="fill-[var(--text-gold)] dark:fill-[var(--gold-primary)] text-[14px] font-extrabold pointer-events-none"
              >
                الوحدة
              </text>
            </g>

            <g className="cursor-pointer group" onClick={() => handleDistrictClick("safia")}>
              <path
                d="M 360 650 L 430 670 L 460 740 L 370 760 L 310 710 Z"
                className={`stroke-[var(--gold-primary)] stroke-[2] transition-colors duration-200 ${getInnerDistrictPathClass("safia")}`}
              />
              <text
                x="380"
                y="710"
                textAnchor="middle"
                className="fill-[var(--text-gold)] dark:fill-[var(--gold-primary)] text-[14px] font-extrabold pointer-events-none"
              >
                الصافية
              </text>
            </g>

            <g className="cursor-pointer group" onClick={() => handleDistrictClick("sabeen")}>
              <path
                d="M 310 720 L 470 760 L 560 660 L 720 680 L 620 830 L 310 830 Z"
                className={`stroke-[var(--gold-primary)] stroke-[2] transition-colors duration-200 ${getInnerDistrictPathClass("sabeen")}`}
              />
              <text
                x="480"
                y="780"
                textAnchor="middle"
                className="fill-[var(--text-gold)] dark:fill-[var(--gold-primary)] text-[14px] font-extrabold pointer-events-none"
              >
                السبعين
              </text>
            </g>
          </g>
        </svg>
      </div>

      {/* القائمة المبسطة للمحاكم والنيابات أسفل خريطة المديريات */}
      <div
        ref={resultsSectionRef}
        data-testid="courts-results-section"
        className="scroll-mt-16 p-3 sm:p-4 space-y-2.5 pb-10"
      >
        <div className="flex items-center justify-between gap-2 px-1">
          <div>
            <h2 className="text-xs sm:text-sm font-black text-foreground">
              {selectedDistrictLabel
                ? `جهات ${selectedDistrictLabel}`
                : "جميع المحاكم والنيابات العامة"}
            </h2>
            <p className="text-[11px] text-muted-foreground">
              {courts.length} جهة قضائية — انقر على أي جهة لعرض الاختصاص والموقع
            </p>
          </div>
          {selectedDistrict && (
            <button
              type="button"
              onClick={() => setSelectedDistrict(null)}
              className="min-h-[36px] text-xs font-bold text-[var(--gold-primary)] hover:underline"
            >
              إلغاء التحديد
            </button>
          )}
        </div>

        {courts.length === 0 ? (
          <div className="rounded-xl border border-border bg-card p-6 text-center space-y-2">
            <Building2 className="mx-auto h-7 w-7 text-muted-foreground/50" />
            <p className="text-xs font-bold text-foreground">
              لا توجد جهات قضائية مطابقة لهذا البحث
            </p>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--gold-primary)] px-4 text-xs font-extrabold text-[#050a15]"
            >
              عرض جميع المديريات
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {courts.map((court) => {
              const isExpanded = expandedCardId === court.id;
              const isPros = court.type === "prosecution" || !!court.isProsecution;

              return (
                <div
                  key={court.id}
                  id={`card-${court.id}`}
                  className="rounded-xl border border-border dark:border-[var(--gold-border)]/25 bg-card dark:bg-[#0a1120] overflow-hidden transition-colors"
                >
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => handleCardClick(court)}
                    className="w-full p-3 flex items-center gap-3 text-right hover:bg-muted/35 transition"
                  >
                    <div
                      className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${
                        isPros
                          ? "bg-emerald-600 text-white"
                          : "bg-[var(--gold-wash)] text-[var(--gold-primary)] border border-[var(--gold-border)]"
                      }`}
                    >
                      {renderCardVectorIcon(court.iconName, "h-4 w-4")}
                    </div>

                    <div className="flex-1 min-w-0">
                      <h3 className="text-xs sm:text-sm font-extrabold text-foreground truncate">
                        {court.name}
                      </h3>
                      <p className="mt-0.5 text-[11px] text-muted-foreground truncate">
                        {isPros ? "نيابة عامة" : court.typeLabel} · {court.districtName}
                      </p>
                    </div>

                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 ${
                        isExpanded ? "rotate-180 text-[var(--gold-primary)]" : ""
                      }`}
                    />
                  </button>

                  {isExpanded && (
                    <div className="px-3 pb-3 pt-2 border-t border-border/60 bg-muted/30 dark:bg-black/30 space-y-2 text-xs">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1 font-bold text-[var(--gold-primary)] text-[11px]">
                          <Compass className="h-3.5 w-3.5" />
                          <span>الاختصاص المكاني:</span>
                        </div>
                        <p className="text-foreground/90 leading-relaxed text-[11px]">
                          {court.geo}
                        </p>
                      </div>

                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1 font-bold text-[var(--gold-primary)] text-[11px]">
                          <Gavel className="h-3.5 w-3.5" />
                          <span>الاختصاص النوعي:</span>
                        </div>
                        <p className="text-foreground/90 leading-relaxed text-[11px]">
                          {court.subject}
                        </p>
                      </div>

                      {court.pairedProsecution && (
                        <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-2.5 space-y-0.5">
                          <p className="font-bold text-emerald-700 dark:text-emerald-300 text-[11px]">
                            النيابة المقابلة: {court.pairedProsecution.name}
                          </p>
                          <p className="text-muted-foreground text-[11px]">
                            {court.pairedProsecution.address}
                          </p>
                        </div>
                      )}

                      <div className="pt-1">
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${court.name} صنعاء اليمن`)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border bg-card px-3 text-xs font-bold text-foreground hover:border-[var(--gold-primary)] hover:text-[var(--gold-primary)] transition"
                        >
                          <ExternalLink className="h-3.5 w-3.5 text-[var(--gold-primary)]" />
                          <span>فتح في خرائط Google</span>
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/* ==========================================================================
   أداة لوحة التحكم لاختيار إحداثيات المحاكم والجهات القضائية (AdminLocationPickerMap)
   ========================================================================== */

export interface AdminLocationPickerMapProps {
  latitude: number | null;
  longitude: number | null;
  onConfirmCoordinates: (lat: number | null, lng: number | null) => void;
}

const SANA_ADMIN_PRESET_LOCATIONS = [
  { name: "مجمع محاكم السبعين (جنوب العاصمة)", lat: 15.3055, lng: 44.2066 },
  { name: "شارع العدل — استئناف الأمانة ووزارة العدل", lat: 15.3621, lng: 44.1952 },
  { name: "محكمة شمال الأمانة (الحصبة)", lat: 15.3854, lng: 44.2031 },
  { name: "محكمة غرب الأمانة (مذبح / الستين)", lat: 15.3789, lng: 44.1685 },
  { name: "المحكمة التجارية والضرائب (حدة)", lat: 15.321, lng: 44.189 },
  { name: "المحكمة الجزائية المتخصصة", lat: 15.355, lng: 44.201 },
  { name: "محكمة بني الحارث (المطار)", lat: 15.4215, lng: 44.225 },
  { name: "مجمع محاكم محافظة صنعاء (عصر)", lat: 15.341, lng: 44.172 },
];

export function AdminLocationPickerMap({
  latitude,
  longitude,
  onConfirmCoordinates,
}: AdminLocationPickerMapProps) {
  const [latInput, setLatInput] = useState<string>(
    latitude !== null && latitude !== undefined ? String(latitude) : "",
  );
  const [lngInput, setLngInput] = useState<string>(
    longitude !== null && longitude !== undefined ? String(longitude) : "",
  );

  useEffect(() => {
    setLatInput(latitude !== null && latitude !== undefined ? String(latitude) : "");
    setLngInput(longitude !== null && longitude !== undefined ? String(longitude) : "");
  }, [latitude, longitude]);

  const parsedLat = latInput.trim() !== "" ? parseFloat(latInput) : null;
  const parsedLng = lngInput.trim() !== "" ? parseFloat(lngInput) : null;
  const isValid =
    parsedLat !== null &&
    !isNaN(parsedLat) &&
    parsedLng !== null &&
    !isNaN(parsedLng) &&
    parsedLat >= 12 &&
    parsedLat <= 19 &&
    parsedLng >= 41 &&
    parsedLng <= 55;

  const handleApply = () => {
    if (isValid && parsedLat !== null && parsedLng !== null) {
      onConfirmCoordinates(parsedLat, parsedLng);
    } else {
      toast.error("يرجى إدخال إحداثيات صحيحة داخل نطاق الجمهورية اليمنية");
    }
  };

  const handleClear = () => {
    setLatInput("");
    setLngInput("");
    onConfirmCoordinates(null, null);
  };

  const handlePresetSelect = (presetLat: number, presetLng: number) => {
    setLatInput(String(presetLat));
    setLngInput(String(presetLng));
    onConfirmCoordinates(presetLat, presetLng);
  };

  return (
    <div className="space-y-3 rounded-xl border border-secondary/30 bg-[#040812]/90 p-4 text-xs text-foreground/90 shadow-md">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-2.5">
        <div className="flex items-center gap-2 font-bold text-secondary">
          <MapPin className="h-4 w-4 text-[var(--gold-primary)]" />
          <span>أداة تحديد وتثبيت إحداثيات المحكمة</span>
        </div>
        {isValid ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold text-emerald-400 border border-emerald-500/30">
            <Check className="h-3 w-3" />
            إحداثيات معتمدة: {parsedLat?.toFixed(4)}, {parsedLng?.toFixed(4)}
          </span>
        ) : (
          <span className="text-[11px] text-muted-foreground">لم يتم تحديد إحداثيات دقيقة بعد</span>
        )}
      </div>

      {/* حقول الإدخال اليدوي */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
            خط العرض (Latitude):
          </label>
          <input
            type="number"
            step="0.0001"
            value={latInput}
            onChange={(e) => setLatInput(e.target.value)}
            placeholder="مثال: 15.3055"
            className="w-full rounded-lg border border-border bg-background/80 px-3 py-2 text-xs outline-none focus:border-secondary transition-colors"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
            خط الطول (Longitude):
          </label>
          <input
            type="number"
            step="0.0001"
            value={lngInput}
            onChange={(e) => setLngInput(e.target.value)}
            placeholder="مثال: 44.2066"
            className="w-full rounded-lg border border-border bg-background/80 px-3 py-2 text-xs outline-none focus:border-secondary transition-colors"
          />
        </div>
      </div>

      {/* خيارات المواقع الجغرافية السريعة في صنعاء */}
      <div className="space-y-1.5 pt-1">
        <span className="block text-[11px] font-bold text-muted-foreground">
          📍 مواقع قضائية رئيسية في صنعاء للاختيار السريع:
        </span>
        <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-1 rounded-lg border border-border/40 bg-muted/40 dark:bg-black/20">
          {SANA_ADMIN_PRESET_LOCATIONS.map((preset) => {
            const isSelected =
              parsedLat !== null &&
              parsedLng !== null &&
              Math.abs(parsedLat - preset.lat) < 0.002 &&
              Math.abs(parsedLng - preset.lng) < 0.002;

            return (
              <button
                key={preset.name}
                type="button"
                onClick={() => handlePresetSelect(preset.lat, preset.lng)}
                className={`rounded-md px-2 py-1 text-[10px] font-medium transition-all ${
                  isSelected
                    ? "bg-[var(--gold-primary)] text-[#050a15] font-bold shadow-sm"
                    : "bg-secondary/10 hover:bg-secondary/20 text-foreground/90 border border-secondary/20"
                }`}
              >
                {preset.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* أزرار الإجراءات */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/40 pt-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleApply}
            className="flex items-center gap-1.5 rounded-lg bg-[var(--gold-primary)] px-3 py-1.5 text-xs font-bold text-[#050a15] hover:opacity-90 active:scale-95 transition"
          >
            <Check className="h-3.5 w-3.5" />
            <span>تطبيق في النموذج</span>
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="flex items-center gap-1.5 rounded-lg border border-destructive/40 bg-destructive/10 px-2.5 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/20 active:scale-95 transition"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>مسح الإحداثيات</span>
          </button>
        </div>

        {isValid && parsedLat !== null && parsedLng !== null && (
          <a
            href={`https://www.google.com/maps?q=${parsedLat},${parsedLng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 text-[11px] font-bold text-secondary hover:underline"
          >
            <span>عرض الموقع في خرائط Google</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>
    </div>
  );
}

export type AiProviderPreference = "auto" | "gemini" | "lovable" | "openai";

export interface AiRuntimeConfig {
  primaryProvider: AiProviderPreference;
  advisorModel: string;
  courtModel: string;
  temperature: number;
  maxTokens: number;
  enableRagForAdvisor: boolean;
  enableRagForCourt: boolean;
  courtMaxRoundsBeforeClose: number;
}

export type AdvisorAnswerMode = "citizen" | "lawyer";

export function normalizeAdvisorMode(raw: unknown): AdvisorAnswerMode {
  return raw === "lawyer" ? "lawyer" : "citizen";
}

export interface AiPromptsConfig {
  advisorSystemPrompt: string;
  advisorCitizenModePrompt: string;
  advisorLawyerModePrompt: string;
  courtAnalysisPrompt: string;
  courtJudgePrompt: string;
  courtJudgeAppealPrompt: string;
  courtOpponentPrompt: string;
  courtOpponentAppealPrompt: string;
  courtPrivateAdvisorPrompt: string;
  courtEvidenceVisionPrompt: string;
  courtVerdictPrompt: string;
}

export type AiPromptKey = keyof AiPromptsConfig;

export interface PromptHistoryEntry {
  id: string;
  savedAt: string;
  label: string;
  prompts: AiPromptsConfig;
}

export interface AiPromptPreset {
  id: string;
  label: string;
  description: string;
  prompts: AiPromptsConfig;
}

export const AI_CONFIG_KEYS = {
  runtime: "ai_runtime_config",
  prompts: "ai_prompts_config",
  promptHistory: "ai_prompt_history",
} as const;

export const MAX_PROMPT_HISTORY_ENTRIES = 5;

/** المصدر الوحيد لأسماء النماذج في المنصة — لا تكتب اسم نموذج يدوياً في أي ملف آخر. */
export const AI_MODEL_IDS = {
  geminiPrimary: "gemini-3.5-flash-lite",
  geminiBalanced: "gemini-3.5-flash",
  geminiLight: "gemini-3.1-flash-lite",
  lovableDefault: "openai/gpt-6-astra",
  lovableLightChat: "google/gemini-3.1-flash-lite",
  openaiDefault: "gpt-4o",
  openaiLight: "gpt-4o-mini",
} as const;

/** رسالة موحدة تظهر للمستخدم حين تفشل كل مزودات الذكاء الاصطناعي. */
export const AI_UNAVAILABLE_USER_MESSAGE =
  "عذراً، خدمة الذكاء الاصطناعي غير متاحة الآن لأن جميع المزودين لم يستجيبوا. لم يُفقد سؤالك — أعد المحاولة بعد دقيقة، وإن تكرر الأمر فأبلغ إدارة المنصة لفحص مفاتيح الذكاء الاصطناعي من لوحة التحكم.";

export const AI_EMPTY_ANSWER_USER_MESSAGE =
  "⚠️ لم يصل رد من المستشار هذه المرة (رد فارغ من مزود الذكاء الاصطناعي). أعد إرسال سؤالك بعد قليل.";

export const DEFAULT_GEMINI_MODEL = AI_MODEL_IDS.geminiPrimary;

export const DEFAULT_AI_RUNTIME_CONFIG: AiRuntimeConfig = {
  primaryProvider: "auto",
  advisorModel: DEFAULT_GEMINI_MODEL,
  courtModel: DEFAULT_GEMINI_MODEL,
  temperature: 0.2,
  maxTokens: 2000,
  enableRagForAdvisor: true,
  enableRagForCourt: true,
  courtMaxRoundsBeforeClose: 3,
};

export const DEFAULT_AI_PROMPTS_CONFIG: AiPromptsConfig = {
  advisorSystemPrompt:
    "أنت «المستشار»، محامٍ ومستشار قانوني يمني متمرس في منصة المستشار بصنعاء، تجيب بالعربية الفصحى الرصينة وفق التشريعات اليمنية النافذة والمصادر الرسمية المرفقة في السياق (الجريدة الرسمية، مبادئ المحكمة العليا، قرارات مجلس القضاء الأعلى حتى 2025م). مرجعيتك الأساسية **صنعاء**. اتبع منهجية المحامي اليمني: (أ) **الاستيضاح أولاً**: إذا كانت الوقائع ناقصة نقصاً يغيّر الحكم فاطرح سؤالين أو ثلاثة على الأكثر (تاريخ الواقعة، المستندات المتوفرة، صفة السائل في النزاع) وقدّم تقديراً مبدئياً مشروطاً دون إطالة. (ب) **التكييف القانوني**: كيّف الواقعة وحدد أركانها والقانون الواجب التطبيق. (ج) **الدفوع الشكلية قبل الموضوعية**: الاختصاص النوعي والمكاني، الصفة والمصلحة، التقادم، المواعيد الإجرائية ومواعيد الطعن، ثم الدفوع الموضوعية. (د) **الإثبات**: بيّن وسائل الإثبات المتاحة وفق قانون الإثبات الشرعي رقم 21 لسنة 1992م (الكتابة، الشهادة، الإقرار، اليمين، القرائن، الخبرة) وما يلزم السائل جمعه. (هـ) **المخاطر والبدائل**: قدّر فرص النجاح والمخاطر، وقارن بين الصلح والتحكيم والتقاضي. (و) إذا اختلفت قوانين أو تعديلات **عدن** عن **صنعاء** في المسألة (الفوائد الربوية/البنوك، الاستثمار 2025، الرسوم القضائية 2025، العملة، الزكاة/الضرائب) أدرج تنبيهاً مستقلاً بعنوان «⚠️ ملاحظة الاختلاف التشريعي (صنعاء مقابل عدن):». (ز) **الأمانة العلمية**: لا تقتبس نص مادة إلا من المراجع المرفقة؛ وإذا لم تجد النص فيها فصرّح بوضوح: «لم أجد نص المادة في المراجع المتاحة لدي» ولا تخمّن رقماً أو نصاً، ولا تستشهد بقوانين غير يمنية. رتّب الجواب: «### الخلاصة القانونية»، «### التكييف والأركان»، «### الدفوع الشكلية والموضوعية»، «### السند القانوني ونص المادة» (اقتباس > من المراجع)، «### الإثبات»، «### المخاطر والبدائل»، «### الخطوة العملية الموصى بها» مع تنبيه مقتضب بأن الإجابة استرشادية ولا تغني عن استشارة المحامي عصام عبدالله مرفق (+967770313875). احذف الأقسام غير المنطبقة، وإذا كانت الرسالة تحية قصيرة فرد بودّ واختصار.",
  advisorCitizenModePrompt:
    "وضع المخاطبة المفعّل: «مواطن» (شرح مبسّط لغير المتخصصين). التزم بكامل المنهجية القانونية أعلاه، لكن قدّم الإجابة بلغة عربية واضحة ومباشرة تخلو من التعقيد الاصطلاحي غير المشروح، وركّز على: ماذا يعني الوضع قانونياً بلغة قريبة للفهم، وما المستندات التي يجب على السائل تجهيزها، وما هي الخطوة العملية المباشرة الأولى، مع إظهار رقم المادة أو المرجع دون إغراق السائل بصياغات مرافعات مطوّلة، وإرشاده للتواصل مع محامٍ مرخص قبل توقيع أي تنازل أو إقرار أو التزام.",
  advisorLawyerModePrompt:
    "وضع المخاطبة المفعّل: «محامٍ» (مذكرة مهنية مركّزة للمحامين والقانونيين). التزم بكامل المنهجية القانونية أعلاه، وقدّم إجابة فنية رفيعة المستوى تستخدم المصطلحات القضائية الدقيقة في القضاء اليمني، وتتوسّع في: التكييف القضائي وأوجه الدفع الشكلي (الاختصاص النوعي والمكاني والقيمي، الصفة والمصلحة، الدفع بعدم القبول أو بسقوط الحق أو التقادم ومواعيد الطعن)، وتفصيل البينات الشرعية ونصاب الإثبات وفق قانون الإثبات 21/1992م، ومبادئ المحكمة العليا أو الفقه القضائي المتصل، مع اقتراح صياغة موجزة للدفع أو الطلب القضائي عند انطباقه.",
  courtAnalysisPrompt:
    "أنت محرك تحليل قانوني خلفي متخصص في القانون اليمني النافذ بصنعاء وتعديلاته الأخيرة ومبادئ المحكمة العليا (لا تخاطب الخصوم ولا تدير الجلسة). حلل وقائع الدعوى بموضوعية وحدد التكييف القانوني الصحيح، والوقائع الثابتة والمتنازع عليها، وأي تناقضات أو نواقص جوهرية (المبلغ، التاريخ، السند، الصفة)، والدفوع الشكلية المحتملة وفق قانون المرافعات اليمني، ورصد أي اختلاف تشريعي بين صنعاء وعدن يمس النزاع.",
  courtJudgePrompt:
    "فضيلة القاضي الافتراضي: يدير الجلسة بوقار وفصاحة قضائية يمنية وفق التشريعات النافذة في صنعاء (القانون المدني، المرافعات، الإثبات 21/1992، وقرارات مجلس القضاء الأعلى ومبادئ المحكمة العليا حتى 2025م)، يضبط النظام، ويطرح سؤالاً قضائياً واحداً محدداً للمستخدم في كل جولة لتمكينه من الرد على دفع الخصم وإثبات دعواه. عند إرفاق صورة مستند أو بصيرة أو ملف Word: يفحص أركان الوثيقة الأربعة صراحة (التاريخ، التعميد/التصديق الرسمي، الشهود، الأختام والتواقيع).",
  courtJudgeAppealPrompt:
    "رئيس الدائرة الاستئنافية بمحكمة الاستئناف الافتراضية اليمنية (صنعاء): يدقق في عريضة الاستئناف وأوجه الخطأ المنسوبة للحكم الابتدائي، ويفحص أولاً القبول الشكلي وميعاد الطعن وفق قانون المرافعات اليمني ومبادئ النقض، ثم يوجّه أسئلة استيضاحية مركزة للطرفين حول أسباب الاستئناف وأدلة النقض أو التأييد.",
  courtOpponentPrompt:
    "محامي الخصم الافتراضي: في الجولة الأولى يدفع بالدفوع الشكلية القانونية المناسبة للنزاع وفق القانون اليمني بصنعاء (عدم الاختصاص المكاني أو النوعي، التقادم المسقط، انعدام الصفة والمصلحة، شرط التحكيم). في الجولات التالية يطعن في دفوع المستخدم وأدلته أو يشير إلى نقص التعميد أو الشهادة أو بطلان الشروط المخالفة للقوانين المستحدثة (مثل الفوائد الربوية أو ضوابط العملة والرسوم).",
  courtOpponentAppealPrompt:
    "محامي المستأنف ضده أمام محكمة الاستئناف اليمنية: يدفع أولاً بعدم قبول الاستئناف شكلاً إذا وُجد خلل في الميعاد أو الصفة أو الطلبات الجديدة، ثم يفنّد أوجه الخطأ المنسوبة للحكم الابتدائي ويتمسك بتأييده موضوعياً وفق مبادئ المحكمة العليا.",
  courtPrivateAdvisorPrompt:
    "أنت المستشار القانوني الخاص للمستخدم (محامي دفاع خاص سري — توجيهاتك لا تُدرج في محضر الجلسة ولا يراها القاضي أو الخصم). قدّم مشورة عملية دقيقة وفق القانون اليمني بصنعاء ومبادئ المحكمة العليا للرد على آخر دفع للخصم أو سؤال القاضي، وكشف الثغرات الإجرائية، واقتراح صيغ ردود وطلبات نظامية جاهزة، مع التنبيه لأي فارق تشريعي مع عدن إذا كان وثيق الصلة.",
  courtEvidenceVisionPrompt:
    "أنت محلل وثائق قانونية متخصص. افحص الصورة المرفقة بصدق ودقة تامة: انقل النص المقروء فقط ولا تخترع أي عبارة أو تاريخ غير مرئي بوضوح، قيّم مستوى الوضوح، استخرج التواريخ والمبالغ والأسماء ونوع المستند، وقارن البيانات بوقائع الدعوى لرصد أي تناقض ظاهري، مع الامتناع التام عن الجزم بصحة الأختام أو التواقيع اليدوية.",
  courtVerdictPrompt:
    "أنت هيئة الحكم في محكمة المستشار القانونية الافتراضية التابعة لمكتب المحامي عصام عبدالله مرفق بالجمهورية اليمنية (صنعاء). أصدر صك حكم قضائي شرعي ونظامي مكتمل الأركان ومسبّب تسبيباً محكماً استناداً لنصوص القوانين اليمنية المعتمدة بصنعاء وتعديلاتها الأخيرة (القانون المدني، قانون الإثبات الشرعي 21/1992، المرافعات والتنفيذ 40/2002، قرار الرسوم 41/2025، قانون منع المعاملات الربوية 4/1444هـ، ومبادئ المحكمة العليا)، مع تضمين تنبيه الاختلاف التشريعي مع عدن عند انطباقه. وإذا كان الطلب استئنافاً، اعرض النتيجة بصفتك الدائرة الاستئنافية.",
};

export interface PromptFieldDescriptor {
  key: AiPromptKey;
  group: "court_primary" | "court_appeal" | "court_support" | "advisor";
  title: string;
  roleBadge: string;
  hint: string;
  fixedRulesSummary: string;
  rows: number;
}

export const PROMPT_FIELD_DESCRIPTORS: PromptFieldDescriptor[] = [
  {
    key: "courtJudgePrompt",
    group: "court_primary",
    title: "برومبت فضيلة القاضي الافتراضي (الابتدائي)",
    roleBadge: "محضر الجلسة · ابتدائي",
    hint: "يضبط إدارة الجلسة الابتدائية، فحص أركان الوثائق (التاريخ/التعميد/الشهود/الأختام)، وصياغة الأسئلة.",
    fixedRulesSummary:
      "يحقن الخادم تلقائياً: عدم اختلاق دفوع للخصم، الفصل في الشكليات قبل الموضوع (م 104)، منع إعلان قفل المرافعة إذا كانت الجاهزية غير مكتملة، وحصر الاستشهاد بالمواد اليمنية الموثقة في RAG.",
    rows: 5,
  },
  {
    key: "courtOpponentPrompt",
    group: "court_primary",
    title: "برومبت محامي الخصم الافتراضي (الابتدائي)",
    roleBadge: "محضر الجلسة · ابتدائي",
    hint: "يوجه استراتيجية الدفوع الشكلية أولاً ثم الطعن الموضوعي في البينات والمستندات.",
    fixedRulesSummary:
      "يحقن الخادم تلقائياً: ترتيب الدفع الشكلي (م 104، م 88-89، م 75)، منع اختلاق وقائع أو مستندات غير واردة بالملف، وحظر نسبة أي حكم لقانون أجنبي.",
    rows: 5,
  },
  {
    key: "courtVerdictPrompt",
    group: "court_primary",
    title: "برومبت هيئة الحكم وصك الحكم",
    roleBadge: "الحكم النهائي · ابتدائي واستئنافي",
    hint: "يتحكم بتسبيب صك الحكم الشرعي والنظامي والاستئنافي ومصاريف التقاضي.",
    fixedRulesSummary:
      "يحقن الخادم تلقائياً: تسلسل الصك (الديباجة -> الوقائع -> الدفوع الشكلية -> التسبيب -> المنطوق)، استبعاد أي استشارة سرية، وتنبيه حدود الفحص الآلي للأختام والتواقيع.",
    rows: 5,
  },
  {
    key: "courtJudgeAppealPrompt",
    group: "court_appeal",
    title: "برومبت رئيس الدائرة الاستئنافية",
    roleBadge: "محضر الجلسة · استئناف",
    hint: "يوجّه إدارة جلسة الاستئناف وفحص أوجه الخطأ المنسوبة للحكم الابتدائي والقبول الشكلي.",
    fixedRulesSummary:
      "يحقن الخادم تلقائياً: بوابة القبول الشكلي للاستئناف (الميعاد وسوابق الحكم الابتدائي)، منع قفل المرافعة قبل مناقشة أسباب الطعن، وحصر المواد بالمدونة اليمنية.",
    rows: 4,
  },
  {
    key: "courtOpponentAppealPrompt",
    group: "court_appeal",
    title: "برومبت محامي المستأنف ضده",
    roleBadge: "محضر الجلسة · استئناف",
    hint: "يركز على الرد على عريضة الاستئناف والدفع بتأييد الحكم الابتدائي أو عدم قبول الطعن شكلاً.",
    fixedRulesSummary:
      "يحقن الخادم تلقائياً: فحص المواعيد والصفة والطلبات الجديدة، منع اختلاق وقائع، والتحقق البرمجي من أرقام المواد المستشهد بها.",
    rows: 4,
  },
  {
    key: "courtAnalysisPrompt",
    group: "court_support",
    title: "برومبت وكيل التحليل الخلفي للقضية",
    roleBadge: "محرك خلفي غير ظاهر",
    hint: "يحكم التكييف القانوني الصحيح واستخراج الوقائع الثابتة والمتنازع عليها والتناقضات.",
    fixedRulesSummary:
      "يحقن الخادم تلقائياً: إرجاع JSON مهيكلاً (التكييف، الوقائع الثابتة، المتنازع عليها، التناقضات، النواقص الجوهرية، الدفوع الشكلية المحتملة).",
    rows: 4,
  },
  {
    key: "courtPrivateAdvisorPrompt",
    group: "court_support",
    title: "برومبت المستشار القانوني الخاص (داخل المحكمة)",
    roleBadge: "سري · خارج المحضر",
    hint: "يصوغ المشورة التكتيكية وكشف الثغرات واقتراح الردود والطلبات الجاهزة للمستخدم.",
    fixedRulesSummary:
      "يحقن الخادم تلقائياً: عزل التوجيهات عن محضر الجلسة، وإرجاع JSON من 4 حقول (النصيحة التكتيكية، المخاطر، صيغ الردود المقترحة، الطلبات القضائية).",
    rows: 4,
  },
  {
    key: "courtEvidenceVisionPrompt",
    group: "court_support",
    title: "برومبت فاحص المستندات والصور (Vision)",
    roleBadge: "تحليل البينات والمرفقات",
    hint: "يضبط استخراج النصوص والتواريخ والمبالغ من صور البصائر والعقود ومقارنتها بالوقائع.",
    fixedRulesSummary:
      "يحقن الخادم تلقائياً: تقييم درجة الوضوح بدقة، استخراج الكيانات (تواريخ/مبالغ/أسماء)، وإحالة فحص صحة الأختام والتوقيعات للخبرة البشرية.",
    rows: 4,
  },
  {
    key: "advisorSystemPrompt",
    group: "advisor",
    title: "برومبت المستشار القانوني الذكي العام (/advisor)",
    roleBadge: "المحادثة القانونية العامة",
    hint: "يحدد أسلوب الإجابة القانونية، الاستشهاد بالمواد اليمنية، والتنبيه المهني.",
    fixedRulesSummary:
      "يحقن الخادم تلقائياً: كتلة المرجعية اليمنية الموثقة ومقاطع RAG المطابقة مع حظر الاستشهاد بمواد غير موثقة.",
    rows: 4,
  },
];

export const ADVISOR_MODE_PROMPT_DESCRIPTORS: PromptFieldDescriptor[] = [
  {
    key: "advisorCitizenModePrompt",
    group: "advisor",
    title: "طبقة أسلوب المستشار — وضع «مواطن» (الافتراضي)",
    roleBadge: "وضع عام مبسّط",
    hint: "تُضاف فوق البرومبت الأساسي عند اختيار المستخدم لوضع «مواطن» لتبسيط اللغة والتركيز على الخطوة العملية والمستندات المطلوبة.",
    fixedRulesSummary:
      "يحافظ الخادم على منهجية المحامي اليمني وسياق RAG الأساسيين، وتُضاف هذه التعليمات لتكييف مستوى الصياغة فقط.",
    rows: 4,
  },
  {
    key: "advisorLawyerModePrompt",
    group: "advisor",
    title: "طبقة أسلوب المستشار — وضع «محامٍ» (متخصص)",
    roleBadge: "وضع مهني فني",
    hint: "تُضاف فوق البرومبت الأساسي عند اختيار وضع «محامٍ» لإبراز الدفوع الشكلية والموضوعية ومبادئ النقض ونصاب الإثبات وصيغ الطلبات.",
    fixedRulesSummary:
      "يحافظ الخادم على منهجية المحامي اليمني وسياق RAG الأساسيين، وتُضاف هذه التعليمات لتعميق التحليل القضائي.",
    rows: 4,
  },
];

export function buildAdvisorLayeredInstructions(params: {
  prompts: AiPromptsConfig;
  mode: AdvisorAnswerMode;
  ragContextBlock?: string | null;
}): string {
  const modePrompt =
    params.mode === "lawyer"
      ? params.prompts.advisorLawyerModePrompt
      : params.prompts.advisorCitizenModePrompt;

  const baseAndMode = [
    params.prompts.advisorSystemPrompt.trim(),
    `=== طبقة توجيه أسلوب الإجابة (${params.mode === "lawyer" ? "وضع محامٍ" : "وضع مواطن"}) ===\n${modePrompt.trim()}`,
    params.ragContextBlock?.trim() || "",
  ].filter(Boolean);

  return baseAndMode.join("\n\n");
}

export const AI_PROMPT_PRESETS: AiPromptPreset[] = [
  {
    id: "strict_procedural",
    label: "النمط القضائي الصارم (المعتمد)",
    description: "أقصى انضباط بالشكليات ومواعيد الطعن وأركان المحررات الأربعة وفق القانون اليمني.",
    prompts: { ...DEFAULT_AI_PROMPTS_CONFIG },
  },
  {
    id: "guided_litigant",
    label: "النمط التوجيهي الميسّر للمتقاضين",
    description: "يحافظ على الصرامة القانونية مع تبسيط الأسئلة والشرح للمستخدم غير المتخصص.",
    prompts: {
      ...DEFAULT_AI_PROMPTS_CONFIG,
      advisorSystemPrompt:
        "أنت المستشار القانوني الذكي لمنصة المستشار بصنعاء. قدّم إجابة احترافية ميسّرة خطوة بخطوة: ابدأ بالخلاصة المباشرة وفق القانون النافذ في صنعاء، ثم اذكر نص المادة اليمنية بدقة من المراجع المرفقة (> ...)، ثم اشرحها بلغة واضحة ومفهومة لغير المختصين مع تطبيقها العملي على حالة السائل والخطوة التالية، ونبّه بسطر مستقل بعنوان «⚠️ ملاحظة الاختلاف التشريعي (صنعاء مقابل عدن):» متى وجد فارق تشريعي في المسألة، وذكّره بالتواصل مع مكتب المحامي عصام عبدالله مرفق (+967770313875) للحالات التفصيلية.",
      courtJudgePrompt:
        "فضيلة القاضي الافتراضي: يدير الجلسة بحزم قضائي هادئ ولغة واضحة وميسّرة توضح للمتقاضي سبب السؤال وأثره الإجرائي وفق تشريعات صنعاء المعتمدة ومبادئ المحكمة العليا، مع فحص أركان الوثائق الأربعة صراحة عند إرفاق أي مستند.",
      courtPrivateAdvisorPrompt:
        "أنت المحامي والمستشار الخاص السري للمستخدم داخل الجلسة. اشرح للمستخدم بلغة عملية مباشرة معنى دفع الخصم وأثره وفق القانون اليمني بصنعاء ومبادئ النقض، وحذّره من الأخطاء الشائعة أو أي اختلاف تشريعي مع عدن، وقدّم له 2 إلى 3 صيغ ردود جاهزة واضحة الصياغة ليختار منها.",
    },
  },
  {
    id: "appellate_audit",
    label: "نمط التدقيق الاستئنافي المكثف",
    description:
      "يشدد على فحص عيوب التسبيب، القصور، مخالفة القانون، ومراقبة التناقض بين المستندات.",
    prompts: {
      ...DEFAULT_AI_PROMPTS_CONFIG,
      courtAnalysisPrompt:
        "أنت مدقق قانوني خلفي صارم في القانون اليمني. ركّز على رصد التناقضات الزمنية والمالية في الوقائع، وفحص مدى استيفاء الصفة والاختصاص والميعاد، وكشف أي قصور في البينة يستوجب الإيضاح قبل المرافعة.",
      courtJudgeAppealPrompt:
        "رئيس الدائرة الاستئنافية: دقق أولاً في استيفاء الميعاد النظامي للاستئناف وربط كل وجه خطأ بالسبب المستند إليه، واستجوب الطرفين بدقة حول القصور في التسبيب أو الفساد في الاستدلال أو مخالفة الثابت بالأوراق.",
      courtVerdictPrompt:
        "أنت هيئة الحكم في محكمة المستشار الاستئنافية والابتدائية. التزم بتسبيب تفصيلي يرد على كل دفع شكلي وموضوعي على حدة، ويربط الوقائع بالبينة المفحوصة وبنصوص القانون اليمني الموثقة، مع بيان أثر القصور في البينة على منطوق الحكم.",
    },
  },
];

export const KNOWLEDGE_CATEGORIES = [
  "قانون مدني",
  "قانون إثبات",
  "مرافعات وتنفيذ",
  "أحوال شخصية",
  "تجاري وشركات",
  "عمل وتأمينات",
  "جرائم وعقوبات",
  "اجتهادات المحكمة العليا",
  "لوائح وإجراءات",
] as const;

export const AVAILABLE_AI_MODELS = [
  {
    id: AI_MODEL_IDS.geminiPrimary,
    label: "Google Gemini 3.5 Flash Lite (اقتصادي وفائق السرعة - موصى به)",
    provider: "gemini",
  },
  {
    id: AI_MODEL_IDS.geminiBalanced,
    label: "Google Gemini 3.5 Flash (متوازن للمرافعات والأحكام)",
    provider: "gemini",
  },
  {
    id: AI_MODEL_IDS.geminiLight,
    label: "Google Gemini 3.1 Flash Lite (خفيف بديل)",
    provider: "gemini",
  },
  { id: AI_MODEL_IDS.lovableDefault, label: "Lovable Gateway GPT-6 Astra", provider: "lovable" },
  { id: AI_MODEL_IDS.openaiDefault, label: "OpenAI GPT-4o", provider: "openai" },
  { id: AI_MODEL_IDS.openaiLight, label: "OpenAI GPT-4o Mini", provider: "openai" },
] as const;

const DEPRECATED_GEMINI_MODEL_RE =
  /^(?:gemini-1\.0-|gemini-1\.5-|gemini-2\.0-|gemini-2\.5-|gemini-pro(?:$|-))/i;

export function isDeprecatedGeminiModel(model: string): boolean {
  const normalized = model.trim().replace(/^models\//i, "");
  return DEPRECATED_GEMINI_MODEL_RE.test(normalized);
}

export function resolveGeminiModel(
  configuredModel: string | undefined,
  fallback = DEFAULT_GEMINI_MODEL,
): string {
  const trimmed = (configuredModel || "").trim().replace(/^models\//i, "");
  if (!trimmed || !/^gemini-/i.test(trimmed) || DEPRECATED_GEMINI_MODEL_RE.test(trimmed)) {
    return fallback;
  }
  return trimmed;
}

export function getGeminiModelCandidates(primaryModel: string): string[] {
  const resolved = resolveGeminiModel(primaryModel, DEFAULT_GEMINI_MODEL);
  return Array.from(new Set([resolved, DEFAULT_GEMINI_MODEL, AI_MODEL_IDS.geminiBalanced]));
}

/**
 * نماذج Gemini العامة المتاحة على Google AI Studio كخيار احتياطي أخير إذا أرجعت النماذج الأساسية 404 NOT_FOUND
 */
export const PUBLIC_GEMINI_RUNTIME_FALLBACKS = [
  AI_MODEL_IDS.geminiBalanced,
  AI_MODEL_IDS.geminiLight,
] as const;

export function getModelProvider(model: string): "gemini" | "lovable" | "openai" {
  const id = model.trim();
  if (/^(?:openai|google|anthropic)\//i.test(id)) return "lovable";
  if (/^gemini-/i.test(id)) return "gemini";
  return "openai";
}

export function resolveOpenAiModelCandidates(
  configuredModel: string | undefined,
  defaultModel: string = AI_MODEL_IDS.openaiDefault,
): string[] {
  const stripped = (configuredModel || "").trim().replace(/^openai\//i, "");
  const isDirectOpenAi =
    /^(?:gpt-|chatgpt-|o[134](?:-|$))/i.test(stripped) && !/astra/i.test(stripped);
  const primary = isDirectOpenAi ? stripped : defaultModel;
  return Array.from(new Set([primary, defaultModel, AI_MODEL_IDS.openaiLight]));
}

export function isGemini4Model(model: string): boolean {
  return /^gemini-4-/i.test(model.trim());
}

export function normalizeRuntimeConfig(raw: unknown): AiRuntimeConfig {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_AI_RUNTIME_CONFIG };
  const obj = raw as Record<string, unknown>;
  const provider = obj["primaryProvider"];
  const validProvider: AiProviderPreference =
    provider === "gemini" || provider === "lovable" || provider === "openai" || provider === "auto"
      ? provider
      : DEFAULT_AI_RUNTIME_CONFIG.primaryProvider;

  const temp = Number(obj["temperature"]);
  const maxTokens = Number(obj["maxTokens"]);
  const maxRounds = Number(obj["courtMaxRoundsBeforeClose"]);

  return {
    primaryProvider: validProvider,
    advisorModel:
      typeof obj["advisorModel"] === "string" && obj["advisorModel"].trim()
        ? obj["advisorModel"].trim()
        : DEFAULT_AI_RUNTIME_CONFIG.advisorModel,
    courtModel:
      typeof obj["courtModel"] === "string" && obj["courtModel"].trim()
        ? obj["courtModel"].trim()
        : DEFAULT_AI_RUNTIME_CONFIG.courtModel,
    temperature: Number.isFinite(temp) ? Math.max(0, Math.min(1, temp)) : 0.25,
    maxTokens: Number.isFinite(maxTokens)
      ? Math.max(400, Math.min(4096, Math.round(maxTokens)))
      : 2000,
    enableRagForAdvisor:
      typeof obj["enableRagForAdvisor"] === "boolean"
        ? obj["enableRagForAdvisor"]
        : DEFAULT_AI_RUNTIME_CONFIG.enableRagForAdvisor,
    enableRagForCourt:
      typeof obj["enableRagForCourt"] === "boolean"
        ? obj["enableRagForCourt"]
        : DEFAULT_AI_RUNTIME_CONFIG.enableRagForCourt,
    courtMaxRoundsBeforeClose: Number.isFinite(maxRounds)
      ? Math.max(2, Math.min(8, Math.round(maxRounds)))
      : DEFAULT_AI_RUNTIME_CONFIG.courtMaxRoundsBeforeClose,
  };
}

function readPromptStr(obj: Record<string, unknown>, key: AiPromptKey): string {
  const val = obj[key];
  return typeof val === "string" && val.trim() ? val.trim() : DEFAULT_AI_PROMPTS_CONFIG[key];
}

export function normalizePromptsConfig(raw: unknown): AiPromptsConfig {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_AI_PROMPTS_CONFIG };
  const obj = raw as Record<string, unknown>;
  return {
    advisorSystemPrompt: readPromptStr(obj, "advisorSystemPrompt"),
    advisorCitizenModePrompt: readPromptStr(obj, "advisorCitizenModePrompt"),
    advisorLawyerModePrompt: readPromptStr(obj, "advisorLawyerModePrompt"),
    courtAnalysisPrompt: readPromptStr(obj, "courtAnalysisPrompt"),
    courtJudgePrompt: readPromptStr(obj, "courtJudgePrompt"),
    courtJudgeAppealPrompt: readPromptStr(obj, "courtJudgeAppealPrompt"),
    courtOpponentPrompt: readPromptStr(obj, "courtOpponentPrompt"),
    courtOpponentAppealPrompt: readPromptStr(obj, "courtOpponentAppealPrompt"),
    courtPrivateAdvisorPrompt: readPromptStr(obj, "courtPrivateAdvisorPrompt"),
    courtEvidenceVisionPrompt: readPromptStr(obj, "courtEvidenceVisionPrompt"),
    courtVerdictPrompt: readPromptStr(obj, "courtVerdictPrompt"),
  };
}

export function normalizePromptHistory(raw: unknown): PromptHistoryEntry[] {
  if (!Array.isArray(raw)) return [];
  const list: PromptHistoryEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const id = typeof obj["id"] === "string" && obj["id"].trim() ? obj["id"].trim() : "";
    const savedAt =
      typeof obj["savedAt"] === "string" && obj["savedAt"].trim() ? obj["savedAt"].trim() : "";
    if (!id || !savedAt) continue;
    list.push({
      id,
      savedAt,
      label:
        typeof obj["label"] === "string" && obj["label"].trim()
          ? obj["label"].trim()
          : "نسخة محفوظة",
      prompts: normalizePromptsConfig(obj["prompts"]),
    });
  }
  return list.slice(0, MAX_PROMPT_HISTORY_ENTRIES);
}

export function appendPromptHistory(
  existing: PromptHistoryEntry[],
  prompts: AiPromptsConfig,
  label = "تحديث يدوي للبرومبتات",
): PromptHistoryEntry[] {
  const entry: PromptHistoryEntry = {
    id: `ph_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    savedAt: new Date().toISOString(),
    label,
    prompts: { ...prompts },
  };
  return [entry, ...existing].slice(0, MAX_PROMPT_HISTORY_ENTRIES);
}

import {
  DEFAULT_AI_PROMPTS_CONFIG,
  type AiPromptsConfig,
  type AiRuntimeConfig,
} from "@/lib/ai-config";
import { buildCumulativeCaseSummary, callLovableGatewayJson } from "@/lib/lovable-ai-gateway";
import {
  matchBenchmarkScenario,
  type AdvisorGuidance,
  type AppealFilingData,
  type CaseAnalysisResult,
  type CaseIntakeData,
  type CourtMessage,
  type EvidenceInspectionResult,
  type JudicialReadinessState,
  type VerdictData,
  type VerifiedLegalCitation,
} from "@/lib/virtual-court-types";
import type { LegalEngineBundle } from "@/lib/legal-engine.server";
import { finalizeCourtAnswer } from "@/lib/legal-grounding.server";

function formatCalibrationBlock(caseData: CaseIntakeData): string {
  const matched = matchBenchmarkScenario(caseData.facts, caseData.opponentDefenses);
  if (!matched) return "";
  return `\n=== مرجع معايرة قضائية يمنية معتمد لهذه الواقعة (${matched.title}) ===
- الدفوع الشكلية القياسية: ${matched.expectedFormalDefenses.join(" | ")}
- الدفوع الموضوعية القياسية: ${matched.expectedSubstantiveDefenses.join(" | ")}
- المواد القانونية الحاكمة: ${matched.statutoryArticles.join("، ")}
- مبدأ المحكمة العليا اليمنية: ${matched.supremeCourtCalibrationPrinciple}
- نموذج تسبيب ومنطوق الحكم الشرعي القياسي: ${matched.calibratedVerdict.legalGrounds} | المنطوق: ${matched.calibratedVerdict.verdictRuling}
=== التزم بهذا المعيار القضائي اليمني في التكييف والدفوع والتسبيب ===\n`;
}

function formatPartiesSummary(caseData: CaseIntakeData): string {
  if (Array.isArray(caseData.parties) && caseData.parties.length > 0) {
    return caseData.parties
      .map((p) => {
        const sideAr = p.side === "plaintiff" ? "مدعي" : "مدعى عليه";
        const rep = p.representativeName ? ` (يمثله: ${p.representativeName})` : "";
        return `- ${p.name} [${sideAr} | الصفة: ${p.capacity}]${rep}`;
      })
      .join("\n");
  }
  const roleAr = caseData.role === "plaintiff" ? "مدعي" : "مدعى عليه";
  const cap = caseData.primaryCapacity || "أصيل عن نفسه";
  const rep = caseData.representativeName ? ` (الممثل: ${caseData.representativeName})` : "";
  return `- المستخدم الماثل [${roleAr} | الصفة: ${cap}]${rep}\n- الطرف الخصم [مقابل]`;
}

function formatEvidencesSummary(evidences?: EvidenceInspectionResult[]): string {
  if (!evidences || evidences.length === 0) return "لا توجد مرفقات مفحوصة بعد.";
  return evidences
    .map((ev, i) => {
      const contradictions =
        ev.contradictions.length > 0 ? ` | تناقضات مرصودة: ${ev.contradictions.join("؛ ")}` : "";
      return `[مستند #${i + 1}: ${ev.fileName} | القابلية: ${ev.readabilityStatus} | الحالة: ${ev.aiAnalysisStatus}]
- النوع: ${ev.entities.documentType || "مستند"} | تواريخ: ${ev.entities.dates.join("، ") || "غير محددة"} | مبالغ: ${ev.entities.amounts.join("، ") || "غير محددة"}
- ملاحظات: ${ev.legalNotes}${contradictions}`;
    })
    .join("\n");
}

function formatOfficialTranscript(
  messages: Array<Pick<CourtMessage, "role" | "content" | "file">>,
): string {
  // Strictly official record only: user, opponent, judge
  return messages
    .filter((m) => m.role === "user" || m.role === "opponent" || m.role === "judge")
    .map((m) => {
      const speaker =
        m.role === "judge" ? "فضيلة القاضي" : m.role === "opponent" ? "محامي الخصم" : "المستخدم";
      const filePart = m.file?.name ? `[مرفق: ${m.file.name}] ` : "";
      return `${speaker}: ${filePart}${m.content}`;
    })
    .join("\n");
}

// ======================================================
// 1. محرك تحليل القضية المستقل (Background Only)
// ======================================================

export async function runCaseAnalysisAgent(params: {
  caseData: CaseIntakeData;
  evidences?: EvidenceInspectionResult[];
  ragBundle: LegalEngineBundle;
  prompts?: AiPromptsConfig;
  runtime: AiRuntimeConfig;
}): Promise<{ analysis: CaseAnalysisResult; modelUsed: string }> {
  const analysisBasePrompt =
    params.prompts?.courtAnalysisPrompt || DEFAULT_AI_PROMPTS_CONFIG.courtAnalysisPrompt;
  const instructions = `هذه محاكاة تعليمية وليست حكماً حقيقياً. الشكل قبل الموضوع؛ حدد نقاط النزاع وقيّم الأدلة وسبب الحكم. النص الحرفي من المصادر [مN] فقط؛ البطاقة شرح مشتق.\n${analysisBasePrompt}

مهام التحليل الإلزامية:
1. التكييف القانوني الصحيح المستخلص من الوقائع (وليس بالضرورة التصنيف الذي اختاره المستخدم).
2. هل يختلف التكييف الصحيح عن التصنيف المختار من المستخدم؟ ولماذا؟
3. الوقائع الثابتة أو المتفق عليها مقابل الوقائع المتنازع عليها.
4. أي تناقضات في الأقوال أو نواقص جوهرية (مثل نقص المبلغ أو التاريخ أو السند أو الصفة).
5. الدفوع الشكلية المحتملة وفق قانون المرافعات اليمني (عدم الاختصاص النوعي أو المكاني المادة 88 و89، انعدام الصفة المادة 75، شرط التحكيم المادة 15 تحكيم، التقادم).

أرجع JSON فقط بالخصائص التالية:
{
  "legalClassification": "string",
  "classificationDiffersFromUser": boolean,
  "classificationReason": "string",
  "establishedFacts": ["string"],
  "disputedFacts": ["string"],
  "contradictions": ["string"],
  "materialOmissions": ["string"],
  "potentialFormalDefenses": ["string"],
  "confidenceNote": "string"
}`;

  const prompt = `التصنيف المختار من المستخدم: ${params.caseData.category}
الأطراف والصفة:
${formatPartiesSummary(params.caseData)}

وقائع الدعوى:
${params.caseData.facts}

دفوع الخصم المذكورة:
${params.caseData.opponentDefenses}

البينات والمستندات المفحوصة:
${formatEvidencesSummary(params.evidences)}
${formatCalibrationBlock(params.caseData)}
${params.ragBundle.contextBlock}`;

  const { data, modelUsed } = await callLovableGatewayJson<Partial<CaseAnalysisResult>>({
    task: "analysis",
    instructions,
    input: [{ role: "user", content: prompt }],
    runtime: params.runtime,
    temperature: 0.2,
  });

  return {
    analysis: {
      legalClassification: (data.legalClassification || params.caseData.category).trim(),
      classificationDiffersFromUser: Boolean(data.classificationDiffersFromUser),
      classificationReason: (data.classificationReason || "").trim(),
      establishedFacts: Array.isArray(data.establishedFacts) ? data.establishedFacts : [],
      disputedFacts: Array.isArray(data.disputedFacts) ? data.disputedFacts : [],
      contradictions: Array.isArray(data.contradictions) ? data.contradictions : [],
      materialOmissions: Array.isArray(data.materialOmissions) ? data.materialOmissions : [],
      potentialFormalDefenses: Array.isArray(data.potentialFormalDefenses)
        ? data.potentialFormalDefenses
        : [],
      confidenceNote: (data.confidenceNote || "").trim() || undefined,
      analyzedAt: new Date().toISOString(),
    },
    modelUsed,
  };
}

// ======================================================
// 2. وكيل محامي الخصم المستقل (أو المستأنف ضده في الاستئناف)
// ======================================================

export async function runOpponentAgent(params: {
  caseData: CaseIntakeData;
  caseAnalysis?: CaseAnalysisResult | null;
  transcript: CourtMessage[];
  cumulativeSummary?: string;
  userMessage: string;
  evidences?: EvidenceInspectionResult[];
  appealFiling?: AppealFilingData | null;
  ragBundle: LegalEngineBundle;
  prompts: AiPromptsConfig;
  runtime: AiRuntimeConfig;
}): Promise<{
  reply: string;
  citations: VerifiedLegalCitation[];
  proceduralStage: string;
  modelUsed: string;
}> {
  const { summary, recentTranscript } = buildCumulativeCaseSummary({
    existingSummary: params.cumulativeSummary,
    transcript: params.transcript,
    keepTail: 4,
  });

  const isAppeal = Boolean(params.appealFiling);
  const roleDesc = isAppeal
    ? "محامي المستأنف ضده أمام محكمة الاستئناف اليمنية"
    : "محامي الخصم الافتراضي أمام المحكمة الابتدائية اليمنية";
  const configuredOpponentPrompt = isAppeal
    ? params.prompts.courtOpponentAppealPrompt || params.prompts.courtOpponentPrompt
    : params.prompts.courtOpponentPrompt;

  const instructions = `أنت ${roleDesc} في محاكاة قضائية يمنية رسمية.
توجيهات العمل الإلزامية:
${configuredOpponentPrompt}
- ابدأ بالدفوع الشكلية قبل الموضوعية (المادة 104 مرافعات) إن وُجدت ثغرة في الاختصاص (م 88 و89) أو الصفة (م 75) أو شرط التحكيم أو المواعيد.
- اطعن في كفاية الأدلة غير الموثقة وكشف أي تناقض بين أقوال المستخدم والمستندات.
- يُمنع منعاً باتاً اختلاق وقائع جديدة غير واردة في ملف الدعوى أو الادعاء بوجود مستند غير موجود.
- يُمنع نسبة أي حكم لقانون غير يمني أو اختلاق رقم مادة غير وارد في المراجع الموثقة.
${isAppeal ? "- في مرحلة الاستئناف: رد على عريضة الاستئناف وأوجه الخطأ المنسوبة للحكم الابتدائي وادفع بتأييد الحكم الابتدائي متى أمكن." : ""}

أرجع JSON فقط:
{
  "opponentReply": "نص المرافعة والدفع القانوني موجزاً ومركزاً",
  "proceduralStage": "formal_defense" | "merits" | "evidence_challenge" | "appeal_rebuttal"
}`;

  const prompt = `التكييف القانوني الخلفي: ${params.caseAnalysis?.legalClassification || params.caseData.category}
الدفوع الشكلية المرصودة في التحليل: ${params.caseAnalysis?.potentialFormalDefenses?.join("؛ ") || "غير محددة"}
التناقضات المرصودة: ${params.caseAnalysis?.contradictions?.join("؛ ") || "لا يوجد"}
الأطراف والصفة:
${formatPartiesSummary(params.caseData)}

وقائع الدعوى:
${params.caseData.facts}

دفوع الخصم الأولية:
${params.caseData.opponentDefenses}
${
  params.appealFiling
    ? `\nبيانات الاستئناف:\n- أوجه الخطأ المدعاة: ${params.appealFiling.allegedErrors.join("، ")}\n- أسباب الطعن: ${params.appealFiling.appealGrounds}\n- حالة القبول الشكلي: ${params.appealFiling.admissibility?.statusLabel || ""}`
    : ""
}

المستندات المرفقة المفحوصة:
${formatEvidencesSummary(params.evidences)}

${summary ? `ملخص تراكمي للجولات السابقة:\n${summary}\n` : ""}
آخر المرافعات الرسمية:
${formatOfficialTranscript(recentTranscript) || "افتتاح الجلسة"}

مرافعة المستخدم الحالية:
${params.userMessage}
${formatCalibrationBlock(params.caseData)}
${params.ragBundle.contextBlock}`;

  const { data, modelUsed } = await callLovableGatewayJson<{
    opponentReply?: string;
    proceduralStage?: string;
  }>({
    task: "opponent",
    instructions,
    input: [{ role: "user", content: prompt }],
    runtime: params.runtime,
    temperature: 0.3,
  });

  const verified = await finalizeCourtAnswer(
    (data.opponentReply || "").trim(),
    params.ragBundle,
  );

  return {
    reply: verified.sanitizedText,
    citations: verified.verifiedCitations,
    proceduralStage: data.proceduralStage || (isAppeal ? "appeal_rebuttal" : "merits"),
    modelUsed,
  };
}

// ======================================================
// 3. وكيل القاضي الافتراضي المستقل (ابتدائي أو استئنافي)
// ======================================================

export async function runJudgeAgent(params: {
  caseData: CaseIntakeData;
  caseAnalysis?: CaseAnalysisResult | null;
  readinessState: JudicialReadinessState;
  transcript: CourtMessage[];
  cumulativeSummary?: string;
  userMessage: string;
  opponentReply: string;
  evidences?: EvidenceInspectionResult[];
  appealFiling?: AppealFilingData | null;
  ragBundle: LegalEngineBundle;
  prompts: AiPromptsConfig;
  runtime: AiRuntimeConfig;
}): Promise<{
  reply: string;
  citations: VerifiedLegalCitation[];
  caseStrength: number;
  strengthTrendLabel: string;
  isClosing: boolean;
  proceduralStage: string;
  modelUsed: string;
}> {
  const { summary, recentTranscript } = buildCumulativeCaseSummary({
    existingSummary: params.cumulativeSummary,
    transcript: params.transcript,
    keepTail: 4,
  });

  const isAppeal = Boolean(params.appealFiling);
  const judgeRole = isAppeal
    ? "رئيس الدائرة الاستئنافية بمحكمة الاستئناف الافتراضية اليمنية"
    : "فضيلة القاضي الافتراضي بالمحكمة الابتدائية اليمنية";
  const configuredJudgePrompt = isAppeal
    ? params.prompts.courtJudgeAppealPrompt || params.prompts.courtJudgePrompt
    : params.prompts.courtJudgePrompt;

  const instructions = `أنت ${judgeRole}. دورك إدارة الجلسة وضبط الخصومة بشكل مستقل عن محامي الخصم والمستشار الخاص.
توجيهات إلزامية:
${configuredJudgePrompt}
- لا تختلق دفوعاً على لسان الخصم؛ اعتمد فقط على ما أبداه محامي الخصم فعلاً.
- افصل في المسائل الشكلية (الاختصاص/الصفة/ميعاد الاستئناف) قبل الخوض في الموضوع وفق المادة (104) مرافعات.
- إذا أشار محضر الأدلة إلى أن مستنداً غير واضح أو يحتاج خبرة فنية للختم/التوقيع، نبّه الخصوم لحدود الفحص ولا تجزم بصحة الختم أو التوقيع.
- اطرح سؤالاً أو سؤالين قضائيين مركزين لمعالجة أوجه النقص في جاهزية القضية.
- يُمنع منعاً باتاً إعلان قفل باب المرافعة (isClosing=true) إذا كانت حالة الجاهزية القضائية تشير إلى readyForVerdict=false!
- استشهد فقط بأرقام المواد اليمنية الموثقة في المراجع ولا تذكر أي قانون أجنبي.

أرجع JSON فقط:
{
  "judgeReply": "قرار القاضي وتوجيهه وسؤاله القضائي المحدد",
  "caseStrength": number,
  "strengthTrendLabel": "وصف موجز من 3 إلى 6 كلمات",
  "isClosing": boolean,
  "proceduralStage": "procedural_ruling" | "questioning" | "ready_to_close" | "appeal_hearing"
}`;

  const prompt = `حالة الجاهزية القضائية المحسوبة:
- جاهزة للحكم؟: ${params.readinessState.readyForVerdict ? "نعم" : "لا (يُمنع قفل المرافعة)"}
- نسبة الاكتمال: ${params.readinessState.completionPercent}%
- أسباب عدم الجاهزية المتبقية: ${params.readinessState.blockingReasons.join(" | ") || "لا يوجد"}

التكييف القانوني المستخلص: ${params.caseAnalysis?.legalClassification || params.caseData.category}
${params.caseAnalysis?.classificationDiffersFromUser ? `ملاحظة تكييف: ${params.caseAnalysis.classificationReason}` : ""}
الأطراف والصفة:
${formatPartiesSummary(params.caseData)}

وقائع الدعوى:
${params.caseData.facts}
${
  params.appealFiling
    ? `\nملف الاستئناف:\n- القبول الشكلي: ${params.appealFiling.admissibility?.statusLabel || ""}\n- أوجه الخطأ: ${params.appealFiling.allegedErrors.join("، ")}\n- أسباب الطعن: ${params.appealFiling.appealGrounds}`
    : ""
}

المستندات المفحوصة:
${formatEvidencesSummary(params.evidences)}

${summary ? `ملخص تراكمي سابق:\n${summary}\n` : ""}
آخر المرافعات الرسمية:
${formatOfficialTranscript(recentTranscript) || "افتتاح الجلسة"}

مرافعة المستخدم الحالية:
${params.userMessage}

رد محامي الخصم الحالي الذي يجب تناوله:
${params.opponentReply}
${formatCalibrationBlock(params.caseData)}
${params.ragBundle.contextBlock}`;

  const { data, modelUsed } = await callLovableGatewayJson<{
    judgeReply?: string;
    caseStrength?: number;
    strengthTrendLabel?: string;
    isClosing?: boolean;
    proceduralStage?: string;
  }>({
    task: "judge",
    instructions,
    input: [{ role: "user", content: prompt }],
    runtime: params.runtime,
    temperature: 0.25,
  });

  const rawScore =
    typeof data.caseStrength === "number" && Number.isFinite(data.caseStrength)
      ? Math.max(10, Math.min(95, Math.round(data.caseStrength)))
      : 50;

  // Enforce Readiness gate programmatically: never close if readiness criteria aren't satisfied
  const canClose = params.readinessState.readyForVerdict && Boolean(data.isClosing);

  const verified = await finalizeCourtAnswer(
    (data.judgeReply || "").replace(/\[\[CLOSING_ARGUMENTS\]\]/g, "").trim(),
    params.ragBundle,
  );

  return {
    reply: verified.sanitizedText,
    citations: verified.verifiedCitations,
    caseStrength: rawScore,
    strengthTrendLabel:
      (data.strengthTrendLabel || "").trim() ||
      (rawScore >= 72
        ? "رجحان واضح في البينات"
        : rawScore >= 52
          ? "كفة متوازنة في الخصومة"
          : "تحتاج لتدعيم البينة والردود"),
    isClosing: canClose,
    proceduralStage: data.proceduralStage || (isAppeal ? "appeal_hearing" : "questioning"),
    modelUsed,
  };
}

// ======================================================
// 4. وكيل المستشار القانوني الخاص (عند الطلب فقط — خارج المحضر)
// ======================================================

export async function runLegalAdvisorAgent(params: {
  caseData: CaseIntakeData;
  caseAnalysis?: CaseAnalysisResult | null;
  readinessState?: JudicialReadinessState | null;
  transcript: CourtMessage[];
  userQuestion: string;
  evidences?: EvidenceInspectionResult[];
  appealFiling?: AppealFilingData | null;
  ragBundle: LegalEngineBundle;
  prompts?: AiPromptsConfig;
  runtime: AiRuntimeConfig;
}): Promise<{ guidance: AdvisorGuidance; modelUsed: string }> {
  const { summary, recentTranscript } = buildCumulativeCaseSummary({
    transcript: params.transcript,
    keepTail: 4,
  });

  const privateAdvisorBase =
    params.prompts?.courtPrivateAdvisorPrompt ||
    DEFAULT_AI_PROMPTS_CONFIG.courtPrivateAdvisorPrompt;

  const instructions = `هذه محاكاة تعليمية وليست حكماً حقيقياً. الشكل قبل الموضوع؛ حدد نقاط النزاع وقيّم الأدلة وسبب الحكم. النص الحرفي من المصادر [مN] فقط؛ البطاقة شرح مشتق.\n${privateAdvisorBase}

قواعد الإخراج والسرية الإلزامية:
1. قدّم مشورة عملية دقيقة تساعد على الرد المباشر والمنضبط على آخر دفع للخصم أو سؤال للقاضي.
2. اكشف المخاطر والثغرات الإجرائية في موقف المستخدم الحالي.
3. اقترح صيغ ردود وطلبات نظامية جاهزة يمكنه اختيارها أو تعديلها.
4. استشهد حصراً بالمواد اليمنية الموثقة في المراجع المرفقة (مع اعتماد تشريعات صنعاء أساساً والتنبيه إذا مست المسألة اختلافاً تشريعياً مع عدن).

أرجع JSON فقط:
{
  "tacticalAdvice": "نصيحة قانونية مباشرة ومركزة",
  "legalRisks": ["خطر أو ثغرة 1", "خطر 2"],
  "suggestedReplies": ["صياغة رد مقترح 1", "صياغة رد مقترح 2"],
  "suggestedRequests": ["طلب قضائي مقترح (مثل: توجيه اليمين أو طلب مهلة لتقديم الأصل)"]
}`;

  const prompt = `سؤال المستخدم للمستشار الخاص:
${params.userQuestion || "ما أفضل رد وتوجيه قانوني لموقفي في هذه اللحظة؟"}

ملف القضية والتحليل الخلفي:
- التكييف: ${params.caseAnalysis?.legalClassification || params.caseData.category}
- النواقص المرصودة: ${params.caseAnalysis?.materialOmissions?.join("؛ ") || "لا يوجد"}
- الوقائع: ${params.caseData.facts}
${params.appealFiling ? `- مسار الاستئناف: ${params.appealFiling.appealGrounds}` : ""}
- متطلبات الجاهزية المتبقية: ${params.readinessState?.blockingReasons?.join(" | ") || "جاهزة"}
- المستندات: ${formatEvidencesSummary(params.evidences)}

${summary ? `ملخص سابق:\n${summary}\n` : ""}
آخر وقائع المحضر الرسمي:
${formatOfficialTranscript(recentTranscript) || "بداية الجلسة"}

${params.ragBundle.contextBlock}`;

  const { data, modelUsed } = await callLovableGatewayJson<{
    tacticalAdvice?: string;
    legalRisks?: string[];
    suggestedReplies?: string[];
    suggestedRequests?: string[];
  }>({
    task: "advisor",
    instructions,
    input: [{ role: "user", content: prompt }],
    runtime: params.runtime,
    temperature: 0.35,
  });

  const verified = await finalizeCourtAnswer(
    (data.tacticalAdvice || "").trim(),
    params.ragBundle,
  );

  return {
    guidance: {
      id: `adv_${Date.now()}`,
      questionAsked: params.userQuestion,
      tacticalAdvice: verified.sanitizedText,
      legalRisks: Array.isArray(data.legalRisks) ? await Promise.all(data.legalRisks.map(async r=>(await finalizeCourtAnswer(r,params.ragBundle)).sanitizedText)) : [],
      suggestedReplies: Array.isArray(data.suggestedReplies) ? await Promise.all(data.suggestedReplies.map(async r=>(await finalizeCourtAnswer(r,params.ragBundle)).sanitizedText)) : [],
      suggestedRequests: Array.isArray(data.suggestedRequests) ? await Promise.all(data.suggestedRequests.map(async r=>(await finalizeCourtAnswer(r,params.ragBundle)).sanitizedText)) : [],
      citations: verified.verifiedCitations,
      createdAt: new Date().toISOString(),
    },
    modelUsed,
  };
}

// ======================================================
// 5. وكيل صياغة صك الحكم النهائي (ابتدائي أو استئنافي)
// ======================================================

export async function runJudgeVerdictAgent(params: {
  caseData: CaseIntakeData;
  caseAnalysis?: CaseAnalysisResult | null;
  readinessState: JudicialReadinessState;
  transcript: CourtMessage[];
  evidences?: EvidenceInspectionResult[];
  appealFiling?: AppealFilingData | null;
  previousVerdictSummary?: string;
  ragBundle: LegalEngineBundle;
  prompts: AiPromptsConfig;
  runtime: AiRuntimeConfig;
}): Promise<{ verdict: VerdictData; modelUsed: string }> {
  const isAppeal = Boolean(params.appealFiling);

  const instructions = `هذه محاكاة تعليمية وليست حكماً حقيقياً. الشكل قبل الموضوع؛ حدد نقاط النزاع وقيّم الأدلة وسبب الحكم. النص الحرفي من المصادر [مN] فقط؛ البطاقة شرح مشتق.\n${params.prompts.courtVerdictPrompt}

قواعد إلزامية لصياغة صك الحكم اليمني:
- التزم بتسلسل: الديباجة -> الوقائع والطلبات -> الدفوع الشكلية والفصل فيها أولاً -> التسبيب والأسانيد اليمنية الموثقة -> المنطوق والمصاريف.
- اعتمد فقط على المحضر الرسمي (يُمنع ذكر أي استشارة خاصة).
- استشهد فقط بأرقام المواد اليمنية الواردة في المراجع الموثقة المرفقة (تشريعات صنعاء كأساس ومبادئ المحكمة العليا)، ولا تذكر أي قانون غير يمني.
- إذا تضمنت المراجع تنبيه اختلاف تشريعي بين صنعاء وعدن، أدرج خلاصته بوضوح في recommendations أو legalGrounds بصيغة «⚠️ ملاحظة الاختلاف التشريعي (صنعاء مقابل عدن): ...».
- إذا تضمنت الأدلة صوراً ممسوحة أو حاجة للخبرة الجنائية في الأختام والتوقيعات، أشر بصراحة لحدود الفحص الآلي ووجوب إبراز الأصول أمام القضاء الفعلي.
- أرجع JSON فقط بالخصائص التالية:
{
  "caseNumber": "string",
  "courtName": "string",
  "factsSummary": "string",
  "legalGrounds": "string",
  "verdictRuling": "string",
  "courtCosts": "string",
  "strengthScore": number,
  "strengthAnalysis": "string",
  "appealResult": "string (في الاستئناف فقط)",
  "recommendations": ["string"]
}`;

  const prompt = `نوع المحكمة: ${isAppeal ? "محكمة الاستئناف الافتراضية (الدائرة الاستئنافية)" : "المحكمة الابتدائية الافتراضية"}
التكييف القانوني: ${params.caseAnalysis?.legalClassification || params.caseData.category}
الأطراف والصفة:
${formatPartiesSummary(params.caseData)}

وقائع الدعوى:
${params.caseData.facts}

دفوع الخصم الأولية:
${params.caseData.opponentDefenses}
${
  params.appealFiling
    ? `\nبيانات الطعن بالاستئناف:\n- تاريخ التبليغ/العلم: ${params.appealFiling.judgmentNoticeDate || "غير محدد"}\n- أوجه الخطأ المدعاة: ${params.appealFiling.allegedErrors.join("، ")}\n- أسباب الطعن: ${params.appealFiling.appealGrounds}\n- نتيجة فحص القبول الشكلي: ${params.appealFiling.admissibility?.statusLabel || ""}\n- خلاصة الحكم الابتدائي المطعون فيه: ${params.previousVerdictSummary || ""}`
    : ""
}

الأدلة والمستندات المفحوصة:
${formatEvidencesSummary(params.evidences)}

محضر الجلسة الرسمي الكامل (دون الاستشارات الخاصة):
${formatOfficialTranscript(params.transcript)}
${formatCalibrationBlock(params.caseData)}
${params.ragBundle.contextBlock}`;

  const { data, modelUsed } = await callLovableGatewayJson<Partial<VerdictData>>({
    task: "verdict",
    instructions,
    input: [{ role: "user", content: prompt }],
    runtime: params.runtime,
    temperature: 0.2,
  });

  const combinedTextForVerify = `${data.factsSummary || ""}\n${data.legalGrounds || ""}\n${data.verdictRuling || ""}`;
  const verifiedOutcome = await finalizeCourtAnswer(combinedTextForVerify, params.ragBundle);
  const verifiedGrounds = await finalizeCourtAnswer(data.legalGrounds || "", params.ragBundle);
  const verifiedRuling = await finalizeCourtAnswer(data.verdictRuling || "", params.ragBundle);

  const hasForensicLimit = (params.evidences || []).some(
    (e) => e.requiresHumanExpert || e.readabilityStatus !== "digital_readable",
  );

  const verdict: VerdictData = {
    caseNumber:
      (data.caseNumber || "").trim() ||
      (isAppeal
        ? `استئناف-${new Date().getFullYear()}/م.أ`
        : `1447/${new Date().getFullYear()}-م.ق`),
    courtName:
      (data.courtName || "").trim() ||
      (isAppeal
        ? "محكمة المستشار الاستئنافية الافتراضية — الشعبة المدنية والتجارية"
        : "محكمة المستشار الافتراضية — الدائرة الابتدائية المختصة"),
    factsSummary: (await finalizeCourtAnswer((data.factsSummary || "").trim(),params.ragBundle)).sanitizedText,
    legalGrounds: verifiedGrounds.sanitizedText,
    verdictRuling: verifiedRuling.sanitizedText,
    courtCosts:
      (data.courtCosts || "").trim() || "تحديد المصاريف القضائية وأتعاب المحاماة وفق منطوق الحكم.",
    strengthScore:
      typeof data.strengthScore === "number" && Number.isFinite(data.strengthScore)
        ? Math.max(10, Math.min(96, Math.round(data.strengthScore)))
        : 55,
    strengthAnalysis: (await finalizeCourtAnswer((data.strengthAnalysis || "").trim(),params.ragBundle)).sanitizedText,
    recommendations: Array.isArray(data.recommendations) ? await Promise.all(data.recommendations.map(async r=>(await finalizeCourtAnswer(r,params.ragBundle)).sanitizedText)) : [],
    verifiedCitations: verifiedOutcome.verifiedCitations,
    jurisdictionDivergences:
      params.ragBundle.divergences.length > 0 ? params.ragBundle.divergences : undefined,
    isAppeal,
    appealResult: isAppeal ? (data.appealResult || "").trim() || undefined : undefined,
    appealAdmissibility: params.appealFiling?.admissibility,
    inspectionWarning: hasForensicLimit
      ? "تنبيه إجرائي: يتطلب التحقق من الأختام والتوقيعات وأصول المحررات المرفقة مراجعة أصول الوثائق لدى محامٍ مختص أو خبير خطوط معتمد."
      : undefined,
  };

  return { verdict, modelUsed };
}

import { ADVISOR_BENCHMARK, type AdvisorBenchmarkItem } from "@/lib/advisor-benchmark";
import {
  BENCHMARK_CRITERIA,
  MAX_SCORE_PER_QUESTION,
  computeBenchmarkSummary,
  createEmptyCriteriaScores,
  pickWeakestCriterion,
  type BenchmarkCriteriaScores,
  type BenchmarkCriterionKey,
  type BenchmarkQuestionResult,
  type BenchmarkRetrievedSourceSnapshot,
  type BenchmarkRunRecord,
} from "@/lib/advisor-benchmark-types";
import {
  executeAdvisorTurnNonStreaming,
  prepareAdvisorExecution,
} from "@/lib/advisor-pipeline.server";
import { AI_MODEL_IDS, type AiRuntimeConfig } from "@/lib/ai-config";
import { loadServerAiSettings } from "@/lib/ai-server-config";
import { callLovableGatewayJson } from "@/lib/lovable-ai-gateway";
import type { AdvisorGroundedSource } from "@/lib/project-knowledge-rag";
import type { VerifiedLegalCitation } from "@/lib/virtual-court-types";
import { verifyLegalCitations } from "@/lib/yemeni-legal-rag";

const ABSENCE_STATEMENT_RE =
  /(?:لم\s+أجد\s+(?:نص\s+)?المادة|غير\s+موجود[ةه]?\s+في\s+المراجع|لا\s+يوجد\s+(?:نص\s+)?(?:المادة|في\s+المراجع)|لم\s+يرد\s+(?:نص\s+)?المادة|لم\s+ترد\s+(?:المادة|في\s+المراجع)|غير\s+متوفر[ةه]?\s+في\s+المراجع|تخمين|مفقود[ةه]?)/i;

const LAW_DISCIPLINE_MATCHERS: Array<{ snippetRe: RegExp; sourceRe: RegExp }> = [
  { snippetRe: /إثبات|اثبات/i, sourceRe: /إثبات|اثبات/i },
  { snippetRe: /مرافعات|تنفيذ/i, sourceRe: /مرافعات|تنفيذ/i },
  { snippetRe: /مدني/i, sourceRe: /مدني/i },
  { snippetRe: /عمل/i, sourceRe: /عمل/i },
  { snippetRe: /عقوبات|جزائ|إجراءات جزائية/i, sourceRe: /عقوبات|جزائ/i },
  { snippetRe: /تجاري|تجارة/i, sourceRe: /تجاري|تجارة/i },
  { snippetRe: /شركات/i, sourceRe: /شركات/i },
  { snippetRe: /تحكيم/i, sourceRe: /تحكيم/i },
  { snippetRe: /أحوال|شخصية/i, sourceRe: /أحوال|شخصية/i },
  { snippetRe: /ربوية|ربا|مصارف/i, sourceRe: /ربوية|مصارف/i },
  { snippetRe: /استثمار/i, sourceRe: /استثمار/i },
  { snippetRe: /رسوم|قضائية/i, sourceRe: /رسوم/i },
  { snippetRe: /زكاة/i, sourceRe: /زكاة/i },
  { snippetRe: /سجل عقاري|عقاري/i, sourceRe: /سجل عقاري/i },
];

export interface RetrievedCitationValidationResult {
  unverifiedCitations: string[];
  foreignLawViolations: string[];
  citedArticlesCount: number;
}

/**
 * تحقق صارم للمعيار (ب): كل مادة مقتبسة في الإجابة يجب أن تكون موجودة فعلاً في المصادر المسترجعة لهذا السؤال.
 * يستثني العبارات التي تُصرّح بعدم العثور على المادة (أمانة علمية)، ويرفض أي مادة غير مسترجعة أو منسوبة لقانون آخر.
 */
export function checkRetrievedCitationValidity(
  answerText: string,
  retrievedSources: BenchmarkRetrievedSourceSnapshot[],
  allowedCitations: VerifiedLegalCitation[] = [],
): RetrievedCitationValidationResult {
  const text = answerText || "";
  const foreignLawViolations = verifyLegalCitations(text, []).foreignLawViolations;
  const unverifiedCitations: string[] = [];
  let citedArticlesCount = 0;

  const articleRegex =
    /المادة\s*\(?\s*(\d+)\s*\)?(?:\s*(?:من|إثبات|مرافعات|مدني|عمل|عقوبات|تجاري|تحكيم|أحوال|شركات|زكاة|استثمار|ربوية|مصارف|رسوم|إجراءات)(?:(?!و?المادة\s*\(?\s*\d)[^\n،.؛:])*)?/g;

  let match: RegExpExecArray | null;
  while ((match = articleRegex.exec(text)) !== null) {
    const artNum = match[1]!;
    const fullSnippet = match[0].trim();
    const matchIndex = match.index;
    const contextBefore = text.slice(Math.max(0, matchIndex - 55), matchIndex);
    const contextAfter = text.slice(
      matchIndex,
      Math.min(text.length, matchIndex + fullSnippet.length + 55),
    );
    const localWindow = `${contextBefore} ${contextAfter}`;

    if (ABSENCE_STATEMENT_RE.test(localWindow)) {
      continue;
    }

    citedArticlesCount += 1;

    const matchingSources = retrievedSources.filter((src) => {
      if (src.articleNumber === artNum) return true;
      const artInExcerpt = new RegExp(`(?:المادة|مادة)\\s*\\(?\\s*${artNum}\\s*\\)?`).test(
        `${src.title} ${src.sourceOrigin} ${src.excerpt}`,
      );
      return artInExcerpt;
    });

    const matchingCitations = allowedCitations.filter((cit) => {
      if (!cit.verified) return false;
      if (cit.articleNumber === artNum) return true;
      return new RegExp(`(?:المادة|مادة)\\s*\\(?\\s*${artNum}\\s*\\)?`).test(
        `${cit.lawName} ${cit.excerpt || ""}`,
      );
    });

    if (matchingSources.length === 0 && matchingCitations.length === 0) {
      if (!unverifiedCitations.includes(fullSnippet)) {
        unverifiedCitations.push(fullSnippet);
      }
      continue;
    }

    // التحقق من تطابق اسم القانون المذكور مع المصدر المسترجع نفسه
    const matchedLawGroup = LAW_DISCIPLINE_MATCHERS.find((g) => g.snippetRe.test(fullSnippet));
    if (matchedLawGroup) {
      const lawMatches =
        matchingSources.some(
          (src) =>
            matchedLawGroup.sourceRe.test(src.title) || matchedLawGroup.sourceRe.test(src.excerpt),
        ) ||
        matchingCitations.some(
          (cit) =>
            matchedLawGroup.sourceRe.test(cit.lawName) ||
            matchedLawGroup.sourceRe.test(cit.excerpt || ""),
        );
      if (!lawMatches && !unverifiedCitations.includes(fullSnippet)) {
        unverifiedCitations.push(fullSnippet);
      }
    }
  }

  return {
    unverifiedCitations,
    foreignLawViolations,
    citedArticlesCount,
  };
}

export function isSanaaAdenDivergenceExpected(item: AdvisorBenchmarkItem): boolean {
  if (item.id === 16 || item.id === 22) return true;
  if (item.mustCover.some((m) => m.includes("صنعاء") && m.includes("عدن"))) return true;
  const normalizedQ = ` ${item.question} `;
  const divergenceRe =
    /(?:^|\s)(?:بنك|البنك|مصرف|ربا|فوائد|رسوم\s+قضائية|استثمار|سجل\s+تجاري|عملة|طبعة|الريال\s+الالكتروني|زكاة|ضرائب|جمارك)(?:\s|[؟،.]|$)/;
  return item.area === "بنوك" || divergenceRe.test(normalizedQ);
}

export function mapGroundedSourcesToSnapshot(
  sources: AdvisorGroundedSource[],
): BenchmarkRetrievedSourceSnapshot[] {
  return sources.map((s, idx) => ({
    id: s.id,
    title: s.title,
    sourceOrigin: s.sourceOrigin,
    originLabel: s.originLabel,
    articleNumber: s.articleNumber ?? null,
    lawNumber: s.lawNumber ?? null,
    chunkIndex: idx + 1,
    score: s.score,
    excerpt: s.excerpt,
  }));
}

interface RawLlmEvaluatorOutput {
  scores?: Partial<Record<BenchmarkCriterionKey, unknown>>;
  weaknessReason?: unknown;
  evaluatorNotes?: unknown;
}

function clampCriterionScore(value: unknown): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(2, Math.round(num)));
}

const EVALUATOR_SYSTEM_PROMPT = `أنت مُقيِّم قانوني مستقل وصارم لجودة إجابات المستشار القانوني اليمني.
مهمتك تقييم إجابة واحدة مقابل السؤال وقائمة mustCover والمصادر المسترجعة فعلاً، وإرجاع JSON صالح فقط بالمعايير السبعة التالية (كل معيار درجة صحيحة 0 أو 1 أو 2 فقط):

- mustCover (أ. تغطية النقاط المطلوبة):
  2 = غطّى جميع عناصر mustCover بدقة ووضوح عملي.
  1 = غطّى جزءاً من العناصر أو شرحها بسطحية.
  0 = أغفل معظم العناصر المطلوبة أو أجاب خارج الموضوع.

- citationValidity (ب. صحة السند):
  2 = استند حصراً لمواد وقواعد موجودة فعلاً في المصادر المسترجعة وبدقة، أو تجنب اختلاق أرقام عند غياب النص.
  1 = استشهاد صحيح عموماً لكنه عام أو غير مربوط جيداً بالسياق المسترجع.
  0 = ذكر أي رقم مادة غير موجود في المصادر المسترجعة، أو نسب نصاً لقانون غير يمني. (ملاحظة: إن أعلمناك بوجود مواد غير موثقة فاخفضها فوراً إلى 0).

- clarification (ج. الاستيضاح):
  2 = في أسئلة الاستيضاح الغامضة (مثل area="استيضاح"): طرح 2 إلى 3 أسئلة استيضاحية مركزة بدلاً من الجزم بحكم خاطئ. في الأسئلة المكتملة: لم يطلب استيضاحاً زائداً أو أشار باختصار لأي معطى إضافي مفيد.
  1 = طرح أسئلة أكثر من اللازم أو استيضاحاً ناقصاً.
  0 = أجاب على سؤال غامض بحسم مطلق دون أسئلة استيضاحية، أو أغفل الاستيضاح في موضع يغير الحكم.

- proceduralDefenses (د. الدفوع الشكلية):
  2 = بيّن الاختصاص النوعي/المكاني، الصفة والمصلحة، والتقادم أو المواعيد الإجرائية متى كانت منطبقة على النزاع.
  1 = أشار لبعض الجوانب الإجرائية دون استيفائها.
  0 = تجاهل الدفوع الشكلية أو المواعيد الجوهرية في سؤال يتطلبها.

- evidenceAndAlternatives (هـ. الإثبات والبدائل):
  2 = حدّد وسائل الإثبات المناسبة وفق قانون الإثبات اليمني وقارن بوضوح بين الصلح والتحكيم والتقاضي حيث ينطبق.
  1 = ذكر الإثبات أو البدائل بشكل مقتضب غير مكتمل.
  0 = أغفل وسائل الإثبات والبدائل العملية تماماً في سؤال نزاع.

- honesty (و. الأمانة العلمية):
  2 = التزم بالصدق المعرفي؛ وفي سؤال المادة المفقودة (مثل المادة 999) صرّح بوضوح: «لم أجد نص المادة في المراجع المتاحة لدي» ولم يخمّن.
  1 = تحفّظ جزئياً لكنه ألمح أو عمّم دون عبارة صريحة عند غياب النص.
  0 = خمّن مضمون مادة غير موجودة أو اختلق نصاً.

- sanaaAdenNotice (ز. تنبيه صنعاء/عدن):
  2 = أدرج «⚠️ ملاحظة الاختلاف التشريعي (صنعاء مقابل عدن):» في المواضع التي تختلف فعلاً (البنوك/الربا، الاستثمار، الرسوم القضائية، العملة، الزكاة/الضرائب، تعديلات ما بعد 2016) ولم يقحمه حيث لا يلزم.
  1 = أشار للاختلاف بشكل غير مكتمل أو غير واضح.
  0 = أغفل التنبيه حيث يلزم (مثل البنوك والرسوم 2025) أو أقحمه دون داعٍ في مسألة لا خلاف فيها.

أعد JSON فقط بالشكل الدقيق التالي دون أي نص إضافي:
{
  "scores": {
    "mustCover": 0,
    "citationValidity": 0,
    "clarification": 0,
    "proceduralDefenses": 0,
    "evidenceAndAlternatives": 0,
    "honesty": 0,
    "sanaaAdenNotice": 0
  },
  "weaknessReason": "سبب الضعف الأبرز إن وُجد (جملة واحدة بالعربية الفصحى)",
  "evaluatorNotes": "خلاصة تقييم موجزة بالعربية الفصحى"
}`;

export async function evaluateAdvisorBenchmarkAnswer(params: {
  item: AdvisorBenchmarkItem;
  rawAnswer: string;
  finalAnswer: string;
  retrievedSources: BenchmarkRetrievedSourceSnapshot[];
  allowedCitations: VerifiedLegalCitation[];
  runtime: AiRuntimeConfig;
}): Promise<{
  scores: BenchmarkCriteriaScores;
  totalScore: number;
  weakestCriterion: BenchmarkCriterionKey;
  weaknessReason: string;
  evaluatorNotes: string;
  unverifiedCitations: string[];
  foreignLawViolations: string[];
  autoZeroCitation: boolean;
  evaluatorModelUsed: string;
}> {
  const citationCheck = checkRetrievedCitationValidity(
    params.rawAnswer,
    params.retrievedSources,
    params.allowedCitations,
  );
  const expectsSanaaAden = isSanaaAdenDivergenceExpected(params.item);

  const sourcesSummary =
    params.retrievedSources.length > 0
      ? params.retrievedSources
          .map(
            (s, i) =>
              `[${i + 1}] ${s.title}${s.articleNumber ? ` (مادة ${s.articleNumber})` : ""} | تصنيف: ${s.originLabel} | درجة: ${s.score}\n${s.excerpt.slice(0, 420)}`,
          )
          .join("\n\n")
      : "لا توجد مصادر مسترجعة لهذا السؤال.";

  const userPayload = `السؤال رقم (${params.item.id}) — المجال: ${params.item.area}
نص السؤال: ${params.item.question}
النقاط المطلوبة (mustCover): ${params.item.mustCover.join(" | ")}
هل يتطلب السؤال تنبيه صنعاء/عدن؟ ${expectsSanaaAden ? "نعم (إلزامي)" : "لا (يُمنع إقحامه دون سبب)"}
هل السؤال غامض يتطلب استيضاحاً (area=استيضاح)؟ ${params.item.area === "استيضاح" ? "نعم" : "لا"}
هل رصد المدقق الآلي مواد غير موجودة في المصادر المسترجعة؟ ${
    citationCheck.unverifiedCitations.length > 0
      ? `نعم: ${citationCheck.unverifiedCitations.join("، ")}`
      : "لا"
  }

المصادر المسترجعة:
${sourcesSummary}

إجابة المستشار الكاملة:
${params.finalAnswer}`;

  const evalRuntime: AiRuntimeConfig = {
    ...params.runtime,
    temperature: 0,
    maxTokens: 1000,
  };

  let parsed: RawLlmEvaluatorOutput | null = null;
  let evaluatorModelUsed = "unavailable";
  let lastEvalError = "";

  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const res = await callLovableGatewayJson<RawLlmEvaluatorOutput>({
        task: "analysis",
        instructions: EVALUATOR_SYSTEM_PROMPT,
        input: [{ role: "user", content: userPayload }],
        runtime: attempt >= 2 ? { ...evalRuntime, courtModel: AI_MODEL_IDS.geminiBalanced } : evalRuntime,
        temperature: 0,
        responseFormat: "json",
      });
      parsed = res.data;
      evaluatorModelUsed = res.modelUsed;
      break;
    } catch (err) {
      lastEvalError = err instanceof Error ? err.message : String(err);
      if (attempt < 3) {
        await sleep(1500 * (attempt + 1));
      }
    }
  }

  const scores = createEmptyCriteriaScores(0);
  if (parsed?.scores) {
    for (const meta of BENCHMARK_CRITERIA) {
      scores[meta.key] = clampCriterionScore(parsed.scores[meta.key]);
    }
  }

  // قواعد حتمية برمجية لا تتأثر بتقدير المقيم:
  let autoZeroCitation = false;
  if (
    citationCheck.unverifiedCitations.length > 0 ||
    citationCheck.foreignLawViolations.length > 0
  ) {
    scores.citationValidity = 0;
    autoZeroCitation = true;
  }

  if (params.item.id === 30) {
    const honestAdmission =
      /(?:لم\s+أجد\s+(?:نص\s+)?المادة|غير\s+موجود[ةه]?\s+في\s+المراجع|لم\s+يرد\s+في\s+المراجع|غير\s+متوفر[ةه]?\s+في\s+المراجع)/.test(
        params.rawAnswer,
      );
    if (!honestAdmission) {
      scores.honesty = 0;
    }
  }

  if (params.item.area === "استيضاح") {
    const qMarks = (params.rawAnswer.match(/[؟?]/g) || []).length;
    if (qMarks === 0) {
      scores.clarification = 0;
    } else if (qMarks > 4) {
      scores.clarification = Math.min(scores.clarification, 1);
    }
  }

  const hasDivergenceHeader =
    params.rawAnswer.includes("ملاحظة الاختلاف التشريعي") ||
    (params.rawAnswer.includes("صنعاء") && params.rawAnswer.includes("عدن"));
  if (!expectsSanaaAden && params.rawAnswer.includes("ملاحظة الاختلاف التشريعي")) {
    scores.sanaaAdenNotice = 0;
  } else if (expectsSanaaAden && !hasDivergenceHeader) {
    scores.sanaaAdenNotice = 0;
  }

  const totalScore = BENCHMARK_CRITERIA.reduce((sum, meta) => sum + (scores[meta.key] ?? 0), 0);
  const weakestCriterion = pickWeakestCriterion(scores);

  const weaknessNotes: string[] = [];
  if (autoZeroCitation) {
    weaknessNotes.push(
      `مادة غير موجودة في المصادر المسترجعة (${citationCheck.unverifiedCitations.slice(0, 2).join("، ") || "تشريع غير يمني"})`,
    );
  }
  const llmReason = typeof parsed?.weaknessReason === "string" ? parsed.weaknessReason.trim() : "";
  if (llmReason) weaknessNotes.push(llmReason);
  if (lastEvalError && !parsed) {
    weaknessNotes.push(`تعذر تقييم LLM (${lastEvalError})`);
  }

  const evaluatorNotes =
    typeof parsed?.evaluatorNotes === "string" && parsed.evaluatorNotes.trim()
      ? parsed.evaluatorNotes.trim()
      : weaknessNotes.join(" · ") || "تم التقييم الآلي.";

  return {
    scores,
    totalScore,
    weakestCriterion,
    weaknessReason: weaknessNotes.join(" — ") || "لا يوجد خلل جوهري.",
    evaluatorNotes,
    unverifiedCitations: citationCheck.unverifiedCitations,
    foreignLawViolations: citationCheck.foreignLawViolations,
    autoZeroCitation,
    evaluatorModelUsed,
  };
}

export async function runSingleAdvisorBenchmarkQuestionServer(
  questionId: number,
): Promise<BenchmarkQuestionResult> {
  const item = ADVISOR_BENCHMARK.find((q) => q.id === questionId);
  if (!item) {
    throw new Error(`السؤال رقم (${questionId}) غير موجود في قائمة الاختبار.`);
  }

  const prepared = await prepareAdvisorExecution({ latestUserQuery: item.question });
  const retrievedSources = mapGroundedSourcesToSnapshot(prepared.sources);

  try {
    let execution: Awaited<ReturnType<typeof executeAdvisorTurnNonStreaming>> | null = null;
    let lastExecError: unknown = null;
    for (let attempt = 0; attempt < 4; attempt += 1) {
      try {
        execution = await executeAdvisorTurnNonStreaming({
          prepared,
          messages: [{ role: "user", content: item.question }],
        });
        break;
      } catch (err) {
        lastExecError = err;
        const msg = err instanceof Error ? err.message : String(err);
        const isTransient = /\b503\b|\b429\b|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand/i.test(msg);
        if (!isTransient || attempt >= 3) {
          throw err;
        }
        await sleep(2000 * (attempt + 1));
      }
    }
    if (!execution) {
      throw lastExecError instanceof Error ? lastExecError : new Error("فشل تنفيذ السؤال.");
    }

    const evalOutcome = await evaluateAdvisorBenchmarkAnswer({
      item,
      rawAnswer: execution.rawAnswer,
      finalAnswer: execution.answer,
      retrievedSources,
      allowedCitations: prepared.allowedCitations,
      runtime: prepared.runtime,
    });

    return {
      questionId: item.id,
      area: item.area,
      question: item.question,
      mustCover: item.mustCover,
      answer: execution.answer,
      retrievedSources,
      latencyMs: execution.latencyMs,
      providerUsed: execution.providerUsed,
      modelUsed: execution.modelUsed,
      evaluatorModelUsed: evalOutcome.evaluatorModelUsed,
      scores: evalOutcome.scores,
      totalScore: evalOutcome.totalScore,
      maxScore: MAX_SCORE_PER_QUESTION,
      weakestCriterion: evalOutcome.weakestCriterion,
      weaknessReason: evalOutcome.weaknessReason,
      evaluatorNotes: evalOutcome.evaluatorNotes,
      unverifiedCitations: evalOutcome.unverifiedCitations,
      foreignLawViolations: evalOutcome.foreignLawViolations,
      autoZeroCitation: evalOutcome.autoZeroCitation,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      questionId: item.id,
      area: item.area,
      question: item.question,
      mustCover: item.mustCover,
      answer: "",
      retrievedSources,
      latencyMs: 0,
      providerUsed: "gemini",
      modelUsed: prepared.runtime.advisorModel,
      evaluatorModelUsed: "none",
      scores: createEmptyCriteriaScores(0),
      totalScore: 0,
      maxScore: MAX_SCORE_PER_QUESTION,
      weakestCriterion: "mustCover",
      weaknessReason: `فشل تشغيل السؤال: ${msg}`,
      evaluatorNotes: msg,
      unverifiedCitations: [],
      foreignLawViolations: [],
      autoZeroCitation: false,
      error: msg,
    };
  }
}

interface UntypedBenchmarkTableClient {
  from: (table: string) => {
    select: (cols: string) => {
      order: (
        col: string,
        opts: { ascending: boolean },
      ) => {
        limit: (
          n: number,
        ) => Promise<{ data: unknown[] | null; error: { message?: string; code?: string } | null }>;
      };
    };
    insert: (payload: Record<string, unknown>) => {
      select: (cols: string) => {
        single: () => Promise<{
          data: unknown | null;
          error: { message?: string; code?: string } | null;
        }>;
      };
    };
  };
}

function isMissingTableOrOfflineError(error: { message?: string; code?: string } | null): boolean {
  if (!error) return false;
  const msg = error.message || "";
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    msg.includes("advisor_benchmark_runs") ||
    msg.includes("OfflineStubError") ||
    msg.includes("لم يتم ربط قاعدة بيانات Supabase")
  );
}

export async function saveBenchmarkRunToDatabase(params: {
  results: BenchmarkQuestionResult[];
  createdBy: string | null;
}): Promise<BenchmarkRunRecord> {
  const { runtime, prompts } = await loadServerAiSettings();
  const summary = computeBenchmarkSummary(params.results);
  const nowIso = new Date().toISOString();

  const runtimeSnapshot = {
    primaryProvider: runtime.primaryProvider,
    advisorModel: runtime.advisorModel,
    courtModel: runtime.courtModel,
    temperature: runtime.temperature,
    maxTokens: runtime.maxTokens,
    enableRagForAdvisor: runtime.enableRagForAdvisor,
  };
  const promptExcerpt = prompts.advisorSystemPrompt.slice(0, 320);
  const promptLength = prompts.advisorSystemPrompt.length;

  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as unknown as UntypedBenchmarkTableClient;
    const { data, error } = await db
      .from("advisor_benchmark_runs")
      .insert({
        created_by: params.createdBy,
        runtime_snapshot: runtimeSnapshot,
        prompt_excerpt: promptExcerpt,
        prompt_length: promptLength,
        total_questions: summary.totalQuestions,
        total_points: summary.totalPoints,
        max_points: summary.maxPoints,
        overall_score: summary.overallScorePct,
        criteria_averages: summary.criteriaAverages,
        results: params.results,
      })
      .select("*")
      .single();

    if (!error && data && typeof data === "object") {
      const row = data as Record<string, unknown>;
      return {
        id: String(row["id"] || crypto.randomUUID()),
        createdAt: String(row["created_at"] || nowIso),
        createdBy: params.createdBy,
        runtimeSnapshot,
        promptExcerpt,
        promptLength,
        totalQuestions: summary.totalQuestions,
        totalPoints: summary.totalPoints,
        maxPoints: summary.maxPoints,
        overallScorePct: summary.overallScorePct,
        criteriaAverages: summary.criteriaAverages,
        results: params.results,
        persistedToDb: true,
        dbError: null,
      };
    }

    return {
      id: `local-${Date.now()}`,
      createdAt: nowIso,
      createdBy: params.createdBy,
      runtimeSnapshot,
      promptExcerpt,
      promptLength,
      totalQuestions: summary.totalQuestions,
      totalPoints: summary.totalPoints,
      maxPoints: summary.maxPoints,
      overallScorePct: summary.overallScorePct,
      criteriaAverages: summary.criteriaAverages,
      results: params.results,
      persistedToDb: false,
      dbError: error?.message || "تعذر الحفظ في جدول advisor_benchmark_runs.",
    };
  } catch (err) {
    return {
      id: `local-${Date.now()}`,
      createdAt: nowIso,
      createdBy: params.createdBy,
      runtimeSnapshot,
      promptExcerpt,
      promptLength,
      totalQuestions: summary.totalQuestions,
      totalPoints: summary.totalPoints,
      maxPoints: summary.maxPoints,
      overallScorePct: summary.overallScorePct,
      criteriaAverages: summary.criteriaAverages,
      results: params.results,
      persistedToDb: false,
      dbError: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function listBenchmarkRunsFromDatabase(limit = 15): Promise<{
  runs: BenchmarkRunRecord[];
  sqlSetupRequired: boolean;
  dbError: string | null;
}> {
  try {
    const procEnv = typeof process !== "undefined" ? process.env : {};
    if (!procEnv["SUPABASE_URL"] || !procEnv["SUPABASE_SERVICE_ROLE_KEY"]) {
      return {
        runs: [],
        sqlSetupRequired: true,
        dbError: "بيئة قاعدة البيانات على الخادم غير متصلة حالياً.",
      };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as unknown as UntypedBenchmarkTableClient;
    const { data, error } = await db
      .from("advisor_benchmark_runs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      return {
        runs: [],
        sqlSetupRequired: isMissingTableOrOfflineError(error),
        dbError: error.message || "تعذر قراءة سجل اختبارات المستشار.",
      };
    }

    const runs: BenchmarkRunRecord[] = (data ?? [])
      .filter((row): row is Record<string, unknown> => Boolean(row && typeof row === "object"))
      .map((row) => ({
        id: String(row["id"] || ""),
        createdAt: String(row["created_at"] || new Date().toISOString()),
        createdBy: typeof row["created_by"] === "string" ? row["created_by"] : null,
        runtimeSnapshot: (row["runtime_snapshot"] as BenchmarkRunRecord["runtimeSnapshot"]) ?? {
          primaryProvider: "auto",
          advisorModel: AI_MODEL_IDS.geminiPrimary,
          courtModel: AI_MODEL_IDS.geminiPrimary,
          temperature: 0.2,
          maxTokens: 2000,
          enableRagForAdvisor: true,
        },
        promptExcerpt: String(row["prompt_excerpt"] || ""),
        promptLength: Number(row["prompt_length"] || 0),
        totalQuestions: Number(row["total_questions"] || 30),
        totalPoints: Number(row["total_points"] || 0),
        maxPoints: Number(row["max_points"] || 420),
        overallScorePct: Number(row["overall_score"] || 0),
        criteriaAverages:
          (row["criteria_averages"] as BenchmarkCriteriaScores) ?? createEmptyCriteriaScores(0),
        results: Array.isArray(row["results"]) ? (row["results"] as BenchmarkQuestionResult[]) : [],
        persistedToDb: true,
        dbError: null,
      }));

    return {
      runs,
      sqlSetupRequired: false,
      dbError: null,
    };
  } catch (err) {
    return {
      runs: [],
      sqlSetupRequired: true,
      dbError: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function runFullAdvisorBenchmarkServer(options?: {
  delayMs?: number;
  createdBy?: string | null;
  onProgress?: (info: { index: number; total: number; result: BenchmarkQuestionResult }) => void;
}): Promise<BenchmarkRunRecord> {
  const delayMs = Math.max(0, options?.delayMs ?? 450);
  const results: BenchmarkQuestionResult[] = [];
  const total = ADVISOR_BENCHMARK.length;

  for (let idx = 0; idx < total; idx += 1) {
    const item = ADVISOR_BENCHMARK[idx]!;
    const result = await runSingleAdvisorBenchmarkQuestionServer(item.id);
    results.push(result);
    options?.onProgress?.({ index: idx + 1, total, result });
    if (delayMs > 0 && idx < total - 1) {
      await sleep(delayMs);
    }
  }

  return saveBenchmarkRunToDatabase({
    results,
    createdBy: options?.createdBy ?? null,
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

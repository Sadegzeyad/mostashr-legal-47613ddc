import { getRequestUserId } from "@/lib/request-user.server";
import { createFileRoute } from "@tanstack/react-router";
import { loadServerAiSettings, loadServerRagContext } from "@/lib/ai-server-config";
import {
  AiGatewayError,
  buildCumulativeCaseSummary,
  checkSlidingRateLimit,
  getClientRateLimitKey,
  getIdempotentResult,
  setIdempotentResult,
} from "@/lib/lovable-ai-gateway";
import {
  runCaseAnalysisAgent,
  runJudgeAgent,
  runLegalAdvisorAgent,
  runOpponentAgent,
} from "@/lib/virtual-court-agents";
import {
  evaluateAppealAdmissibility,
  evaluateJudicialReadiness,
} from "@/lib/virtual-court-readiness";
import type {
  AppealFilingData,
  CaseAnalysisResult,
  CaseIntakeData,
  CourtMessage,
  EvidenceInspectionResult,
} from "@/lib/virtual-court-types";
import { retrieveVerifiedYemeniStatutes } from "@/lib/yemeni-legal-rag";

type ChatAction =
  "analyze_case" | "court_turn" | "advisor_consult" | "appeal_admissibility" | "appeal_turn";

interface CourtChatRequestBody {
  action?: ChatAction;
  idempotencyKey?: string;
  caseData?: CaseIntakeData;
  role?: "plaintiff" | "defendant";
  category?: string;
  facts?: string;
  opponentDefenses?: string;
  evidenceTypes?: CaseIntakeData["evidenceTypes"];
  parties?: CaseIntakeData["parties"];
  primaryCapacity?: CaseIntakeData["primaryCapacity"];
  representativeName?: string;
  messages?: CourtMessage[];
  userMessage?: string;
  advisorQuestion?: string;
  cumulativeSummary?: string;
  caseAnalysis?: CaseAnalysisResult | null;
  evidences?: EvidenceInspectionResult[];
  appealFiling?: AppealFilingData | null;
  hasFirstInstanceVerdict?: boolean;
  forceAnalyze?: boolean;
}

function normalizeCaseData(body: CourtChatRequestBody): CaseIntakeData {
  if (body.caseData) return body.caseData;
  return {
    role: body.role || "plaintiff",
    category: body.category || "قضايا مدنية عامة",
    facts: body.facts || "",
    opponentDefenses: body.opponentDefenses || "",
    evidenceTypes: body.evidenceTypes || [],
    parties: body.parties,
    primaryCapacity: body.primaryCapacity,
    representativeName: body.representativeName,
  };
}

export const Route = createFileRoute("/api/virtual-court-chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const userId = await getRequestUserId(request);
          if (!userId) {
            return new Response(
              JSON.stringify({
                ok: false,
                error: "يرجى تسجيل الدخول لاستخدام المحكمة الافتراضية.",
                code: "unauthorized",
              }),
              { status: 401, headers: { "Content-Type": "application/json" } },
            );
          }
          const ipKey = getClientRateLimitKey(request);
          const userRate = checkSlidingRateLimit(`chat:user:${userId}`, 28, 60_000);
          const ipRate = checkSlidingRateLimit(`chat:ip:${ipKey}`, 28, 60_000);
          if (!userRate.allowed || !ipRate.allowed) {
            const retryAfterSec = Math.max(userRate.retryAfterSec, ipRate.retryAfterSec);
            return new Response(
              JSON.stringify({
                ok: false,
                error: `تم تجاوز الحد المؤقت لطلبات الجلسة. يرجى الانتظار ${retryAfterSec} ثانية.`,
                code: "rate_limited",
                retryable: true,
              }),
              {
                status: 429,
                headers: {
                  "Content-Type": "application/json",
                  "Retry-After": String(retryAfterSec),
                },
              },
            );
          }

          const body = (await request.json()) as CourtChatRequestBody;
          const action: ChatAction = body.action || "court_turn";

          const scopedIdempotencyKey = body.idempotencyKey
            ? `${userId}:${body.idempotencyKey}`
            : undefined;
          const cached = getIdempotentResult<Record<string, unknown>>(scopedIdempotencyKey);
          if (cached) {
            return new Response(JSON.stringify(cached), {
              headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
            });
          }

          const caseData = normalizeCaseData(body);
          const transcript = Array.isArray(body.messages) ? body.messages : [];
          const evidences = Array.isArray(body.evidences) ? body.evidences : [];
          const userMessage = (body.userMessage || body.advisorQuestion || "").trim();

          // Appeal admissibility pre-check (deterministic — zero AI tokens)
          if (action === "appeal_admissibility") {
            const appealFiling: AppealFilingData = body.appealFiling || {
              allegedErrors: [],
              appealGrounds: "",
            };
            const admissibility = evaluateAppealAdmissibility({
              appealFiling,
              hasFirstInstanceVerdict: body.hasFirstInstanceVerdict ?? true,
            });
            const enrichedFiling: AppealFilingData = {
              ...appealFiling,
              admissibility,
            };
            const readinessState = evaluateJudicialReadiness({
              caseData,
              caseAnalysis: body.caseAnalysis,
              transcript,
              evidences,
              appealFiling: enrichedFiling,
            });
            return new Response(
              JSON.stringify({
                ok: true,
                admissibility,
                appealFiling: enrichedFiling,
                readinessState,
              }),
              {
                status: admissibility.admissible ? 200 : 422,
                headers: { "Content-Type": "application/json" },
              },
            );
          }

          const ragQuery = `${caseData.category} ${caseData.facts} ${userMessage} ${body.appealFiling?.appealGrounds || ""}`;
          const [{ runtime, prompts }, serverRag] = await Promise.all([
            loadServerAiSettings(),
            loadServerRagContext(ragQuery, true, 5, caseData.category),
          ]);

          const ragBundle = retrieveVerifiedYemeniStatutes({
            query: ragQuery,
            category: caseData.category,
            dbMatches: runtime.enableRagForCourt ? serverRag.matches : [],
            topK: 5,
          });

          // Action: Background Case Analysis only
          if (action === "analyze_case") {
            const { analysis, modelUsed } = await runCaseAnalysisAgent({
              caseData,
              evidences,
              ragBundle,
              prompts,
              runtime,
            });
            const readinessState = evaluateJudicialReadiness({
              caseData,
              caseAnalysis: analysis,
              transcript,
              evidences,
              appealFiling: body.appealFiling,
            });
            const payload = {
              ok: true,
              caseAnalysis: analysis,
              readinessState,
              modelUsed,
              ragMatchesCount: ragBundle.ragMatchesCount,
              jurisdictionDivergences: ragBundle.divergences,
            };
            setIdempotentResult(scopedIdempotencyKey, payload);
            return new Response(JSON.stringify(payload), {
              headers: { "Content-Type": "application/json" },
            });
          }

          // Action: Private Legal Advisor on-demand (NOT included in record)
          if (action === "advisor_consult") {
            const readinessState = evaluateJudicialReadiness({
              caseData,
              caseAnalysis: body.caseAnalysis,
              transcript,
              evidences,
              appealFiling: body.appealFiling,
            });
            const { guidance, modelUsed } = await runLegalAdvisorAgent({
              caseData,
              caseAnalysis: body.caseAnalysis,
              readinessState,
              transcript,
              userQuestion: userMessage,
              evidences,
              appealFiling: body.appealFiling,
              ragBundle,
              prompts,
              runtime,
            });
            const payload = {
              ok: true,
              guidance,
              modelUsed,
              includedInRecord: false,
            };
            setIdempotentResult(scopedIdempotencyKey, payload);
            return new Response(JSON.stringify(payload), {
              headers: { "Content-Type": "application/json" },
            });
          }

          // Action: Appeal Turn (enforces admissibility before hearing)
          let activeAppealFiling = body.appealFiling || null;
          if (action === "appeal_turn") {
            if (!activeAppealFiling) {
              return new Response(
                JSON.stringify({
                  ok: false,
                  error: "بيانات عريضة الاستئناف مفقودة؛ لا يمكن فتح جلسة استئنافية.",
                  retryable: false,
                }),
                { status: 422, headers: { "Content-Type": "application/json" } },
              );
            }
            const admissibility = evaluateAppealAdmissibility({
              appealFiling: activeAppealFiling,
              hasFirstInstanceVerdict: body.hasFirstInstanceVerdict ?? true,
            });
            activeAppealFiling = { ...activeAppealFiling, admissibility };
            if (!admissibility.admissible) {
              return new Response(
                JSON.stringify({
                  ok: false,
                  error: "الاستئناف غير مستوفٍ لشروط القبول الشكلي.",
                  admissibility,
                  reasons: admissibility.reasons,
                  retryable: false,
                }),
                { status: 422, headers: { "Content-Type": "application/json" } },
              );
            }
          }

          // Action: court_turn or appeal_turn — Execute independent agents cleanly & economically
          const shouldAnalyze = Boolean(body.forceAnalyze) || !body.caseAnalysis;

          let caseAnalysis: CaseAnalysisResult | null = body.caseAnalysis || null;
          let opponentResult: Awaited<ReturnType<typeof runOpponentAgent>>;

          if (shouldAnalyze) {
            // Parallelize background Case Analysis + Opponent opening/turn cleanly to save latency
            const [analysisOut, oppOut] = await Promise.all([
              runCaseAnalysisAgent({ caseData, evidences, ragBundle, prompts, runtime }),
              runOpponentAgent({
                caseData,
                caseAnalysis: null,
                transcript,
                cumulativeSummary: body.cumulativeSummary,
                userMessage: userMessage || "افتتاح الجلسة القضائية.",
                evidences,
                appealFiling: activeAppealFiling,
                ragBundle,
                prompts,
                runtime,
              }),
            ]);
            caseAnalysis = analysisOut.analysis;
            opponentResult = oppOut;
          } else {
            opponentResult = await runOpponentAgent({
              caseData,
              caseAnalysis,
              transcript,
              cumulativeSummary: body.cumulativeSummary,
              userMessage: userMessage || "متابعة المرافعة.",
              evidences,
              appealFiling: activeAppealFiling,
              ragBundle,
              prompts,
              runtime,
            });
          }

          // Compute projected readiness after user + opponent statements in this turn
          const projectedTranscript: CourtMessage[] = [
            ...transcript,
            ...(userMessage
              ? [
                  {
                    id: "proj-user",
                    role: "user" as const,
                    content: userMessage,
                    timestamp: "",
                  },
                ]
              : []),
            {
              id: "proj-opp",
              role: "opponent" as const,
              content: opponentResult.reply,
              timestamp: "",
            },
          ];

          const readinessBeforeJudge = evaluateJudicialReadiness({
            caseData,
            caseAnalysis,
            transcript: projectedTranscript,
            evidences,
            appealFiling: activeAppealFiling,
          });

          const judgeResult = await runJudgeAgent({
            caseData,
            caseAnalysis,
            readinessState: readinessBeforeJudge,
            transcript,
            cumulativeSummary: body.cumulativeSummary,
            userMessage: userMessage || "افتتاح الجلسة القضائية.",
            opponentReply: opponentResult.reply,
            evidences,
            appealFiling: activeAppealFiling,
            ragBundle,
            prompts,
            runtime,
          });

          const finalProjectedTranscript: CourtMessage[] = [
            ...projectedTranscript,
            {
              id: "proj-judge",
              role: "judge",
              content: judgeResult.reply,
              timestamp: "",
            },
          ];

          const finalReadiness = evaluateJudicialReadiness({
            caseData,
            caseAnalysis,
            transcript: finalProjectedTranscript,
            evidences,
            appealFiling: activeAppealFiling,
          });

          const summaryUpdate = buildCumulativeCaseSummary({
            existingSummary: body.cumulativeSummary,
            transcript: finalProjectedTranscript,
            keepTail: 4,
          });

          const payload = {
            ok: true,
            opponentReply: opponentResult.reply,
            opponentCitations: opponentResult.citations,
            opponentProceduralStage: opponentResult.proceduralStage,
            judgeReply: judgeResult.reply,
            reply: judgeResult.reply,
            judgeCitations: judgeResult.citations,
            judgeProceduralStage: judgeResult.proceduralStage,
            caseStrength: judgeResult.caseStrength,
            strengthTrendLabel: judgeResult.strengthTrendLabel,
            isClosing: finalReadiness.readyForVerdict && judgeResult.isClosing,
            caseAnalysis,
            readinessState: finalReadiness,
            appealFiling: activeAppealFiling,
            cumulativeSummary: summaryUpdate.summary,
            ragMatchesCount: ragBundle.ragMatchesCount,
            jurisdictionDivergences: ragBundle.divergences,
            modelUsed: `${opponentResult.modelUsed} | ${judgeResult.modelUsed}`,
          };

          setIdempotentResult(scopedIdempotencyKey, payload);
          return new Response(JSON.stringify(payload), {
            headers: { "Content-Type": "application/json" },
          });
        } catch (err) {
          if (err instanceof AiGatewayError) {
            return new Response(
              JSON.stringify({
                ok: false,
                error: err.message,
                code: err.code,
                retryable: err.retryable,
              }),
              { status: err.status, headers: { "Content-Type": "application/json" } },
            );
          }

          return new Response(
            JSON.stringify({
              ok: false,
              error:
                err instanceof Error ? err.message : "خطأ غير متوقع في معالجة الجلسة القضائية.",
              retryable: true,
            }),
            { status: 500, headers: { "Content-Type": "application/json" } },
          );
        }
      },
    },
  },
});

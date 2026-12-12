import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { loadServerAiSettings, loadServerRagContext } from "@/lib/ai-server-config";
import {
  AiGatewayError,
  checkSlidingRateLimit,
  getClientRateLimitKey,
  getIdempotentResult,
  setIdempotentResult,
} from "@/lib/lovable-ai-gateway";
import { runJudgeVerdictAgent } from "@/lib/virtual-court-agents";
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

interface VerdictRequestBody {
  idempotencyKey?: string;
  caseId?: string | null;
  caseData?: CaseIntakeData;
  role?: "plaintiff" | "defendant";
  category?: string;
  facts?: string;
  opponentDefenses?: string;
  evidenceTypes?: CaseIntakeData["evidenceTypes"];
  parties?: CaseIntakeData["parties"];
  primaryCapacity?: CaseIntakeData["primaryCapacity"];
  representativeName?: string;
  isAppeal?: boolean;
  appealGrounds?: string;
  appealFiling?: AppealFilingData | null;
  previousVerdictSummary?: string;
  hasFirstInstanceVerdict?: boolean;
  appealHearingOccurred?: boolean;
  messages?: CourtMessage[];
  caseAnalysis?: CaseAnalysisResult | null;
  evidences?: EvidenceInspectionResult[];
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function normalizeCaseData(body: VerdictRequestBody): CaseIntakeData {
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

function resolveSupabaseAuthEnv() {
  const supabaseUrl = (
    process.env["SUPABASE_URL"] ||
    process.env["VITE_SUPABASE_URL"] ||
    process.env["NEXT_PUBLIC_SUPABASE_URL"] ||
    (import.meta.env["VITE_SUPABASE_URL"] as string | undefined) ||
    ""
  ).trim();
  const supabaseKey = (
    process.env["SUPABASE_PUBLISHABLE_KEY"] ||
    process.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ||
    process.env["VITE_SUPABASE_ANON_KEY"] ||
    process.env["SUPABASE_ANON_KEY"] ||
    (import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined) ||
    ""
  ).trim();
  return { supabaseUrl, supabaseKey };
}

export async function verifyVerdictAuth(
  request: Request,
): Promise<{ ok: true; userId: string } | { ok: false; status: number; error: string }> {
  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : "";

  if (!token) {
    return {
      ok: false,
      status: 401,
      error: "يتطلب استصدار الحكم القضائي تسجيل الدخول أولاً.",
    };
  }

  const { supabaseUrl, supabaseKey } = resolveSupabaseAuthEnv();
  if (!supabaseUrl || !supabaseKey) {
    return {
      ok: false,
      status: 500,
      error: "إعدادات المصادقة على الخادم غير مكتملة.",
    };
  }

  const authClient = createClient<Database>(supabaseUrl, supabaseKey, {
    global: {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const { data: userRes, error: userErr } = await authClient.auth.getUser(token);
  if (userErr || !userRes?.user?.id) {
    return {
      ok: false,
      status: 401,
      error: "انتهت صلاحية الجلسة؛ يرجى إعادة تسجيل الدخول لإصدار الحكم.",
    };
  }

  return { ok: true, userId: userRes.user.id };
}

async function persistVerdictServerSide(params: {
  caseId?: string | null;
  userId: string;
  verdict: Awaited<ReturnType<typeof runJudgeVerdictAgent>>["verdict"];
}): Promise<boolean> {
  const caseId = params.caseId?.trim();
  if (!caseId || !UUID_RE.test(caseId)) return false;

  try {
    const { supabaseUrl, supabaseKey } = resolveSupabaseAuthEnv();
    const serviceRoleKey = process.env["SUPABASE_SERVICE_ROLE_KEY"] || "";
    if (!supabaseUrl || !serviceRoleKey || !supabaseKey) return false;

    const adminClient = createClient<Database>(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: ownedCase } = await adminClient
      .from("court_cases")
      .select("id, user_id")
      .eq("id", caseId)
      .eq("user_id", params.userId)
      .maybeSingle();

    if (!ownedCase) return false;

    const vType = params.verdict.isAppeal ? "appeal" : "first_instance";
    const { data: existingVerdict } = await adminClient
      .from("court_verdicts")
      .select("id")
      .eq("case_id", caseId)
      .eq("verdict_type", vType)
      .eq("case_number", params.verdict.caseNumber)
      .maybeSingle();

    if (existingVerdict?.id) return true;

    const { data: latestHearing } = await adminClient
      .from("court_hearings")
      .select("id")
      .eq("case_id", caseId)
      .eq("is_appeal", Boolean(params.verdict.isAppeal))
      .order("hearing_number", { ascending: false })
      .limit(1)
      .maybeSingle();

    const { error: insertErr } = await adminClient.from("court_verdicts").insert({
      case_id: caseId,
      hearing_id: latestHearing?.id ?? null,
      user_id: params.userId,
      verdict_type: vType,
      case_number: params.verdict.caseNumber,
      court_name: params.verdict.courtName,
      facts_summary: params.verdict.factsSummary,
      legal_grounds: params.verdict.legalGrounds,
      verdict_ruling: params.verdict.verdictRuling,
      court_costs: params.verdict.courtCosts ?? null,
      strength_score: params.verdict.strengthScore,
      strength_analysis: params.verdict.strengthAnalysis,
      verified_citations: (params.verdict.verifiedCitations || []) as unknown as NonNullable<
        Database["public"]["Tables"]["court_verdicts"]["Insert"]["verified_citations"]
      >,
      appeal_result: params.verdict.appealResult ?? null,
      appeal_admissibility: (params.verdict.appealAdmissibility ??
        null) as unknown as Database["public"]["Tables"]["court_verdicts"]["Insert"]["appeal_admissibility"],
      recommendations: params.verdict.recommendations || [],
    });

    if (insertErr) return false;

    await adminClient
      .from("court_cases")
      .update({
        status: params.verdict.isAppeal ? "appeal_verdict_issued" : "verdict_issued",
        case_strength: Math.max(0, Math.min(100, Math.round(params.verdict.strengthScore))),
        updated_at: new Date().toISOString(),
      })
      .eq("id", caseId)
      .eq("user_id", params.userId);

    return true;
  } catch {
    return false;
  }
}

export const Route = createFileRoute("/api/virtual-court-verdict")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const authRes = await verifyVerdictAuth(request);
          if (!authRes.ok) {
            return new Response(
              JSON.stringify({
                ok: false,
                error: authRes.error,
                code: authRes.status === 401 ? "auth_required" : "auth_config_error",
                retryable: false,
              }),
              {
                status: authRes.status,
                headers: {
                  "Content-Type": "application/json",
                  "Cache-Control": "no-store",
                },
              },
            );
          }

          const clientKey = getClientRateLimitKey(request);
          const userRate = checkSlidingRateLimit(`verdict:user:${authRes.userId}`, 10, 60_000);
          const ipRate = checkSlidingRateLimit(`verdict:ip:${clientKey}`, 12, 60_000);
          if (!userRate.allowed || !ipRate.allowed) {
            const retryAfterSec = Math.max(userRate.retryAfterSec, ipRate.retryAfterSec);
            return new Response(
              JSON.stringify({
                ok: false,
                error: `تم تجاوز الحد المؤقت لطلبات إصدار الحكم. يرجى الانتظار ${retryAfterSec} ثانية.`,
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

          let body: VerdictRequestBody;
          try {
            body = (await request.json()) as VerdictRequestBody;
          } catch {
            return new Response(
              JSON.stringify({
                ok: false,
                error: "صيغة الطلب يجب أن تكون JSON صالحة.",
                retryable: false,
              }),
              { status: 400, headers: { "Content-Type": "application/json" } },
            );
          }

          const scopedIdempotencyKey = body.idempotencyKey
            ? `${authRes.userId}:${body.idempotencyKey}`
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

          let appealFiling: AppealFilingData | null = body.appealFiling ?? null;
          if (!appealFiling && body.isAppeal) {
            appealFiling = {
              allegedErrors: ["الخطأ في تطبيق القانون أو التسبيب"],
              appealGrounds: body.appealGrounds || "",
            };
          }

          if (appealFiling) {
            const hasFirst =
              body.hasFirstInstanceVerdict ?? Boolean(body.previousVerdictSummary?.trim());
            const admissibility = evaluateAppealAdmissibility({
              appealFiling,
              hasFirstInstanceVerdict: hasFirst,
            });
            appealFiling = { ...appealFiling, admissibility };
            if (!admissibility.admissible) {
              return new Response(
                JSON.stringify({
                  ok: false,
                  error:
                    "لا يمكن إصدار حكم استئنافي لأن عريضة الاستئناف غير مستوفية لشروط القبول الشكلي.",
                  blockingReasons: admissibility.reasons,
                  admissibility,
                  retryable: false,
                }),
                { status: 422, headers: { "Content-Type": "application/json" } },
              );
            }
          }

          const readinessState = evaluateJudicialReadiness({
            caseData,
            caseAnalysis: body.caseAnalysis,
            transcript,
            evidences,
            appealFiling,
          });

          // Enforce strict Judicial Readiness gate — NO verdict if critical elements are unresolved
          if (!readinessState.readyForVerdict) {
            return new Response(
              JSON.stringify({
                ok: false,
                error:
                  "القضية غير جاهزة لإصدار الحكم القضائي بعد؛ يرجى استكمال المتطلبات الإجرائية والرد على الدفوع ومناقشة الأدلة في قاعة الجلسة.",
                blockingReasons: readinessState.blockingReasons,
                readinessState,
                retryable: false,
              }),
              { status: 422, headers: { "Content-Type": "application/json" } },
            );
          }

          const ragQuery = `${caseData.category} ${caseData.facts} ${appealFiling?.appealGrounds || ""}`;
          const [{ runtime, prompts }, serverRag] = await Promise.all([
            loadServerAiSettings(),
            loadServerRagContext(ragQuery, true, 5, caseData.category),
          ]);

          const ragBundle = retrieveVerifiedYemeniStatutes({
            query: ragQuery,
            category: caseData.category,
            dbMatches: runtime.enableRagForCourt ? serverRag.matches : [],
            topK: 6,
          });

          const { verdict, modelUsed } = await runJudgeVerdictAgent({
            caseData,
            caseAnalysis: body.caseAnalysis,
            readinessState,
            transcript,
            evidences,
            appealFiling,
            previousVerdictSummary: body.previousVerdictSummary,
            ragBundle,
            prompts,
            runtime,
          });

          const persistedServerSide = await persistVerdictServerSide({
            caseId: body.caseId,
            userId: authRes.userId,
            verdict,
          });

          const payload = {
            ok: true,
            ...verdict,
            readinessState,
            modelUsed,
            persistedServerSide,
          };

          setIdempotentResult(scopedIdempotencyKey, payload);
          return new Response(JSON.stringify(payload), {
            headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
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
              error: err instanceof Error ? err.message : "تعذّر إصدار الحكم الافتراضي.",
              retryable: true,
            }),
            { status: 500, headers: { "Content-Type": "application/json" } },
          );
        }
      },
    },
  },
});

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { buildAdvisorLayeredInstructions, type AiPromptsConfig } from "@/lib/ai-config";
import {
  clearServerAiSettingsCache,
  loadServerAiSettings,
  loadServerRagContext,
  loadUnifiedProjectRagContext,
} from "@/lib/ai-server-config";
import { DEFAULT_RAG_TOP_K } from "@/lib/rag-engine";
import { callLovableGatewayText } from "@/lib/lovable-ai-gateway";
import {
  runCaseAnalysisAgent,
  runJudgeAgent,
  runJudgeVerdictAgent,
  runLegalAdvisorAgent,
  runOpponentAgent,
} from "@/lib/virtual-court-agents";
import { evaluateJudicialReadiness } from "@/lib/virtual-court-readiness";
import type { AppealFilingData, CaseIntakeData } from "@/lib/virtual-court-types";
import { retrieveVerifiedYemeniStatutes, verifyLegalCitations } from "@/lib/yemeni-legal-rag";

const TESTABLE_PROMPT_KEYS = [
  "advisorSystemPrompt",
  "advisorCitizenModePrompt",
  "advisorLawyerModePrompt",
  "courtAnalysisPrompt",
  "courtJudgePrompt",
  "courtJudgeAppealPrompt",
  "courtOpponentPrompt",
  "courtOpponentAppealPrompt",
  "courtPrivateAdvisorPrompt",
  "courtVerdictPrompt",
] as const;

export const invalidateAdminAiCache = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: admin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError || !admin) {
      throw new Error("هذه الإعدادات متاحة للمشرف المخوّل فقط.");
    }
    clearServerAiSettingsCache();
    return { ok: true, clearedAt: new Date().toISOString() };
  });

export const testAdminPrompt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        agentKey: z.enum(TESTABLE_PROMPT_KEYS),
        promptText: z.string().trim().min(10, "نص البرومبت قصير جداً.").max(6000),
        sampleQuery: z.string().trim().min(5, "أدخل نص قضية أو سؤالاً للاختبار.").max(2500),
        sampleCategory: z.string().trim().max(120).default("مطالبة مالية وتعاقدية"),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: admin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError || !admin) {
      throw new Error("هذه الإعدادات متاحة للمشرف المخوّل فقط.");
    }

    const startedAt = Date.now();
    const [{ runtime, prompts }, serverRag] = await Promise.all([
      loadServerAiSettings(),
      loadServerRagContext(data.sampleQuery, true, 4, data.sampleCategory),
    ]);

    const overridePrompts: AiPromptsConfig = {
      ...prompts,
      [data.agentKey]: data.promptText,
    };

    const ragBundle = retrieveVerifiedYemeniStatutes({
      query: data.sampleQuery,
      category: data.sampleCategory,
      dbMatches: serverRag.matches,
      topK: 4,
    });

    const sampleCase: CaseIntakeData = {
      role: "plaintiff",
      category: data.sampleCategory || "مطالبة مالية وتعاقدية",
      facts: data.sampleQuery,
      opponentDefenses: "يدفع الخصم بإنكار المطالبة وعدم استيفاء البينة أو الاختصاص المكاني.",
      evidenceTypes: ["customary_docs"],
      primaryCapacity: "أصيل عن نفسه",
    };

    const sampleAppeal: AppealFilingData = {
      allegedErrors: ["القصور في التسبيب", "مخالفة الثابت بالأوراق"],
      appealGrounds: `طلب استئناف اختباري: ${data.sampleQuery}`,
      judgmentNoticeDate: new Date().toISOString().slice(0, 10),
    };

    const readiness = evaluateJudicialReadiness({
      caseData: sampleCase,
      transcript: [
        { id: "t1", role: "user", content: data.sampleQuery, timestamp: "10:00" },
        {
          id: "t2",
          role: "opponent",
          content: "نتمسك بإنكار الدعوى وطلب البينة الشرعية.",
          timestamp: "10:01",
        },
      ],
    });

    if (
      data.agentKey === "advisorSystemPrompt" ||
      data.agentKey === "advisorCitizenModePrompt" ||
      data.agentKey === "advisorLawyerModePrompt"
    ) {
      const unifiedAdvisorRag = await loadUnifiedProjectRagContext(
        data.sampleQuery,
        true,
        DEFAULT_RAG_TOP_K,
        data.sampleCategory,
      );
      const testMode = data.agentKey === "advisorLawyerModePrompt" ? "lawyer" : "citizen";
      const instructions = buildAdvisorLayeredInstructions({
        prompts: overridePrompts,
        mode: testMode,
        ragContextBlock: unifiedAdvisorRag.contextBlock,
      });
      const res = await callLovableGatewayText({
        task: "advisor",
        instructions,
        input: [{ role: "user", content: data.sampleQuery }],
        runtime,
      });
      const verified = verifyLegalCitations(res.text, unifiedAdvisorRag.citations);
      return {
        ok: true,
        output: verified.sanitizedText,
        modelUsed: res.modelUsed,
        latencyMs: Date.now() - startedAt,
        ragMatchesCount: unifiedAdvisorRag.ragMatchesCount,
        verifiedCitations: verified.verifiedCitations,
        unverifiedClaims: verified.unverifiedClaims,
      };
    }

    if (data.agentKey === "courtAnalysisPrompt") {
      const res = await runCaseAnalysisAgent({
        caseData: sampleCase,
        ragBundle,
        prompts: overridePrompts,
        runtime,
      });
      return {
        ok: true,
        output: JSON.stringify(res.analysis, null, 2),
        modelUsed: res.modelUsed,
        latencyMs: Date.now() - startedAt,
        ragMatchesCount: ragBundle.ragMatchesCount,
        verifiedCitations: [],
        unverifiedClaims: [],
      };
    }

    if (data.agentKey === "courtOpponentPrompt" || data.agentKey === "courtOpponentAppealPrompt") {
      const isAppeal = data.agentKey === "courtOpponentAppealPrompt";
      const res = await runOpponentAgent({
        caseData: sampleCase,
        transcript: [],
        userMessage: data.sampleQuery,
        appealFiling: isAppeal ? sampleAppeal : null,
        ragBundle,
        prompts: overridePrompts,
        runtime,
      });
      return {
        ok: true,
        output: `[المرحلة: ${res.proceduralStage}]\n${res.reply}`,
        modelUsed: res.modelUsed,
        latencyMs: Date.now() - startedAt,
        ragMatchesCount: ragBundle.ragMatchesCount,
        verifiedCitations: res.citations,
        unverifiedClaims: [],
      };
    }

    if (data.agentKey === "courtJudgePrompt" || data.agentKey === "courtJudgeAppealPrompt") {
      const isAppeal = data.agentKey === "courtJudgeAppealPrompt";
      const res = await runJudgeAgent({
        caseData: sampleCase,
        readinessState: readiness,
        transcript: [],
        userMessage: data.sampleQuery,
        opponentReply: "ندفع بإنكار الدعوى ونطلب من المدعي البينة الشرعية المعتبرة.",
        appealFiling: isAppeal ? sampleAppeal : null,
        ragBundle,
        prompts: overridePrompts,
        runtime,
      });
      return {
        ok: true,
        output: `[مؤشر القوة: ${res.caseStrength}% — ${res.strengthTrendLabel}]\n${res.reply}`,
        modelUsed: res.modelUsed,
        latencyMs: Date.now() - startedAt,
        ragMatchesCount: ragBundle.ragMatchesCount,
        verifiedCitations: res.citations,
        unverifiedClaims: [],
      };
    }

    if (data.agentKey === "courtPrivateAdvisorPrompt") {
      const res = await runLegalAdvisorAgent({
        caseData: sampleCase,
        readinessState: readiness,
        transcript: [],
        userQuestion: data.sampleQuery,
        ragBundle,
        prompts: overridePrompts,
        runtime,
      });
      return {
        ok: true,
        output: `${res.guidance.tacticalAdvice}\n\n• المخاطر: ${res.guidance.legalRisks.join(" | ") || "—"}\n• ردود مقترحة: ${res.guidance.suggestedReplies.join(" | ") || "—"}`,
        modelUsed: res.modelUsed,
        latencyMs: Date.now() - startedAt,
        ragMatchesCount: ragBundle.ragMatchesCount,
        verifiedCitations: res.guidance.citations,
        unverifiedClaims: [],
      };
    }

    // courtVerdictPrompt
    const verdictRes = await runJudgeVerdictAgent({
      caseData: sampleCase,
      readinessState: { ...readiness, readyForVerdict: true },
      transcript: [
        { id: "u1", role: "user", content: data.sampleQuery, timestamp: "10:00" },
        {
          id: "o1",
          role: "opponent",
          content: "تمسكت بإنكار الدعوى وطلب البينة.",
          timestamp: "10:01",
        },
        { id: "j1", role: "judge", content: "فُحصت أوراق الدعوى وحُجزت للحكم.", timestamp: "10:02" },
      ],
      ragBundle,
      prompts: overridePrompts,
      runtime,
    });
    return {
      ok: true,
      output: `${verdictRes.verdict.courtName}\n\nالتسبيب:\n${verdictRes.verdict.legalGrounds}\n\nالمنطوق:\n${verdictRes.verdict.verdictRuling}`,
      modelUsed: verdictRes.modelUsed,
      latencyMs: Date.now() - startedAt,
      ragMatchesCount: ragBundle.ragMatchesCount,
      verifiedCitations: verdictRes.verdict.verifiedCitations,
      unverifiedClaims: [],
    };
  });

export const reindexSingleSourceFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        sourceId: z.string().min(1),
        force: z.boolean().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: admin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError || !admin) {
      throw new Error("إعادة فهرسة المصادر متاحة للمشرف المخوّل فقط.");
    }
    const { reindexSingleSourceServer } = await import("@/lib/rag-hybrid.server");
    const result = await reindexSingleSourceServer(data.sourceId, { force: data.force });
    clearServerAiSettingsCache();
    return result;
  });

export const reindexLibraryBatchFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        offset: z.number().int().min(0).default(0),
        batchSize: z.number().int().min(1).max(20).default(8),
        force: z.boolean().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: admin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError || !admin) {
      throw new Error("إعادة فهرسة المكتبة متاحة للمشرف المخوّل فقط.");
    }
    const { reindexLibraryBatchServer } = await import("@/lib/rag-hybrid.server");
    const result = await reindexLibraryBatchServer({
      offset: data.offset,
      batchSize: data.batchSize,
      force: data.force,
    });
    if (result.done) {
      clearServerAiSettingsCache();
    }
    return result;
  });

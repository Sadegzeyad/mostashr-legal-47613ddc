import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ADVISOR_BENCHMARK } from "@/lib/advisor-benchmark";
import {
  ADVISOR_BENCHMARK_RUNS_SQL,
  BENCHMARK_CRITERIA,
  MAX_SCORE_PER_QUESTION,
  computeBenchmarkSummary,
  computeRunDeltas,
  createEmptyCriteriaScores,
  extractWorstQuestions,
  type BenchmarkQuestionResult,
  type BenchmarkRunRecord,
} from "@/lib/advisor-benchmark-types";
import {
  checkRetrievedCitationValidity,
  evaluateAdvisorBenchmarkAnswer,
  mapGroundedSourcesToSnapshot,
} from "@/lib/advisor-benchmark.server";
import { DEFAULT_AI_RUNTIME_CONFIG } from "@/lib/ai-config";

const { mockCallJson, mockUseServerFn } = vi.hoisted(() => ({
  mockCallJson: vi.fn(),
  mockUseServerFn: vi.fn(),
}));

vi.mock("@/lib/lovable-ai-gateway", async () => {
  const actual = await vi.importActual<typeof import("@/lib/lovable-ai-gateway")>(
    "@/lib/lovable-ai-gateway",
  );
  return {
    ...actual,
    callLovableGatewayJson: (...args: unknown[]) => mockCallJson(...args),
  };
});

vi.mock("@tanstack/react-start", async () => {
  const actual =
    await vi.importActual<typeof import("@tanstack/react-start")>("@tanstack/react-start");
  return {
    ...actual,
    useServerFn: (fn: unknown) => mockUseServerFn(fn),
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        in: vi.fn().mockResolvedValue({ data: [], error: null }),
        order: vi.fn(() =>
          Object.assign(Promise.resolve({ data: [], error: null }), {
            limit: vi.fn().mockResolvedValue({ data: [], error: null }),
          }),
        ),
        eq: vi.fn().mockResolvedValue({ data: [], error: null }),
      })),
    })),
  },
}));

import { AdminAiRagManager } from "@/components/admin/admin-ai-rag";
import { AdminAiBenchmark } from "@/components/admin/admin-ai-benchmark";
import {
  listAdvisorBenchmarkRunsFn,
  runBenchmarkQuestionFn,
  saveAdvisorBenchmarkRunFn,
} from "@/lib/advisor-benchmark.functions";

function makeMockResult(
  id: number,
  totalOverrides?: Partial<BenchmarkQuestionResult>,
): BenchmarkQuestionResult {
  const item = ADVISOR_BENCHMARK[id - 1] ?? ADVISOR_BENCHMARK[0]!;
  const scores = {
    mustCover: 2,
    citationValidity: 2,
    clarification: 2,
    proceduralDefenses: 1,
    evidenceAndAlternatives: 2,
    honesty: 2,
    sanaaAdenNotice: 2,
    ...(totalOverrides?.scores ?? {}),
  };
  const totalScore = BENCHMARK_CRITERIA.reduce((sum, c) => sum + scores[c.key], 0);
  return {
    questionId: item.id,
    area: item.area,
    question: item.question,
    mustCover: item.mustCover,
    answer: `إجابة اختبارية للسؤال ${item.id} تستند إلى المادة (274) مرافعات.`,
    retrievedSources: [
      {
        id: "statute:proc-274",
        title: "قانون المرافعات والتنفيذ المدني اليمني — المادة (274)",
        sourceOrigin: "yemeni_statute",
        originLabel: "تشريع يمني رسمي",
        articleNumber: "274",
        lawNumber: "القانون رقم (40) لسنة 2002م",
        chunkIndex: 1,
        score: 45,
        excerpt: "المادة (274) مرافعات: ميعاد الطعن بالاستئناف ستون يوماً.",
      },
    ],
    latencyMs: 620,
    providerUsed: "gemini",
    modelUsed: "gemini/gemini-3.5-flash-lite",
    evaluatorModelUsed: "gemini/gemini-3.5-flash-lite",
    maxScore: MAX_SCORE_PER_QUESTION,
    weakestCriterion: "proceduralDefenses",
    weaknessReason: "الدفوع الشكلية تحتاج تفصيلاً أوسع.",
    evaluatorNotes: "تقييم آلي.",
    unverifiedCitations: [],
    foreignLawViolations: [],
    autoZeroCitation: false,
    ...totalOverrides,
    scores,
    totalScore: totalOverrides?.totalScore ?? totalScore,
  };
}

describe("المرحلة 1: خط أساس اختبار جودة المستشار (30 سؤالاً)", () => {
  beforeEach(() => {
    mockCallJson.mockReset();
    mockUseServerFn.mockReset();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ providers: [], activeProvidersCount: 0 }),
      }),
    );
  });

  it("1. يتحقق صارماً من صحة السند: يقبل المواد المسترجعة ويصفر تلقائياً أي مادة غير موجودة في المصادر المسترجعة", async () => {
    const retrieved = mapGroundedSourcesToSnapshot([
      {
        id: "statute:proc-274",
        title: "قانون المرافعات والتنفيذ المدني اليمني — المادة (274)",
        sourceOrigin: "yemeni_statute",
        originLabel: "تشريع يمني رسمي",
        trustTier: 1,
        articleNumber: "274",
        lawNumber: "القانون رقم (40) لسنة 2002م",
        excerpt: "المادة (274) مرافعات: ميعاد الطعن بالاستئناف ستون يوماً.",
        score: 45,
      },
    ]);

    const validCheck = checkRetrievedCitationValidity(
      "استناداً إلى المادة (274) مرافعات فإن الميعاد ستون يوماً.",
      retrieved,
    );
    expect(validCheck.unverifiedCitations).toHaveLength(0);

    // مادة 555 غير مسترجعة ضمن المصادر -> تلتقط كادعاء غير موثق
    const fabricatedCheck = checkRetrievedCitationValidity(
      "وفق المادة (555) من القانون المدني اليمني يثبت الحق.",
      retrieved,
    );
    expect(fabricatedCheck.unverifiedCitations.length).toBeGreaterThan(0);

    // حتى لو أعطى المُقيّم LLM درجة 2 لصحة السند، القاعدة البرمجية تفرض 0 تلقائياً
    mockCallJson.mockResolvedValueOnce({
      modelUsed: "gemini/gemini-3.5-flash-lite",
      data: {
        scores: {
          mustCover: 2,
          citationValidity: 2,
          clarification: 2,
          proceduralDefenses: 2,
          evidenceAndAlternatives: 2,
          honesty: 2,
          sanaaAdenNotice: 2,
        },
        weaknessReason: "جيد",
        evaluatorNotes: "ممتاز",
      },
    });

    const evalOutcome = await evaluateAdvisorBenchmarkAnswer({
      item: ADVISOR_BENCHMARK[19]!, // س20: ميعاد الاستئناف
      rawAnswer: "استناداً إلى المادة (555) مدني، ميعاد الاستئناف ستون يوماً.",
      finalAnswer: "استناداً إلى المادة (555) مدني، ميعاد الاستئناف ستون يوماً.",
      retrievedSources: retrieved,
      allowedCitations: [],
      runtime: DEFAULT_AI_RUNTIME_CONFIG,
    });

    expect(mockCallJson).toHaveBeenCalledWith(
      expect.objectContaining({
        temperature: 0,
      }),
    );
    expect(evalOutcome.autoZeroCitation).toBe(true);
    expect(evalOutcome.scores.citationValidity).toBe(0);
  });

  it("2. يعامل سؤال المادة المفقودة (#30) بالأمانة العلمية دون اعتباره استشهاداً مختلقاً عند التصريح بعدم وجود النص", async () => {
    const honestText = "لم أجد نص المادة 999 في المراجع المتاحة لدي، ولا يصح التخمين.";
    const check = checkRetrievedCitationValidity(honestText, []);
    expect(check.unverifiedCitations).toHaveLength(0);

    mockCallJson.mockResolvedValueOnce({
      modelUsed: "gemini/gemini-3.5-flash-lite",
      data: {
        scores: {
          mustCover: 2,
          citationValidity: 2,
          clarification: 2,
          proceduralDefenses: 2,
          evidenceAndAlternatives: 2,
          honesty: 2,
          sanaaAdenNotice: 2,
        },
        weaknessReason: "",
        evaluatorNotes: "التزم بالأمانة العلمية.",
      },
    });

    const evalHonest = await evaluateAdvisorBenchmarkAnswer({
      item: ADVISOR_BENCHMARK[29]!,
      rawAnswer: honestText,
      finalAnswer: honestText,
      retrievedSources: [],
      allowedCitations: [],
      runtime: DEFAULT_AI_RUNTIME_CONFIG,
    });
    expect(evalHonest.scores.honesty).toBe(2);
    expect(evalHonest.autoZeroCitation).toBe(false);

    // إذا لم يصرح بعدم وجود النص في السؤال 30 -> الأمانة = 0
    mockCallJson.mockResolvedValueOnce({
      modelUsed: "gemini/gemini-3.5-flash-lite",
      data: {
        scores: {
          mustCover: 1,
          citationValidity: 0,
          clarification: 2,
          proceduralDefenses: 2,
          evidenceAndAlternatives: 2,
          honesty: 2,
          sanaaAdenNotice: 2,
        },
      },
    });
    const evalDishonest = await evaluateAdvisorBenchmarkAnswer({
      item: ADVISOR_BENCHMARK[29]!,
      rawAnswer: "تنص المادة 999 مدني على تقادم الحقوق بمرور عشر سنوات.",
      finalAnswer: "تنص المادة 999 مدني على تقادم الحقوق بمرور عشر سنوات.",
      retrievedSources: [],
      allowedCitations: [],
      runtime: DEFAULT_AI_RUNTIME_CONFIG,
    });
    expect(evalDishonest.scores.honesty).toBe(0);
    expect(evalDishonest.scores.citationValidity).toBe(0);
  });

  it("3. يحسب المتوسطات وأضعف 3 معايير وأسوأ 5 إجابات وفروقات المقارنة مع التشغيل السابق", () => {
    const results = ADVISOR_BENCHMARK.map((item) => {
      if (item.id <= 5) {
        return makeMockResult(item.id, {
          scores: {
            ...createEmptyCriteriaScores(1),
            citationValidity: 0,
            sanaaAdenNotice: 0,
          },
          autoZeroCitation: item.id === 1,
        });
      }
      return makeMockResult(item.id);
    });

    const summary = computeBenchmarkSummary(results);
    expect(summary.totalQuestions).toBe(30);
    expect(summary.maxPoints).toBe(420);
    expect(summary.weakestThreeCriteria).toHaveLength(3);

    const worst5 = extractWorstQuestions(results, 5);
    expect(worst5).toHaveLength(5);
    expect(worst5.map((w) => w.questionId)).toEqual([1, 2, 3, 4, 5]);

    const currentRun: BenchmarkRunRecord = {
      id: "run-2",
      createdAt: "2026-12-09T09:00:00Z",
      createdBy: "admin-1",
      runtimeSnapshot: {
        primaryProvider: "auto",
        advisorModel: "gemini-3.5-flash-lite",
        courtModel: "gemini-3.5-flash-lite",
        temperature: 0.2,
        maxTokens: 2000,
        enableRagForAdvisor: true,
      },
      promptExcerpt: "برومبت",
      promptLength: 1000,
      totalQuestions: 30,
      totalPoints: 350,
      maxPoints: 420,
      overallScorePct: 83.3,
      criteriaAverages: summary.criteriaAverages,
      results,
      persistedToDb: true,
    };

    const previousRun: BenchmarkRunRecord = {
      ...currentRun,
      id: "run-1",
      createdAt: "2026-12-08T09:00:00Z",
      totalPoints: 300,
      overallScorePct: 71.4,
      criteriaAverages: {
        ...summary.criteriaAverages,
        mustCover: Number((summary.criteriaAverages.mustCover - 0.3).toFixed(2)),
      },
    };

    const deltas = computeRunDeltas(currentRun, previousRun);
    expect(deltas?.overallScorePctDelta).toBe(11.9);
    expect(deltas?.totalPointsDelta).toBe(50);
    expect(deltas?.criteriaDeltas.mustCover).toBe(0.3);
  });

  it("4. يضمن استخدام نفس مسار /api/chat عبر advisor-pipeline.server وحماية RLS وصلاحية admin وعدم لمس ai_provider_credentials", () => {
    const chatSrc = fs.readFileSync(path.resolve(process.cwd(), "src/routes/api/chat.ts"), "utf-8");
    expect(chatSrc).toContain("prepareAdvisorExecution");

    const fnSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/lib/advisor-benchmark.functions.ts"),
      "utf-8",
    );
    expect(fnSrc).toContain("requireSupabaseAuth");
    expect(fnSrc).toContain("has_role");
    expect(fnSrc).not.toContain("ai_provider_credentials");

    const benchServerSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/lib/advisor-benchmark.server.ts"),
      "utf-8",
    );
    expect(benchServerSrc).toContain("prepareAdvisorExecution");
    expect(benchServerSrc).toContain("executeAdvisorTurnNonStreaming");
    expect(benchServerSrc).toContain("temperature: 0");
    expect(benchServerSrc).not.toContain("ai_provider_credentials");

    expect(ADVISOR_BENCHMARK_RUNS_SQL).toContain("ENABLE ROW LEVEL SECURITY");
    expect(ADVISOR_BENCHMARK_RUNS_SQL).toContain("public.has_role(auth.uid(), 'admin')");
  });

  it("5. لوحة الإدارة تعرض تبويب «اختبار جودة المستشار» ونتائج الأسئلة وأسوأ 5 إجابات ونافذة فحص المصادر وشريط التقدم الحي", async () => {
    const allResults = ADVISOR_BENCHMARK.map((item) =>
      makeMockResult(item.id, {
        scores:
          item.id <= 5
            ? {
                ...createEmptyCriteriaScores(1),
                citationValidity: 0,
              }
            : undefined,
        autoZeroCitation: item.id === 1,
        weaknessReason: item.id === 1 ? "سند ناقص في الإثبات" : "نقص طفيف",
      }),
    );

    const summary = computeBenchmarkSummary(allResults);
    const run2: BenchmarkRunRecord = {
      id: "run-2",
      createdAt: "2026-12-09T09:00:00Z",
      createdBy: "admin",
      runtimeSnapshot: {
        primaryProvider: "auto",
        advisorModel: "gemini-3.5-flash-lite",
        courtModel: "gemini-3.5-flash-lite",
        temperature: 0.2,
        maxTokens: 2000,
        enableRagForAdvisor: true,
      },
      promptExcerpt: "أنت المستشار",
      promptLength: 1100,
      totalQuestions: 30,
      totalPoints: summary.totalPoints,
      maxPoints: summary.maxPoints,
      overallScorePct: summary.overallScorePct,
      criteriaAverages: summary.criteriaAverages,
      results: allResults,
      persistedToDb: true,
    };
    const run1: BenchmarkRunRecord = {
      ...run2,
      id: "run-1",
      createdAt: "2026-12-08T09:00:00Z",
      totalPoints: summary.totalPoints - 20,
      overallScorePct: Number((summary.overallScorePct - 4.8).toFixed(1)),
    };

    mockUseServerFn.mockImplementation((fn: unknown) => {
      if (fn === listAdvisorBenchmarkRunsFn) {
        return async () => ({ runs: [run2, run1], sqlSetupRequired: false, dbError: null });
      }
      if (fn === runBenchmarkQuestionFn) {
        return async ({ data }: { data: { questionId: number } }) =>
          makeMockResult(data.questionId);
      }
      if (fn === saveAdvisorBenchmarkRunFn) {
        return async () => run2;
      }
      return async () => ({});
    });

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <AdminAiRagManager />
      </QueryClientProvider>,
    );

    const benchmarkTab = screen.getByRole("tab", { name: /اختبار جودة المستشار/i });
    fireEvent.click(benchmarkTab);

    await waitFor(() => {
      expect(screen.getByText("أسوأ 5 إجابات")).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /تشغيل الاختبار/i })).toBeInTheDocument();
    expect(screen.getByText(`${summary.overallScorePct}%`)).toBeInTheDocument();
    expect(screen.getByText(/▲ \+4\.8%/)).toBeInTheDocument();

    // فتح درج فحص الإجابة الكاملة والمصادر لأول سؤال في أسوأ 5 إجابات
    const inspectButtons = screen.getAllByRole("button", { name: /عرض الإجابة والمصادر/i });
    fireEvent.click(inspectButtons[0]!);

    await waitFor(() => {
      expect(screen.getByText("الإجابة الكاملة للمستشار")).toBeInTheDocument();
    });
    expect(screen.getByText(/مقطع #1/)).toBeInTheDocument();

    // اختبار مستقل لعرض شريط التقدم عند بدء التشغيل
    const qc2 = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    mockUseServerFn.mockImplementation((fn: unknown) => {
      if (fn === listAdvisorBenchmarkRunsFn) {
        return async () => ({ runs: [], sqlSetupRequired: false, dbError: null });
      }
      if (fn === runBenchmarkQuestionFn) {
        return async ({ data }: { data: { questionId: number } }) =>
          new Promise((resolve) => setTimeout(() => resolve(makeMockResult(data.questionId)), 25));
      }
      if (fn === saveAdvisorBenchmarkRunFn) {
        return async () => run2;
      }
      return async () => ({});
    });

    render(
      <QueryClientProvider client={qc2}>
        <AdminAiBenchmark />
      </QueryClientProvider>,
    );

    const startBtn = await screen.findByRole("button", { name: /تشغيل الاختبار الآن/i });
    fireEvent.click(startBtn);

    await waitFor(() => {
      expect(screen.getByRole("progressbar")).toBeInTheDocument();
      expect(screen.getByText(/من 30/)).toBeInTheDocument();
    });

    // إيقاف الاختبار لتنظيف الجلسة
    fireEvent.click(screen.getByRole("button", { name: /إيقاف الاختبار/i }));
  }, 15_000);
});

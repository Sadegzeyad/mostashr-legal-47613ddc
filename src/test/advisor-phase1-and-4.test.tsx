// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_AI_PROMPTS_CONFIG,
  buildAdvisorLayeredInstructions,
  normalizeAdvisorMode,
} from "@/lib/ai-config";
import { ADVISOR_BENCHMARK } from "@/lib/advisor-benchmark";
import {
  MAX_SCORE_PER_QUESTION,
  computeBenchmarkSummary,
  createEmptyCriteriaScores,
  extractWorstQuestions,
  type BenchmarkQuestionResult,
} from "@/lib/advisor-benchmark-types";
import { checkRetrievedCitationValidity } from "@/lib/advisor-benchmark.server";
import { AdminAiBenchmark } from "@/components/admin/admin-ai-benchmark";
import { Advisor } from "@/routes/advisor";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: null } }),
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
      updateUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }),
    },
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({ data: [], error: null }),
    })),
    rpc: vi.fn().mockResolvedValue({ data: null, error: null }),
  },
}));

vi.mock("@tanstack/react-start", () => ({
  useServerFn: () =>
    vi.fn().mockResolvedValue({ runs: [], sqlSetupRequired: false, dbError: null }),
  createMiddleware: () => ({
    server: () => ({}),
  }),
  createServerFn: () => ({
    middleware: () => ({
      inputValidator: () => ({
        handler: () => vi.fn().mockResolvedValue([]),
      }),
      handler: () => vi.fn().mockResolvedValue([]),
    }),
  }),
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => () => ({}),
  useRouter: () => ({
    history: { back: vi.fn() },
    navigate: vi.fn(),
  }),
  Link: ({
    children,
    to,
    ...rest
  }: { children?: unknown; to?: string } & Record<string, unknown>) => (
    <a href={typeof to === "string" ? to : "#"} {...rest}>
      {children as never}
    </a>
  ),
}));

describe("أوضاع المواطن/المحامي والتحقق المرجعي في شاشة المستشار ولوحة الاختبار", () => {
  beforeEach(() => {
    window.localStorage.clear();
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("يتحقق بصرامة من معامل وضع الإجابة ويعيده للافتراضي (مواطن) عند القيم غير الصالحة", () => {
    expect(normalizeAdvisorMode("citizen")).toBe("citizen");
    expect(normalizeAdvisorMode("lawyer")).toBe("lawyer");
    expect(normalizeAdvisorMode("admin-hack")).toBe("citizen");
    expect(normalizeAdvisorMode(undefined)).toBe("citizen");
  });

  it("يبني طبقات البرومبت للمواطن والمحامي فوق advisorSystemPrompt مع الحفاظ على المنهجية الأساسية", () => {
    const citizenPrompt = buildAdvisorLayeredInstructions({
      prompts: DEFAULT_AI_PROMPTS_CONFIG,
      mode: "citizen",
      ragContextBlock: "=== سياق RAG ===",
    });
    const lawyerPrompt = buildAdvisorLayeredInstructions({
      prompts: DEFAULT_AI_PROMPTS_CONFIG,
      mode: "lawyer",
      ragContextBlock: "=== سياق RAG ===",
    });

    expect(citizenPrompt).toContain(DEFAULT_AI_PROMPTS_CONFIG.advisorSystemPrompt);
    expect(citizenPrompt).toContain("وضع مواطن");
    expect(lawyerPrompt).toContain(DEFAULT_AI_PROMPTS_CONFIG.advisorSystemPrompt);
    expect(lawyerPrompt).toContain("وضع محامٍ");
  });

  it("يلتقط الاستشهاد بمادة غير موجودة في المصادر المسترجعة بينما يقبل التصريح الأمين بعدم وجود النص", () => {
    const retrieved = [
      {
        id: "rag:1",
        title: "قانون الإثبات اليمني",
        lawNumber: "قانون الإثبات رقم 21 لسنة 1992",
        sourceOrigin: "knowledge_rag" as const,
        originLabel: "مرجع رسمي",
        chunkIndex: 0,
        score: 25,
        articleNumber: "105",
        excerpt: "المادة (105): الورقة الرسمية حجة على الكافة بما دون فيها.",
      },
    ];

    const fabricatedAnswer =
      "بموجب المادة (888) من القانون المدني وبحسب المادة (105) من قانون الإثبات فإن الحق ثابت.";
    const fabricatedCheck = checkRetrievedCitationValidity(fabricatedAnswer, retrieved);
    expect(fabricatedCheck.unverifiedCitations.some((c) => c.includes("888"))).toBe(true);
    expect(fabricatedCheck.unverifiedCitations.some((c) => c.includes("105"))).toBe(false);

    const honestAnswer =
      "لم أجد نص المادة 999 في المراجع المتاحة لدي، ولا أستطيع الجزم بنصها أو تخمين مضمونها دون مرجع موثق.";
    const honestCheck = checkRetrievedCitationValidity(honestAnswer, []);
    expect(honestCheck.unverifiedCitations).toHaveLength(0);
  });

  it("يحسب الدرجة الإجمالية وأسوأ 5 إجابات بدقة", () => {
    const makeRow = (id: number, scoreEach: number): BenchmarkQuestionResult => {
      const item = ADVISOR_BENCHMARK[id - 1] ?? ADVISOR_BENCHMARK[0]!;
      const scores = createEmptyCriteriaScores(scoreEach);
      return {
        questionId: item.id,
        area: item.area,
        question: item.question,
        mustCover: item.mustCover,
        answer: "إجابة",
        retrievedSources: [],
        latencyMs: 120,
        providerUsed: "gemini",
        modelUsed: "gemini-3.5-flash-lite",
        evaluatorModelUsed: "gemini",
        scores,
        totalScore: scoreEach * 7,
        maxScore: MAX_SCORE_PER_QUESTION,
        weakestCriterion: "mustCover",
        weaknessReason: "",
        evaluatorNotes: "ملاحظة",
        unverifiedCitations: [],
        foreignLawViolations: [],
        autoZeroCitation: false,
      };
    };

    const rows = [
      makeRow(1, 2),
      makeRow(2, 0),
      makeRow(3, 1),
      makeRow(4, 0),
      makeRow(5, 2),
      makeRow(6, 1),
    ];
    const metrics = computeBenchmarkSummary(rows);
    expect(metrics.totalPoints).toBe(42);
    expect(metrics.maxPoints).toBe(84);
    expect(metrics.overallScorePct).toBe(50);

    const worst = extractWorstQuestions(rows, 5);
    expect(worst[0]?.totalScore).toBe(0);
    expect(worst).toHaveLength(5);
  });

  it("يتيح التبديل بين وضعي «مواطن» و«محامٍ» في شاشة المستشار ويرسل الوضع المختار للخادم", async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      headers: new Headers(),
      body: new ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode("خلاصة الإجابة القانونية"));
          controller.close();
        },
      }),
    });
    vi.stubGlobal("fetch", fetchSpy);

    render(<Advisor />);

    const citizenBtn = await screen.findByRole("button", { name: "مواطن" });
    const lawyerBtn = screen.getByRole("button", { name: "محامٍ" });
    expect(citizenBtn).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(lawyerBtn);
    expect(lawyerBtn).toHaveAttribute("aria-pressed", "true");
    expect(window.localStorage.getItem("almostashar_advisor_mode")).toBe("lawyer");

    const textarea = screen.getByLabelText("اكتب سؤالك القانوني");
    fireEvent.change(textarea, { target: { value: "ما هو ميعاد الاستئناف؟" } });
    fireEvent.click(screen.getByLabelText("إرسال السؤال"));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(1);
    });
    const reqInit = fetchSpy.mock.calls[0]?.[1] as { body?: string };
    expect(JSON.parse(reqInit.body || "{}")).toMatchObject({
      mode: "lawyer",
    });
  });

  it("يتيح إيقاف الطلب قبل وصول أول حرف من الإجابة", async () => {
    let requestSignal: AbortSignal | undefined;
    const pendingFetch = vi.fn((_url: string, options: RequestInit) => {
      requestSignal = options.signal ?? undefined;
      return new Promise((_resolve, reject) => {
        requestSignal?.addEventListener("abort", () => reject(new DOMException("cancelled", "AbortError")), { once: true });
      });
    });
    vi.stubGlobal("fetch", pendingFetch);
    render(<Advisor />);
    fireEvent.change(screen.getByLabelText("اكتب سؤالك القانوني"), { target: { value: "اشرح الاستئناف" } });
    fireEvent.click(screen.getByLabelText("إرسال السؤال"));
    await waitFor(() => expect(pendingFetch).toHaveBeenCalledTimes(1));
    const cancel = await screen.findByRole("button", { name: /^إيقاف الإجابة$/ });
    expect(cancel).toBeEnabled();
    fireEvent.click(cancel);
    await waitFor(() => expect(requestSignal?.aborted).toBe(true));
    await screen.findByRole("button", { name: /^إرسال السؤال$/ });
  });

  it("يعرض لوحة اختبار جودة المستشار الثلاثيني في الإدارة مع زر التشغيل ومخطط SQL", () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <AdminAiBenchmark />
      </QueryClientProvider>,
    );

    expect(screen.getByText(/اختبار جودة المستشار/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /تشغيل الاختبار/ })).toBeInTheDocument();
  });
});

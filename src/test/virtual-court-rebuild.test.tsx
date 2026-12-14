import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    className,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { to?: string }) => (
    <a href={to} className={className} {...rest}>
      {children}
    </a>
  ),
  createFileRoute: () => (opts: Record<string, unknown>) => ({ options: opts }),
  useRouterState: () => ({ location: { pathname: "/virtual-court" } }),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: vi.fn(() => ({
    auth: {
      getUser: vi.fn(async (token?: string) =>
        token === "valid-test-token"
          ? { data: { user: { id: "court-user-1" } }, error: null }
          : { data: { user: null }, error: { message: "Invalid JWT" } },
      ),
    },
  })),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: vi.fn(async () => ({
        data: { session: { access_token: "valid-test-token", user: { id: "court-user-1" } } },
        error: null,
      })),
    },
    from: vi.fn(() => ({
      select: () => ({
        in: async () => ({ data: [], error: null }),
        eq: () => ({ limit: async () => ({ data: [], error: null }) }),
      }),
    })),
  },
}));

// Isolate server-only SDK transport from the browser-like test environment.
// Existing fetch fixtures still exercise agent prompts and error propagation.
vi.mock("@/lib/gateway-stream.server", () => ({
 readGatewayText: async (params: {model:string;instructions?:string;input:unknown[]}) => {
  const response=await fetch("https://test.invalid/gateway", {method:"POST",body:JSON.stringify(params)});
  if(!response.ok)throw new Error(`Gateway fixture failed (${response.status})`);
  const data=await response.json();
  return String(data.output_text ?? "");
 },
}));
// Citation finalization is covered separately; these tests cover orchestration only.
vi.mock("@/lib/legal-grounding.server", () => ({
 finalizeCourtAnswer: async (text:string) => ({sanitizedText:text,verifiedCitations:[]}),
}));

import {
  clearGatewayCachesForTests,
  buildCumulativeCaseSummary,
  checkSlidingRateLimit,
  getIdempotentResult,
  setIdempotentResult,
  callLovableGatewayText,
  AiGatewayError,
} from "@/lib/lovable-ai-gateway";
import {
  runCaseAnalysisAgent,
  runJudgeAgent,
  runJudgeVerdictAgent,
  runLegalAdvisorAgent,
  runOpponentAgent,
} from "@/lib/virtual-court-agents";
import {
  evaluateAppealAdmissibility,
  evaluateJudicialReadiness,
} from "@/lib/virtual-court-readiness";
import type { LegalEngineBundle } from "@/lib/legal-engine.server";
import { retrieveVerifiedYemeniStatutes, verifyLegalCitations } from "@/lib/yemeni-legal-rag";
// Agent orchestration tests do not retrieve from the legacy statute corpus.
function courtEngineFixture(): LegalEngineBundle {
 return {articles:[],cards:[],citations:[],sources:[],contextBlock:'مصادر اختبارية فارغة',directAnswer:null,requestedIds:[],divergences:[],divergencePromptBlock:'',ragMatchesCount:0,warnings:[]};
}
import {
  detectDocumentContradictions,
  extractDigitalPdfText,
  extractLocalEntities,
  INSPECTION_LIMITS_NOTICE,
} from "@/lib/virtual-court-documents";
import { DEFAULT_AI_PROMPTS_CONFIG, DEFAULT_AI_RUNTIME_CONFIG } from "@/lib/ai-config";
import { CourtroomChat } from "@/components/virtual-court/courtroom-chat";
import { CourtDeliberation } from "@/components/virtual-court/court-deliberation";
import { CourtIntakeForm } from "@/components/virtual-court/court-intake-form";
import { CourtVerdictDoc } from "@/components/virtual-court/court-verdict-doc";
import { Route as ChatApiRoute } from "@/routes/api/virtual-court-chat";
import { Route as VerdictApiRoute } from "@/routes/api/virtual-court-verdict";
import type {
  CaseIntakeData,
  CourtMessage,
  JudicialReadinessState,
} from "@/lib/virtual-court-types";

vi.mock("@/lib/request-user.server", () => ({
  getRequestUserId: vi.fn(async (req: Request) =>
    req.headers.get("x-test-anon") ? null : "test-user",
  ),
}));

function buildMinimalValidPdf(textLine: string): Uint8Array {
  const safeText = textLine.replace(/[()\\]/g, " ");
  const stream = `BT\n/F1 12 Tf\n72 720 Td\n(${safeText}) Tj\nET\n`;
  const parts = [
    "%PDF-1.4\n",
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}endstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];
  let pdfStr = parts[0]!;
  const offsets: number[] = [0];
  for (let i = 1; i < parts.length; i++) {
    offsets.push(pdfStr.length);
    pdfStr += parts[i]!;
  }
  const xrefPos = pdfStr.length;
  pdfStr += `xref\n0 ${parts.length}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    pdfStr += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdfStr += `trailer\n<< /Size ${parts.length} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return new TextEncoder().encode(pdfStr);
}

const SAMPLE_CASE: CaseIntakeData = {
  role: "plaintiff",
  category: "مطالبة مالية وتعاقدية",
  facts:
    "قمت بتوريد بضائع تجارية بقيمة 2,500,000 ريال يمني في مدينة صنعاء عام 2025م بموجب عقد بيع موقع وتخلف المدعى عليه عن السداد، وأطالب بإلزامه بالسداد الكامل.",
  opponentDefenses: "يدعي الخصم عدم الاختصاص المكاني ويتمسك ببراءة ذمته بالسداد النقدي.",
  evidenceTypes: ["customary_docs"],
  primaryCapacity: "أصيل عن نفسه",
  parties: [
    {
      id: "p1",
      name: "شركة الوفاء للتجارة",
      side: "plaintiff",
      capacity: "ممثل قانوني لشركة",
      representativeName: "أحمد صالح",
    },
    { id: "p2", name: "مؤسسة الأمل", side: "defendant", capacity: "أصيل عن نفسه" },
  ],
};

describe("اختبارات القبول العشرة لإعادة بناء المحكمة الافتراضية الذكية", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    clearGatewayCachesForTests();
    vi.clearAllMocks();
    localStorage.clear();
    process.env["SUPABASE_URL"] = "https://test.supabase.co";
    process.env["SUPABASE_PUBLISHABLE_KEY"] = "test-publishable-key";
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it("1. استقلالية الوكلاء الأربعة وعزل الاستشارة الخاصة (advisor_private) عن المحضر والخصم والقاضي", async () => {
    process.env["LOVABLE_API_KEY"] = "test-lovable-key";
    const capturedPrompts: string[] = [];

    const fetchMock = vi.fn().mockImplementation(async (_url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body || "{}"));
      const userPrompt = String(body.input?.[0]?.content || "");
      capturedPrompts.push(`${String(body.instructions || "")}\n${userPrompt}`);

      if (String(body.instructions || "").includes("محرك تحليل قانوني خلفي")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            output_text: JSON.stringify({
              legalClassification: "نزاع تجاري — عقد توريد بضائع",
              classificationDiffersFromUser: true,
              classificationReason: "العقد مبرم بين تاجرين لأغراض تجارية",
              establishedFacts: ["توقيع عقد توريد عام 2025م"],
              disputedFacts: ["واقعة السداد"],
              contradictions: [],
              materialOmissions: [],
              potentialFormalDefenses: ["الدفع بعدم الاختصاص المكاني (المادة 89 مرافعات)"],
            }),
          }),
        };
      }

      if (String(body.instructions || "").includes("المستشار القانوني الخاص")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            output_text: JSON.stringify({
              tacticalAdvice:
                "نصيحة سرية خاصة: تمسك بأن موطن التسليم هو صنعاء وفق المادة (89) مرافعات.",
              legalRisks: ["نقص إيصال التسليم"],
              suggestedReplies: ["العقد ينص على الاختصاص لمحكمة صنعاء."],
              suggestedRequests: ["توجيه اليمين المتممة"],
            }),
          }),
        };
      }

      if (String(body.instructions || "").includes("محامي الخصم")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            output_text: JSON.stringify({
              opponentReply:
                "ندفع شكلياً قبل الموضوع بعدم الاختصاص المكاني استناداً للمادة (89) مرافعات.",
              proceduralStage: "formal_defense",
            }),
          }),
        };
      }

      return {
        ok: true,
        status: 200,
        json: async () => ({
          output_text: JSON.stringify({
            judgeReply: "أثبتت المحكمة الدفع الشكلي، ما رد المدعي على الاختصاص؟",
            caseStrength: 64,
            strengthTrendLabel: "توازن بانتظار البينة",
            isClosing: false,
            proceduralStage: "procedural_ruling",
          }),
        }),
      };
    });
    vi.stubGlobal("fetch", fetchMock);

    const ragBundle = courtEngineFixture();

    const { analysis } = await runCaseAnalysisAgent({
      caseData: SAMPLE_CASE,
      ragBundle,
      runtime: DEFAULT_AI_RUNTIME_CONFIG,
    });
    expect(analysis.legalClassification).toContain("تجاري");
    expect(analysis.classificationDiffersFromUser).toBe(true);

    const { guidance } = await runLegalAdvisorAgent({
      caseData: SAMPLE_CASE,
      caseAnalysis: analysis,
      transcript: [],
      userQuestion: "كيف أرد سراً؟",
      ragBundle,
      runtime: DEFAULT_AI_RUNTIME_CONFIG,
    });
    expect(guidance.tacticalAdvice).toContain("نصيحة سرية خاصة");

    // تأكد أن المحضر الذي يُرسل للخصم والقاضي يستبعد أي رسائل خارج المحضر الرسمي
    const summaryCheck = buildCumulativeCaseSummary({
      transcript: [
        { role: "user", content: "مرافعة رسمية حول التوريد" },
        { role: "advisor_private" as never, content: "سر خطير للمستشار الخاص فقط" },
      ],
      keepTail: 1,
    });
    expect(summaryCheck.summary).not.toContain("سر خطير");

    const oppOut = await runOpponentAgent({
      caseData: SAMPLE_CASE,
      caseAnalysis: analysis,
      transcript: [{ id: "u1", role: "user", content: "مرافعتي الأولى", timestamp: "10:00" }],
      userMessage: "نطالب بالسداد.",
      ragBundle,
      prompts: DEFAULT_AI_PROMPTS_CONFIG,
      runtime: DEFAULT_AI_RUNTIME_CONFIG,
    });
    expect(oppOut.proceduralStage).toBe("formal_defense");

    const readiness = evaluateJudicialReadiness({
      caseData: SAMPLE_CASE,
      caseAnalysis: analysis,
      transcript: [],
    });

    const judgeOut = await runJudgeAgent({
      caseData: SAMPLE_CASE,
      caseAnalysis: analysis,
      readinessState: readiness,
      transcript: [],
      userMessage: "نطالب بالسداد.",
      opponentReply: oppOut.reply,
      ragBundle,
      prompts: DEFAULT_AI_PROMPTS_CONFIG,
      runtime: DEFAULT_AI_RUNTIME_CONFIG,
    });
    expect(judgeOut.isClosing).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(capturedPrompts.slice(2).join("\n")).not.toContain("نصيحة سرية خاصة");
  });

  it("2. رصد الدفوع الشكلية وعدم الاختصاص وتطبيق الترتيب الإجرائي وفق المادة 104 مرافعات", () => {
    const transcriptWithUnansweredFormal: CourtMessage[] = [
      {
        id: "opp-1",
        role: "opponent",
        content:
          "ندفع شكلياً بعدم الاختصاص المكاني وفق المادة (89) مرافعات والمادة (104) مرافعات قبل الموضوع.",
        timestamp: "10:00",
      },
      {
        id: "user-1",
        role: "user",
        content: "أريد أموالي اليوم.",
        timestamp: "10:01",
      },
    ];

    const blockedReadiness = evaluateJudicialReadiness({
      caseData: SAMPLE_CASE,
      transcript: transcriptWithUnansweredFormal,
    });
    expect(blockedReadiness.readyForVerdict).toBe(false);
    expect(
      blockedReadiness.criteria.find((c) => c.id === "formalDefensesAddressed")?.satisfied,
    ).toBe(false);

    const addressedReadiness = evaluateJudicialReadiness({
      caseData: SAMPLE_CASE,
      transcript: [
        ...transcriptWithUnansweredFormal,
        {
          id: "user-2",
          role: "user",
          content:
            "نرد على الدفع الشكلي بأن الاختصاص المكاني منعقد لمحكمة صنعاء لكون موطن المدعى عليه ومحل العقد في صنعاء، والسند العرفي المرفق يثبت الدين.",
          timestamp: "10:02",
        },
        {
          id: "judge-1",
          role: "judge",
          content: "ناقشت المحكمة الدفع الشكلي والسند العرفي المودع في النزاع.",
          timestamp: "10:03",
        },
      ],
    });
    expect(
      addressedReadiness.criteria.find((c) => c.id === "formalDefensesAddressed")?.satisfied,
    ).toBe(true);
  });

  it("3. محرك الجاهزية يمنع الحكم (تعطيل زر طلب الحكم + HTTP 422 من الخادم) عند نقص الوقائع أو الأدلة", async () => {
    // 1. اختبار المنع على الخادم عبر route handler مباشرة (حتى بعد 4 جولات غير مكتملة)
    const verdictHandlers = VerdictApiRoute.options.server!.handlers as Record<
      string,
      (ctx: { request: Request }) => Promise<Response>
    >;
    const verdictHandler = verdictHandlers.POST!;

    const req = new Request("http://localhost/api/virtual-court-verdict", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer valid-test-token",
      },
      body: JSON.stringify({
        role: "plaintiff",
        category: "مطالبة مالية",
        facts: "أطالب بمبلغ لم يوضح تفاصيله.",
        opponentDefenses: "إنكار",
        evidenceTypes: ["official_docs"],
        messages: [
          { id: "j1", role: "judge", content: "سؤال 1", timestamp: "1" },
          { id: "j2", role: "judge", content: "سؤال 2", timestamp: "2" },
          { id: "j3", role: "judge", content: "سؤال 3", timestamp: "3" },
          { id: "j4", role: "judge", content: "سؤال 4", timestamp: "4" },
        ],
      }),
    });

    const res = await verdictHandler({ request: req });
    expect(res.status).toBe(422);
    const json = await res.json();
    expect(json.ok).toBe(false);
    expect(Array.isArray(json.blockingReasons)).toBe(true);
    expect(json.blockingReasons.length).toBeGreaterThan(0);

    // 2. اختبار تعطيل زر "طلب الحكم" في واجهة CourtroomChat
    render(
      <CourtroomChat
        caseData={SAMPLE_CASE}
        initialMessages={[
          { id: "opp1", role: "opponent", content: "ندفع بعدم الاختصاص", timestamp: "10:00" },
          { id: "j1", role: "judge", content: "ما ردك؟", timestamp: "10:01" },
        ]}
        onDeliberationStart={vi.fn()}
      />,
    );

    const requestVerdictBtn = screen.getByRole("button", { name: /طلب الحكم/i });
    expect(requestVerdictBtn).toBeDisabled();
  });

  it("4. استخراج نص PDF الرقمي فعلياً عبر unpdf وكشف التناقضات وفرض حدود الفحص ضد التزوير", async () => {
    const pdfBytes = buildMinimalValidPdf("Receipt Paid in Full 500000 YER Date 2024-05-10");
    const extracted = await extractDigitalPdfText(pdfBytes);
    expect(extracted.readabilityStatus).toBe("digital_readable");
    expect(extracted.text).toContain("Receipt Paid in Full");
    expect(extracted.text).toContain("2024-05-10");

    const docWithPayment =
      "سند مخالصة: تم السداد بالكامل واستلم كامل مبلغ 2500000 ريال يمني بتاريخ 2022/01/15";
    const entities = extractLocalEntities(docWithPayment);
    expect(entities.dates).toContain("2022/01/15");
    expect(entities.amounts.length).toBeGreaterThan(0);

    const contradictions = detectDocumentContradictions(
      docWithPayment,
      SAMPLE_CASE.facts,
      entities,
    );
    expect(contradictions.some((c) => c.includes("تعارض جوهري"))).toBe(true);
    expect(contradictions.some((c) => c.includes("تباين في التواريخ"))).toBe(true);
    expect(INSPECTION_LIMITS_NOTICE).toContain("يُمنع الاعتماد على الذكاء الاصطناعي وحده");
  });

  it("5. التحقق البرمجي من أرقام المواد اليمنية ومنع اختلاق المواد أو نسبة أحكام لقوانين أجنبية", () => {
    const bundle = retrieveVerifiedYemeniStatutes({
      query: "البينة على من ادعى والاختصاص المكاني",
      category: "مطالبة مالية",
    });
    expect(bundle.citations.some((c) => c.articleNumber === "2")).toBe(true);

    const dirtyLegalText =
      "استناداً إلى المادة (2) إثبات والمادة (89) مرافعات، وبموجب المادة (999) من القانون المدني المصري، يُحكم بالدعوى.";
    const verified = verifyLegalCitations(dirtyLegalText, bundle.citations);

    expect(verified.foreignLawViolations.length).toBeGreaterThan(0);
    expect(verified.unverifiedClaims.some((u) => u.includes("999"))).toBe(true);
    expect(verified.sanitizedText).not.toContain("القانون المدني المصري");
    expect(verified.sanitizedText).not.toContain("المادة (999)");
    expect(verified.sanitizedText).toContain("المادة (2)");
    expect(verified.verifiedCitations.some((c) => c.articleNumber === "2")).toBe(true);
  });

  it("6. الامتناع التام عن إصدار أحكام أو ردود وهمية عند تعطل Lovable AI Gateway وإتاحة إعادة المحاولة", async () => {
    delete process.env["LOVABLE_API_KEY"];
    delete process.env["GEMINI_API_KEY"];
    delete process.env["OPENAI_API_KEY"];

    await expect(
      callLovableGatewayText({
        task: "verdict",
        instructions: "أصدر حكماً",
        input: [{ role: "user", content: "اختبار" }],
      }),
    ).rejects.toBeInstanceOf(AiGatewayError);

    // اختبار واجهة CourtDeliberation عند استلام خطأ 503 من الخادم
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      json: async () => ({
        ok: false,
        error: "بوابة الذكاء الاصطناعي غير متاحة حالياً (503).",
        retryable: true,
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const onVerdictReady = vi.fn();
    const onBackToCourtroom = vi.fn();

    render(
      <CourtDeliberation
        caseData={SAMPLE_CASE}
        transcript={[]}
        onVerdictReady={onVerdictReady}
        onBackToCourtroom={onBackToCourtroom}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText("تعذّر إصدار الحكم القضائي")).toBeInTheDocument();
      expect(screen.getByText(/503/)).toBeInTheDocument();
    });

    expect(onVerdictReady).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /إعادة محاولة المداولة/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /العودة لقاعة الجلسة/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /العودة لقاعة الجلسة/i }));
    expect(onBackToCourtroom).toHaveBeenCalled();
  });

  it("7. ضوابط الكلفة والحدود: Idempotency تمنع تكرار استهلاك AI والـ Rate Limiter يمنع الإسراف", () => {
    setIdempotentResult("turn:idem:1", { ok: true, cached: true }, 60_000);
    expect(getIdempotentResult<{ ok: boolean; cached: boolean }>("turn:idem:1")).toEqual({
      ok: true,
      cached: true,
    });

    for (let i = 0; i < 3; i++) {
      expect(checkSlidingRateLimit("rate-user", 3, 60_000).allowed).toBe(true);
    }
    const blocked = checkSlidingRateLimit("rate-user", 3, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThanOrEqual(1);
  });

  it("8. النموذج الموحد المبسط وبناء أطراف الدعوى تلقائياً وصك الحكم", () => {
    const onStartMock = vi.fn();
    render(<CourtIntakeForm onStartCourt={onStartMock} />);

    fireEvent.change(screen.getByLabelText(/١\. بياناتك ووقائع الدعوى/i), {
      target: { value: SAMPLE_CASE.facts },
    });
    fireEvent.change(screen.getByLabelText(/٢\. بيانات خصمك وموقفه/i), {
      target: { value: SAMPLE_CASE.opponentDefenses },
    });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: /بدء الجلسة القضائية والمرافعة/i }));

    expect(onStartMock).toHaveBeenCalledWith(
      expect.objectContaining({
        role: "plaintiff",
        facts: SAMPLE_CASE.facts,
        opponentDefenses: SAMPLE_CASE.opponentDefenses,
        parties: expect.arrayContaining([
          expect.objectContaining({ side: "plaintiff" }),
          expect.objectContaining({ side: "defendant" }),
        ]),
      }),
    );

    render(
      <CourtVerdictDoc
        caseData={SAMPLE_CASE}
        verdict={{
          caseNumber: "1447/50-م.ق",
          courtName: "محكمة المستشار الافتراضية",
          factsSummary: "الوقائع",
          legalGrounds: "المادة (2) إثبات",
          verdictRuling: "إلزام مؤسسة الأمل بالسداد",
          strengthScore: 80,
          strengthAnalysis: "موقف قوي",
        }}
        onResetCase={vi.fn()}
      />,
    );

    expect(screen.getByText(/شركة الوفاء للتجارة.*مؤسسة الأمل/)).toBeInTheDocument();
  });

  it("9. مسار الاستئناف الكامل: فحص ميعاد الـ60 يوماً + منع القفز للحكم دون جلسة استئنافية ورد المستأنف ضده", async () => {
    // 1. استئناف فائت الميعاد (> 60 يوماً) يرفض شكلاً وفق المادة 274 مرافعات
    const lateAppeal = evaluateAppealAdmissibility({
      appealFiling: {
        judgmentNoticeDate: "2025-01-01",
        allegedErrors: ["الخطأ في تطبيق القانون"],
        appealGrounds: "أغفلت المحكمة الابتدائية السند الرسمي المقدم في الجلسة.",
      },
      hasFirstInstanceVerdict: true,
      referenceDate: new Date("2025-06-01"),
    });
    expect(lateAppeal.admissible).toBe(false);
    expect(lateAppeal.daysElapsed).toBeGreaterThan(60);

    // 2. استئناف مستوفٍ للميعاد لكن بدون جلسة استئنافية ورد المستأنف ضده -> يُرفض إصدار حكم استئنافي (422)
    const chatHandlers = ChatApiRoute.options.server!.handlers as Record<
      string,
      (ctx: { request: Request }) => Promise<Response>
    >;
    const chatHandler = chatHandlers.POST!;
    const verdictHandlers = VerdictApiRoute.options.server!.handlers as Record<
      string,
      (ctx: { request: Request }) => Promise<Response>
    >;
    const verdictHandler = verdictHandlers.POST!;

    const validAppealFiling = {
      judgmentNoticeDate: new Date().toISOString().slice(0, 10),
      allegedErrors: ["القصور في التسبيب وعدم الرد على مستند جوهري"],
      appealGrounds: "أغفل الحكم الابتدائي فحص عقد التوريد المؤرخ 2025م ورفض سماع البينة.",
    };

    const admissCheckRes = await chatHandler({
      request: new Request("http://localhost/api/virtual-court-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "appeal_admissibility",
          caseData: SAMPLE_CASE,
          appealFiling: validAppealFiling,
          hasFirstInstanceVerdict: true,
        }),
      }),
    });
    expect(admissCheckRes.status).toBe(200);

    // محاولة القفز للحكم الاستئنافي مباشرة بدون مرافعة استئنافية ورد المستأنف ضده
    const directVerdictRes = await verdictHandler({
      request: new Request("http://localhost/api/virtual-court-verdict", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer valid-test-token",
        },
        body: JSON.stringify({
          caseData: SAMPLE_CASE,
          isAppeal: true,
          appealFiling: validAppealFiling,
          previousVerdictSummary: "حكم ابتدائي سابق",
          hasFirstInstanceVerdict: true,
          messages: [],
        }),
      }),
    });
    expect(directVerdictRes.status).toBe(422);

    // بعد انعقاد الجلسة الاستئنافية وسماع المستأنف ضده ومناقشة الطاعن -> تصبح الجاهزية الاستئنافية 100%
    const readyAppeal = evaluateJudicialReadiness({
      caseData: SAMPLE_CASE,
      appealFiling: validAppealFiling,
      transcript: [
        {
          id: "u-app",
          role: "user",
          content: "نتمسك بعريضة الاستئناف لقصور الحكم الابتدائي في بحث السند الرسمي.",
          timestamp: "11:00",
        },
        {
          id: "opp-app",
          role: "opponent",
          content: "بصفتنا مستأنفاً ضدنا نطلب تأييد الحكم الابتدائي لسلامة أسبابه.",
          timestamp: "11:01",
        },
        {
          id: "j-app",
          role: "judge",
          content: "سمعت الدائرة الاستئنافية أقوال المستأنف ورد المستأنف ضده واستوفت النظر.",
          timestamp: "11:02",
        },
      ],
    });
    expect(readyAppeal.readyForVerdict).toBe(true);
    expect(readyAppeal.completionPercent).toBe(100);

    // التأكد من دالة إصدار الحكم الاستئنافي عبر البوابة عند اكتمال الجاهزية
    process.env["LOVABLE_API_KEY"] = "test-lovable-key";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          output_text: JSON.stringify({
            caseNumber: "استئناف-2026/12",
            courtName: "محكمة المستشار الاستئنافية",
            factsSummary: "مراجعة الطعن الاستئنافي",
            legalGrounds: "عملاً بالمادة (283) مرافعات والمادة (2) إثبات.",
            verdictRuling: "قبول الاستئناف شكلاً وموضوعاً وتعديل الحكم الابتدائي.",
            courtCosts: "المصاريف على المستأنف ضده",
            strengthScore: 85,
            strengthAnalysis: "رجحان أسباب الطعن",
            appealResult: "تعديل الحكم الابتدائي",
            recommendations: ["متابعة التنفيذ"],
          }),
        }),
      }),
    );

    const ragBundle = courtEngineFixture();
    const { verdict: appealVerdict } = await runJudgeVerdictAgent({
      caseData: SAMPLE_CASE,
      readinessState: readyAppeal,
      transcript: [
        {
          id: "u1",
          role: "user",
          content: "نطلب تعديل الحكم الابتدائي.",
          timestamp: "11:00",
        },
      ],
      appealFiling: validAppealFiling,
      previousVerdictSummary: "الحكم الأول",
      ragBundle,
      prompts: DEFAULT_AI_PROMPTS_CONFIG,
      runtime: DEFAULT_AI_RUNTIME_CONFIG,
    });
    expect(appealVerdict.isAppeal).toBe(true);
    expect(appealVerdict.verdictRuling).toContain("الاستئناف");
  });

  it("10. الحفاظ على حدود المشروع: لا يحتوي سجل التاريخ الجديد على أي كتابة في conversations/messages", async () => {
    const historyModule = await import("@/lib/virtual-court-history");
    const saved = await historyModule.saveVirtualCourtSession(null, {
      id: "vc-local-check",
      userId: null,
      title: "قضية اختبارية",
      stage: "courtroom",
      caseData: SAMPLE_CASE,
      transcript: [{ id: "m1", role: "user", content: "مرافعة محفوظة", timestamp: "12:00" }],
      privateAdvices: [
        {
          id: "adv1",
          questionAsked: "سؤال خاص",
          tacticalAdvice: "نصيحة خاصة",
          legalRisks: [],
          suggestedReplies: [],
          suggestedRequests: [],
          citations: [],
          createdAt: new Date().toISOString(),
        },
      ],
      verdict: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const reloaded = await historyModule.loadVirtualCourtSessions(null);
    expect(reloaded).toHaveLength(1);
    expect(reloaded[0]?.id).toBe(saved.id);
    expect(reloaded[0]?.privateAdvices?.[0]?.tacticalAdvice).toBe("نصيحة خاصة");
  });
});

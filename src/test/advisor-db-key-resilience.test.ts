import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveOpenAiModelCandidates } from "@/lib/ai-config";
import {
  decodeAdvisorSourcesHeader,
  encodeAdvisorSourcesHeader,
  type AdvisorGroundedSource,
} from "@/lib/project-knowledge-rag";

const streamCalls: Array<{ model: string; hasThinkingConfig: boolean; apiKey: string }> = [];
const generateContentStreamMock = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        in: async () => ({ data: [], error: null }),
        eq: () => ({
          order: () => ({ limit: async () => ({ data: [], error: null }) }),
          limit: async () => ({ data: [], error: null }),
        }),
      }),
    }),
  },
}));

vi.mock("@/lib/request-user.server", () => ({
  getRequestUserId: vi.fn(async () => "advisor-user-1"),
}));

vi.mock("@google/genai", () => ({
  ThinkingLevel: { MINIMAL: "MINIMAL", LOW: "LOW", MEDIUM: "MEDIUM", HIGH: "HIGH" },
  GoogleGenAI: class {
    private readonly apiKey: string;
    constructor(opts: { apiKey: string }) {
      this.apiKey = opts.apiKey;
    }
    models = {
      generateContentStream: async (args: { model: string; config?: Record<string, unknown> }) => {
        streamCalls.push({
          model: args.model,
          hasThinkingConfig: Boolean(args.config && "thinkingConfig" in args.config),
          apiKey: this.apiKey,
        });
        return generateContentStreamMock(args);
      },
    };
  },
}));

describe("تشغيل المستشار بمتغيرات البيئة وموثوقية الاستجابة", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    streamCalls.length = 0;
    generateContentStreamMock.mockReset();
  });

  it("ينظف مفاتيح البيئة من علامات الاقتباس وبادئة Bearer دون أي اعتماد على قاعدة البيانات", async () => {
    vi.stubEnv("GEMINI_API_KEY", '"AIza-env-quoted-999"');
    vi.stubEnv("LOVABLE_API_KEY", "");
    vi.stubEnv("OPENAI_API_KEY", "Bearer sk-env-only");

    const { resolveAdvisorProviderKeys } = await import("@/lib/advisor-pipeline.server");
    const keys = await resolveAdvisorProviderKeys();

    expect(keys.geminiKey).toBe("AIza-env-quoted-999");
    expect(keys.openaiKey).toBe("sk-env-only");
  });

  it("يعيد تشخيصاً واضحاً لمتغيرات البيئة عند غياب جميع مفاتيح المزودين", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("GOOGLE_API_KEY", "");
    vi.stubEnv("GOOGLE_GENERATIVE_AI_API_KEY", "");
    vi.stubEnv("LOVABLE_API_KEY", "");
    vi.stubEnv("OPENAI_API_KEY", "");

    const { Route } = await import("@/routes/api/chat");
    const post = (
      Route.options.server!.handlers as { POST: (ctx: { request: Request }) => Promise<Response> }
    ).POST;

    const res = await post({
      request: new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "198.51.100.201" },
        body: JSON.stringify({
          mode: "citizen",
          messages: [{ role: "user", content: "ما ميعاد الاستئناف المدني؟" }],
        }),
      }),
    });

    expect(res.status).toBe(500);
    const bodyText = await res.text();
    expect(bodyText).toContain("GEMINI_API_KEY");
    expect(bodyText).not.toContain("AI_PROVIDER_ENCRYPTION_KEY");
  });

  it("يشغل /api/chat بمفتاح البيئة ويتراجع تلقائياً لنماذج Gemini العامة عند 404", async () => {
    vi.stubEnv("GEMINI_API_KEY", "AIza-env-gemini-live");
    vi.stubEnv("LOVABLE_API_KEY", "");
    vi.stubEnv("OPENAI_API_KEY", "");

    generateContentStreamMock.mockImplementation(async (args: { model: string }) => {
      if (args.model === "gemini-3.5-flash-lite" || args.model === "gemini-3.5-flash") {
        throw new Error('{"error":{"code":404,"status":"NOT_FOUND"}}');
      }
      return (async function* () {
        yield { text: "ميعاد الاستئناف المدني ستون يوماً وفق المادة (275)." };
      })();
    });

    const { Route } = await import("@/routes/api/chat");
    const post = (
      Route.options.server!.handlers as { POST: (ctx: { request: Request }) => Promise<Response> }
    ).POST;

    const res = await post({
      request: new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "198.51.100.202" },
        body: JSON.stringify({
          mode: "citizen",
          messages: [{ role: "user", content: "ما ميعاد الاستئناف المدني؟" }],
        }),
      }),
    });

    expect(res.status).toBe(200);
    const replyText = await res.text();
    expect(replyText).toContain("ستون يوماً");
    expect(
      streamCalls.some(
        (c) => c.apiKey === "AIza-env-gemini-live" && c.model === "gemini-3.1-flash-lite",
      ),
    ).toBe(true);
  });

  it("يميز في رسالة الخطأ بين رفض 403 PERMISSION_DENIED وعدم صلاحية المفتاح API_KEY_INVALID", async () => {
    const { formatGeminiClientError } = await import("@/lib/lovable-ai-gateway");

    const invalidErr = formatGeminiClientError(
      new Error(
        '{"error":{"code":400,"message":"API key not valid","status":"INVALID_ARGUMENT","details":[{"reason":"API_KEY_INVALID"}]}}',
      ),
    );
    expect(invalidErr.message).toContain("GEMINI_API_KEY");
    expect(invalidErr.message).toContain("غير صالح");

    const permErr = formatGeminiClientError(
      Object.assign(new Error('{"error":{"code":403,"status":"PERMISSION_DENIED"}}'), {
        status: 403,
      }),
    );
    expect(permErr.message).toContain("403 PERMISSION_DENIED");
    expect(permErr.message).toContain("HTTP Referrers");
  });

  it("يضبط طول ترويسة X-Advisor-Sources تحت 6000 بايت حتى مع 8 مصادر عربية مطوّلة", () => {
    const heavySources: AdvisorGroundedSource[] = Array.from({ length: 8 }, (_, idx) => ({
      id: `rag:src-${idx}`,
      title: `قانون المرافعات والتنفيذ المدني اليمني رقم 40 لسنة 2002م — الجزء الطويل ${idx}`,
      sourceOrigin: "knowledge_rag",
      originLabel: "مرجع رسمي (بحث دلالي هجين)",
      trustTier: 1,
      category: "مرافعات وتنفيذ",
      articleNumber: String(100 + idx),
      chunkIndex: idx,
      lawNumber: "القانون رقم 40 لسنة 2002م وتعديلاته بصنعاء",
      jurisdictionScope: "صنعاء",
      excerpt: "نص قانوني عربي طويل جداً يوضح أحكام الاختصاص والمواعيد والبينات الشرعية. ".repeat(6),
      score: 40 - idx,
      officialSource: "الجريدة الرسمية للجمهورية اليمنية — صنعاء",
      adenDivergenceNote: "ملاحظة اختلاف تشريعي مطولة بين صنعاء وعدن بشأن الرسوم والإجراءات.",
      retrievalMethod: "hybrid",
    }));

    const encoded = encodeAdvisorSourcesHeader(heavySources);
    expect(encoded.length).toBeLessThanOrEqual(6000);
    const decoded = decodeAdvisorSourcesHeader(encoded);
    expect(decoded.length).toBeGreaterThanOrEqual(2);
    expect(decoded[0]?.title).toContain("قانون المرافعات");
  });

  it("يطبع أسماء نماذج OpenAI بأمان دون تمرير نماذج Lovable الخاصة", () => {
    expect(resolveOpenAiModelCandidates("openai/gpt-4o")).toEqual(["gpt-4o", "gpt-4o-mini"]);
    expect(resolveOpenAiModelCandidates("openai/gpt-6-astra")).toEqual(["gpt-4o", "gpt-4o-mini"]);
    expect(resolveOpenAiModelCandidates("gpt-4o-mini")).toEqual(["gpt-4o-mini", "gpt-4o"]);
  });
});

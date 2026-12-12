import { afterEach, describe, expect, it, vi } from "vitest";

const geminiCalls: Array<{ model: string; apiKey: string }> = [];
const generateContentMock = vi.fn();
const generateContentStreamMock = vi.fn();
const embedContentMock = vi.fn();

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
  getRequestUserId: vi.fn(async () => "portable-user-1"),
}));

vi.mock("@google/genai", () => ({
  ThinkingLevel: { MINIMAL: "MINIMAL", LOW: "LOW", MEDIUM: "MEDIUM", HIGH: "HIGH" },
  GoogleGenAI: class {
    private readonly apiKey: string;
    constructor(opts: { apiKey: string }) {
      this.apiKey = opts.apiKey;
    }
    models = {
      generateContent: async (args: { model: string }) => {
        geminiCalls.push({ model: args.model, apiKey: this.apiKey });
        return generateContentMock(args, this.apiKey);
      },
      generateContentStream: async (args: { model: string }) => {
        geminiCalls.push({ model: args.model, apiKey: this.apiKey });
        return generateContentStreamMock(args, this.apiKey);
      },
      embedContent: async (args: { model: string }) => {
        geminiCalls.push({ model: args.model, apiKey: this.apiKey });
        return embedContentMock(args, this.apiKey);
      },
    };
  },
}));

describe("قابلية التشغيل عبر أي بيئة: الاعتماد الحصري على متغيرات البيئة", () => {
  afterEach(async () => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    geminiCalls.length = 0;
    generateContentMock.mockReset();
    generateContentStreamMock.mockReset();
    embedContentMock.mockReset();
    const { clearServerRuntimeEnvForTests } = await import("@/lib/server-env.server");
    const { clearGatewayCachesForTests } = await import("@/lib/lovable-ai-gateway");
    clearServerRuntimeEnvForTests();
    clearGatewayCachesForTests();
  });

  it("يدعم الأسماء البديلة مثل GOOGLE_API_KEY ويحترم أولوية المزود المضبوطة من متغيرات البيئة فقط", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("GOOGLE_API_KEY", "AIza-google-alias-key");
    vi.stubEnv("OPENAI_API_KEY", "sk-env-backup");
    vi.stubEnv("LOVABLE_API_KEY", "");

    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ choices: [{ message: { content: "رد OpenAI" } }] }), {
          status: 200,
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    generateContentMock.mockResolvedValueOnce({ text: "رد Gemini المباشر" });

    const { callLovableGatewayText } = await import("@/lib/lovable-ai-gateway");
    const out = await callLovableGatewayText({
      task: "advisor",
      instructions: "أجب بدقة",
      input: [{ role: "user", content: "ما هي مدة التقادم؟" }],
      runtime: { primaryProvider: "gemini" },
    });

    expect(out.text).toBe("رد Gemini المباشر");
    expect(geminiCalls.map((c) => c.apiKey)).toEqual(["AIza-google-alias-key"]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("يتراجع تلقائياً بين مزودي متغيرات البيئة في /api/chat عند تعطل المزود الأول", async () => {
    vi.stubEnv("GEMINI_API_KEY", "AIza-env-exhausted");
    vi.stubEnv("OPENAI_API_KEY", "sk-env-healthy");
    vi.stubEnv("LOVABLE_API_KEY", "");

    generateContentStreamMock.mockImplementation(async () => {
      throw new Error('{"error":{"code":429,"status":"RESOURCE_EXHAUSTED"}}');
    });

    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            choices: [{ message: { content: "استجابة ناجحة عبر OpenAI من البيئة." } }],
          }),
          { status: 200 },
        ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const { Route } = await import("@/routes/api/chat");
    const post = (
      Route.options.server!.handlers as { POST: (ctx: { request: Request }) => Promise<Response> }
    ).POST;

    const res = await post({
      request: new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "203.0.113.45" },
        body: JSON.stringify({
          mode: "citizen",
          messages: [{ role: "user", content: "ما شروط قبول الاستئناف؟" }],
        }),
      }),
    });

    expect(res.status).toBe(200);
    const body = await res.text();
    expect(body).toContain("استجابة ناجحة عبر OpenAI من البيئة");
    expect(geminiCalls.some((c) => c.apiKey === "AIza-env-exhausted")).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.openai.com/v1/chat/completions",
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: "Bearer sk-env-healthy" }),
      }),
    );
  });

  it("يدعم حقن بيئة Edge/Worker ويربط VITE_SUPABASE_* عند غياب SUPABASE_URL", async () => {
    vi.stubEnv("SUPABASE_URL", "");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "");
    vi.stubEnv("GEMINI_API_KEY", "");

    const { syncServerRuntimeEnv, resolveEnvProviderKeys, resolvePortableSupabaseConfig } =
      await import("@/lib/server-env.server");

    syncServerRuntimeEnv({
      VITE_SUPABASE_URL: "https://worker-host.supabase.co",
      VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_worker_key",
      GEMINI_API_KEY: "AIza-edge-worker-key",
    });

    const supabaseCfg = resolvePortableSupabaseConfig();
    const aiKeys = resolveEnvProviderKeys();

    expect(supabaseCfg.url).toBe("https://worker-host.supabase.co");
    expect(supabaseCfg.publishableKey).toBe("sb_publishable_worker_key");
    expect(aiKeys.gemini).toBe("AIza-edge-worker-key");
    expect(process.env["SUPABASE_URL"]).toBe("https://worker-host.supabase.co");
    expect(process.env["SUPABASE_PUBLISHABLE_KEY"]).toBe("sb_publishable_worker_key");
  });

  it("يتبع تدرج مزودي متغيرات البيئة في توليد المتجهات الدلالية", async () => {
    vi.stubEnv("GEMINI_API_KEY", "AIza-env-embed-down");
    vi.stubEnv("OPENAI_API_KEY", "sk-env-embed-ok");

    embedContentMock.mockImplementation(async () => {
      throw new Error('{"error":{"code":403,"status":"PERMISSION_DENIED"}}');
    });

    const vec768 = Array.from({ length: 768 }, (_, i) => (i % 5) * 0.1);
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ data: [{ index: 0, embedding: vec768 }] }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const { generateEmbeddingsBatch } = await import("@/lib/rag-hybrid.server");
    const out = await generateEmbeddingsBatch(["المادة 104 مرافعات"]);

    expect(out).toHaveLength(1);
    expect(out[0]).toHaveLength(768);
    expect(geminiCalls.map((c) => c.apiKey)).toEqual(["AIza-env-embed-down"]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

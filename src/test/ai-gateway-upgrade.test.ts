import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AVAILABLE_AI_MODELS,
  DEFAULT_AI_RUNTIME_CONFIG,
  DEFAULT_GEMINI_MODEL,
  getGeminiModelCandidates,
  isDeprecatedGeminiModel,
  isGemini4Model,
  resolveGeminiModel,
} from "@/lib/ai-config";

const generateContentMock = vi.fn();

vi.mock("@google/genai", () => ({
  ThinkingLevel: {
    MINIMAL: "MINIMAL",
    LOW: "LOW",
    MEDIUM: "MEDIUM",
    HIGH: "HIGH",
    XHIGH: "XHIGH",
  },
  GoogleGenAI: class {
    models = { generateContent: generateContentMock };
    constructor(public opts: { apiKey: string }) {}
  },
}));

import {
  AiGatewayError,
  buildGeminiThinkingConfig,
  callLovableGatewayJson,
  callLovableGatewayText,
  extractJsonFromModelText,
  getTaskTokenCap,
} from "@/lib/lovable-ai-gateway";

describe("AI gateway upgrade: gemini-3.5-flash-lite, 2.5 blocking, 404 fallback, token caps & 3-layer JSON protection", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    generateContentMock.mockReset();
  });

  it("sets gemini-3.5-flash-lite as default and blocks deprecated models including gemini-2.5-*", () => {
    expect(DEFAULT_GEMINI_MODEL).toBe("gemini-3.5-flash-lite");
    expect(DEFAULT_AI_RUNTIME_CONFIG.advisorModel).toBe("gemini-3.5-flash-lite");
    expect(DEFAULT_AI_RUNTIME_CONFIG.courtModel).toBe("gemini-3.5-flash-lite");

    expect(AVAILABLE_AI_MODELS.slice(0, 4).map((m) => m.id)).toEqual([
      "gemini-3.5-flash-lite",
      "gemini-3.5-flash",
      "gemini-3.1-flash-lite",
      "gemini-4-hydrogen",
    ]);

    expect(resolveGeminiModel("gemini-3.5-flash-lite")).toBe("gemini-3.5-flash-lite");
    expect(resolveGeminiModel("models/gemini-3.5-flash")).toBe("gemini-3.5-flash");
    expect(resolveGeminiModel("gemini-4-hydrogen")).toBe("gemini-4-hydrogen");

    // Blocks deprecated & closed-to-new-users IDs (including gemini-2.5-*)
    expect(isDeprecatedGeminiModel("gemini-2.5-flash")).toBe(true);
    expect(isDeprecatedGeminiModel("models/gemini-2.5-pro")).toBe(true);
    expect(isDeprecatedGeminiModel("gemini-3.5-flash-lite")).toBe(false);

    expect(resolveGeminiModel("gemini-2.5-flash")).toBe("gemini-3.5-flash-lite");
    expect(resolveGeminiModel("gemini-2.5-pro")).toBe("gemini-3.5-flash-lite");
    expect(resolveGeminiModel("gemini-1.5-flash")).toBe("gemini-3.5-flash-lite");
    expect(resolveGeminiModel("gemini-2.0-flash")).toBe("gemini-3.5-flash-lite");
    expect(resolveGeminiModel("gemini-pro")).toBe("gemini-3.5-flash-lite");
    expect(resolveGeminiModel("openai/gpt-6-astra")).toBe("gemini-3.5-flash-lite");
    expect(resolveGeminiModel("")).toBe("gemini-3.5-flash-lite");

    expect(getGeminiModelCandidates("gemini-4-hydrogen")).toEqual([
      "gemini-4-hydrogen",
      "gemini-3.5-flash-lite",
      "gemini-3.5-flash",
    ]);
    expect(getGeminiModelCandidates("gemini-2.5-flash")).toEqual([
      "gemini-3.5-flash-lite",
      "gemini-3.5-flash",
    ]);

    expect(isGemini4Model("gemini-4-hydrogen")).toBe(true);
    expect(isGemini4Model("gemini-3.5-flash-lite")).toBe(false);
  });

  it("getTaskTokenCap uses 1400/2400 defaults and respects admin maxTokens with safe JSON floors", () => {
    for (const task of ["analysis", "opponent", "judge", "advisor", "vision"] as const) {
      expect(getTaskTokenCap(task)).toBe(1400);
      expect(getTaskTokenCap(task, { maxTokens: 2200 })).toBe(2200);
      expect(getTaskTokenCap(task, { maxTokens: 4096 })).toBe(4096);
      expect(getTaskTokenCap(task, { maxTokens: 500 })).toBe(800);
      expect(getTaskTokenCap(task, { maxTokens: 100 })).toBe(1400);
      expect(getTaskTokenCap(task, { maxTokens: 9999 })).toBe(1400);
    }

    expect(getTaskTokenCap("verdict")).toBe(2400);
    expect(getTaskTokenCap("verdict", { maxTokens: 1400 })).toBe(2000);
    expect(getTaskTokenCap("verdict", { maxTokens: 3200 })).toBe(3200);
    expect(getTaskTokenCap("verdict", { maxTokens: 4096 })).toBe(4096);
  });

  it("respects primaryProvider=gemini, courtModel, responseMimeType, safe lite thinkingConfig, and Gemini 4 temperature rule", async () => {
    vi.stubEnv("LOVABLE_API_KEY", "lovable-env-key");
    vi.stubEnv("GEMINI_API_KEY", "gemini-env-key");
    vi.stubEnv("OPENAI_API_KEY", "");

    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({ judgeReply: "تم قبول الدفع الشكلي.", caseStrength: 72 }),
    });

    const jsonOut = await callLovableGatewayJson<{ judgeReply: string; caseStrength: number }>({
      task: "judge",
      instructions: "أرجع JSON فقط",
      input: [{ role: "user", content: "وقائع الدعوى" }],
      runtime: {
        primaryProvider: "gemini",
        courtModel: "gemini-3.5-flash-lite",
        maxTokens: 1800,
        temperature: 0.2,
      },
    });

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(jsonOut.modelUsed).toBe("gemini/gemini-3.5-flash-lite");
    expect(jsonOut.data.caseStrength).toBe(72);

    const firstCallArgs = generateContentMock.mock.calls[0]?.[0] as {
      model: string;
      config: Record<string, unknown>;
    };
    expect(firstCallArgs.model).toBe("gemini-3.5-flash-lite");
    expect(firstCallArgs.config["responseMimeType"]).toBe("application/json");
    expect(firstCallArgs.config["maxOutputTokens"]).toBe(1800);
    expect(firstCallArgs.config["temperature"]).toBe(0.2);
    expect(firstCallArgs.config).not.toHaveProperty("thinkingConfig");

    // Gemini 4 model: uses ThinkingLevel.LOW, omits temperature, omits responseMimeType on text call
    generateContentMock.mockResolvedValueOnce({ text: "نص قانوني مباشر" });

    const textOut = await callLovableGatewayText({
      task: "advisor",
      instructions: "أجب باختصار",
      input: [{ role: "user", content: "سؤال" }],
      runtime: {
        primaryProvider: "gemini",
        courtModel: "gemini-4-hydrogen",
        maxTokens: 1600,
        temperature: 0.25,
      },
    });

    expect(textOut.modelUsed).toBe("gemini/gemini-4-hydrogen");
    const secondCallArgs = generateContentMock.mock.calls[1]?.[0] as {
      model: string;
      config: Record<string, unknown>;
    };
    expect(secondCallArgs.model).toBe("gemini-4-hydrogen");
    expect(secondCallArgs.config["thinkingConfig"]).toEqual({ thinkingLevel: "LOW" });
    expect(secondCallArgs.config["thinkingConfig"]).not.toHaveProperty("thinkingBudget");
    expect(secondCallArgs.config).not.toHaveProperty("temperature");
    expect(secondCallArgs.config).not.toHaveProperty("responseMimeType");

    expect(buildGeminiThinkingConfig("gemini-3.5-flash")).toEqual({ thinkingLevel: "LOW" });
    expect(buildGeminiThinkingConfig("gemini-3.5-flash-lite")).toBeUndefined();
    expect(buildGeminiThinkingConfig("gemini-3.1-flash-lite")).toBeUndefined();
  });

  it("automatically falls back on Gemini 404 NOT_FOUND and sanitizes raw Google JSON errors", async () => {
    vi.stubEnv("LOVABLE_API_KEY", "");
    vi.stubEnv("GEMINI_API_KEY", "gemini-env-key");
    vi.stubEnv("OPENAI_API_KEY", "");

    // Case 1: primary model returns 404 -> retries gemini-3.5-flash-lite and succeeds
    generateContentMock
      .mockRejectedValueOnce(
        new Error(
          '{"error":{"code":404,"message":"models/gemini-3.1-flash-lite is not found","status":"NOT_FOUND"}}',
        ),
      )
      .mockResolvedValueOnce({ text: '{"judgeReply":"استجابة بديلة ناجحة"}' });

    const recovered = await callLovableGatewayJson<{ judgeReply: string }>({
      task: "judge",
      instructions: "JSON",
      input: [{ role: "user", content: "سؤال" }],
      runtime: { primaryProvider: "gemini", courtModel: "gemini-3.1-flash-lite" },
    });

    expect(recovered.modelUsed).toBe("gemini/gemini-3.5-flash-lite");
    expect(recovered.data.judgeReply).toBe("استجابة بديلة ناجحة");
    expect(generateContentMock).toHaveBeenCalledTimes(2);

    // Case 2: all Gemini candidates fail with 404 -> clean Arabic error, never leaks raw JSON/URL
    generateContentMock.mockReset();
    generateContentMock.mockRejectedValue(
      new Error(
        '{"error":{"code":404,"message":"This model is no longer available (https://aistudio.google.com/docs/get-started)","status":"NOT_FOUND"}}',
      ),
    );

    let caught: unknown = null;
    try {
      await callLovableGatewayText({
        task: "judge",
        instructions: "x",
        input: [{ role: "user", content: "y" }],
        runtime: { primaryProvider: "gemini", courtModel: "gemini-3.5-flash-lite" },
      });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(AiGatewayError);
    expect((caught as AiGatewayError).message).not.toContain("aistudio.google.com");
    expect((caught as AiGatewayError).message).not.toContain("NOT_FOUND");
    expect((caught as AiGatewayError).message).toContain("النموذج المحدد غير متاح");
  });

  it("passes response_format json_object to OpenAI on callLovableGatewayJson", async () => {
    vi.stubEnv("LOVABLE_API_KEY", "");
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("OPENAI_API_KEY", "openai-env-key");

    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => ({
      ok: true,
      status: 200,
      json: async () => ({
        choices: [{ message: { content: JSON.stringify({ opponentReply: "دفع شكلي" }) } }],
      }),
    }));
    vi.stubGlobal("fetch", fetchMock);

    const out = await callLovableGatewayJson<{ opponentReply: string }>({
      task: "opponent",
      instructions: "أرجع JSON",
      input: [{ role: "user", content: "مرافعة" }],
      runtime: { primaryProvider: "openai", courtModel: "gpt-4o-mini", maxTokens: 1500 },
    });

    expect(out.modelUsed).toBe("openai/gpt-4o-mini");
    expect(out.data.opponentReply).toBe("دفع شكلي");
    const sentBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body || "{}")) as Record<
      string,
      unknown
    >;
    expect(sentBody["response_format"]).toEqual({ type: "json_object" });
    expect(sentBody["max_tokens"]).toBe(1500);
  });

  it("extractJsonFromModelText handles Arabic prose + Markdown fence, introductory {note}, <think> blocks, and rejects truncated JSON", async () => {
    const fenced =
      'بناءً على وقائع الدعوى إليك الرد المهيكل:\n```json\n{"judgeReply":"ما سند الملكية؟","caseStrength":65}\n```\nمع أطيب التحيات.';
    expect(extractJsonFromModelText<{ judgeReply: string; caseStrength: number }>(fenced)).toEqual({
      judgeReply: "ما سند الملكية؟",
      caseStrength: 65,
    });

    const withBracesInIntro =
      'ملاحظة {إجرائية وفق المادة 104} قبل إصدار الرد:\n{"opponentReply":"ندفع بعدم الاختصاص {المكاني} استناداً \\"للمادة 89\\"","proceduralStage":"formal_defense"}';
    expect(
      extractJsonFromModelText<{ opponentReply: string; proceduralStage: string }>(
        withBracesInIntro,
      ),
    ).toEqual({
      opponentReply: 'ندفع بعدم الاختصاص {المكاني} استناداً "للمادة 89"',
      proceduralStage: "formal_defense",
    });

    const withThink =
      '<think>سأحلل الدفع الشكلي {غير صالح كـ JSON} أولاً ثم أصوغ الإجابة</think>\n{"tacticalAdvice":"اطلب مهلة لتقديم أصل السند","legalRisks":["نقص التعميد"]}';
    expect(
      extractJsonFromModelText<{ tacticalAdvice: string; legalRisks: string[] }>(withThink),
    ).toEqual({
      tacticalAdvice: "اطلب مهلة لتقديم أصل السند",
      legalRisks: ["نقص التعميد"],
    });

    expect(extractJsonFromModelText('{"judgeReply":"رد مقطوع بدون إغلاق')).toBeNull();

    vi.stubEnv("LOVABLE_API_KEY", "");
    vi.stubEnv("GEMINI_API_KEY", "gemini-env-key");
    vi.stubEnv("OPENAI_API_KEY", "");
    generateContentMock.mockResolvedValueOnce({ text: '{"judgeReply":"مقطوع' });

    await expect(
      callLovableGatewayJson({
        task: "judge",
        instructions: "JSON",
        input: [{ role: "user", content: "اختبار" }],
        runtime: { primaryProvider: "gemini" },
      }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof AiGatewayError && err.status === 502 && err.code === "invalid_json",
    );
  });
});

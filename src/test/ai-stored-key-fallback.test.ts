import { afterEach, describe, expect, it, vi } from "vitest";

const generateContent = vi.fn(async () => ({ text: "رد المحكمة" }));
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent };
    constructor(public opts: { apiKey: string }) {
      seen.push(opts.apiKey);
    }
  },
}));
const seen: string[] = [];

describe("AI env key fallback without LOVABLE_API_KEY", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    seen.length = 0;
  });

  it("uses GEMINI_API_KEY from env when LOVABLE_API_KEY is unset", async () => {
    vi.stubEnv("LOVABLE_API_KEY", "");
    vi.stubEnv("GEMINI_API_KEY", "AIza-env-key-123");
    vi.stubEnv("OPENAI_API_KEY", "");
    const { callLovableGatewayText } = await import("@/lib/lovable-ai-gateway");
    const out = await callLovableGatewayText({
      task: "judge",
      instructions: "x",
      input: [{ role: "user", content: "y" }],
    });
    expect(seen).toEqual(["AIza-env-key-123"]);
    expect(out.modelUsed).toMatch(/^gemini\//);
  });

  it("refuses to answer when no env key exists", async () => {
    vi.stubEnv("LOVABLE_API_KEY", "");
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("GOOGLE_API_KEY", "");
    vi.stubEnv("GOOGLE_GENERATIVE_AI_API_KEY", "");
    vi.stubEnv("OPENAI_API_KEY", "");
    const { callLovableGatewayText } = await import("@/lib/lovable-ai-gateway");
    await expect(
      callLovableGatewayText({
        task: "judge",
        instructions: "x",
        input: [{ role: "user", content: "y" }],
      }),
    ).rejects.toMatchObject({ code: "missing_key" });
  });

  it("falls back to env GEMINI_API_KEY when the Lovable gateway errors", async () => {
    vi.stubEnv("LOVABLE_API_KEY", "lovable");
    vi.stubEnv("GEMINI_API_KEY", "AIza-env-key-456");
    vi.stubEnv("OPENAI_API_KEY", "");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("bad", { status: 400 })),
    );
    const { callLovableGatewayText } = await import("@/lib/lovable-ai-gateway");
    const out = await callLovableGatewayText({
      task: "judge",
      instructions: "x",
      input: [{ role: "user", content: "y" }],
    });
    expect(seen).toEqual(["AIza-env-key-456"]);
    expect(out.modelUsed).toMatch(/^gemini\//);
  });

  it("uses an OpenAI model on the Lovable responses endpoint for court tasks", async () => {
    const { selectTaskModel } = await import("@/lib/lovable-ai-gateway");
    for (const t of ["analysis", "opponent", "judge", "advisor", "vision", "verdict"] as const) {
      expect(selectTaskModel(t)).toMatch(/^openai\//);
    }
  });
});

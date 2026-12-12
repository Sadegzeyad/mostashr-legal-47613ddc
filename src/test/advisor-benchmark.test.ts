import { describe, expect, it } from "vitest";
import { ADVISOR_BENCHMARK } from "@/lib/advisor-benchmark";
import { DEFAULT_AI_PROMPTS_CONFIG, DEFAULT_AI_RUNTIME_CONFIG } from "@/lib/ai-config";

describe("advisor Yemeni-lawyer methodology", () => {
  const p = DEFAULT_AI_PROMPTS_CONFIG.advisorSystemPrompt;
  it("benchmark has exactly 30 unique questions", () => {
    expect(ADVISOR_BENCHMARK).toHaveLength(30);
    expect(new Set(ADVISOR_BENCHMARK.map((q) => q.question)).size).toBe(30);
  });
  it("default temperature is 0.2", () => expect(DEFAULT_AI_RUNTIME_CONFIG.temperature).toBe(0.2));
  it.each([
    "سؤالين أو ثلاثة على الأكثر",
    "التكييف القانوني",
    "الدفوع الشكلية قبل الموضوعية",
    "قانون الإثبات الشرعي",
    "الصلح والتحكيم والتقاضي",
    "الاختلاف التشريعي (صنعاء مقابل عدن)",
    "لم أجد نص المادة في المراجع",
  ])("prompt requires: %s", (rule) => expect(p).toContain(rule));
});

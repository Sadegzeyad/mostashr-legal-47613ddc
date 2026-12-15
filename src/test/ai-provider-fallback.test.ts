import { describe, expect, it } from "vitest";
import { isGeminiTransientError } from "@/lib/lovable-ai-gateway";

describe("provider fallback on temporary overload", () => {
  it("moves to the next model when the provider reports high demand or a rate limit", () => {
    expect(
      isGeminiTransientError({
        status: 503,
        message: "This model is currently experiencing high demand.",
      }),
    ).toBe(true);
    expect(isGeminiTransientError(new Error('{"error":{"code":429,"status":"RESOURCE_EXHAUSTED"}}'))).toBe(true);
  });

  it("does not treat a rejected key as temporary", () => {
    expect(isGeminiTransientError({ status: 401, message: "API key not valid" })).toBe(false);
  });
});

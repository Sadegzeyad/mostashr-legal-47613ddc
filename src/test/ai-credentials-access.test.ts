import { afterEach, describe, expect, it, vi } from "vitest";

type Result = {
  configured: { gemini: boolean; openai: boolean };
  models: string[];
  message: string;
};
type Handler = (input: {
  data: { action: "status" | "save" | "models"; provider: "gemini" | "openai"; key: string };
  context: { userId: string; supabase: { rpc: () => Promise<{ data: boolean; error: null }> } };
}) => Promise<Result>;

const mock = vi.hoisted(() => ({ handler: null as Handler | null }));

vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const builder = {
      middleware: () => builder,
      inputValidator: () => builder,
      handler: (fn: Handler) => {
        mock.handler = fn;
        return fn;
      },
    };
    return builder;
  },
}));

import "@/lib/ai-credentials.functions";

describe("صلاحيات فحص مفاتيح البيئة", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("غير المشرف لا يصل إلى حالة مفاتيح الخادم", async () => {
    vi.stubEnv("GEMINI_API_KEY", "AIza-secret-should-never-leak");
    const handler = mock.handler;
    if (!handler) throw new Error("Missing handler");
    await expect(
      handler({
        data: { action: "status", provider: "gemini", key: "" },
        context: {
          userId: "ordinary-user",
          supabase: { rpc: async () => ({ data: false, error: null }) },
        },
      }),
    ).rejects.toThrow();
  });

  it("المشرف يرى حالة متغيرات البيئة فقط دون تسريب قيم المفاتيح", async () => {
    vi.stubEnv("GEMINI_API_KEY", "AIza-secret-should-never-leak");
    vi.stubEnv("OPENAI_API_KEY", "");
    const handler = mock.handler;
    if (!handler) throw new Error("Missing handler");
    const result = await handler({
      data: { action: "status", provider: "gemini", key: "" },
      context: {
        userId: "admin-test",
        supabase: { rpc: async () => ({ data: true, error: null }) },
      },
    });
    expect(result.configured).toEqual({ gemini: true, openai: false });
    expect(JSON.stringify(result)).not.toContain("AIza-secret-should-never-leak");
  });

  it("يرفض الحفظ في قاعدة البيانات بعد الاعتماد الحصري على متغيرات البيئة", async () => {
    const handler = mock.handler;
    if (!handler) throw new Error("Missing handler");
    await expect(
      handler({
        data: { action: "save", provider: "gemini", key: "AIza-1234567890123456" },
        context: {
          userId: "admin-test",
          supabase: { rpc: async () => ({ data: true, error: null }) },
        },
      }),
    ).rejects.toThrow("متغيرات بيئة الاستضافة");
  });
});

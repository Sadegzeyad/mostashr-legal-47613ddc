import { getModelProvider } from "@/lib/ai-config";
import { resolveEnvProviderKeys } from "@/lib/server-env.server";

export type ModelTestResult = {
  ok: boolean;
  model: string;
  provider: "gemini" | "lovable" | "openai";
  latencyMs: number;
  message: string;
};

function describeStatus(status: number): string {
  if (status === 400 || status === 404)
    return "اسم النموذج غير صحيح أو لم يعد متاحاً لدى المزود — اختر نموذجاً آخر.";
  if (status === 401 || status === 403) return "رفض المزود المفتاح؛ تحقق من صحة المفتاح وصلاحياته.";
  if (status === 402) return "نفد رصيد مزود الذكاء الاصطناعي؛ اشحن الرصيد ثم أعد الاختبار.";
  if (status === 429) return "بلغ المزود حد الاستخدام المؤقت؛ أعد الاختبار بعد دقيقة.";
  return `المزود لم يستجب بنجاح (رمز ${status}).`;
}

/** يختبر النموذج المختار بعينه دون أي بديل احتياطي، ليعرف المشرف هل يعمل فعلاً. */
export async function testSingleModel(model: string): Promise<ModelTestResult> {
  const provider = getModelProvider(model);
  const keys = resolveEnvProviderKeys();
  const start = Date.now();
  const done = (ok: boolean, message: string): ModelTestResult => ({
    ok,
    model,
    provider,
    latencyMs: Date.now() - start,
    message,
  });
  const key = keys[provider];
  if (!key) {
    const name =
      provider === "gemini" ? "GEMINI_API_KEY" : provider === "openai" ? "OPENAI_API_KEY" : "LOVABLE_API_KEY";
    return done(false, `مفتاح ${name} غير مضبوط على الخادم، لذلك لا يمكن تشغيل هذا النموذج.`);
  }
  const prompt = "أجب بكلمة واحدة: جاهز";
  try {
    let res: Response;
    if (provider === "gemini") {
      res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: { maxOutputTokens: 64 },
          }),
        },
      );
    } else if (provider === "lovable") {
      res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Lovable-API-Key": key },
        body: JSON.stringify({ model, messages: [{ role: "user", content: prompt }] }),
      });
    } else {
      res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({ model, messages: [{ role: "user", content: prompt }], max_tokens: 16 }),
      });
    }
    if (!res.ok) {
      await res.text().catch(() => "");
      return done(false, describeStatus(res.status));
    }
    return done(true, `النموذج ${model} يعمل ويستجيب بنجاح.`);
  } catch {
    return done(false, "تعذّر الوصول إلى المزود من الخادم (مشكلة شبكة)؛ أعد المحاولة.");
  }
}

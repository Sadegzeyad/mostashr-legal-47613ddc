import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import type { Database } from "@/integrations/supabase/types";
import {
  DEFAULT_GEMINI_MODEL,
  PUBLIC_GEMINI_RUNTIME_FALLBACKS,
  AI_MODEL_IDS,
  getGeminiModelCandidates,
  resolveGeminiModel,
  resolveOpenAiModelCandidates,
} from "@/lib/ai-config";
import {
  buildEnvProviderPlan,
  formatMissingProviderKeysMessage,
  type AiExecutionCandidate,
} from "@/lib/ai-provider-cascade.server";
import {
  getServerAiKeyStatus,
  loadServerAiSettings,
  type ServerProviderStatus,
} from "@/lib/ai-server-config";
import {
  buildGeminiThinkingConfig,
  checkSlidingRateLimit,
  formatGeminiClientError,
  isGeminiModelNotFoundError,
} from "@/lib/lovable-ai-gateway";
import { checkUserIsAdmin, resolveSupabasePublicEnv } from "@/lib/rbac";
import { resolvePortableSupabaseConfig } from "@/lib/server-env.server";

async function requireAdminCaller(
  request: Request,
): Promise<{ ok: true; userId: string } | { ok: false; status: number; message: string }> {
  const header = request.headers.get("authorization") || "";
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  if (!token) {
    return {
      ok: false,
      status: 401,
      message: "يجب تسجيل الدخول بصلاحية المشرف للوصول إلى حالة المزودين.",
    };
  }

  const { url, anonKey } = resolveSupabasePublicEnv();
  const portable = resolvePortableSupabaseConfig();
  const effectiveUrl = url || portable.url;
  const effectiveAnon = anonKey || portable.publishableKey;
  if (!effectiveUrl || !effectiveAnon) {
    return { ok: false, status: 500, message: "إعدادات خادم المصادقة غير مكتملة." };
  }

  const scoped = createClient<Database>(effectiveUrl, effectiveAnon, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userRes, error: userErr } = await scoped.auth.getUser(token);
  if (userErr || !userRes?.user) {
    return { ok: false, status: 401, message: "انتهت صلاحية الجلسة؛ يرجى إعادة تسجيل الدخول." };
  }

  const serviceRoleKey = portable.serviceRoleKey;
  const checkClient = serviceRoleKey
    ? createClient<Database>(effectiveUrl, serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : scoped;

  const isAdmin = await checkUserIsAdmin(scoped, userRes.user.id);
  if (!isAdmin) {
    return { ok: false, status: 403, message: "هذه الواجهة مقتصرة على مشرفي المنصة فقط." };
  }

  return { ok: true, userId: userRes.user.id };
}

export interface ProviderStatusWithSource extends ServerProviderStatus {
  source: "env" | "none";
  envConfigured: boolean;
}

function resolveProvidersStatusAndPlan(
  primaryProvider?: "auto" | "gemini" | "lovable" | "openai",
): {
  providers: ProviderStatusWithSource[];
  envCandidates: AiExecutionCandidate[];
} {
  const baseProviders = getServerAiKeyStatus();
  const plan = buildEnvProviderPlan({
    prefer: primaryProvider,
    defaultOrder: ["gemini", "lovable", "openai"],
  });

  const providers: ProviderStatusWithSource[] = baseProviders.map((p) => {
    const envConfigured = Boolean(plan.envKeys[p.id]);
    return {
      ...p,
      configured: envConfigured,
      envConfigured,
      source: envConfigured ? "env" : "none",
    };
  });

  return {
    providers,
    envCandidates: plan.envCandidates,
  };
}

export const Route = createFileRoute("/api/ai-status")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const auth = await requireAdminCaller(request);
        if (!auth.ok) {
          return new Response(JSON.stringify({ error: auth.message }), {
            status: auth.status,
            headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
          });
        }

        const settings = await loadServerAiSettings();
        const { providers } = resolveProvidersStatusAndPlan(settings.runtime.primaryProvider);
        return new Response(
          JSON.stringify({
            providers,
            activeProvidersCount: providers.filter((p) => p.configured).length,
            priorityOrder: "env-only",
            runtime: settings.runtime,
          }),
          {
            headers: {
              "Content-Type": "application/json",
              "Cache-Control": "no-store",
            },
          },
        );
      },
      POST: async ({ request }) => {
        const auth = await requireAdminCaller(request);
        if (!auth.ok) {
          return new Response(JSON.stringify({ ok: false, message: auth.message }), {
            status: auth.status,
            headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
          });
        }

        const rate = checkSlidingRateLimit(`ai-status:${auth.userId}`, 12, 60_000);
        if (!rate.allowed) {
          return new Response(
            JSON.stringify({
              ok: false,
              message: `تم تجاوز الحد المسموح لفحص الاتصال؛ أعد المحاولة بعد ${rate.retryAfterSec} ثانية.`,
            }),
            {
              status: 429,
              headers: {
                "Content-Type": "application/json",
                "Cache-Control": "no-store",
                "Retry-After": String(rate.retryAfterSec),
              },
            },
          );
        }

        const body = (await request.json().catch(() => null)) as { model?: unknown } | null;
        const requestedModel =
          body && typeof body.model === "string" ? body.model.trim().slice(0, 120) : "";
        if (requestedModel) {
          const { testSingleModel } = await import("@/lib/ai-model-test.server");
          const result = await testSingleModel(requestedModel);
          return new Response(
            JSON.stringify({ ...result, providerUsed: `${result.provider}/${result.model}` }),
            { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } },
          );
        }

        const settings = await loadServerAiSettings();
        const { providers, envCandidates } = resolveProvidersStatusAndPlan(
          settings.runtime.primaryProvider,
        );

        const start = Date.now();
        if (envCandidates.length === 0) {
          return new Response(
            JSON.stringify({
              ok: false,
              providerUsed: "local-fallback",
              latencyMs: Date.now() - start,
              message: formatMissingProviderKeysMessage(),
              providers,
            }),
            {
              headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
            },
          );
        }

        let lastErrorMessage = "";

        for (const candidate of envCandidates) {
          try {
            if (candidate.provider === "gemini") {
              const ai = new GoogleGenAI({
                apiKey: candidate.apiKey,
                httpOptions: { headers: { "User-Agent": "aistudio-build" } },
              });
              const primaryGeminiModel = resolveGeminiModel(
                settings.runtime.advisorModel || settings.runtime.courtModel,
                DEFAULT_GEMINI_MODEL,
              );
              const geminiCandidates = Array.from(
                new Set([
                  ...getGeminiModelCandidates(primaryGeminiModel),
                  ...PUBLIC_GEMINI_RUNTIME_FALLBACKS,
                ]),
              );

              for (let idx = 0; idx < geminiCandidates.length; idx += 1) {
                const geminiModel = geminiCandidates[idx]!;
                const pingGemini = async (allowThinking: boolean) => {
                  const thinkingConfig = allowThinking
                    ? buildGeminiThinkingConfig(geminiModel, ThinkingLevel)
                    : undefined;
                  return ai.models.generateContent({
                    model: geminiModel,
                    config: {
                      maxOutputTokens: 32,
                      ...(thinkingConfig ? { thinkingConfig } : {}),
                    },
                    contents: [{ role: "user", parts: [{ text: "أجب بكلمة واحدة: جاهز" }] }],
                  });
                };
                try {
                  const res = await pingGemini(true);
                  if (res.text) {
                    return new Response(
                      JSON.stringify({
                        ok: true,
                        providerUsed: `gemini/${geminiModel}`,
                        keySource: "env",
                        latencyMs: Date.now() - start,
                        message: "الاتصال بمحرك Google Gemini يعمل بنجاح عبر متغيرات بيئة الخادم.",
                        providers,
                      }),
                      {
                        headers: {
                          "Content-Type": "application/json",
                          "Cache-Control": "no-store",
                        },
                      },
                    );
                  }
                } catch (err) {
                  if (/\b400\b|INVALID_ARGUMENT/i.test(String(err ?? ""))) {
                    try {
                      const res = await pingGemini(false);
                      if (res.text) {
                        return new Response(
                          JSON.stringify({
                            ok: true,
                            providerUsed: `gemini/${geminiModel}`,
                            keySource: "env",
                            latencyMs: Date.now() - start,
                            message:
                              "الاتصال بمحرك Google Gemini يعمل بنجاح عبر متغيرات بيئة الخادم.",
                            providers,
                          }),
                          {
                            headers: {
                              "Content-Type": "application/json",
                              "Cache-Control": "no-store",
                            },
                          },
                        );
                      }
                    } catch (retryErr) {
                      lastErrorMessage = formatGeminiClientError(retryErr).message;
                      if (
                        isGeminiModelNotFoundError(retryErr) &&
                        idx < geminiCandidates.length - 1
                      ) {
                        continue;
                      }
                      break;
                    }
                  }
                  lastErrorMessage = formatGeminiClientError(err).message;
                  if (isGeminiModelNotFoundError(err) && idx < geminiCandidates.length - 1) {
                    continue;
                  }
                  break;
                }
              }
            }

            if (candidate.provider === "lovable") {
              const { readGatewayText } = await import("@/lib/gateway-stream.server");
              const reply = await readGatewayText({
                model: AI_MODEL_IDS.lovableDefault,
                input: [{ role: "user", content: "أجب بكلمة واحدة: جاهز" }],
              });
              if (reply) {
                return new Response(
                  JSON.stringify({
                    ok: true,
                    providerUsed: "lovable",
                    keySource: "env",
                    latencyMs: Date.now() - start,
                    message:
                      "الاتصال ببوابة Lovable AI Gateway يعمل بنجاح عبر متغيرات بيئة الخادم.",
                    providers,
                  }),
                  { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } },
                );
              }
              lastErrorMessage = "تعذّر إتمام فحص بوابة الذكاء الاصطناعي.";
            }

            if (candidate.provider === "openai") {
              const openaiCandidates = resolveOpenAiModelCandidates(
                settings.runtime.advisorModel || settings.runtime.courtModel,
                AI_MODEL_IDS.openaiLight,
              );
              for (const openaiModel of openaiCandidates) {
                const up = await fetch("https://api.openai.com/v1/chat/completions", {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${candidate.apiKey}`,
                  },
                  body: JSON.stringify({
                    model: openaiModel,
                    messages: [{ role: "user", content: "OK" }],
                    max_tokens: 10,
                  }),
                });
                if (up.ok) {
                  return new Response(
                    JSON.stringify({
                      ok: true,
                      providerUsed: `openai/${openaiModel}`,
                      keySource: "env",
                      latencyMs: Date.now() - start,
                      message: "الاتصال بخدمة OpenAI API يعمل بنجاح عبر متغيرات بيئة الخادم.",
                      providers,
                    }),
                    {
                      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
                    },
                  );
                }
                lastErrorMessage =
                  up.status === 401 || up.status === 403
                    ? "مفتاح OPENAI_API_KEY المضبوط في متغيرات البيئة غير صالح أو غير مخوّل."
                    : `تعذّر الاتصال بخدمة OpenAI (${up.status}).`;
                if (up.status !== 404 && up.status !== 400) break;
              }
            }
          } catch (err) {
            lastErrorMessage =
              err instanceof Error ? err.message : "تعذّر الاتصال بمزوّد الذكاء الاصطناعي.";
          }
        }

        return new Response(
          JSON.stringify({
            ok: false,
            providerUsed: "none",
            latencyMs: Date.now() - start,
            message:
              lastErrorMessage || "تعذّر الحصول على استجابة من المزودات المضبوطة في متغيرات البيئة.",
            providers,
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
          },
        );
      },
    },
  },
});

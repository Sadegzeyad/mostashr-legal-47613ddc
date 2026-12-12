import { createClient } from "@supabase/supabase-js";
import { streamResponse, GatewayError, type ResponsesInputItem } from "@lovable.dev/ai-gateway";
import { buildAdvisorMediaMessages, parseOwnedAdvisorAttachments } from "@/lib/advisor-attachments.server";
import type { AdvisorAttachment } from "@/lib/advisor-attachments";
import { getRequestUserId } from "@/lib/request-user.server";
import { createFileRoute } from "@tanstack/react-router";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import {
  DEFAULT_GEMINI_MODEL,
  PUBLIC_GEMINI_RUNTIME_FALLBACKS,
  AI_MODEL_IDS,
  AI_UNAVAILABLE_USER_MESSAGE,
  getGeminiModelCandidates,
  isGemini4Model,
  resolveGeminiModel,
} from "@/lib/ai-config";
import { formatMissingProviderKeysMessage } from "@/lib/ai-provider-cascade.server";
import {
  buildProviderOrder,
  prepareAdvisorExecution,
  type AdvisorMessage,
} from "@/lib/advisor-pipeline.server";
import {
  ADVISOR_SOURCES_HEADER,
  buildPostStreamVerificationNotice,
  encodeAdvisorSourcesHeader,
} from "@/lib/project-knowledge-rag";
import { verifyLegalCitations } from "@/lib/yemeni-legal-rag";
import {
  buildGeminiThinkingConfig,
  checkSlidingRateLimit,
  getClientRateLimitKey,
  isGeminiModelNotFoundError,
} from "@/lib/lovable-ai-gateway";

export type ChatMessage = AdvisorMessage & { attachments?: AdvisorAttachment[] };

const MAX_HISTORY_MESSAGES = 20;
const MAX_MESSAGE_CHARS = 4000;
const PROMPT_INJECTION_MARKERS_RE =
  /(?:<\|(?:system|im_start|im_end|assistant|developer|endoftext)\|>|^\s*(?:\[\s*(?:SYSTEM|DEVELOPER|INSTRUCTIONS?)\s*\]|###\s*(?:SYSTEM|DEVELOPER|INSTRUCTIONS?)\b|(?:system|developer)\s*:))/gim;

function stripControlChars(value: string): string {
  let out = "";
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (
      (code >= 0 && code <= 8) ||
      code === 11 ||
      code === 12 ||
      (code >= 14 && code <= 31) ||
      code === 127
    ) {
      continue;
    }
    out += value[i];
  }
  return out;
}

function sanitizeContent(raw: unknown): string {
  const cleaned = stripControlChars(String(raw ?? ""))
    .replace(PROMPT_INJECTION_MARKERS_RE, "")
    .trim();
  return cleaned.slice(0, MAX_MESSAGE_CHARS);
}

export function sanitizeChatMessages(
  raw: unknown,
  userId?: string,
): { ok: true; messages: ChatMessage[]; latestUserQuery: string } | { ok: false; error: string } {
  if (!Array.isArray(raw) || raw.length === 0) {
    return { ok: false, error: "يجب إرسال رسالة استفسار واحدة على الأقل." };
  }

  const normalized: ChatMessage[] = [];
  for (const item of raw.slice(-MAX_HISTORY_MESSAGES * 2)) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const role = (item as { role?: unknown }).role;
    // نرفض أي أدوار نظامية أو غير مصرح بها (مثل system أو developer) ولا نقبل سوى user و assistant
    if (role !== "user" && role !== "assistant") continue;

    let attachments: AdvisorAttachment[] = [];
    if (role === "user" && (item as { attachments?: unknown }).attachments !== undefined) {
      if (!userId) return { ok: false, error: "يرجى تسجيل الدخول لقراءة المرفق." };
      try { attachments = parseOwnedAdvisorAttachments((item as { attachments?: unknown }).attachments, userId); }
      catch (error) { return { ok: false, error: error instanceof Error ? error.message : "المرفق غير صالح." }; }
    }
    const content = sanitizeContent((item as { content?: unknown }).content) || (attachments.length ? "حلّل المرفق من الناحية القانونية اليمنية." : "");
    if (!content) continue;

    // تجاهل أي رد مساعد في بداية السياق بدون سؤال مستخدم سابق
    if (normalized.length === 0 && role === "assistant") continue;

    // دمج الرسائل المتتالية من نفس الدور لمنع تزوير تسلسل أدوار متكررة
    const prev = normalized[normalized.length - 1];
    if (prev && prev.role === role) {
      prev.content = `${prev.content}\n${content}`.slice(0, MAX_MESSAGE_CHARS);
      if (attachments.length) {
        if (prev.attachments?.length) return { ok: false, error: "يمكن إرفاق ملف واحد بكل سؤال." };
        prev.attachments = attachments;
      }
    } else {
      normalized.push({ role, content, ...(attachments.length ? { attachments } : {}) });
    }
  }

  const trimmed = normalized.slice(-MAX_HISTORY_MESSAGES);
  while (trimmed.length > 0 && trimmed[0].role !== "user") {
    trimmed.shift();
  }

  if (trimmed.length === 0) {
    return { ok: false, error: "لم يتم العثور على رسالة مستخدم صالحة." };
  }

  const last = trimmed[trimmed.length - 1];
  if (last.role !== "user") {
    return { ok: false, error: "يجب أن تنتهي المحادثة بسؤال من المستخدم." };
  }

  return {
    ok: true,
    messages: trimmed,
    latestUserQuery: last.content,
  };
}

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const userId = await getRequestUserId(request);
        if (!userId) {
          return new Response("يرجى تسجيل الدخول لاستخدام المستشار الذكي.", {
            status: 401,
            headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
          });
        }
        const ipKey = getClientRateLimitKey(request);
        const userRate = checkSlidingRateLimit(`advisor-chat:user:${userId}`, 25, 60_000);
        const ipRate = checkSlidingRateLimit(`advisor-chat:ip:${ipKey}`, 25, 60_000);
        if (!userRate.allowed || !ipRate.allowed) {
          const retryAfterSec = Math.max(userRate.retryAfterSec, ipRate.retryAfterSec);
          return new Response(
            `تم تجاوز الحد المؤقت لرسائل المستشار الذكي. يرجى الانتظار ${retryAfterSec} ثانية.`,
            {
              status: 429,
              headers: {
                "Content-Type": "text/plain; charset=utf-8",
                "Retry-After": String(retryAfterSec),
                "Cache-Control": "no-store",
              },
            },
          );
        }

        let rawBody: unknown;
        try {
          rawBody = await request.json();
        } catch {
          return new Response("صيغة الطلب غير صالحة.", {
            status: 400,
            headers: { "Content-Type": "text/plain; charset=utf-8" },
          });
        }

        const sanitized = sanitizeChatMessages(
          rawBody && typeof rawBody === "object"
            ? (rawBody as { messages?: unknown }).messages
            : null,
          userId,
        );
        if (!sanitized.ok) {
          return new Response(sanitized.error, {
            status: 400,
            headers: { "Content-Type": "text/plain; charset=utf-8" },
          });
        }

        const { messages: trimmedMessages, latestUserQuery } = sanitized;

        const storageClient = createClient(
          process.env["SUPABASE_URL"] || import.meta.env["VITE_SUPABASE_URL"],
          process.env["SUPABASE_PUBLISHABLE_KEY"] || import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"],
          { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: request.headers.get("authorization") || "" } } },
        );
        let mediaMessages;
        try { mediaMessages = await buildAdvisorMediaMessages(trimmedMessages, storageClient); }
        catch (error) {
          return new Response(error instanceof Error ? error.message : "تعذّر قراءة المرفق.", { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
        }
        // Attachments are evidence only; retrieval continues to use the original question.
        const prepared = await prepareAdvisorExecution({ latestUserQuery });
        const {
          runtime,
          unifiedRag,
          instructions,
          allowedCitations,
          keys: { geminiKey, lovableKey, openaiKey },
        } = prepared;

        const responseHeaders: Record<string, string> = {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-store",
        };
        if (unifiedRag && unifiedRag.sources.length > 0) {
          responseHeaders[ADVISOR_SOURCES_HEADER] = encodeAdvisorSourcesHeader(unifiedRag.sources);
          responseHeaders["Access-Control-Expose-Headers"] = ADVISOR_SOURCES_HEADER;
        }

        const { finalizeGroundedAnswer } = await import("@/lib/legal-grounding.server");
        if (prepared.directAnswer) return new Response(prepared.directAnswer,{headers:responseHeaders});
        if (prepared.selectedKey) {
          try {
            const { runOwnProvider } = await import("@/lib/ai-provider-keys.server");
            const selected = prepared.selectedKey;
            const messages = mediaMessages.map(m => ({role:m.role,content:selected.provider === "gemini" ? m.parts : m.role === "assistant" ? m.content : m.parts.map(part => "text" in part ? {type:"text",text:part.text} : selected.provider === "anthropic" ? {type:"image",source:{type:"base64",media_type:part.inlineData.mimeType,data:part.inlineData.data}} : {type:"image_url",image_url:{url:`data:${part.inlineData.mimeType};base64,${part.inlineData.data}`}})}));
            const answer = await runOwnProvider({...selected,instructions,messages,maxTokens:runtime.maxTokens,temperature:runtime.temperature});
            return new Response(await finalizeGroundedAnswer(answer),{headers:responseHeaders});
          } catch (error) {return new Response(error instanceof Error ? error.message : AI_UNAVAILABLE_USER_MESSAGE,{status:503,headers:responseHeaders});}
        }

        if (!geminiKey && !lovableKey && !openaiKey) {
          return new Response(formatMissingProviderKeysMessage(), {
            status: 500,
            headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
          });
        }

        for (const provider of buildProviderOrder(runtime.primaryProvider)) {
          // 1. Lovable AI Gateway (Streaming)
          if (provider === "lovable" && lovableKey) {
            try {
              const input: ResponsesInputItem[] = mediaMessages.map((message) => message.role === "assistant"
                ? { role: "assistant", content: message.content }
                : { role: "user", content: message.parts.map((part) => "text" in part
                    ? { type: "input_text" as const, text: part.text }
                    : { type: "input_image" as const, image_url: `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`, detail: "auto" as const }) });
              const stream = await streamResponse({
                model: AI_MODEL_IDS.lovableDefault,
                instructions,
                input,
                reasoning: { effort: "medium" },
              }, { signal: request.signal });
              const enc = new TextEncoder();
              return new Response(new ReadableStream<Uint8Array>({
                async start(controller) {
                  let fullOutput = "";
                  try {
                    for await (const event of stream) {
                      if (event.type === "response.output_text.delta") {
                        fullOutput += event.delta;
                        // Buffer until every citation is checked.
                      }
                    }
                    if (fullOutput.trim()) controller.enqueue(enc.encode(await finalizeGroundedAnswer(fullOutput)));
                    if (!fullOutput.trim()) controller.enqueue(enc.encode(AI_UNAVAILABLE_USER_MESSAGE));
                  } catch {
                    if (!request.signal.aborted) controller.enqueue(enc.encode(`\n\n${AI_UNAVAILABLE_USER_MESSAGE}`));
                  } finally { controller.close(); }
                },
              }), { headers: responseHeaders });
            } catch (error) {
              // Unknown billed outcomes are not replayed through a second provider.
              if (error instanceof GatewayError && (error.outcome === "unknown" || error.httpStatus === 402 || error.httpStatus === 429)) {
                return new Response(AI_UNAVAILABLE_USER_MESSAGE, { status: error.httpStatus === 429 ? 429 : 503, headers: responseHeaders });
              }
            }
          }

          // 2. Google Gemini SDK (Streaming)
          if (provider === "gemini" && geminiKey) {
            const ai = new GoogleGenAI({
              apiKey: geminiKey,
              httpOptions: { headers: { "User-Agent": "aistudio-build" } },
            });
            const primaryGeminiModel = resolveGeminiModel(
              runtime.advisorModel,
              DEFAULT_GEMINI_MODEL,
            );
            const geminiCandidates = Array.from(
              new Set([
                ...getGeminiModelCandidates(primaryGeminiModel),
                ...PUBLIC_GEMINI_RUNTIME_FALLBACKS,
              ]),
            );

            for (let idx = 0; idx < geminiCandidates.length; idx += 1) {
              const geminiModel = geminiCandidates[idx];
              if (!geminiModel) continue;
              try {
                const thinkingConfig = buildGeminiThinkingConfig(geminiModel, ThinkingLevel);
                const geminiConfig: {
                  systemInstruction: string;
                  maxOutputTokens: number;
                  temperature?: number;
                  thinkingConfig?: { thinkingLevel: ThinkingLevel };
                } = {
                  systemInstruction: instructions,
                  maxOutputTokens: runtime.maxTokens,
                };
                if (!isGemini4Model(geminiModel)) {
                  geminiConfig.temperature = runtime.temperature;
                }
                if (thinkingConfig) {
                  geminiConfig.thinkingConfig = thinkingConfig;
                }

                const stream = await ai.models.generateContentStream({
                  model: geminiModel,
                  config: geminiConfig,
                  contents: mediaMessages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: m.parts })),
                });

                const enc = new TextEncoder();
                const readable = new ReadableStream<Uint8Array>({
                  async start(controller) {
                    let fullOutput = "";
                    try {
                      for await (const chunk of stream) {
                        if (chunk.text) {
                          fullOutput += chunk.text;
                          // Buffer until every citation is checked.
                        }
                      }
                      if (fullOutput.trim()) controller.enqueue(enc.encode(await finalizeGroundedAnswer(fullOutput)));
                      controller.close();
                    } catch (err) {
                      controller.error(err);
                    }
                  },
                });

                return new Response(readable, {
                  headers: responseHeaders,
                });
              } catch (err) {
                const msg = err instanceof Error ? err.message : String(err ?? "");
                const isUnavailable = /\b503\b|UNAVAILABLE|high demand/i.test(msg);
                if (
                  (isGeminiModelNotFoundError(err) || isUnavailable) &&
                  idx < geminiCandidates.length - 1
                ) {
                  continue;
                }
                break;
              }
            }
          }

          // 3. OpenAI API
          if (provider === "openai" && openaiKey) {
            try {
              const openaiModel = runtime.advisorModel.startsWith("gpt-")
                ? runtime.advisorModel
                : AI_MODEL_IDS.openaiDefault;
              const res = await fetch("https://api.openai.com/v1/chat/completions", {
                method: "POST",
                signal: request.signal,
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${openaiKey}`,
                },
                body: JSON.stringify({
                  model: openaiModel,
                  messages: [{ role: "system", content: instructions }, ...mediaMessages.map((message) => ({
                    role: message.role,
                    content: message.role === "assistant" ? message.content : message.parts.map((part) => "text" in part
                      ? { type: "text", text: part.text }
                      : { type: "image_url", image_url: { url: `data:${part.inlineData.mimeType};base64,${part.inlineData.data}` } }),
                  }))],
                  temperature: runtime.temperature,
                  max_tokens: runtime.maxTokens,
                }),
              });
              if (res.ok) {
                const json = await res.json();
                const rawText = String(json.choices?.[0]?.message?.content || "");
                const finalText = runtime.enableRagForAdvisor
                  ? verifyLegalCitations(rawText, allowedCitations).sanitizedText
                  : rawText;
                return new Response(await finalizeGroundedAnswer(rawText), {
                  headers: responseHeaders,
                });
              }
            } catch {
              // fallback
            }
          }
        }

        return new Response(AI_UNAVAILABLE_USER_MESSAGE, {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
        });
      },
    },
  },
});

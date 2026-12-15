import type { ThinkingLevel } from "@google/genai";
import {
  DEFAULT_GEMINI_MODEL,
  PUBLIC_GEMINI_RUNTIME_FALLBACKS,
  AI_MODEL_IDS,
  AI_UNAVAILABLE_USER_MESSAGE,
  getGeminiModelCandidates,
  isGemini4Model,
  resolveGeminiModel,
  resolveOpenAiModelCandidates,
  type AiProviderPreference,
  type AiRuntimeConfig,
} from "@/lib/ai-config";
import {
  buildEnvProviderPlan,
  formatMissingProviderKeysMessage,
  type AiExecutionCandidate,
} from "@/lib/ai-provider-cascade.server";
import type { CourtMessage } from "@/lib/virtual-court-types";

export type GatewayErrorCode =
  "missing_key" | "rate_limited" | "quota_exceeded" | "gateway_error" | "invalid_json";

export class AiGatewayError extends Error {
  readonly status: number;
  readonly code: GatewayErrorCode;
  readonly retryable: boolean;

  constructor(
    message: string,
    opts: { status: number; code: GatewayErrorCode; retryable?: boolean },
  ) {
    super(message);
    this.name = "AiGatewayError";
    this.status = opts.status;
    this.code = opts.code;
    this.retryable = opts.retryable ?? (opts.status >= 500 || opts.status === 429);
  }
}

export type CourtAiTask = "analysis" | "opponent" | "judge" | "advisor" | "vision" | "verdict";

const TASK_TOKEN_CAPS: Record<CourtAiTask, number> = {
  analysis: 1400,
  opponent: 1400,
  judge: 1400,
  advisor: 1400,
  vision: 1400,
  verdict: 2400,
};

export function selectTaskModel(task: CourtAiTask, runtime?: Partial<AiRuntimeConfig>): string {
  // /v1/responses serves OpenAI models only; other ids return HTTP 400.
  const configured = runtime?.courtModel?.trim() || "";
  if (task === "verdict" && configured.startsWith("openai/")) return configured;
  return AI_MODEL_IDS.lovableDefault;
}

export function getTaskTokenCap(task: CourtAiTask, runtime?: Partial<AiRuntimeConfig>): number {
  const cap = TASK_TOKEN_CAPS[task];
  const configured = runtime?.maxTokens;
  if (
    typeof configured === "number" &&
    Number.isFinite(configured) &&
    configured >= 400 &&
    configured <= 4096
  ) {
    const rounded = Math.round(configured);
    if (task === "verdict") {
      return Math.min(4096, Math.max(2000, rounded));
    }
    return Math.min(4096, Math.max(800, rounded));
  }
  return cap;
}

export function buildGeminiThinkingConfig(
  model: string,
  thinkingLevelEnum?: { MINIMAL?: ThinkingLevel; LOW?: ThinkingLevel },
): { thinkingLevel: ThinkingLevel } | undefined {
  const normalized = model.trim().toLowerCase();
  // Lightweight *-flash-lite models run natively with minimal/zero thinking; avoid forcing thinkingConfig
  if (normalized.includes("-lite")) {
    return undefined;
  }
  if (normalized.startsWith("gemini-3") || normalized.startsWith("gemini-4")) {
    return {
      thinkingLevel: thinkingLevelEnum?.LOW ?? ("LOW" as ThinkingLevel),
    };
  }
  return undefined;
}

export function isGeminiModelNotFoundError(err: unknown): boolean {
  const status =
    typeof err === "object" && err !== null && "status" in err
      ? Number((err as { status?: unknown }).status)
      : NaN;
  if (status === 404) return true;
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return /\b404\b|NOT_FOUND|no longer available|is not found/i.test(msg);
}

/** ضغط مؤقت أو مهلة لدى المزود: يُجرَّب النموذج البديل التالي بدل إسقاط الطلب. */
export function isGeminiTransientError(err: unknown): boolean {
  const status =
    typeof err === "object" && err !== null && "status" in err
      ? Number((err as { status?: unknown }).status)
      : NaN;
  if (status === 429 || status === 500 || status === 503 || status === 504) return true;
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return /\b(?:429|500|503|504)\b|UNAVAILABLE|RESOURCE_EXHAUSTED|DEADLINE_EXCEEDED|high demand|overloaded|timed? ?out|aborted/i.test(
    msg,
  );
}

export function formatGeminiClientError(err: unknown): AiGatewayError {
  const status =
    typeof err === "object" && err !== null && "status" in err
      ? Number((err as { status?: unknown }).status)
      : NaN;
  const msg = err instanceof Error ? err.message : String(err ?? "");

  if (status === 429 || /\b429\b|RESOURCE_EXHAUSTED/i.test(msg)) {
    return new AiGatewayError(
      "تم تجاوز حد الطلبات المؤقت لمحرك الذكاء الاصطناعي، يرجى إعادة المحاولة بعد قليل.",
      { status: 429, code: "rate_limited", retryable: true },
    );
  }
  if (isGeminiModelNotFoundError(err)) {
    return new AiGatewayError(
      "النموذج المحدد غير متاح حالياً لدى مزود الذكاء الاصطناعي؛ يرجى التحقق من إعدادات النماذج أو إعادة المحاولة.",
      { status: 503, code: "gateway_error", retryable: true },
    );
  }
  if (/API_KEY_INVALID/i.test(msg)) {
    return new AiGatewayError(
      "مفتاح Google Gemini المضبوط في متغيرات بيئة الخادم (GEMINI_API_KEY) غير صالح أو منتهي الصلاحية؛ تأكد من تحديثه دون علامات اقتباس.",
      {
        status: 503,
        code: "gateway_error",
        retryable: false,
      },
    );
  }
  if (status === 403 || /\b403\b|PERMISSION_DENIED/i.test(msg)) {
    return new AiGatewayError(
      "رفضت Google مفتاح الخادم (403 PERMISSION_DENIED): تأكد أن مفتاح GEMINI_API_KEY غير مقيّد بنطاق متصفح (HTTP Referrers) وأن واجهة Generative Language API مفعّلة.",
      {
        status: 503,
        code: "gateway_error",
        retryable: false,
      },
    );
  }
  if (status === 401 || /\b401\b/i.test(msg)) {
    return new AiGatewayError(
      "تعذّر التحقق من صلاحية مفتاح محرك الذكاء الاصطناعي في متغيرات بيئة الخادم (401).",
      {
        status: 503,
        code: "gateway_error",
        retryable: false,
      },
    );
  }
  if (status === 400 || /\b400\b|INVALID_ARGUMENT/i.test(msg)) {
    return new AiGatewayError("تعذّر معالجة الطلب لدى مزود الذكاء الاصطناعي، يرجى إعادة المحاولة.", {
      status: 503,
      code: "gateway_error",
      retryable: true,
    });
  }
  return new AiGatewayError(
    "تعذّر الاتصال بمحرك الذكاء الاصطناعي حالياً، يرجى إعادة المحاولة بعد قليل.",
    { status: 503, code: "gateway_error", retryable: true },
  );
}

// ======================================================
// Sliding-window Rate Limiter & Idempotency Cache
// ======================================================

const rateWindowMap = new Map<string, number[]>();
const idempotencyCache = new Map<string, { expiresAt: number; value: unknown }>();

export function checkSlidingRateLimit(
  clientKey: string,
  limit = 24,
  windowMs = 60_000,
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const key = clientKey || "anonymous";
  const timestamps = (rateWindowMap.get(key) || []).filter((ts) => now - ts < windowMs);
  if (timestamps.length >= limit) {
    const oldest = timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    rateWindowMap.set(key, timestamps);
    return { allowed: false, retryAfterSec };
  }
  timestamps.push(now);
  rateWindowMap.set(key, timestamps);
  return { allowed: true, retryAfterSec: 0 };
}

export function getIdempotentResult<T>(key?: string | null): T | null {
  if (!key) return null;
  const hit = idempotencyCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    idempotencyCache.delete(key);
    return null;
  }
  return hit.value as T;
}

export function setIdempotentResult(
  key: string | null | undefined,
  value: unknown,
  ttlMs = 90_000,
): void {
  if (!key) return;
  if (idempotencyCache.size > 200) {
    const now = Date.now();
    for (const [k, v] of idempotencyCache.entries()) {
      if (now > v.expiresAt) idempotencyCache.delete(k);
    }
  }
  idempotencyCache.set(key, { expiresAt: Date.now() + ttlMs, value });
}

export function clearGatewayCachesForTests(): void {
  rateWindowMap.clear();
  idempotencyCache.clear();
}

export function getClientRateLimitKey(request: Request, verifiedUserId?: string | null): string {
  if (verifiedUserId) {
    return `user:${verifiedUserId}`;
  }
  const rawIp =
    request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("cf-connecting-ip")?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "";
  const sanitizedIp = rawIp.replace(/[^0-9a-fA-F.:_-]/g, "").slice(0, 64);
  return sanitizedIp || "local-client";
}

// ======================================================
// Cumulative Summary Builder (Anti-Full-Transcript Replay)
// ======================================================

export function buildCumulativeCaseSummary(params: {
  existingSummary?: string;
  transcript: Array<Pick<CourtMessage, "role" | "content" | "file">>;
  keepTail?: number;
}): { summary: string; recentTranscript: Array<Pick<CourtMessage, "role" | "content" | "file">> } {
  const keepTail = params.keepTail ?? 4;
  // Filter to official record only (user, opponent, judge)
  const official = (params.transcript || []).filter(
    (m) => m.role === "user" || m.role === "opponent" || m.role === "judge",
  );

  if (official.length <= keepTail) {
    return {
      summary: (params.existingSummary || "").trim(),
      recentTranscript: official,
    };
  }

  const older = official.slice(0, official.length - keepTail);
  const recentTranscript = official.slice(-keepTail);
  const olderLines = older.map((m) => {
    const speaker = m.role === "judge" ? "القاضي" : m.role === "opponent" ? "الخصم" : "المستخدم";
    const snippet = (m.content || "").replace(/\s+/g, " ").trim().slice(0, 140);
    const fileNote = m.file?.name ? ` [مرفق: ${m.file.name}]` : "";
    return `- ${speaker}${fileNote}: ${snippet}`;
  });

  const combined = [params.existingSummary?.trim(), ...olderLines]
    .filter(Boolean)
    .join("\n")
    .slice(-1400);

  return { summary: combined, recentTranscript };
}

// ======================================================
// Lovable AI Gateway Callers (Zero Fake/Fallback Replies)
// ======================================================

export type GatewayMessageContent =
  string | Array<{ type: "input_text"; text: string } | { type: "input_image"; image_url: string }>;

export interface GatewayCallParams {
  task: CourtAiTask;
  instructions: string;
  input: Array<{ role: "user" | "assistant"; content: GatewayMessageContent }>;
  runtime?: Partial<AiRuntimeConfig>;
  temperature?: number;
  responseFormat?: "text" | "json";
}

function extractGatewayText(json: Record<string, unknown>): string {
  if (typeof json.output_text === "string" && json.output_text.trim()) {
    return json.output_text;
  }
  if (Array.isArray(json.output)) {
    const parts: string[] = [];
    for (const item of json.output) {
      if (item && typeof item === "object" && "content" in item && Array.isArray(item.content)) {
        for (const c of item.content) {
          if (c && typeof c === "object" && "text" in c && typeof c.text === "string") {
            parts.push(c.text);
          }
        }
      }
    }
    if (parts.length > 0) return parts.join("\n");
  }
  const choices = json.choices as Array<{ message?: { content?: string } }> | undefined;
  if (choices?.[0]?.message?.content) {
    return choices[0].message.content;
  }
  const candidates = json.candidates as
    Array<{ content?: { parts?: Array<{ text?: string }> } }> | undefined;
  if (candidates?.[0]?.content?.parts?.[0]?.text) {
    return candidates[0].content.parts[0].text;
  }
  return "";
}

export async function callLovableGatewayText(params: GatewayCallParams): Promise<{
  text: string;
  modelUsed: string;
}> {
  const model = selectTaskModel(params.task, params.runtime);
  const maxOutputTokens = getTaskTokenCap(params.task, params.runtime);
  const temperature = params.temperature ?? Math.min(0.4, params.runtime?.temperature ?? 0.3);

  const plan = buildEnvProviderPlan({
    prefer: params.runtime?.primaryProvider,
    defaultOrder: ["lovable", "openai", "gemini"],
    excludeProviders: params.task === "vision" ? ["openai"] : [],
  });

  let lastError: AiGatewayError | null = null;

  const tryCandidate = async (
    candidate: AiExecutionCandidate,
  ): Promise<{ text: string; modelUsed: string } | null> => {
    const { provider, apiKey } = candidate;

    if (provider === "lovable") {
      try {
        const { readGatewayText } = await import("@/lib/gateway-stream.server");
        const text = await readGatewayText({
          model,
          instructions: params.instructions,
          input: params.input.map((message) => message.role === "assistant"
            ? { role: "assistant", content: typeof message.content === "string"
                ? message.content
                : message.content.filter((part) => part.type === "input_text").map((part) => part.text).join("\n") }
            : { role: "user", content: typeof message.content === "string" ? message.content : message.content.map(part => part.type === "input_image" ? { ...part, detail: "auto" as const } : part) }),
          maxOutputTokens,
          effort: params.task === "verdict" ? "medium" : "low",
        });
        return { text, modelUsed: `lovable/${model}` };
      } catch (err) {
        lastError = new AiGatewayError(
          err instanceof Error
            ? `تعذّر الاتصال ببوابة الذكاء الاصطناعي: ${err.message}`
            : "تعذّر الاتصال ببوابة الذكاء الاصطناعي.",
          { status: 503, code: "gateway_error", retryable: true },
        );
      }
      return null;
    }

    if (provider === "openai") {
      const openaiCandidates = resolveOpenAiModelCandidates(
        params.runtime?.courtModel,
        AI_MODEL_IDS.openaiLight,
      );

      for (const openaiModel of openaiCandidates) {
        try {
          const bodyPayload: Record<string, unknown> = {
            model: openaiModel,
            messages: [
              { role: "system", content: params.instructions },
              ...params.input.map((m) => ({
                role: m.role,
                content: typeof m.content === "string" ? m.content : JSON.stringify(m.content),
              })),
            ],
            max_tokens: maxOutputTokens,
            temperature,
          };
          if (params.responseFormat === "json") {
            bodyPayload["response_format"] = { type: "json_object" };
          }

          const res = await fetch("https://api.openai.com/v1/chat/completions", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify(bodyPayload),
          });

          if (res.status === 429) {
            lastError = new AiGatewayError("تم تجاوز حد الطلبات المؤقت، يرجى إعادة المحاولة.", {
              status: 429,
              code: "rate_limited",
              retryable: true,
            });
            break;
          }
          if (res.ok) {
            const json = (await res.json()) as Record<string, unknown>;
            const text = extractGatewayText(json).trim();
            if (text) return { text, modelUsed: `openai/${openaiModel}` };
            lastError = new AiGatewayError("أعادت خدمة OpenAI استجابة فارغة.", {
              status: 502,
              code: "gateway_error",
              retryable: true,
            });
            break;
          }
          lastError = new AiGatewayError(`أعادت خدمة OpenAI حالة خطأ (${res.status}).`, {
            status: 503,
            code: "gateway_error",
            retryable: true,
          });
          if (res.status === 404 || res.status === 400) continue;
          break;
        } catch (err) {
          lastError = new AiGatewayError(
            err instanceof Error
              ? `تعذّر الاتصال بخدمة OpenAI: ${err.message}`
              : "تعذّر الاتصال بخدمة OpenAI.",
            { status: 503, code: "gateway_error", retryable: true },
          );
          break;
        }
      }
      return null;
    }

    // provider === "gemini"
    const genaiMod = await import("@google/genai");
    const { GoogleGenAI } = genaiMod;
    const thinkingLevelEnum = "ThinkingLevel" in genaiMod ? genaiMod.ThinkingLevel : undefined;
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });

    const primaryGeminiModel = resolveGeminiModel(params.runtime?.courtModel, DEFAULT_GEMINI_MODEL);
    const primaryCandidates = getGeminiModelCandidates(primaryGeminiModel);
    const extendedCandidates = Array.from(
      new Set([...primaryCandidates, ...PUBLIC_GEMINI_RUNTIME_FALLBACKS]),
    );

    const contents = params.input.map((m) => {
      if (typeof m.content === "string") {
        return {
          role: m.role === "assistant" ? ("model" as const) : ("user" as const),
          parts: [{ text: m.content }],
        };
      }
      return {
        role: m.role === "assistant" ? ("model" as const) : ("user" as const),
        parts: m.content.map((part) =>
          part.type === "input_image"
            ? {
                inlineData: {
                  mimeType: part.image_url.match(/^data:([^;]+);base64,/)?.[1] || "image/jpeg",
                  data: part.image_url.replace(/^data:[^;]+;base64,/, ""),
                },
              }
            : { text: part.text },
        ),
      };
    });

    const runGeminiAttempt = async (candidateModel: string, allowThinking: boolean) => {
      const thinkingConfig = allowThinking
        ? buildGeminiThinkingConfig(candidateModel, thinkingLevelEnum)
        : undefined;
      const geminiConfig: {
        systemInstruction: string;
        maxOutputTokens: number;
        temperature?: number;
        thinkingConfig?: { thinkingLevel: ThinkingLevel };
        responseMimeType?: string;
        httpOptions: { timeout: number };
      } = {
        systemInstruction: params.instructions,
        maxOutputTokens,
        // A hung model must not hold the whole court turn; the next candidate takes over.
        httpOptions: { timeout: params.task === "verdict" ? 90_000 : 45_000 },
      };
      if (!isGemini4Model(candidateModel)) {
        geminiConfig.temperature = temperature;
      }
      if (thinkingConfig) {
        geminiConfig.thinkingConfig = thinkingConfig;
      }
      if (params.responseFormat === "json") {
        geminiConfig.responseMimeType = "application/json";
      }

      const response = await ai.models.generateContent({
        model: candidateModel,
        config: geminiConfig,
        contents,
      });
      return (response.text || "").trim();
    };

    for (let idx = 0; idx < extendedCandidates.length; idx += 1) {
      const candidateModel = extendedCandidates[idx]!;
      try {
        const text = await runGeminiAttempt(candidateModel, true);
        if (text) return { text, modelUsed: `gemini/${candidateModel}` };
        lastError = new AiGatewayError("أعاد محرك الذكاء الاصطناعي استجابة فارغة.", {
          status: 502,
          code: "gateway_error",
          retryable: true,
        });
        continue;
      } catch (err) {
        const formatted = formatGeminiClientError(err);
        if (formatted.status === 503 && /\b400\b|INVALID_ARGUMENT/i.test(String(err ?? ""))) {
          try {
            const retryText = await runGeminiAttempt(candidateModel, false);
            if (retryText) return { text: retryText, modelUsed: `gemini/${candidateModel}` };
          } catch (retryErr) {
            lastError = formatGeminiClientError(retryErr);
            if (isGeminiModelNotFoundError(retryErr) || isGeminiTransientError(retryErr)) {
              continue;
            }
            break;
          }
        }
        lastError = formatted;
        if (isGeminiModelNotFoundError(err) || isGeminiTransientError(err)) {
          continue;
        }
        break;
      }
    }
    return null;
  };

  // تنفيذ حصري عبر متغيرات بيئة الخادم وفق الأولوية المرتبة
  for (const candidate of plan.envCandidates) {
    const out = await tryCandidate(candidate);
    if (out) return out;
  }

  const failure = lastError as AiGatewayError | null;
  if (failure) {
    console.error("[AI:ALL_PROVIDERS_FAILED]", failure.code, failure.message);
    throw new AiGatewayError(`${AI_UNAVAILABLE_USER_MESSAGE} (السبب: ${failure.message})`, {
      status: failure.status,
      code: failure.code,
      retryable: failure.retryable,
    });
  }

  throw new AiGatewayError(formatMissingProviderKeysMessage(), {
    status: 503,
    code: "missing_key",
    retryable: true,
  });
}

function tryParseJsonObject<T>(candidate: string): T | null {
  const trimmed = candidate.trim();
  if (!trimmed) return null;
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (parsed !== null && typeof parsed === "object") {
      return parsed as T;
    }
    return null;
  } catch {
    return null;
  }
}

function findBalancedJsonEnd(text: string, startIndex: number): number {
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = startIndex; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === "{") {
      depth += 1;
    } else if (ch === "}") {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

export function extractJsonFromModelText<T>(rawText: string): T | null {
  if (!rawText || typeof rawText !== "string") return null;

  // 1. Strip any <think>...</think> reasoning blocks
  const withoutThink = rawText.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  if (!withoutThink) return null;

  // 2. Try extracting any Markdown fenced code blocks (```json ... ``` or ``` ... ```) anywhere in text
  const fenceRegex = /```(?:json)?\s*([\s\S]*?)```/gi;
  let fenceMatch: RegExpExecArray | null = fenceRegex.exec(withoutThink);
  while (fenceMatch !== null) {
    const parsed = tryParseJsonObject<T>(fenceMatch[1] ?? "");
    if (parsed !== null) return parsed;
    fenceMatch = fenceRegex.exec(withoutThink);
  }

  // 3. Try direct JSON.parse on the cleaned string
  const direct = tryParseJsonObject<T>(withoutThink);
  if (direct !== null) return direct;

  // 4. Balanced JSON object scanner respecting quoted strings and escape sequences
  for (let i = 0; i < withoutThink.length; i += 1) {
    if (withoutThink[i] !== "{") continue;
    const end = findBalancedJsonEnd(withoutThink, i);
    if (end > i) {
      const parsed = tryParseJsonObject<T>(withoutThink.slice(i, end + 1));
      if (parsed !== null) return parsed;
    }
  }

  return null;
}

export async function callLovableGatewayJson<T>(params: GatewayCallParams): Promise<{
  data: T;
  modelUsed: string;
}> {
  const { text, modelUsed } = await callLovableGatewayText({
    ...params,
    responseFormat: "json",
  });

  const parsed = extractJsonFromModelText<T>(text);
  if (parsed !== null) {
    return { data: parsed, modelUsed };
  }

  throw new AiGatewayError(
    "تعذّر قراءة الاستجابة المهيكلة (JSON) من نموذج الذكاء الاصطناعي، يرجى إعادة المحاولة.",
    { status: 502, code: "invalid_json", retryable: true },
  );
}

import type { AiProviderPreference } from "@/lib/ai-config";
import { resolveEnvProviderKeys } from "@/lib/server-env.server";

export type AiProviderId = "lovable" | "gemini" | "openai";
export type AiKeySource = "env";

export interface AiExecutionCandidate {
  provider: AiProviderId;
  apiKey: string;
  source: AiKeySource;
}

export interface EnvProviderExecutionPlan {
  orderedProviders: ReadonlyArray<AiProviderId>;
  envKeys: { gemini: string; openai: string; lovable: string };
  envCandidates: AiExecutionCandidate[];
}

export function buildOrderedProviders(
  prefer?: AiProviderPreference,
  defaultOrder: readonly AiProviderId[] = ["lovable", "gemini", "openai"],
): AiProviderId[] {
  if (prefer === "gemini") return ["gemini", "lovable", "openai"];
  if (prefer === "openai") return ["openai", "gemini", "lovable"];
  if (prefer === "lovable") return ["lovable", "gemini", "openai"];
  return [...defaultOrder];
}

/**
 * خطة التنفيذ الموحدة المعتمدة حصراً على متغيرات بيئة الخادم (دون أي اعتماد على قاعدة البيانات أو مفاتيح التشفير).
 */
export function buildEnvProviderPlan(options?: {
  prefer?: AiProviderPreference;
  defaultOrder?: readonly AiProviderId[];
  excludeProviders?: readonly AiProviderId[];
}): EnvProviderExecutionPlan {
  const excluded = new Set(options?.excludeProviders ?? []);
  const orderedProviders = buildOrderedProviders(options?.prefer, options?.defaultOrder).filter(
    (p) => !excluded.has(p),
  );
  const envKeys = resolveEnvProviderKeys();

  const envCandidates: AiExecutionCandidate[] = [];
  for (const provider of orderedProviders) {
    const apiKey = envKeys[provider];
    if (apiKey) {
      envCandidates.push({ provider, apiKey, source: "env" });
    }
  }

  return {
    orderedProviders,
    envKeys,
    envCandidates,
  };
}

export function formatMissingProviderKeysMessage(): string {
  return "الخدمة غير مهيأة على الخادم: يرجى ضبط GEMINI_API_KEY (أو GOOGLE_API_KEY أو OPENAI_API_KEY أو LOVABLE_API_KEY) في متغيرات بيئة الاستضافة.";
}

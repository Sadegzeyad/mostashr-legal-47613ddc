import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

const edgeRuntimeBindings = new Map<string, string>();
let cachedPortableAdmin: { key: string; client: SupabaseClient<Database> } | null = null;
let cachedPortablePublic: { key: string; client: SupabaseClient<Database> } | null = null;

function readProcessEnv(name: string): string {
  if (typeof process === "undefined" || !process.env) return "";
  const val = process.env[name];
  return typeof val === "string" ? val.trim() : "";
}

function readMetaEnv(name: string): string {
  if (typeof import.meta === "undefined" || !import.meta.env) return "";
  const val = (import.meta.env as Record<string, unknown>)[name];
  return typeof val === "string" ? val.trim() : "";
}

/**
 * قراءة متغير بيئة خادم بشكل محمول عبر Node / Vercel / Cloud Run / Cloudflare Workers / Vite SSR.
 * الأولوية دائماً لـ `process.env` الحي، ثم ربط Edge/Worker، ثم `import.meta.env` للمتغيرات العامة فقط.
 */
export function readServerEnv(primaryName: string, aliases: readonly string[] = []): string {
  const candidates = [primaryName, ...aliases];
  for (const key of candidates) {
    const procVal = readProcessEnv(key);
    if (procVal) return procVal;

    const edgeVal = edgeRuntimeBindings.get(key);
    if (edgeVal) return edgeVal;

    if (key.startsWith("VITE_") || key.startsWith("PUBLIC_")) {
      const metaVal = readMetaEnv(key);
      if (metaVal) return metaVal;
    }
  }
  return "";
}

/**
 * مزامنة متغيرات البيئة عند دخول الطلب على أي بيئة تشغيل (Cloudflare Workers, Nitro, Vercel, Node).
 * لا يستبدل أي قيمة موجودة مسبقاً في `process.env` ولا يلمس مفاتيح سرية من متصفح العميل.
 */
export function syncServerRuntimeEnv(bindings?: unknown): void {
  if (bindings && typeof bindings === "object" && !Array.isArray(bindings)) {
    for (const [key, val] of Object.entries(bindings as Record<string, unknown>)) {
      if (typeof val !== "string") continue;
      const trimmed = val.trim();
      if (!trimmed) continue;
      edgeRuntimeBindings.set(key, trimmed);
      if (typeof process !== "undefined" && process.env && !readProcessEnv(key)) {
        process.env[key] = trimmed;
      }
    }
  }

  if (typeof process === "undefined" || !process.env) return;

  // سد الفجوة لملفات Supabase المولّدة تلقائياً إذا وفّر المستضيف VITE_SUPABASE_* فقط
  if (!readProcessEnv("SUPABASE_URL")) {
    const fallbackUrl =
      readServerEnv("VITE_SUPABASE_URL", ["NEXT_PUBLIC_SUPABASE_URL", "PUBLIC_SUPABASE_URL"]) ||
      readMetaEnv("VITE_SUPABASE_URL");
    if (fallbackUrl) {
      process.env["SUPABASE_URL"] = fallbackUrl;
    }
  }

  if (!readProcessEnv("SUPABASE_PUBLISHABLE_KEY")) {
    const fallbackPublishable =
      readServerEnv("VITE_SUPABASE_PUBLISHABLE_KEY", [
        "VITE_SUPABASE_ANON_KEY",
        "NEXT_PUBLIC_SUPABASE_ANON_KEY",
        "SUPABASE_ANON_KEY",
      ]) || readMetaEnv("VITE_SUPABASE_PUBLISHABLE_KEY");
    if (fallbackPublishable) {
      process.env["SUPABASE_PUBLISHABLE_KEY"] = fallbackPublishable;
    }
  }

  if (!readProcessEnv("SUPABASE_SERVICE_ROLE_KEY")) {
    const fallbackService = readServerEnv("SUPABASE_SERVICE_KEY");
    if (fallbackService) {
      process.env["SUPABASE_SERVICE_ROLE_KEY"] = fallbackService;
    }
  }
}

export function clearServerRuntimeEnvForTests(): void {
  edgeRuntimeBindings.clear();
  cachedPortableAdmin = null;
  cachedPortablePublic = null;
}

export function sanitizeApiKeySecret(raw: string): string {
  let cleaned = (raw || "").replace(/[\r\n\0]/g, "").trim();
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"') && cleaned.length >= 2) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'") && cleaned.length >= 2)
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  if (/^bearer\s+/i.test(cleaned)) {
    cleaned = cleaned.replace(/^bearer\s+/i, "").trim();
  }
  return cleaned;
}

export function resolveEnvProviderKeys(): {
  gemini: string;
  openai: string;
  lovable: string;
} {
  return {
    gemini: sanitizeApiKeySecret(
      readServerEnv("GEMINI_API_KEY", ["GOOGLE_API_KEY", "GOOGLE_GENERATIVE_AI_API_KEY"]),
    ),
    openai: sanitizeApiKeySecret(readServerEnv("OPENAI_API_KEY")),
    lovable: sanitizeApiKeySecret(readServerEnv("LOVABLE_API_KEY")),
  };
}

export function resolvePortableSupabaseConfig(): {
  url: string;
  publishableKey: string;
  serviceRoleKey: string;
  hasDirectServerUrl: boolean;
} {
  const directUrl = readServerEnv("SUPABASE_URL");
  const url =
    directUrl ||
    readServerEnv("VITE_SUPABASE_URL", ["NEXT_PUBLIC_SUPABASE_URL", "PUBLIC_SUPABASE_URL"]);
  const publishableKey = readServerEnv("SUPABASE_PUBLISHABLE_KEY", [
    "VITE_SUPABASE_PUBLISHABLE_KEY",
    "VITE_SUPABASE_ANON_KEY",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_ANON_KEY",
  ]);
  const serviceRoleKey = readServerEnv("SUPABASE_SERVICE_ROLE_KEY", ["SUPABASE_SERVICE_KEY"]);

  return {
    url,
    publishableKey,
    serviceRoleKey,
    hasDirectServerUrl: Boolean(directUrl),
  };
}

function isNewSupabaseApiKey(value: string): boolean {
  return value.startsWith("sb_publishable_") || value.startsWith("sb_secret_");
}

function createPortableSupabaseFetch(supabaseKey: string): typeof fetch {
  return (input, init) => {
    const headers = new Headers(
      typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
    );
    if (init?.headers) {
      new Headers(init.headers).forEach((value, key) => headers.set(key, value));
    }
    if (
      isNewSupabaseApiKey(supabaseKey) &&
      headers.get("Authorization") === `Bearer ${supabaseKey}`
    ) {
      headers.delete("Authorization");
    }
    headers.set("apikey", supabaseKey);
    return fetch(input, { ...init, headers });
  };
}

/**
 * يعيد عميل Supabase Admin يعمل في أي استضافة:
 * - يحافظ على `supabaseAdmin` الأصلي متى كان `SUPABASE_URL` مضبوطاً (أو في بيئة الاختبار بدون `VITE_SUPABASE_URL`).
 * - يتجاوز القصور في الاستضافات التي توفر `VITE_SUPABASE_URL` فقط دون `SUPABASE_URL`.
 */
export async function getPortableSupabaseAdmin(): Promise<SupabaseClient<Database> | null> {
  const cfg = resolvePortableSupabaseConfig();
  if (cfg.hasDirectServerUrl || !readServerEnv("VITE_SUPABASE_URL")) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return supabaseAdmin;
  }

  if (!cfg.url || !cfg.serviceRoleKey) {
    return null;
  }

  const cacheKey = `${cfg.url}::${cfg.serviceRoleKey}`;
  if (cachedPortableAdmin?.key === cacheKey) {
    return cachedPortableAdmin.client;
  }

  const client = createClient<Database>(cfg.url, cfg.serviceRoleKey, {
    global: { fetch: createPortableSupabaseFetch(cfg.serviceRoleKey) },
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });
  cachedPortableAdmin = { key: cacheKey, client };
  return client;
}

/**
 * يعيد عميل Supabase العام المتوافق مع المتغيرات الحية وقت التشغيل على الخادم (مع الحفاظ على العميل الموحد في الاختبارات).
 */
export async function getPortableSupabasePublic(): Promise<SupabaseClient<Database>> {
  const cfg = resolvePortableSupabaseConfig();
  const buildTimeUrl = readMetaEnv("VITE_SUPABASE_URL");
  const buildTimeKey = readMetaEnv("VITE_SUPABASE_PUBLISHABLE_KEY");

  if (cfg.url && cfg.publishableKey && (cfg.url !== buildTimeUrl || !buildTimeKey)) {
    const cacheKey = `${cfg.url}::${cfg.publishableKey}`;
    if (cachedPortablePublic?.key === cacheKey) {
      return cachedPortablePublic.client;
    }
    const client = createClient<Database>(cfg.url, cfg.publishableKey, {
      global: { fetch: createPortableSupabaseFetch(cfg.publishableKey) },
      auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    });
    cachedPortablePublic = { key: cacheKey, client };
    return client;
  }

  const { supabase } = await import("@/integrations/supabase/client");
  return supabase;
}

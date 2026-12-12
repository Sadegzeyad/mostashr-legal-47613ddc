import { useContext, useEffect, useRef, useState } from "react";
import {
  QueryClient,
  QueryClientContext,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

export const BRAND_LOGO_SETTINGS_KEY = "brand_logo";
export const BRAND_LOGO_CACHE_KEY = "almostashar:brand_logo_v1";

// ملف ثابت داخل public/ ليظهر على أي استضافة (Vercel أو Lovable)
export const DEFAULT_BRAND_LOGO_URL = "/__l5e/assets-v1/d9456bf6-515c-468c-b87d-54f02146c54e/platform-logo.png";

export const DEFAULT_BRAND_LOGO_URLS = {
  dark: DEFAULT_BRAND_LOGO_URL,
  light: DEFAULT_BRAND_LOGO_URL,
} as const;

function readIsDarkDocument(): boolean {
  if (typeof document === "undefined") return false;
  const root = document.documentElement;
  if (root.getAttribute("data-theme") === "dark") return true;
  if (root.getAttribute("data-theme") === "light") return false;
  return root.classList.contains("dark");
}

export function useIsDarkTheme(): boolean {
  const [isDark, setIsDark] = useState<boolean>(() => readIsDarkDocument());

  useEffect(() => {
    if (typeof document === "undefined") return;
    const sync = () => setIsDark(readIsDarkDocument());
    sync();

    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme"],
    });

    window.addEventListener("storage", sync);
    window.addEventListener("almostashar:theme_change", sync);
    return () => {
      observer.disconnect();
      window.removeEventListener("storage", sync);
      window.removeEventListener("almostashar:theme_change", sync);
    };
  }, []);

  return isDark;
}

export const PLATFORM_LOGO_RULES = {
  allowedMimeType: "image/png",
  minSize: 512,
  targetSize: 1024,
  maxSize: 4096,
  requireSquare: false,
  minTransparentRatio: 0.005, // على الأقل 0.5% بكسلات شفافة لمنع الشعارات ذات الخلفية المصمتة
  maxFileSizeBytes: 10 * 1024 * 1024,
} as const;

export type BrandIconVariant = "webp" | "favicon" | "apple" | "pwa192" | "pwa512" | "maskable512";

export interface BrandLogoConfig {
  isCustom: boolean;
  logoWebpUrl: string | null;
  logoPublicUrl?: string | null;
  faviconPngUrl: string | null;
  appleTouchUrl: string | null;
  pwa192Url: string | null;
  pwa512Url: string | null;
  pwaMaskable512Url: string | null;
  width: number | null;
  height: number | null;
  updatedAt: string | null;
}

export const DEFAULT_BRAND_LOGO_CONFIG: BrandLogoConfig = {
  isCustom: false,
  logoWebpUrl: null,
  logoPublicUrl: null,
  faviconPngUrl: null,
  appleTouchUrl: null,
  pwa192Url: null,
  pwa512Url: null,
  pwaMaskable512Url: null,
  width: null,
  height: null,
  updatedAt: null,
};

export interface LogoValidationResult {
  ok: boolean;
  error?: string;
  width?: number;
  height?: number;
  transparentRatio?: number;
  needsSquarePad?: boolean;
  needsDownscale?: boolean;
}

export interface PreparedLogoFileResult {
  file: File;
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
  transformed: boolean;
}

export function normalizeBrandLogoConfig(raw: unknown): BrandLogoConfig {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_BRAND_LOGO_CONFIG };
  }
  const obj = raw as Record<string, unknown>;
  const isCustom = Boolean(obj.isCustom);
  const logoWebpUrl =
    typeof obj.logoWebpUrl === "string" && obj.logoWebpUrl.trim() ? obj.logoWebpUrl.trim() : null;
  if (!isCustom || !logoWebpUrl) {
    return { ...DEFAULT_BRAND_LOGO_CONFIG };
  }
  return {
    isCustom: true,
    logoWebpUrl,
    logoPublicUrl:
      typeof obj.logoPublicUrl === "string" && obj.logoPublicUrl.trim()
        ? obj.logoPublicUrl.trim()
        : null,
    faviconPngUrl:
      typeof obj.faviconPngUrl === "string" && obj.faviconPngUrl.trim()
        ? obj.faviconPngUrl.trim()
        : null,
    appleTouchUrl:
      typeof obj.appleTouchUrl === "string" && obj.appleTouchUrl.trim()
        ? obj.appleTouchUrl.trim()
        : null,
    pwa192Url:
      typeof obj.pwa192Url === "string" && obj.pwa192Url.trim() ? obj.pwa192Url.trim() : null,
    pwa512Url:
      typeof obj.pwa512Url === "string" && obj.pwa512Url.trim() ? obj.pwa512Url.trim() : null,
    pwaMaskable512Url:
      typeof obj.pwaMaskable512Url === "string" && obj.pwaMaskable512Url.trim()
        ? obj.pwaMaskable512Url.trim()
        : null,
    width: typeof obj.width === "number" && Number.isFinite(obj.width) ? obj.width : null,
    height: typeof obj.height === "number" && Number.isFinite(obj.height) ? obj.height : null,
    updatedAt:
      typeof obj.updatedAt === "string" && obj.updatedAt.trim() ? obj.updatedAt.trim() : null,
  };
}

let inSessionLogoPreview: { updatedAt: string; dataUrl: string } | null = null;

export function rememberBrandLogoPreview(updatedAt: string, dataUrl: string): void {
  if (!updatedAt || !dataUrl) return;
  inSessionLogoPreview = { updatedAt, dataUrl };
}

export function getBrandLogoPreview(updatedAt?: string | null): string | null {
  if (!inSessionLogoPreview) return null;
  if (!updatedAt || inSessionLogoPreview.updatedAt === updatedAt) {
    return inSessionLogoPreview.dataUrl;
  }
  return null;
}

export function clearBrandLogoPreview(): void {
  inSessionLogoPreview = null;
}

export function parseBrandStoragePath(ref: string | null | undefined): string | null {
  if (!ref) return null;
  if (ref.startsWith("storage:banners:")) {
    return ref.slice("storage:banners:".length).replace(/^\/+/, "") || null;
  }
  if (ref.startsWith("storage:")) {
    return ref.slice("storage:".length).replace(/^\/+/, "") || null;
  }
  return null;
}

/**
 * استرداد رابط مباشر صالح للشعار المخصص عند تعذّر نقطة الخادم /api/brand-icon:
 * 1) المعاينة الجلسية الفورية بعد الرفع مباشرة
 * 2) الرابط المباشر أو الموقع عبر جلسة التخزين السحابي في المتصفح
 * 3) الرابط العام المباشر للحاوية (Public URL)
 */
export async function resolveBrandLogoDirectUrl(config: BrandLogoConfig): Promise<string | null> {
  if (!config.isCustom || !config.logoWebpUrl) return null;

  const sessionPreview = getBrandLogoPreview(config.updatedAt);
  if (sessionPreview) {
    return sessionPreview;
  }

  const rawRef = config.logoWebpUrl.trim();
  if (/^(https?:\/\/|data:image\/|\/)/i.test(rawRef)) {
    return rawRef;
  }

  const storagePath = parseBrandStoragePath(rawRef);
  if (storagePath) {
    try {
      const { data: signed } = await supabase.storage
        .from("banners")
        .createSignedUrl(storagePath, 3600);
      if (signed?.signedUrl) {
        return signed.signedUrl;
      }
    } catch {
      // المتابعة إلى الرابط العام المباشر
    }

    if (config.logoPublicUrl && /^https?:\/\//i.test(config.logoPublicUrl)) {
      return config.logoPublicUrl;
    }

    try {
      const { data: pub } = supabase.storage.from("banners").getPublicUrl(storagePath);
      if (pub?.publicUrl) {
        return pub.publicUrl;
      }
    } catch {
      // تجاهل أخطاء بناء الرابط العام
    }
  }

  if (config.logoPublicUrl && /^https?:\/\//i.test(config.logoPublicUrl)) {
    return config.logoPublicUrl;
  }

  return null;
}

export function getBrandIconUrl(variant: BrandIconVariant, updatedAt?: string | null): string {
  const version = updatedAt ? encodeURIComponent(updatedAt) : "default";
  return `/api/brand-icon?variant=${variant}&v=${version}`;
}

export function getCachedBrandLogo(): BrandLogoConfig {
  if (typeof window === "undefined") return { ...DEFAULT_BRAND_LOGO_CONFIG };
  try {
    const raw = window.localStorage.getItem(BRAND_LOGO_CACHE_KEY);
    if (!raw) return { ...DEFAULT_BRAND_LOGO_CONFIG };
    return normalizeBrandLogoConfig(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_BRAND_LOGO_CONFIG };
  }
}

export function cacheBrandLogo(config: BrandLogoConfig): void {
  if (typeof window === "undefined") return;
  try {
    if (!config.isCustom) {
      window.localStorage.removeItem(BRAND_LOGO_CACHE_KEY);
    } else {
      window.localStorage.setItem(BRAND_LOGO_CACHE_KEY, JSON.stringify(config));
    }
  } catch {
    // ignore storage quota errors
  }
}

async function readFileHeaderBytes(file: File, maxBytes = 32): Promise<Uint8Array> {
  const chunk = file.slice(0, maxBytes);
  if (typeof chunk.arrayBuffer === "function") {
    return new Uint8Array(await chunk.arrayBuffer());
  }
  if (typeof file.arrayBuffer === "function") {
    const full = new Uint8Array(await file.arrayBuffer());
    return full.subarray(0, maxBytes);
  }
  if (typeof FileReader !== "undefined") {
    return await new Promise<Uint8Array>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        resolve(new Uint8Array(reader.result as ArrayBuffer));
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(chunk);
    });
  }
  if (typeof Response !== "undefined") {
    const full = new Uint8Array(await new Response(chunk).arrayBuffer());
    return full.subarray(0, maxBytes);
  }
  return new Uint8Array(0);
}

/**
 * فحص أولي لملف الشعار في المتصفح (PNG شفاف حتى 4096×4096 بكسل و10 ميجابايت، مع التوسيط والتصغير التلقائي)
 */
export async function validateLogoFileClient(file: File): Promise<LogoValidationResult> {
  const isPngMime = file.type === PLATFORM_LOGO_RULES.allowedMimeType;
  const hasPngExt = /\.png$/i.test(file.name);
  if (!isPngMime && !hasPngExt) {
    return {
      ok: false,
      error: "يجب أن يكون ملف الشعار بصيغة PNG حصراً (لا يُقبل JPG أو WebP أو SVG).",
    };
  }
  if (file.type && !isPngMime) {
    return {
      ok: false,
      error: "صيغة الملف غير مسموحة؛ يرجى اختيار ملف PNG حقيقي بخلفية شفافة.",
    };
  }
  if (file.size <= 0) {
    return { ok: false, error: "الملف المحدد فارغ أو غير صالح." };
  }
  if (file.size > PLATFORM_LOGO_RULES.maxFileSizeBytes) {
    return { ok: false, error: "حجم ملف الشعار يتجاوز الحد المسموح (10 ميجابايت)." };
  }

  // قراءة ترويسة PNG للتحقق الفوري من التوقيع والأبعاد حتى في بيئات headless
  try {
    const bytes = await readFileHeaderBytes(file, 32);
    const isPngSig =
      bytes.length >= 24 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a;
    if (!isPngSig) {
      return {
        ok: false,
        error: "الملف لا يطابق بنية PNG القياسية. تأكد من تصدير الشعار بصيغة PNG.",
      };
    }

    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const width = view.getUint32(16, false);
    const height = view.getUint32(20, false);

    const dimCheck = validateLogoDimensions(width, height);
    if (!dimCheck.ok) {
      return dimCheck;
    }

    // فحص الشفافية عبر Canvas إن توفر في المتصفح
    if (
      typeof document !== "undefined" &&
      typeof URL !== "undefined" &&
      typeof URL.createObjectURL === "function"
    ) {
      const alphaResult = await inspectCanvasAlpha(file, width, height);
      if (alphaResult) {
        return {
          ...alphaResult,
          needsSquarePad: dimCheck.needsSquarePad,
          needsDownscale: dimCheck.needsDownscale,
        };
      }
    }

    return dimCheck;
  } catch {
    return { ok: true };
  }
}

export function validateLogoDimensions(width: number, height: number): LogoValidationResult {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { ok: false, error: "تعذّر قراءة أبعاد صورة الشعار." };
  }
  const longestSide = Math.max(width, height);
  if (longestSide < PLATFORM_LOGO_RULES.minSize) {
    return {
      ok: false,
      width,
      height,
      error: `أبعاد الشعار صغيرة جداً؛ الحد الأدنى ${PLATFORM_LOGO_RULES.minSize}×${PLATFORM_LOGO_RULES.minSize} بكسل (المقاس الحالي: ${width}×${height}).`,
    };
  }
  if (width > PLATFORM_LOGO_RULES.maxSize || height > PLATFORM_LOGO_RULES.maxSize) {
    return {
      ok: false,
      width,
      height,
      error: `أبعاد الشعار تتجاوز الحد الأقصى المسموح (${PLATFORM_LOGO_RULES.maxSize}×${PLATFORM_LOGO_RULES.maxSize} بكسل). المقاس الحالي: ${width}×${height}.`,
    };
  }
  return {
    ok: true,
    width,
    height,
    needsSquarePad: width !== height,
    needsDownscale: longestSide > PLATFORM_LOGO_RULES.targetSize,
  };
}

/**
 * معالجة تلقائية للشعار عبر <canvas> في المتصفح:
 * تقرأ أي شعار PNG شفاف، وتوسّطه داخل مربع 1:1 بخلفية شفافة، وتصغّره إلى 1024×1024 بكسل إن تجاوز ذلك قبل الرفع.
 */
export async function prepareLogoFileClient(file: File): Promise<PreparedLogoFileResult> {
  const validation = await validateLogoFileClient(file);
  if (!validation.ok) {
    throw new Error(validation.error || "ملف الشعار غير مطابق للشروط المطلوبة.");
  }

  const originalWidth = validation.width ?? PLATFORM_LOGO_RULES.targetSize;
  const originalHeight = validation.height ?? PLATFORM_LOGO_RULES.targetSize;
  const needsTransform = Boolean(validation.needsSquarePad || validation.needsDownscale);

  if (
    !needsTransform ||
    typeof document === "undefined" ||
    typeof URL === "undefined" ||
    typeof URL.createObjectURL !== "function"
  ) {
    return {
      file,
      width: originalWidth,
      height: originalHeight,
      originalWidth,
      originalHeight,
      transformed: false,
    };
  }

  return await new Promise<PreparedLogoFileResult>((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const srcW = img.naturalWidth || originalWidth;
        const srcH = img.naturalHeight || originalHeight;
        const maxSide = Math.max(srcW, srcH);
        const targetSide = Math.min(PLATFORM_LOGO_RULES.targetSize, maxSide);
        const scale = targetSide / maxSide;
        const drawW = Math.max(1, Math.round(srcW * scale));
        const drawH = Math.max(1, Math.round(srcH * scale));
        const offsetX = Math.floor((targetSide - drawW) / 2);
        const offsetY = Math.floor((targetSide - drawH) / 2);

        const canvas = document.createElement("canvas");
        canvas.width = targetSide;
        canvas.height = targetSide;
        const ctx = canvas.getContext("2d");
        if (!ctx || typeof canvas.toBlob !== "function") {
          URL.revokeObjectURL(objectUrl);
          resolve({
            file,
            width: originalWidth,
            height: originalHeight,
            originalWidth,
            originalHeight,
            transformed: false,
          });
          return;
        }

        ctx.clearRect(0, 0, targetSide, targetSide);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, offsetX, offsetY, drawW, drawH);

        canvas.toBlob((blob) => {
          URL.revokeObjectURL(objectUrl);
          if (!blob || blob.size <= 0) {
            resolve({
              file,
              width: originalWidth,
              height: originalHeight,
              originalWidth,
              originalHeight,
              transformed: false,
            });
            return;
          }
          const stem = file.name.replace(/\.[^.]+$/, "") || "platform-logo";
          const processedFile = new File([blob], `${stem}.png`, { type: "image/png" });
          resolve({
            file: processedFile,
            width: targetSide,
            height: targetSide,
            originalWidth: srcW,
            originalHeight: srcH,
            transformed: true,
          });
        }, "image/png");
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve({
          file,
          width: originalWidth,
          height: originalHeight,
          originalWidth,
          originalHeight,
          transformed: false,
        });
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve({
        file,
        width: originalWidth,
        height: originalHeight,
        originalWidth,
        originalHeight,
        transformed: false,
      });
    };
    img.src = objectUrl;
  });
}

async function inspectCanvasAlpha(
  file: File,
  expectedWidth: number,
  expectedHeight: number,
): Promise<LogoValidationResult | null> {
  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const sampleScale = Math.min(1, 512 / Math.max(expectedWidth, expectedHeight));
        const sampleW = Math.max(1, Math.round(expectedWidth * sampleScale));
        const sampleH = Math.max(1, Math.round(expectedHeight * sampleScale));
        const canvas = document.createElement("canvas");
        canvas.width = sampleW;
        canvas.height = sampleH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(null);
          return;
        }
        ctx.clearRect(0, 0, sampleW, sampleH);
        ctx.drawImage(img, 0, 0, sampleW, sampleH);
        const { data } = ctx.getImageData(0, 0, sampleW, sampleH);
        const total = sampleW * sampleH;
        let transparentCount = 0;
        let visibleCount = 0;
        for (let i = 3; i < data.length; i += 4) {
          const alpha = data[i]!;
          if (alpha < 245) transparentCount++;
          if (alpha > 15) visibleCount++;
        }
        const transparentRatio = transparentCount / total;
        const visibleRatio = visibleCount / total;
        URL.revokeObjectURL(objectUrl);

        if (transparentRatio < PLATFORM_LOGO_RULES.minTransparentRatio) {
          resolve({
            ok: false,
            width: expectedWidth,
            height: expectedHeight,
            transparentRatio,
            error: "الشعار يحتوي على خلفية مصمتة (غير شفافة). يجب رفع شعار PNG بدون خلفية (شفاف).",
          });
          return;
        }
        if (visibleRatio < 0.01) {
          resolve({
            ok: false,
            width: expectedWidth,
            height: expectedHeight,
            transparentRatio,
            error: "ملف الشعار فارغ تقريباً ولا يحتوي على رسم مرئي واضح.",
          });
          return;
        }
        resolve({
          ok: true,
          width: expectedWidth,
          height: expectedHeight,
          transparentRatio,
        });
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(null);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve({ ok: false, error: "تعذّر فك ترميز ملف PNG؛ يرجى التأكد من سلامة الصورة." });
    };
    img.src = objectUrl;
  });
}

export async function fetchBrandLogoConfig(): Promise<BrandLogoConfig> {
  try {
    const { data, error } = await supabase
      .from("app_settings")
      .select("value")
      .eq("key", BRAND_LOGO_SETTINGS_KEY)
      .maybeSingle();

    if (error) {
      return getCachedBrandLogo();
    }
    if (!data?.value) {
      cacheBrandLogo(DEFAULT_BRAND_LOGO_CONFIG);
      return { ...DEFAULT_BRAND_LOGO_CONFIG };
    }
    const normalized = normalizeBrandLogoConfig(data.value);
    cacheBrandLogo(normalized);
    return normalized;
  } catch {
    return getCachedBrandLogo();
  }
}

export function useBrandLogo() {
  const existingClient = useContext(QueryClientContext);
  const localClientRef = useRef<QueryClient | null>(null);
  if (!existingClient && !localClientRef.current) {
    localClientRef.current = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
  }
  const activeClient = existingClient ?? localClientRef.current!;

  return useQuery(
    {
      queryKey: ["brand_logo"],
      queryFn: fetchBrandLogoConfig,
      initialData: () => getCachedBrandLogo(),
      staleTime: 1000 * 60 * 5,
      enabled: Boolean(existingClient),
    },
    activeClient,
  );
}

export function useSaveBrandLogo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (config: BrandLogoConfig) => {
      const normalized = normalizeBrandLogoConfig(config);
      const { error } = await supabase.from("app_settings").upsert(
        {
          key: BRAND_LOGO_SETTINGS_KEY,
          value: normalized as unknown as Json,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "key" },
      );
      if (error) throw error;
      if (!normalized.isCustom) {
        clearBrandLogoPreview();
      }
      cacheBrandLogo(normalized);
      return normalized;
    },
    onSuccess: (updated) => {
      qc.setQueryData(["brand_logo"], updated);
      void qc.invalidateQueries({ queryKey: ["admin-app-settings"] });
      syncHeadBrandIcons(updated);
    },
  });
}

export function syncHeadBrandIcons(config: BrandLogoConfig): void {
  if (typeof document === "undefined") return;
  const version = config.isCustom && config.updatedAt ? config.updatedAt : "default";

  // 1. تحديث أيقونة التبويب (Favicon)
  const faviconHref = config.isCustom ? getBrandIconUrl("favicon", version) : "/favicon.svg";
  const faviconType = config.isCustom ? "image/png" : "image/svg+xml";
  let iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!iconLink) {
    iconLink = document.createElement("link");
    iconLink.rel = "icon";
    document.head.appendChild(iconLink);
  }
  if (iconLink.getAttribute("href") !== faviconHref) {
    iconLink.setAttribute("href", faviconHref);
    iconLink.setAttribute("type", faviconType);
  }

  // 2. تحديث أيقونة شاشة iOS الرئيسية (apple-touch-icon)
  const appleHref = config.isCustom
    ? getBrandIconUrl("apple", version)
    : "/__l5e/assets-v1/aecbf1e8-7f24-4322-91c5-63eb3b2c2a47/icons-apple-touch-icon.png";
  let appleLink = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
  if (!appleLink) {
    appleLink = document.createElement("link");
    appleLink.rel = "apple-touch-icon";
    appleLink.setAttribute("sizes", "180x180");
    document.head.appendChild(appleLink);
  }
  if (appleLink.getAttribute("href") !== appleHref) {
    appleLink.setAttribute("href", appleHref);
  }

  // 3. تحديث رابط بيان PWA الديناميكي لضمان تجاوز التخزين المؤقت عند التغيير
  const manifestHref = config.isCustom
    ? `/api/manifest?v=${encodeURIComponent(version)}`
    : "/api/manifest";
  const manifestLink = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  if (manifestLink && manifestLink.getAttribute("href") !== manifestHref) {
    manifestLink.setAttribute("href", manifestHref);
  }
}

// ============================================================================
// هوية اسم المنصة والعنوان الفرعي (Platform Name & Subtitle Identity)
// ============================================================================

export const PLATFORM_IDENTITY_SETTINGS_KEY = "platform_identity";
export const PLATFORM_IDENTITY_CACHE_KEY = "almostashar:platform_identity_v1";

export interface PlatformIdentityConfig {
  name: string;
  subtitle: string;
  updatedAt: string | null;
}

export const DEFAULT_PLATFORM_IDENTITY: PlatformIdentityConfig = {
  name: "منصة المستشار القانوني اليمني",
  subtitle: "لمكتب المحامي عصام عبدالله مرفق وشركائه",
  updatedAt: null,
};

export function normalizePlatformIdentity(raw: unknown): PlatformIdentityConfig {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_PLATFORM_IDENTITY };
  }
  const obj = raw as Record<string, unknown>;
  const updatedAt =
    typeof obj.updatedAt === "string" && obj.updatedAt.trim() ? obj.updatedAt.trim() : null;
  const rawName = typeof obj.name === "string" ? obj.name.trim() : "";
  const rawSubtitle = typeof obj.subtitle === "string" ? obj.subtitle.trim() : "";

  const isLegacyUneditedDefault =
    (rawName === "المستشار القانوني اليمني" && !updatedAt) ||
    (rawName === "منصة المستشار القانوني اليمني وشركائه" &&
      (!rawSubtitle || rawSubtitle === "لمكتب المحامي عصام عبدالله مرفق"));

  if (isLegacyUneditedDefault) {
    return {
      name: DEFAULT_PLATFORM_IDENTITY.name,
      subtitle: DEFAULT_PLATFORM_IDENTITY.subtitle,
      updatedAt,
    };
  }

  const name = rawName || DEFAULT_PLATFORM_IDENTITY.name;
  const subtitle = rawSubtitle || DEFAULT_PLATFORM_IDENTITY.subtitle;

  return { name, subtitle, updatedAt };
}

export function getCachedPlatformIdentity(): PlatformIdentityConfig {
  if (typeof window === "undefined") return { ...DEFAULT_PLATFORM_IDENTITY };
  try {
    const raw = window.localStorage.getItem(PLATFORM_IDENTITY_CACHE_KEY);
    if (!raw) return { ...DEFAULT_PLATFORM_IDENTITY };
    return normalizePlatformIdentity(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_PLATFORM_IDENTITY };
  }
}

export function cachePlatformIdentity(config: PlatformIdentityConfig): void {
  if (typeof window === "undefined") return;
  try {
    const isDefault =
      config.name === DEFAULT_PLATFORM_IDENTITY.name &&
      config.subtitle === DEFAULT_PLATFORM_IDENTITY.subtitle;
    if (isDefault && !config.updatedAt) {
      window.localStorage.removeItem(PLATFORM_IDENTITY_CACHE_KEY);
    } else {
      window.localStorage.setItem(PLATFORM_IDENTITY_CACHE_KEY, JSON.stringify(config));
    }
  } catch {
    // ignore storage quota errors
  }
}

export async function fetchPlatformIdentity(): Promise<PlatformIdentityConfig> {
  try {
    const { data, error } = await supabase
      .from("app_settings")
      .select("value")
      .eq("key", PLATFORM_IDENTITY_SETTINGS_KEY)
      .maybeSingle();

    if (error) {
      return getCachedPlatformIdentity();
    }
    if (!data?.value) {
      return getCachedPlatformIdentity();
    }
    const normalized = normalizePlatformIdentity(data.value);
    cachePlatformIdentity(normalized);
    return normalized;
  } catch {
    return getCachedPlatformIdentity();
  }
}

export function usePlatformIdentity() {
  const existingClient = useContext(QueryClientContext);
  const localClientRef = useRef<QueryClient | null>(null);
  if (!existingClient && !localClientRef.current) {
    localClientRef.current = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
  }
  const activeClient = existingClient ?? localClientRef.current!;

  return useQuery(
    {
      queryKey: ["platform_identity"],
      queryFn: fetchPlatformIdentity,
      initialData: () => getCachedPlatformIdentity(),
      staleTime: 1000 * 60 * 5,
      enabled: Boolean(existingClient),
    },
    activeClient,
  );
}

export function useSavePlatformIdentity() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { name: string; subtitle: string }) => {
      const normalized = normalizePlatformIdentity({
        ...input,
        updatedAt: new Date().toISOString(),
      });
      const { error } = await supabase.from("app_settings").upsert(
        {
          key: PLATFORM_IDENTITY_SETTINGS_KEY,
          value: normalized as unknown as Json,
          updated_at: normalized.updatedAt!,
        },
        { onConflict: "key" },
      );
      if (error) throw error;
      cachePlatformIdentity(normalized);
      return normalized;
    },
    onSuccess: (updated) => {
      qc.setQueryData(["platform_identity"], updated);
      void qc.invalidateQueries({ queryKey: ["platform_identity"] });
      void qc.invalidateQueries({ queryKey: ["admin-app-settings"] });
      syncHeadPlatformIdentity(updated);
    },
  });
}

export function syncHeadPlatformIdentity(config: PlatformIdentityConfig): void {
  if (typeof document === "undefined") return;
  const fullTitle = config.subtitle ? `${config.name} — ${config.subtitle}` : config.name;
  if (document.title !== fullTitle) {
    document.title = fullTitle;
  }
  const appleTitleMeta = document.querySelector<HTMLMetaElement>(
    'meta[name="apple-mobile-web-app-title"]',
  );
  if (appleTitleMeta && appleTitleMeta.getAttribute("content") !== config.name) {
    appleTitleMeta.setAttribute("content", config.name);
  }
  if (config.updatedAt) {
    const manifestLink = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (manifestLink) {
      const currentHref = manifestLink.getAttribute("href") || "/api/manifest";
      const [path, query = ""] = currentHref.split("?");
      const params = new URLSearchParams(query);
      if (params.get("idv") !== config.updatedAt) {
        params.set("idv", config.updatedAt);
        manifestLink.setAttribute("href", `${path}?${params.toString()}`);
      }
    }
  }
}

// ============================================================================
// إعداد تشغيل وتعطيل شاشة البداية (Splash Screen Setting — معطّلة افتراضياً)
// ============================================================================

export const SPLASH_SCREEN_SETTINGS_KEY = "splash_screen";
export const SPLASH_SCREEN_CACHE_KEY = "almostashar:splash_screen_v1";

export interface SplashScreenConfig {
  enabled: boolean;
  updatedAt: string | null;
}

export const DEFAULT_SPLASH_SCREEN_CONFIG: SplashScreenConfig = {
  enabled: false,
  updatedAt: null,
};

export function normalizeSplashScreenConfig(raw: unknown): SplashScreenConfig {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_SPLASH_SCREEN_CONFIG };
  }
  const obj = raw as Record<string, unknown>;
  return {
    enabled: obj.enabled === true,
    updatedAt:
      typeof obj.updatedAt === "string" && obj.updatedAt.trim() ? obj.updatedAt.trim() : null,
  };
}

export function getCachedSplashScreenConfig(): SplashScreenConfig {
  if (typeof window === "undefined") return { ...DEFAULT_SPLASH_SCREEN_CONFIG };
  try {
    const raw = window.localStorage.getItem(SPLASH_SCREEN_CACHE_KEY);
    if (!raw) return { ...DEFAULT_SPLASH_SCREEN_CONFIG };
    return normalizeSplashScreenConfig(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_SPLASH_SCREEN_CONFIG };
  }
}

export function cacheSplashScreenConfig(config: SplashScreenConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SPLASH_SCREEN_CACHE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage quota errors
  }
}

export async function fetchSplashScreenConfig(): Promise<SplashScreenConfig> {
  try {
    const { data, error } = await supabase
      .from("app_settings")
      .select("value")
      .eq("key", SPLASH_SCREEN_SETTINGS_KEY)
      .maybeSingle();

    if (error) {
      return getCachedSplashScreenConfig();
    }
    if (!data?.value) {
      cacheSplashScreenConfig(DEFAULT_SPLASH_SCREEN_CONFIG);
      return { ...DEFAULT_SPLASH_SCREEN_CONFIG };
    }
    const normalized = normalizeSplashScreenConfig(data.value);
    cacheSplashScreenConfig(normalized);
    return normalized;
  } catch {
    return getCachedSplashScreenConfig();
  }
}

export function useSplashScreenSetting() {
  const existingClient = useContext(QueryClientContext);
  const localClientRef = useRef<QueryClient | null>(null);
  if (!existingClient && !localClientRef.current) {
    localClientRef.current = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
  }
  const activeClient = existingClient ?? localClientRef.current!;

  return useQuery(
    {
      queryKey: ["splash_screen_setting"],
      queryFn: fetchSplashScreenConfig,
      initialData: () => getCachedSplashScreenConfig(),
      staleTime: 1000 * 60 * 5,
      enabled: Boolean(existingClient),
    },
    activeClient,
  );
}

export function useSaveSplashScreenSetting() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (enabled: boolean) => {
      const normalized: SplashScreenConfig = {
        enabled: Boolean(enabled),
        updatedAt: new Date().toISOString(),
      };
      const { error } = await supabase.from("app_settings").upsert(
        {
          key: SPLASH_SCREEN_SETTINGS_KEY,
          value: normalized as unknown as Json,
          updated_at: normalized.updatedAt!,
        },
        { onConflict: "key" },
      );
      if (error) throw error;
      cacheSplashScreenConfig(normalized);
      return normalized;
    },
    onSuccess: (updated) => {
      qc.setQueryData(["splash_screen_setting"], updated);
      void qc.invalidateQueries({ queryKey: ["admin-app-settings"] });
    },
  });
}

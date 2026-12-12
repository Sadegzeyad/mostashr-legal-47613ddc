import { supabase } from "@/integrations/supabase/client";
import {
  getBrandIconUrl,
  prepareLogoFileClient,
  rememberBrandLogoPreview,
  type BrandLogoConfig,
} from "@/lib/brand-logo";

export type PublicImagePreset =
  "banner" | "lawyer_avatar" | "lawyer_cover" | "media_thumbnail" | "general";

export interface OptimizedImageUploadResult {
  file: File;
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
  originalBytes: number;
  optimizedBytes: number;
  savingsPercent: number;
}

export interface BrandLogoUploadBundleResult {
  config: BrandLogoConfig;
  originalBytes: number;
  optimizedBytes: number;
  savingsPercent: number;
  width: number;
  height: number;
}

function toWebpFileName(originalName: string): string {
  const stem = originalName.replace(/\.[^.]+$/, "").replace(/[^\w.-]/g, "_") || "image";
  return `${stem}.webp`;
}

export interface CompressOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
}

/** ضغط أي صورة في المتصفح (Canvas → WebP). عند أي تعذّر يُرجَع الملف الأصلي. */
export async function compressImageClient(file: File, options: CompressOptions = {}): Promise<File> {
  const { maxWidth = 1600, maxHeight = maxWidth, quality = 0.82 } = options;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxWidth / bitmap.width, maxHeight / bitmap.height);
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close?.();
    const blob = await canvasToBlob(canvas, "image/webp", quality);
    if (!blob || blob.type !== "image/webp") return file;
    if (blob.size >= file.size && scale === 1) return file;
    return new File([blob], toWebpFileName(file.name), { type: "image/webp" });
  } catch {
    return file;
  }
}

export const compressLawyerImageClient = (file: File) =>
  compressImageClient(file, { maxWidth: 800, maxHeight: 800, quality: 0.85 });

export const compressBannerImageClient = (file: File) =>
  compressImageClient(file, { maxWidth: 1600, maxHeight: 4000, quality: 0.82 });

function savings(original: number, optimized: number) {
  return original > 0 ? Math.max(0, Math.round(((original - optimized) / original) * 100)) : 0;
}

async function renderSquare(
  bitmap: ImageBitmap,
  size: number,
  type: "image/png" | "image/webp",
  pad = 0,
  bg?: string,
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("تعذّر تجهيز الشعار في المتصفح.");
  if (bg) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);
  }
  const inner = Math.round(size * (1 - pad * 2));
  const off = Math.floor((size - inner) / 2);
  ctx.drawImage(bitmap, off, off, inner, inner);
  const blob = await canvasToBlob(canvas, type, type === "image/webp" ? 0.9 : undefined);
  if (!blob) throw new Error("تعذّر تجهيز نسخة الشعار.");
  return blob;
}

/**
 * رفع ومعالجة شعار المنصة الرسمي (PNG شفاف حتى 4096×4096 و10MB مع التوسيط 1:1 والتصغير التلقائي إلى 1024×1024) وتوليد كافة مقاسات التبويب وPWA
 */
export async function uploadBrandLogoBundle(file: File): Promise<BrandLogoUploadBundleResult> {
  const prepared = await prepareLogoFileClient(file);

  const bitmap = await createImageBitmap(prepared.file);
  const navy = "#0F2E36";
  const main = await renderSquare(bitmap, 512, "image/webp").catch(() =>
    renderSquare(bitmap, 512, "image/png"),
  );
  const blobs = [
    main,
    await renderSquare(bitmap, 64, "image/png"),
    await renderSquare(bitmap, 180, "image/png", 0.14, navy),
    await renderSquare(bitmap, 192, "image/png"),
    await renderSquare(bitmap, 512, "image/png"),
    await renderSquare(bitmap, 512, "image/png", 0.14, navy),
  ];
  bitmap.close?.();

  const versionTag = String(Date.now());
  const folder = `brand-logo/${versionTag}`;
  const mainName = main.type === "image/webp" ? "logo.webp" : "logo.png";
  const names = [mainName, "favicon-64.png", "apple-180.png", "pwa-192.png", "pwa-512.png", "maskable-512.png"];

  const uploads = await Promise.all(
    blobs.map(async (blob, i) => {
      const path = `${folder}/${names[i]}`;
      const { error } = await supabase.storage.from("banners").upload(path, blob, {
        contentType: blob.type,
        cacheControl: "31536000",
        upsert: true,
      });
      if (error) throw new Error(`تعذّر حفظ نسخة الشعار (${path}): ${error.message}`);
      return `storage:banners:${path}`;
    }),
  );

  const updatedAt = new Date().toISOString();
  const originalBytes = file.size || prepared.file.size;
  const savingsPercent = savings(originalBytes, main.size);

  let logoPublicUrl: string | null = null;
  try {
    const { data: pubData } = supabase.storage.from("banners").getPublicUrl(`${folder}/${mainName}`);
    logoPublicUrl = pubData?.publicUrl || null;
  } catch {
    logoPublicUrl = null;
  }

  try {
    rememberBrandLogoPreview(updatedAt, URL.createObjectURL(main));
  } catch {
    /* المعاينة اختيارية */
  }

  const config: BrandLogoConfig = {
    isCustom: true,
    logoWebpUrl: uploads[0]!,
    logoPublicUrl,
    faviconPngUrl: uploads[1]!,
    appleTouchUrl: uploads[2]!,
    pwa192Url: uploads[3]!,
    pwa512Url: uploads[4]!,
    pwaMaskable512Url: uploads[5]!,
    width: prepared.width || 512,
    height: prepared.height || 512,
    updatedAt,
  };

  return {
    config,
    originalBytes,
    optimizedBytes: main.size,
    savingsPercent,
    width: config.width ?? 512,
    height: config.height ?? 512,
  };
}

/** ضغط ورفع الصورة المصغرة للمركز الإعلامي داخل المتصفح */
export async function uploadOptimizedMediaThumbnail(
  file: File,
): Promise<{ url: string; stats: OptimizedImageUploadResult }> {
  const out = await compressImageClient(file, { maxWidth: 960, maxHeight: 960, quality: 0.8 });
  const path = `media-thumbnails/${Date.now()}-${out.name.replace(/[^\w.-]/g, "_")}`;
  const { error } = await supabase.storage.from("banners").upload(path, out, {
    contentType: out.type || "image/webp",
    cacheControl: "31536000",
    upsert: false,
  });
  if (error) throw new Error(`تعذّر رفع الصورة المصغرة: ${error.message}`);
  return {
    url: `storage:banners:${path}`,
    stats: {
      file: out,
      width: 0,
      height: 0,
      originalWidth: 0,
      originalHeight: 0,
      originalBytes: file.size,
      optimizedBytes: out.size,
      savingsPercent: savings(file.size, out.size),
    },
  };
}

import { supabase } from "@/integrations/supabase/client";
import { compressBannerImageClient, compressLawyerImageClient } from "@/lib/image-upload";
import { resolveStorageUrl } from "@/lib/storage-url";

export interface Lawyer {
  id: string;
  userId?: string | null;
  name: string;
  title: string;
  headline: string;
  bio: string;
  specialties: string[];
  avatarUrl: string | null;
  coverUrl: string | null;
  phone: string;
  whatsapp: string;
  isFeatured: boolean;
  isActive: boolean;
  orderNum: number;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface LawyerDbRow {
  id: string;
  user_id?: string | null;
  name: string;
  title?: string | null;
  headline?: string | null;
  bio?: string | null;
  specialties?: string[] | string | null;
  avatar_url?: string | null;
  cover_url?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  is_featured?: boolean | null;
  is_active?: boolean | null;
  order_num?: number | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export const COMMON_LAWYER_SPECIALTIES = [
  "عقارات",
  "شركات",
  "جنائي",
  "أحوال شخصية",
  "تحكيم",
  "طعون النقض",
  "قضايا المغتربين",
] as const;

export const DEFAULT_LAWYERS_CATALOG: Lawyer[] = [];

// تحليل حقل التخصصات سواء كان مصفوفة نصوص أو نصاً مفصولاً بفواصل
export function parseSpecialties(raw: string[] | string | null | undefined): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return Array.from(
      new Set(
        raw
          .flatMap((item) => String(item).split(/[،,]/))
          .map((s) => s.trim())
          .filter(Boolean),
      ),
    );
  }
  return Array.from(
    new Set(
      String(raw)
        .split(/[،,]/)
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  );
}

// تنظيف رقم الهاتف أو الواتساب لروابط الاتصال والواتساب
export function sanitizePhoneNumber(raw: string | null | undefined): string {
  if (!raw) return "";
  const digits = raw.replace(/[^\d]/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) return digits.slice(2);
  if (digits.length === 9 && digits.startsWith("7")) return `967${digits}`;
  return digits;
}

export function buildLawyerWhatsAppUrl(
  whatsappOrPhone: string | null | undefined,
  lawyerName: string,
  customMessage?: string,
): string {
  const clean = sanitizePhoneNumber(whatsappOrPhone) || "967772202626";
  const text =
    customMessage ||
    `السلام عليكم ورحمة الله، أود التواصل مع ${lawyerName} عبر منصة «المُستشار» بخصوص استشارة قانونية.`;
  return `https://wa.me/${clean}?text=${encodeURIComponent(text)}`;
}

// تحويل صف قاعدة البيانات إلى كائن Lawyer
export function mapDbRowToLawyer(row: LawyerDbRow): Lawyer {
  return {
    id: row.id,
    userId: row.user_id?.trim() || null,
    name: row.name?.trim() || "محامٍ معتمد",
    title: row.title?.trim() || "محامٍ ومستشار قانوني",
    headline:
      row.headline?.trim() ||
      "خبرة قانونية راسخة، دفاعٌ لا يلين، وحلولٌ استراتيجيةٌ لجميع قضاياكم.",
    bio: row.bio?.trim() || "",
    specialties: parseSpecialties(row.specialties),
    avatarUrl: row.avatar_url?.trim() || null,
    coverUrl: row.cover_url?.trim() || null,
    phone: row.phone?.trim() || "",
    whatsapp: row.whatsapp?.trim() || row.phone?.trim() || "",
    isFeatured: Boolean(row.is_featured),
    isActive: row.is_active ?? true,
    orderNum: typeof row.order_num === "number" ? row.order_num : 0,
    createdAt: row.created_at ?? null,
    updatedAt: row.updated_at ?? null,
  };
}

// فلترة المحامين حسب البحث النصي والتخصص
export function filterLawyers(
  lawyers: Lawyer[],
  searchQuery: string,
  specialtyFilter: string,
): Lawyer[] {
  const q = searchQuery.trim().toLowerCase();
  const spec = specialtyFilter.trim();

  return lawyers.filter((lawyer) => {
    const matchesSpec =
      !spec ||
      spec === "all" ||
      lawyer.specialties.some((s) => s.toLowerCase() === spec.toLowerCase());

    const matchesQuery =
      !q ||
      lawyer.name.toLowerCase().includes(q) ||
      lawyer.title.toLowerCase().includes(q) ||
      lawyer.headline.toLowerCase().includes(q) ||
      lawyer.bio.toLowerCase().includes(q) ||
      lawyer.specialties.some((s) => s.toLowerCase().includes(q));

    return matchesSpec && matchesQuery;
  });
}

// تحويل مسار الصورة المحفوظة إلى رابط عرض صالح
export async function resolveLawyerImageUrl(
  rawUrl: string | null | undefined,
): Promise<string | null> {
  if (!rawUrl || !rawUrl.trim()) return null;
  // يوقّع مراجع التخزين وروابط السلال الخاصة القديمة لتظهر على أي استضافة
  return resolveStorageUrl(rawUrl, "lawyers");
}

// رفع صورة المحامي (الشخصية أو الغلاف) إلى سلة تخزين Supabase بعد ضغطها داخل المتصفح
export async function uploadLawyerImage(
  file: File,
  kind: "avatar" | "cover",
): Promise<{ url: string | null; error?: string; savingsPercent?: number }> {
  // ضغط داخل المتصفح؛ عند التعذر يُرفع الأصل كما هو
  const optimizedFile =
    kind === "avatar" ? await compressLawyerImageClient(file) : await compressBannerImageClient(file);
  const contentType = optimizedFile.type || file.type || "image/webp";
  const savingsPercent =
    file.size > 0 ? Math.max(0, Math.round(((file.size - optimizedFile.size) / file.size) * 100)) : 0;

  const safeName = optimizedFile.name.replace(/[^\w.-]/g, "_");
  const path = `${kind}/${Date.now()}-${safeName}`;

  // المحاولة الأولى: سلة lawyers العامة
  const { error: lawyersErr } = await supabase.storage
    .from("lawyers")
    .upload(path, optimizedFile, { contentType, upsert: true });

  if (!lawyersErr) {
    return { url: `storage:lawyers:${path}`, savingsPercent };
  }

  // المحاولة الاحتياطية: سلة banners في حال لم تُنشأ سلة lawyers بعد على الخادم البعيد
  const fallbackPath = `lawyers-${kind}-${Date.now()}-${safeName}`;
  const { error: bannersErr } = await supabase.storage
    .from("banners")
    .upload(fallbackPath, optimizedFile, { contentType, upsert: true });

  if (!bannersErr) {
    return { url: `storage:banners:${fallbackPath}`, savingsPercent };
  }

  return {
    url: null,
    error: lawyersErr.message || bannersErr.message || "تعذّر رفع الصورة إلى التخزين السحابي",
  };
}

import { supabase } from "@/integrations/supabase/client";

// يحوّل مسار التخزين الداخلي "storage:<path>" إلى رابط موقّت صالح، ويُبقي الروابط الخارجية كما هي
export async function resolveBannerImage(imageUrl: string | null): Promise<string | null> {
  if (!imageUrl) return null;
  if (!imageUrl.startsWith("storage:")) return imageUrl;
  const path = imageUrl.startsWith("storage:banners:")
    ? imageUrl.slice("storage:banners:".length)
    : imageUrl.slice(8);
  // التوقيع المباشر بالمفتاح العام يعمل على أي استضافة (سياسة قراءة صور البانرات عامة)
  const direct = await supabase.storage.from("banners").createSignedUrl(path, 3600);
  if (direct.data?.signedUrl) return direct.data.signedUrl;
  try {
    const { signBannerImage } = await import("./banner-image.functions");
    const signed = await signBannerImage({ data: { path } });
    if (signed) return signed;
  } catch {
    // يتابع إلى المحاولة المباشرة (للمشرف عند معاينة بانر مخفي)
  }
  const { data } = await supabase.storage.from("banners").createSignedUrl(path, 900);
  return data?.signedUrl ?? null;
}

export type BannerRatio = "wide" | "balanced" | "square";

export const BANNER_RATIO_CONFIG: Record<
  BannerRatio,
  {
    label: string;
    subLabel: string;
    ratioClass: string;
    badgeText: string;
    aspectRatio: string;
    description: string;
  }
> = {
  wide: {
    label: "عريض بانورامي (2.1:1)",
    subLabel: "الارتفاع القياسي (~170px) لحفظ رؤية الخدمات مباشرة",
    ratioClass: "aspect-[2.1/1] sm:aspect-[2.4/1] max-h-56",
    badgeText: "عريض (قياسي)",
    aspectRatio: "2.1 / 1",
    description: "مقاس عريض متناسق مع شبكة الخدمات أعلى خط الطي",
  },
  balanced: {
    label: "متوازن (4:3)",
    subLabel: "ارتفاع متوسط (~260px) يمنح البوستر وضوحاً إضافياً",
    ratioClass: "aspect-[4/3] sm:aspect-[16/10] max-h-72",
    badgeText: "متوازن (1.5x)",
    aspectRatio: "4 / 3",
    description: "حل وسطي أنيق يوفر مساحة أرحب للنصوص والبوسترات",
  },
  square: {
    label: "مربع بارز (1:1)",
    subLabel: "بوستر مربع بحد ارتفاع 340px",
    ratioClass: "aspect-square max-h-[420px] mx-auto w-full max-w-[420px]",
    badgeText: "مربع (افتراضي)",
    aspectRatio: "1 / 1",
    description: "إبراز استثنائي وقوة جذب بصرية كبرى للبوسترات الإعلانية المربعة",
  },
};

export const BANNER_SETTING_ID = "banner_display_mode";
export const BANNER_SETTING_STORAGE_KEY = "app_banner_aspect_ratio";

export async function fetchBannerRatio(): Promise<BannerRatio> {
  try {
    const { data } = await supabase
      .from("app_settings")
      .select("value")
      .eq("key", "banner_display")
      .maybeSingle();
    const v = (data?.value as { ratio?: string } | null)?.ratio;
    if (v === "wide" || v === "balanced" || v === "square") {
      if (typeof window !== "undefined") localStorage.setItem(BANNER_SETTING_STORAGE_KEY, v);
      return v;
    }
  } catch {
    // fallback to cached storage
  }

  if (typeof window !== "undefined") {
    const cached = localStorage.getItem(BANNER_SETTING_STORAGE_KEY);
    if (cached === "wide" || cached === "balanced" || cached === "square") {
      return cached as BannerRatio;
    }
  }

  return "square";
}

export async function saveBannerRatio(ratio: BannerRatio): Promise<boolean> {
  if (typeof window !== "undefined") {
    localStorage.setItem(BANNER_SETTING_STORAGE_KEY, ratio);
  }

  try {
    const { error } = await supabase
      .from("app_settings")
      .upsert({ key: "banner_display", value: { ratio }, updated_at: new Date().toISOString() });

    return !error;
  } catch {
    return false;
  }
}

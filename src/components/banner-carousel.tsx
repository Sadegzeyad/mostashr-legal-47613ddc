import { useEffect, useState, useRef, useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ExternalLink, Megaphone } from "lucide-react";
import { BrandEmblem } from "@/components/BrandEmblem";
import { supabase } from "@/integrations/supabase/client";
import {
  resolveBannerImage,
  fetchBannerRatio,
  BANNER_RATIO_CONFIG,
  type BannerRatio,
} from "@/lib/banner-image";

export type Banner = {
  id: string;
  title: string;
  subtitle: string | null;
  image_url: string | null;
  button_label: string | null;
  button_link: string | null;
  visible: boolean | null;
  order_num: number | null;
};

// تحليل وتحديد نوع وجهة الرابط
function parseDestination(rawLink: string | null | undefined): {
  type: "internal" | "external" | "none";
  url: string;
} {
  if (!rawLink) return { type: "none", url: "" };
  const trimmed = rawLink.trim();
  if (!trimmed) return { type: "none", url: "" };

  // رابط داخلي في مسارات التطبيق
  if (trimmed.startsWith("/")) {
    return { type: "internal", url: trimmed };
  }

  // رابط واتساب أو رقم هاتف مباشر
  if (
    trimmed.startsWith("https://wa.me/") ||
    trimmed.startsWith("whatsapp:") ||
    trimmed.includes("api.whatsapp.com")
  ) {
    return { type: "external", url: trimmed };
  }
  if (/^\+?\d{8,15}$/.test(trimmed)) {
    const cleanPhone = trimmed.replace(/\D/g, "");
    return { type: "external", url: `https://wa.me/${cleanPhone}` };
  }

  // روابط ويب خارجية
  if (/^https?:\/\//i.test(trimmed)) {
    return { type: "external", url: trimmed };
  }

  // روابط tel أو mailto
  if (/^(tel:|mailto:)/i.test(trimmed)) {
    return { type: "external", url: trimmed };
  }

  // إذا كُتب المسار بدون سلاش مثل "contracts" أو "advisor"
  if (/^[a-zA-Z0-9_\-/]+$/.test(trimmed) && !trimmed.includes(".")) {
    return { type: "internal", url: `/${trimmed}` };
  }

  return { type: "external", url: trimmed };
}

export function BannerCarousel() {
  const { data = [] } = useQuery({
    queryKey: ["banners"],
    queryFn: async () => {
      const rows = ((
        await supabase
          .from("banners")
          .select("id,title,subtitle,image_url,button_label,button_link,order_num,visible")
          .eq("visible", true)
          .order("order_num")
      ).data ?? []) as Banner[];

      return Promise.all(
        rows.map(async (r) => ({ ...r, image_url: await resolveBannerImage(r.image_url) })),
      );
    },
    staleTime: 5 * 60_000,
  });

  // نمط وأبعاد البانر المحددة من لوحة التحكم (عريض / متوازن / مربع 2x)
  const { data: ratio = "wide" } = useQuery<BannerRatio>({
    queryKey: ["banner-aspect-ratio"],
    queryFn: fetchBannerRatio,
    staleTime: 5 * 60_000,
  });

  const ratioConfig = BANNER_RATIO_CONFIG[ratio] || BANNER_RATIO_CONFIG.wide;

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const touchStartX = useRef<number | null>(null);
  const touchEndX = useRef<number | null>(null);

  const bannerCount = data.length;

  // ضبط المؤشر عند تغيّر قائمة الإعلانات بأمان
  useEffect(() => {
    if (bannerCount > 0 && currentIndex >= bannerCount) {
      setCurrentIndex(0);
    }
  }, [bannerCount, currentIndex]);

  // التبديل التلقائي مع دعم تقليل الحركة والإيقاف المؤقت أثناء اللمس
  useEffect(() => {
    if (bannerCount <= 1 || isPaused) return;

    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % bannerCount);
    }, 5500);

    return () => clearInterval(timer);
  }, [bannerCount, isPaused]);

  // دعم السحب والإيماءات باللمس للهواتف الذكية
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
    touchEndX.current = null;
    setIsPaused(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    touchEndX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = () => {
    if (touchStartX.current !== null && touchEndX.current !== null) {
      const diff = touchStartX.current - touchEndX.current;
      // في الواجهة العربية RTL: السحب لليسار يعني الانتقال للتالي، والسحب لليمين يعني السابق
      if (diff > 45) {
        // سحب لليسار
        setCurrentIndex((prev) => (prev + 1) % bannerCount);
      } else if (diff < -45) {
        // سحب لليمين
        setCurrentIndex((prev) => (prev - 1 + bannerCount) % bannerCount);
      }
    }
    touchStartX.current = null;
    touchEndX.current = null;
    setIsPaused(false);
  };

  if (bannerCount === 0)
    return (
      <section aria-label="منصة المُستشار القانونية">
        <div
          className={`relative flex w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl sm:rounded-3xl border border-border/50 bg-gradient-to-br from-secondary/15 via-card to-secondary/10 p-4 text-center shadow-[var(--soft-shadow)] ${ratioConfig.ratioClass}`}
        >
          <span className="grid h-14 w-14 place-items-center overflow-hidden rounded-full text-secondary">
            <BrandEmblem className="h-7 w-7" imgClassName="h-14 w-14 object-contain" />
          </span>
          <p className="text-sm font-extrabold text-foreground">منصة المُستشار القانونية — صنعاء</p>
          <p className="text-xs text-muted-foreground">خدمات وأدوات قانونية يمنية في مكان واحد</p>
          <Link
            to="/service/$id"
            params={{ id: "consultation" }}
            className="mt-1 inline-flex items-center gap-1.5 rounded-xl bg-secondary px-3.5 py-1.5 text-xs font-extrabold text-primary-foreground"
          >
            اطلب استشارة <ArrowLeft className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>
    );

  const currentBanner = data[currentIndex % bannerCount]!;
  const destination = parseDestination(currentBanner.button_link);
  const hasValidDestination = destination.type !== "none";
  const buttonText = currentBanner.button_label?.trim() || "اعرف المزيد";
  const hasImageError = !!failedImages[currentBanner.id];

  return (
    <section
      aria-label="الإعلانات والعروض"
      className="space-y-2 select-none"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      <div
        className={`relative overflow-hidden rounded-2xl sm:rounded-3xl border border-border/50 bg-card shadow-[var(--soft-shadow)] ${ratioConfig.ratioClass} w-full transition-all duration-300`}
      >
        {/* الصورة بسطوعها الطبيعي وألوانها الأصلية دون طبقات تعتيم أو نصوص متداخلة */}
        {currentBanner.image_url && !hasImageError ? (
          <img
            src={currentBanner.image_url}
            alt={currentBanner.title || "إعلان منصة المُستشار"}
            onError={() => setFailedImages((prev) => ({ ...prev, [currentBanner.id]: true }))}
            className="absolute inset-0 h-full w-full object-cover transition-opacity duration-300"
          />
        ) : (
          /* حالة بديلة أنيقة عند غياب الصورة أو فشل تحميلها */
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-secondary/15 via-card to-secondary/10 p-4 text-center">
            <span className="grid h-14 w-14 place-items-center overflow-hidden rounded-full text-secondary shadow-xs mb-2">
              <BrandEmblem className="h-7 w-7" imgClassName="h-14 w-14 object-contain" />
            </span>
            <span className="text-xs font-bold text-foreground line-clamp-1 max-w-[80%]">
              {currentBanner.title || "منصة المُستشار القانونية"}
            </span>
          </div>
        )}

        {/* زر صغير واضح في الطرف السفلي الأيسر الفعلي للتنقل إلى وجهة الإعلان */}
        {hasValidDestination && (
          <div className="absolute bottom-2.5 left-2.5 sm:bottom-3 sm:left-3 z-10">
            {destination.type === "internal" ? (
              <Link
                to={destination.url as never}
                aria-label={`${buttonText}: ${currentBanner.title}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-secondary px-3.5 py-1.5 text-xs font-extrabold text-primary-foreground shadow-md hover:opacity-95 active:scale-95 transition-all"
              >
                <span>{buttonText}</span>
                <ArrowLeft className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <a
                href={destination.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${buttonText} (يفتح في نافذة جديدة): ${currentBanner.title}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-secondary px-3.5 py-1.5 text-xs font-extrabold text-primary-foreground shadow-md hover:opacity-95 active:scale-95 transition-all"
              >
                <span>{buttonText}</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        )}
      </div>

      {/* مؤشرات الشرائح الصغيرة الأنيقة */}
      {bannerCount > 1 && (
        <div className="flex items-center justify-center gap-1.5 pt-0.5">
          {data.map((b, idx) => (
            <button
              key={b.id}
              type="button"
              aria-label={`الانتقال إلى الإعلان ${idx + 1}`}
              onClick={() => setCurrentIndex(idx)}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                idx === currentIndex % bannerCount
                  ? "w-6 bg-secondary"
                  : "w-1.5 bg-border hover:bg-muted-foreground/50"
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
}

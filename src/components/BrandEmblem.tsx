import { useEffect, useState, type ReactNode } from "react";
import { Scale } from "lucide-react";
import {
  DEFAULT_BRAND_LOGO_URLS,
  getBrandIconUrl,
  getBrandLogoPreview,
  resolveBrandLogoDirectUrl,
  useBrandLogo,
  useIsDarkTheme,
} from "@/lib/brand-logo";

interface BrandEmblemProps {
  className?: string;
  imgClassName?: string;
  fallback?: ReactNode;
  alt?: string;
  forceTheme?: "light" | "dark";
}

type RecoveryStage = "primary" | "direct" | "default" | "fallback";

/**
 * مكوّن الشعار الموحد للمنصة: يعرض الشعار المخصص (PNG شفاف محوّل إلى WebP)
 * فور رفعه من لوحة التحكم مع سلسلة استرداد تلقائية متعددة المراحل تمنع اختفاء الشعار
 * (نقطة الخادم -> رابط التخزين المباشر/الموقّع -> الشعار الرسمي الموحد -> أيقونة الميزان).
 */
export function BrandEmblem({
  className = "h-5 w-5",
  imgClassName,
  fallback,
  alt = "شعار منصة المستشار القانونية",
  forceTheme,
}: BrandEmblemProps) {
  const { data: brandLogo } = useBrandLogo();
  const isDark = useIsDarkTheme();

  const effectiveDark = forceTheme ? forceTheme === "dark" : isDark;
  const defaultLogoSrc = effectiveDark
    ? DEFAULT_BRAND_LOGO_URLS.dark
    : DEFAULT_BRAND_LOGO_URLS.light;

  const isCustomLogo = Boolean(brandLogo?.isCustom && brandLogo.logoWebpUrl);
  const primarySrc = isCustomLogo ? getBrandIconUrl("webp", brandLogo?.updatedAt) : defaultLogoSrc;

  const [stage, setStage] = useState<RecoveryStage>("primary");
  const [directUrl, setDirectUrl] = useState<string | null>(null);

  useEffect(() => {
    setStage("primary");
    setDirectUrl(null);
  }, [primarySrc, brandLogo?.logoWebpUrl, brandLogo?.logoPublicUrl, brandLogo?.updatedAt]);

  useEffect(() => {
    if (stage !== "direct" || !isCustomLogo || !brandLogo) return;
    let cancelled = false;
    void resolveBrandLogoDirectUrl(brandLogo).then((resolved) => {
      if (cancelled) return;
      if (resolved && resolved !== primarySrc) {
        setDirectUrl(resolved);
      } else {
        setStage("default");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [stage, isCustomLogo, brandLogo, primarySrc]);

  const instantPreview = isCustomLogo ? getBrandLogoPreview(brandLogo?.updatedAt) : null;

  let activeSrc: string | null = null;
  if (stage === "primary") {
    activeSrc = primarySrc;
  } else if (stage === "direct") {
    activeSrc = directUrl ?? instantPreview ?? defaultLogoSrc;
  } else if (stage === "default") {
    activeSrc = defaultLogoSrc;
  }

  const handleImgError = () => {
    if (stage === "primary") {
      if (isCustomLogo) {
        setStage("direct");
      } else {
        setStage("fallback");
      }
      return;
    }
    if (stage === "direct") {
      if (directUrl || instantPreview) {
        setStage("default");
      }
      return;
    }
    setStage("fallback");
  };

  if (activeSrc && stage !== "fallback") {
    return (
      <img
        src={activeSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={handleImgError}
        className={imgClassName ?? `${className} object-contain select-none`}
      />
    );
  }

  if (fallback) {
    return <>{fallback}</>;
  }

  return <Scale className={className} />;
}

import { useState, useEffect, useCallback } from "react";
import { Scale } from "lucide-react";
import { BrandEmblem } from "@/components/BrandEmblem";
import { hasSeenOnboarding } from "@/components/OnboardingScreens";
import {
  DEFAULT_PLATFORM_IDENTITY,
  usePlatformIdentity,
  useSplashScreenSetting,
} from "@/lib/brand-logo";

const SPLASH_SEEN_KEY = "almostashar_splash_seen";

function hasSeenSplash(): boolean {
  try {
    return typeof window !== "undefined" && window.sessionStorage.getItem(SPLASH_SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

function markSplashSeen(): void {
  try {
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem(SPLASH_SEEN_KEY, "1");
    }
  } catch {
    // تجاهل أخطاء التخزين المؤقت
  }
}

/**
 * يتحقق مما إذا كان التطبيق مفتوحاً بوضع PWA المثبّت (standalone) على Android أو iOS أو سطح المكتب.
 */
export function isStandalonePwaLaunch(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  if (nav.standalone === true) return true;
  try {
    return (
      typeof window.matchMedia === "function" &&
      window.matchMedia("(display-mode: standalone)").matches
    );
  } catch {
    return false;
  }
}

function GeometricCornerOrnament({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 44 44"
      fill="none"
      className={`h-8 w-8 sm:h-10 sm:w-10 text-[#D4AF37] ${className}`}
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M2 42V2H42" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.82" />
      <path d="M9 42V9H42" stroke="currentColor" strokeWidth="1" strokeOpacity="0.45" />
      <rect
        x="14"
        y="14"
        width="8"
        height="8"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeOpacity="0.65"
      />
      <rect x="2" y="2" width="12" height="12" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

interface SplashScreenProps {
  /**
   * عند التفعيل في الغلاف الرئيسي، تُخفى شاشة البداية للمستخدم الجديد الذي لم يشاهد المطويات التعريفية بعد
   * منعاً لأي تراكب بصري بين الشاشتين.
   */
  respectOnboarding?: boolean;
  /**
   * إجبار عرض الشاشة (للمعاينة الإدارية أو الاختبارات) بغض النظر عن حالة التعطيل أو الجلسة.
   */
  forceShow?: boolean;
  /**
   * خيار محفوظ للتوافق العكسي مع المعاينة الإدارية (الهوية الملكية الكحلية والذهبية موحّدة دائماً).
   */
  forceTheme?: "light" | "dark";
  /**
   * يُستدعى بعد انتهاء الإغلاق والتلاشي (مفيد لإنهاء المعاينة في لوحة التحكم).
   */
  onDismissComplete?: () => void;
}

export function SplashScreen({
  respectOnboarding = false,
  forceShow = false,
  onDismissComplete,
}: SplashScreenProps) {
  const { data: identity } = usePlatformIdentity();
  const { data: splashSetting } = useSplashScreenSetting();

  const platformName = identity?.name || DEFAULT_PLATFORM_IDENTITY.name;
  const platformSubtitle = identity?.subtitle || DEFAULT_PLATFORM_IDENTITY.subtitle;
  const isStandalone = isStandalonePwaLaunch();
  const isEnabled = forceShow || isStandalone || Boolean(splashSetting?.enabled);

  const [status, setStatus] = useState<"visible" | "fading" | "unmounted">(() =>
    isEnabled ? "visible" : "unmounted",
  );

  const handleDismiss = useCallback(() => {
    if (!forceShow) {
      markSplashSeen();
    }
    setStatus((prev) => (prev === "visible" ? "fading" : prev));
  }, [forceShow]);

  useEffect(() => {
    if (!isEnabled) {
      setStatus("unmounted");
      return;
    }

    if (!forceShow && (hasSeenSplash() || (respectOnboarding && !hasSeenOnboarding()))) {
      setStatus("unmounted");
      return;
    }

    setStatus("visible");

    if (!forceShow) {
      markSplashSeen();
    }

    // في وضع المعاينة الإدارية نمنح المشرف مهلة مريحة (2200ms) أو الإغلاق بالنقر الفوري
    const autoDismissMs = forceShow ? 2200 : 800;
    const timer = setTimeout(() => {
      handleDismiss();
    }, autoDismissMs);

    return () => clearTimeout(timer);
  }, [handleDismiss, respectOnboarding, isEnabled, forceShow]);

  useEffect(() => {
    if (status === "fading") {
      // إزالة المكون من شجرة الـ DOM بعد انتهاء تأثير التلاشي الناعم (300ms)
      const cleanupTimer = setTimeout(() => {
        setStatus("unmounted");
        onDismissComplete?.();
      }, 300);
      return () => clearTimeout(cleanupTimer);
    }
  }, [status, onDismissComplete]);

  if (!isEnabled || status === "unmounted") {
    return null;
  }

  const isFading = status === "fading";

  return (
    <div
      role="presentation"
      aria-label="شاشة البداية الترحيبية"
      data-splash-theme="dark"
      data-splash-mode={isStandalone ? "pwa" : "web"}
      onClick={handleDismiss}
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-[#050A15] via-[#0B1629] to-[#050A15] select-none cursor-pointer transition-all duration-[300ms] ease-out ${
        isFading
          ? "opacity-0 pointer-events-none invisible"
          : forceShow
            ? "opacity-100"
            : "splash-failsafe-overlay opacity-100"
      }`}
    >
      {/* 1. إضاءة محيطية ذهبية خافتة متدرّجة وحلقات هندسية ناعمة */}
      <div
        data-testid="splash-ambient-glow"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 68% 44% at 50% 34%, rgba(212, 175, 55, 0.16) 0%, rgba(15, 31, 56, 0.34) 52%, transparent 100%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[38%] h-[340px] w-[340px] sm:h-[440px] sm:w-[440px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#D4AF37]/10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[38%] h-[250px] w-[250px] sm:h-[320px] sm:w-[320px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#D4AF37]/[0.07]"
      />

      {/* 2. الإطار الهندسي الذهبي المزدوج مع الزوايا المعمارية المتناظرة */}
      <div
        data-testid="splash-geometric-frame"
        aria-hidden="true"
        className="pointer-events-none absolute inset-[max(0.875rem,env(safe-area-inset-top))] sm:inset-6"
      >
        {/* الإطار الخارجي الرفيع */}
        <div className="absolute inset-0 border border-[#D4AF37]/32" />
        {/* الإطار الداخلي الدقيق */}
        <div className="absolute inset-2 border border-[#D4AF37]/16" />

        {/* الزوايا الهندسية الأربع */}
        <GeometricCornerOrnament className="absolute -top-0.5 -left-0.5" />
        <GeometricCornerOrnament className="absolute -top-0.5 -right-0.5 scale-x-[-1]" />
        <GeometricCornerOrnament className="absolute -bottom-0.5 -left-0.5 scale-y-[-1]" />
        <GeometricCornerOrnament className="absolute -bottom-0.5 -right-0.5 scale-[-1]" />

        {/* لمسة معينية ذهبية متناظرة أعلى الإطار وأسفله */}
        <span className="absolute top-0 left-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rotate-45 border border-[#F3D67A]/80 bg-[#050A15]" />
        <span className="absolute bottom-0 left-1/2 h-2 w-2 -translate-x-1/2 translate-y-1/2 rotate-45 border border-[#F3D67A]/80 bg-[#050A15]" />
      </div>

      {/* 3. زر تخطي بمقاس لمس مريح (≥ 44px) ومراعاة المنطقة الآمنة */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleDismiss();
        }}
        aria-label="تخطي شاشة البداية"
        className="absolute top-[max(1.5rem,calc(env(safe-area-inset-top)+0.75rem))] left-6 sm:left-9 z-20 inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-lg border border-[#D4AF37]/38 bg-[#0B1629]/85 px-3.5 py-2 text-xs font-bold text-[#F7EED5] shadow-xs backdrop-blur-sm transition-colors hover:border-[#F3D67A] hover:bg-[#12223C] cursor-pointer"
      >
        <span>تخطي ✕</span>
      </button>

      {/* 4. المحتوى المركزي بالهوية الملكية الكحلية والذهبية */}
      <div className="relative z-10 flex w-full max-w-md flex-col items-center px-8 text-center">
        {/* هالة ذهبية ناعمة وإطار دائري يحتضن شعار المنصة */}
        <div className="relative mb-6 grid h-32 w-32 sm:h-36 sm:w-36 place-items-center">
          <div
            aria-hidden="true"
            className="absolute inset-[-20%] rounded-full blur-2xl"
            style={{
              background:
                "radial-gradient(circle, rgba(212, 175, 55, 0.34) 0%, rgba(212, 175, 55, 0.1) 52%, transparent 74%)",
            }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 rounded-full border border-[#D4AF37]/28 bg-[#0B1629]/55 shadow-[inset_0_0_24px_rgba(212,175,55,0.12)]"
          />

          <BrandEmblem
            forceTheme="dark"
            imgClassName="relative h-24 w-24 sm:h-28 sm:w-28 object-contain drop-shadow-[0_14px_30px_rgba(212,175,55,0.28)]"
            fallback={
              <svg
                data-testid="scale-icon"
                className="relative h-20 w-20 sm:h-24 sm:w-24 text-[#D4AF37] drop-shadow-[0_8px_20px_rgba(212,175,55,0.38)]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" fill="currentColor" />
                <path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" fill="currentColor" />
                <path d="M7 21h10" strokeWidth="1.75" />
                <path d="M12 3v18" strokeWidth="1.75" />
                <path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2" strokeWidth="1.75" />
              </svg>
            }
          />
        </div>

        {/* العنوان الرئيسي بتدرج ذهبي معدني متوازن */}
        <h1
          className="mb-2 max-w-full font-extrabold tracking-tight leading-snug text-balance"
          style={{
            fontSize: "clamp(1.12rem, 4.4vw, 1.72rem)",
            background: "linear-gradient(135deg, #F3D67A 0%, #D4AF37 52%, #C9A24A 100%)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
          }}
        >
          {platformName}
        </h1>

        {/* العنوان الفرعي بالعاجي الذهبي */}
        <h2 className="mb-3 text-sm sm:text-base font-bold tracking-wide text-[#F7EED5]">
          دليلك القانوني في اليمن
        </h2>

        {/* الشارة الرسمية للمكتب بخط معماري رصين */}
        <div className="mb-5 inline-flex max-w-full items-center gap-2 rounded-lg border border-[#D4AF37]/35 bg-[#0F1F38]/75 px-4 py-1.5 text-xs sm:text-sm font-bold tracking-wide text-[#F3D67A] shadow-xs">
          <Scale className="h-3.5 w-3.5 shrink-0 stroke-[2.2] text-[#D4AF37]" />
          <span className="truncate">{platformSubtitle}</span>
        </div>

        {/* فاصل هندسي ذهبي متناظر */}
        <div aria-hidden="true" className="mb-4 flex items-center justify-center gap-2.5">
          <span className="h-[1px] w-14 bg-gradient-to-r from-transparent via-[#D4AF37]/75 to-transparent" />
          <span className="h-1.5 w-1.5 rotate-45 bg-[#D4AF37]" />
          <span className="h-[1px] w-14 bg-gradient-to-r from-transparent via-[#D4AF37]/75 to-transparent" />
        </div>

        {/* العبارة الاستراتيجية */}
        <p className="max-w-xs text-xs sm:text-sm font-medium leading-relaxed text-[#B8C5D6]">
          استشارات قانونية موثوقة ..
          <br />
          ومصادر قانونية دقيقة
        </p>
      </div>

      {/* 5. شريط التقدم الذهبي الرفيع في الحافة السفلية */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 right-0 z-20 h-0.5 overflow-hidden bg-[#D4AF37]/18"
      >
        <div
          data-testid="splash-progress-bar"
          className="splash-progress-bar h-full"
          style={{
            background: "linear-gradient(90deg, #C9A24A 0%, #F3D67A 50%, #D4AF37 100%)",
          }}
        />
      </div>
    </div>
  );
}

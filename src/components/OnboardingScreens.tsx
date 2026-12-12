import { Button } from "@/components/ui/button";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  FileSignature,
  Gavel,
  Lock,
  Scale,
  ShieldCheck,
} from "lucide-react";
import { BrandEmblem } from "@/components/BrandEmblem";


export const ONBOARDING_SEEN_KEY = "has_seen_onboarding";

interface OnboardingSlide {
  id: string;
  badge: string;
  title: string;
  description: string;
  kind: "brand" | "court" | "tools" | "security";
}

const SLIDES: readonly OnboardingSlide[] = [
  {
    id: "identity",
    badge: "مكتب المحامي عصام عبدالله مرفق وشركائه",
    title: "منصة المستشار القانوني اليمني",
    description:
      "مرجعك القانوني الشامل في الجمهورية اليمنية؛ يجمع بين الخبرة القانونية الرصينة والتقنيات الذكية لخدمتك في أي وقت.",
    kind: "brand",
  },
  {
    id: "virtual-court",
    badge: "التقاضي والمرافعات الذكية",
    title: "محكمة افتراضية ذكية",
    description:
      "اختبر متانة قضيتك وترافع أمام محاكاة قضائية ذكية تستند إلى قانون المرافعات والإثبات وأحدث مبادئ المحكمة العليا.",
    kind: "court",
  },
  {
    id: "calculators-contracts",
    badge: "صياغة وحسابات دقيقة",
    title: "حاسبات ومكتبة عقود",
    description:
      "أكثر من 37 عقداً نموذجياً مدققاً، مع حاسبات المواريث الشرعية، الزكاة، مستحقات العمل، والديات والأروش.",
    kind: "tools",
  },
  {
    id: "secure-consultations",
    badge: "سرية وموثوقية تامة",
    title: "استشارات ومتابعة آمنة",
    description:
      "قدّم استشارتك القانونية وتابع ملفاتك بكل خصوصية وموثوقية مع نخبة المحامين والمستشارين في صنعاء.",
    kind: "security",
  },
] as const;

const MUSNAD_GLYPHS = [
  { glyph: "𐩣", top: "9%", right: "8%", size: "text-3xl sm:text-4xl", delay: "0s" },
  { glyph: "𐩪", top: "16%", left: "10%", size: "text-2xl sm:text-3xl", delay: "0.7s" },
  { glyph: "𐩬", top: "28%", right: "5%", size: "text-2xl sm:text-3xl", delay: "1.3s" },
  { glyph: "𐩵", top: "36%", left: "6%", size: "text-3xl sm:text-4xl", delay: "0.4s" },
  { glyph: "𐩱", top: "52%", right: "7%", size: "text-2xl sm:text-3xl", delay: "1.9s" },
  { glyph: "𐩡", top: "58%", left: "8%", size: "text-2xl sm:text-3xl", delay: "1.1s" },
  { glyph: "𐩺", top: "71%", right: "11%", size: "text-3xl sm:text-4xl", delay: "0.2s" },
  { glyph: "𐩤", top: "74%", left: "12%", size: "text-2xl sm:text-3xl", delay: "1.6s" },
  { glyph: "𐩻", top: "12%", right: "32%", size: "text-xl sm:text-2xl", delay: "2.1s" },
  { glyph: "𐩢", top: "82%", right: "35%", size: "text-xl sm:text-2xl", delay: "0.9s" },
  { glyph: "𐩨", top: "22%", left: "28%", size: "text-xl sm:text-2xl", delay: "1.5s" },
  { glyph: "𐩥", top: "80%", left: "30%", size: "text-xl sm:text-2xl", delay: "0.5s" },
] as const;

export function hasSeenOnboarding(): boolean {
  try {
    return (
      typeof window !== "undefined" && window.localStorage.getItem(ONBOARDING_SEEN_KEY) === "true"
    );
  } catch {
    return false;
  }
}

function markOnboardingSeen(): void {
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(ONBOARDING_SEEN_KEY, "true");
    }
  } catch {
    // تجاهل أخطاء التخزين المحلي
  }
}

interface OnboardingScreensProps {
  forceOpen?: boolean;
  onComplete?: () => void;
}

export function OnboardingScreens({ forceOpen = false, onComplete }: OnboardingScreensProps) {
  const isDark = true;
  const [visible, setVisible] = useState(false);
  const [closing, setClosing] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const dragStartXRef = useRef<number | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (forceOpen || !hasSeenOnboarding()) {
      setVisible(true);
    }
  }, [forceOpen]);

  useEffect(() => {
    if (!visible) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [visible]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => { document.documentElement.classList.add("dark"); document.documentElement.setAttribute("data-theme", "dark"); try { window.localStorage.setItem("theme", "dark"); } catch { /* Browser storage is optional. */ } }, []);

  const finishOnboarding = useCallback(() => {
    markOnboardingSeen();
    setClosing(true);
    onComplete?.();
    closeTimerRef.current = setTimeout(() => {
      setVisible(false);
    }, 320);
  }, [onComplete]);

  const handleNext = useCallback(() => {
    if (currentIndex < SLIDES.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      finishOnboarding();
    }
  }, [currentIndex, finishOnboarding]);

  const handlePrev = useCallback(() => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    }
  }, [currentIndex]);

  // التنقل عبر لوحة المفاتيح بالاتجاه العربي (RTL)
  useEffect(() => {
    if (!visible || closing) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        handleNext();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        handlePrev();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [visible, closing, handleNext, handlePrev]);

  const startDrag = (clientX: number, target: EventTarget | null) => {
    if (target instanceof HTMLElement && target.closest("button")) return;
    dragStartXRef.current = clientX;
    setIsDragging(true);
    setDragOffset(0);
  };

  const moveDrag = (clientX: number) => {
    if (!isDragging || dragStartXRef.current === null) return;
    const delta = clientX - dragStartXRef.current;
    // منع السحب المفرط خارج الحدين الأول والأخير
    if ((currentIndex === 0 && delta > 60) || (currentIndex === SLIDES.length - 1 && delta < -60)) {
      setDragOffset(delta * 0.25);
    } else {
      setDragOffset(delta);
    }
  };

  const endDrag = () => {
    if (!isDragging) return;
    const threshold = 48;
    // في الواجهة العربية RTL: السحب لليمين يظهر الشريحة السابقة، والسحب لليسار ينتقل للشريحة التالية
    if (dragOffset < -threshold && currentIndex < SLIDES.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else if (dragOffset > threshold && currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    }
    dragStartXRef.current = null;
    setIsDragging(false);
    setDragOffset(0);
  };

  if (!visible) return null;

  const isLastSlide = currentIndex === SLIDES.length - 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="المطويات التعريفية لمنصة المستشار القانوني اليمني"
      dir="rtl"
      data-testid="onboarding-overlay"
      onTouchStart={(e) => startDrag(e.touches[0]?.clientX ?? 0, e.target)}
      onTouchMove={(e) => moveDrag(e.touches[0]?.clientX ?? 0)}
      onTouchEnd={endDrag}
      onMouseDown={(e) => startDrag(e.clientX, e.target)}
      onMouseMove={(e) => moveDrag(e.clientX)}
      onMouseUp={endDrag}
      onMouseLeave={endDrag}
      className={`fixed inset-0 z-[9990] flex h-[100dvh] w-screen flex-col justify-between overflow-hidden select-none transition-opacity duration-300 ${
        closing ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
      style={{
        background: "var(--bg-gradient)",
        color: "var(--text-main)",
      }}
    >
      {/* ================= الخلفية التراثية اليمنية: خط المسند + القمرية + الإفريز السبئي ================= */}
      <div
        aria-hidden="true"
        data-testid="yemeni-heritage-bg"
        className="yemeni-heritage-bg pointer-events-none absolute inset-0 overflow-hidden"
      >
        {/* حروف خط المسند اليمني القديم متفرقة بشفافية ناعمة */}
        {MUSNAD_GLYPHS.map((item, idx) => (
          <span
            key={idx}
            className={`onboarding-musnad-float absolute font-bold ${item.size}`}
            style={{
              top: item.top,
              right: "right" in item ? item.right : undefined,
              left: "left" in item ? item.left : undefined,
              color: "var(--gold)",
              opacity: isDark ? 0.085 : 0.075,
              animationDelay: item.delay,
            }}
          >
            {item.glyph}
          </span>
        ))}

        {/* قمرية يمنية تراثية شفافة في المنتصف */}
        <svg
          className="absolute left-1/2 top-[44%] -translate-x-1/2 -translate-y-1/2 w-[92vw] max-w-[460px]"
          viewBox="0 0 400 400"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          style={{ opacity: isDark ? 0.09 : 0.11 }}
        >
          <path
            d="M40 360 V190 C40 95 112 30 200 30 C288 30 360 95 360 190 V360"
            stroke="var(--gold)"
            strokeWidth="2.5"
          />
          <path
            d="M65 360 V195 C65 112 125 55 200 55 C275 55 335 112 335 195 V360"
            stroke="var(--gold)"
            strokeWidth="1.5"
            strokeDasharray="6 6"
          />
          <circle cx="200" cy="180" r="95" stroke="var(--gold)" strokeWidth="1.5" />
          <circle
            cx="200"
            cy="180"
            r="65"
            stroke="var(--gold)"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
          <path
            d="M200 85 L220 155 L290 180 L220 205 L200 275 L180 205 L110 180 L180 155 Z"
            stroke="var(--gold)"
            strokeWidth="1.25"
          />
        </svg>

        {/* نقوش الإفريز السبئي المتدرج في أسفل الشاشة */}
        <svg
          className="absolute bottom-0 inset-x-0 h-16 sm:h-20 w-full"
          viewBox="0 0 600 80"
          preserveAspectRatio="none"
          xmlns="http://www.w3.org/2000/svg"
          style={{ opacity: isDark ? 0.14 : 0.12 }}
        >
          <path
            d="M0 80 V52 H30 V40 H60 V52 H90 V28 H120 V40 H150 V52 H180 V36 H210 V52 H240 V24 H270 V40 H300 V52 H330 V24 H360 V40 H390 V52 H420 V36 H450 V52 H480 V28 H510 V40 H540 V52 H570 V40 H600 V80 Z"
            fill="var(--gold)"
          />
        </svg>
      </div>

      {/* ================= الشريط العلوي (بدون أي زر تخطي) ================= */}
      <header className="relative z-20 mx-auto flex w-full max-w-2xl items-center justify-between gap-2 px-4 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6 sm:pt-5">
        <div
          className="inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-extrabold backdrop-blur-md"
          style={{
            backgroundColor: "var(--badge-bg)",
            borderColor: "var(--badge-border)",
            color: "var(--gold)",
          }}
        >
          <Scale className="h-3.5 w-3.5 shrink-0" />
          <span>المستشار القانوني اليمني</span>
        </div>

        <Button variant="ghost" onClick={finishOnboarding} className="min-h-11 rounded-full border border-gold-border text-text-gold">تخطي</Button>
      </header>

      {/* ================= مسار الشرائح الأربع (RTL Carousel) ================= */}
      <main className="relative z-10 flex flex-1 items-center overflow-hidden">
        <div
          data-testid="onboarding-track"
          className={`flex h-full w-full items-center ${
            isDragging ? "" : "transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
          }`}
          style={{
            transform: `translateX(calc(${currentIndex * 100}% + ${dragOffset}px))`,
          }}
        >
          {SLIDES.map((slide, index) => (
            <section
              key={slide.id}
              aria-hidden={index !== currentIndex}
              className="flex w-full shrink-0 flex-col items-center justify-center px-4 sm:px-6"
            >
              <div
                className="relative flex w-full max-w-md flex-col items-center rounded-lg border px-5 py-6 sm:px-8 sm:py-10 text-center backdrop-blur-xl shadow-2xl transition-colors duration-300"
                style={{
                  backgroundColor: "var(--card-bg)",
                  borderColor: "var(--card-border)",
                }}
              >
                {/* العنصر البصري العائم */}
                <div className="onboarding-float relative mb-5 sm:mb-6 grid h-28 w-28 sm:h-36 sm:w-36 place-items-center">
                  <div
                    className="absolute inset-[-12%] rounded-full blur-2xl"
                    style={{
                      background: "radial-gradient(circle, var(--gold-wash) 0%, transparent 72%)",
                    }}
                  />

                  {slide.kind === "brand" ? (
                    <div className="relative grid h-32 w-32 sm:h-36 sm:w-36 place-items-center rounded-full">
                      <BrandEmblem
                        className="h-20 w-20"
                        imgClassName="h-32 w-32 sm:h-36 sm:w-36 object-contain drop-shadow-[0_14px_28px_rgba(0,0,0,0.4)]"
                      />
                    </div>
                  ) : (
                    <div
                      className="relative grid h-28 w-28 sm:h-32 sm:w-32 place-items-center rounded-full border-2 shadow-lg"
                      style={{
                        backgroundColor: "var(--gold-wash)",
                        borderColor: "var(--card-border)",
                        color: "var(--gold)",
                      }}
                    >
                      {slide.kind === "court" && (
                        <div className="relative flex items-center justify-center">
                          <Gavel className="h-12 w-12 sm:h-14 sm:w-14 stroke-[1.75]" />
                          <span
                            className="absolute -bottom-2 -left-3 grid h-9 w-9 place-items-center rounded-full border shadow-md"
                            style={{
                              backgroundColor: "var(--card-bg)",
                              borderColor: "var(--card-border)",
                            }}
                          >
                            <Scale className="h-4.5 w-4.5" />
                          </span>
                        </div>
                      )}
                      {slide.kind === "tools" && (
                        <div className="relative flex items-center justify-center">
                          <Calculator className="h-12 w-12 sm:h-14 sm:w-14 stroke-[1.75]" />
                          <span
                            className="absolute -bottom-2 -left-3 grid h-9 w-9 place-items-center rounded-full border shadow-md"
                            style={{
                              backgroundColor: "var(--card-bg)",
                              borderColor: "var(--card-border)",
                            }}
                          >
                            <FileSignature className="h-4.5 w-4.5" />
                          </span>
                        </div>
                      )}
                      {slide.kind === "security" && (
                        <div className="relative flex items-center justify-center">
                          <ShieldCheck className="h-12 w-12 sm:h-14 sm:w-14 stroke-[1.75]" />
                          <span
                            className="absolute -bottom-2 -left-3 grid h-9 w-9 place-items-center rounded-full border shadow-md"
                            style={{
                              backgroundColor: "var(--card-bg)",
                              borderColor: "var(--card-border)",
                            }}
                          >
                            <Lock className="h-4.5 w-4.5" />
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <h2 className={`mb-3 font-black leading-snug text-balance ${slide.kind === "brand" ? "text-2xl sm:text-3xl text-text-gold" : "text-2xl text-foreground"}`}>{slide.title}</h2>
                <span className="mb-3 inline-flex max-w-full items-center justify-center gap-2 rounded-lg border border-gold-border bg-gold-wash px-3 py-2 text-xs font-bold text-text-gold"><Scale className="size-4 shrink-0" /><span>{slide.badge}</span></span>

                {/* النص التعريفي */}
                <p
                  className="text-sm sm:text-[15px] font-medium leading-relaxed text-balance"
                  style={{ color: "var(--text-muted)" }}
                >
                  {slide.description}
                </p>
              </div>
            </section>
          ))}
        </div>
      </main>

      {/* ================= منطقة التنقل السفلية: نقاط التقدم + زر التالي / ابدأ الآن ================= */}
      <footer className="relative z-20 mx-auto w-full max-w-md px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2 sm:pb-8 space-y-4 sm:space-y-5">
        {/* نقاط التقدم التفاعلية */}
        <div
          className="flex items-center justify-center gap-1.5"
          role="tablist"
          aria-label="مؤشر شرائح التعريف"
        >
          {SLIDES.map((slide, idx) => {
            const active = idx === currentIndex;
            return (
              <Button variant="ghost"
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`الانتقال إلى الشريحة ${idx + 1}: ${slide.title}`}
                onClick={() => setCurrentIndex(idx)}
                className="flex min-h-[40px] min-w-[28px] items-center justify-center px-1 cursor-pointer"
              >
                <span
                  className={`block h-2 rounded-full transition-all duration-300 ${
                    active ? "w-8" : "w-2"
                  }`}
                  style={{
                    backgroundColor: active ? "var(--gold)" : "var(--nav-dot)",
                  }}
                />
              </Button>
            );
          })}
        </div>

        {/* أزرار التنقل في منطقة الوصول المريح للإبهام */}
        <div className="flex items-center gap-3">
          {currentIndex > 0 && (
            <Button variant="ghost"
              type="button"
              onClick={handlePrev}
              aria-label="الشريحة السابقة"
              className="inline-flex h-12 min-w-[48px] items-center justify-center gap-1.5 rounded-2xl border px-4 text-sm font-extrabold backdrop-blur-md transition active:scale-95 cursor-pointer"
              style={{
                backgroundColor: "var(--card-bg)",
                borderColor: "var(--card-border)",
                color: "var(--text-main)",
              }}
            >
              <ArrowRight className="h-4 w-4" />
              <span>السابق</span>
            </Button>
          )}

          <Button variant="ghost"
            type="button"
            onClick={handleNext}
            data-testid="onboarding-next-btn"
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl px-6 text-base font-black shadow-lg transition-all hover:opacity-95 active:scale-[0.98] cursor-pointer"
            style={{
              backgroundColor: "var(--btn-bg)",
              color: "var(--btn-text)",
            }}
          >
            <span>{isLastSlide ? "ابدأ الآن" : "التالي"}</span>
            {!isLastSlide && <ArrowLeft className="h-4.5 w-4.5" />}
          </Button>
        </div>
      </footer>
    </div>
  );
}

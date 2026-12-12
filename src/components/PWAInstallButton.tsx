import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";
import { BrandEmblem } from "@/components/BrandEmblem";
import { DEFAULT_PLATFORM_IDENTITY, usePlatformIdentity } from "@/lib/brand-logo";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const DISMISS_KEY = "almostashar:pwa_prompt_dismissed_at";

function isStandaloneMode(): boolean {
  if (typeof window === "undefined") return false;
  const matchStandalone = window.matchMedia?.("(display-mode: standalone)")?.matches ?? false;
  const iosStandalone =
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return matchStandalone || iosStandalone;
}

function isIosSafari(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent;
  const isIos = /iPad|iPhone|iPod/.test(ua);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
  return isIos && isSafari;
}

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { data: identity } = usePlatformIdentity();
  const platformName = identity?.name || DEFAULT_PLATFORM_IDENTITY.name;
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [standalone, setStandalone] = useState(true);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [iosDevice, setIosDevice] = useState(false);

  useEffect(() => {
    setStandalone(isStandaloneMode());
    setIosDevice(isIosSafari());

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setStandalone(true);
      setShowIosGuide(false);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  if (standalone) return null;
  if (!deferredPrompt && !iosDevice) return null;

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setDeferredPrompt(null);
        setStandalone(true);
      } else {
        try {
          localStorage.setItem(DISMISS_KEY, String(Date.now()));
        } catch {
          // ignore
        }
      }
      return;
    }

    if (iosDevice) {
      setShowIosGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleInstallClick()}
        aria-label={`تثبيت تطبيق ${platformName}`}
        className={
          compact
            ? "inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--gold-border)] bg-[var(--gold-wash)] px-3 py-2 text-xs font-extrabold text-[var(--gold-primary)] hover:border-[var(--gold-primary)] transition-colors whitespace-nowrap"
            : "flex w-full min-h-[44px] items-center justify-between gap-2.5 rounded-xl border border-[var(--gold-border)] bg-[var(--gold-wash)] px-3.5 py-2.5 text-xs font-extrabold text-[var(--gold-primary)] hover:border-[var(--gold-primary)] transition-colors"
        }
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <span className="grid h-7 w-7 shrink-0 place-items-center overflow-hidden rounded-full text-[var(--gold-primary)]">
            <BrandEmblem className="h-4 w-4" imgClassName="h-7 w-7 object-contain" />
          </span>
          <span className="truncate">تثبيت التطبيق على جهازك</span>
        </span>
        <Download className="h-4 w-4 shrink-0" />
      </button>

      {showIosGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="إرشادات تثبيت التطبيق على iPhone وiPad"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setShowIosGuide(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-[var(--gold-border)] bg-card p-5 text-right shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2.5">
                <span className="grid h-10 w-10 place-items-center overflow-hidden rounded-full text-[var(--gold-primary)]">
                  <BrandEmblem className="h-5 w-5" imgClassName="h-10 w-10 object-contain" />
                </span>
                <div>
                  <h3 className="text-sm font-extrabold text-foreground">
                    تثبيت «{platformName}» على iOS
                  </h3>
                  <p className="text-[11px] text-muted-foreground">وصول فوري من الشاشة الرئيسية</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                aria-label="إغلاق"
                className="grid h-9 w-9 place-items-center rounded-lg border border-border text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ol className="space-y-2.5 text-xs text-foreground leading-relaxed list-decimal pr-4">
              <li>
                اضغط على زر المشاركة{" "}
                <span className="inline-flex items-center gap-1 font-bold text-[#0F2E36] dark:text-[#C9A24A]">
                  <Share className="inline h-3.5 w-3.5" /> (مشاركة)
                </span>{" "}
                أسفل متصفح Safari.
              </li>
              <li>
                اختر <strong>«إضافة إلى الشاشة الرئيسية»</strong> (Add to Home Screen).
              </li>
              <li>
                اضغط <strong>«إضافة»</strong> ليظهر شعار المنصة كتطبيق مستقل على هاتفك.
              </li>
            </ol>
          </div>
        </div>
      )}
    </>
  );
}

import { AuthProfileCompletionModal } from "@/components/auth-profile-completion-modal";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { useAuth } from "@/hooks/useAuth";
import { SplashScreen } from "@/components/SplashScreen";
import { OnboardingScreens } from "@/components/OnboardingScreens";
import { BottomNav } from "@/components/bottom-nav";
import { MainHeader } from "@/components/main-header";
import { NewsTickerBar } from "@/components/news-ticker";
import { Toaster } from "@/components/ui/sonner";
import { ConsultationWidget } from "@/components/consultation-widget";
import { Button } from "@/components/ui/button";
import {
  installChunkRecovery,
  isChunkLoadError,
  recoverChunkLoadError,
} from "@/lib/chunk-recovery";
import { LovableBadgeGuard } from "@/components/LovableBadgeGuard";
import {
  syncHeadBrandIcons,
  syncHeadPlatformIdentity,
  useBrandLogo,
  usePlatformIdentity,
} from "@/lib/brand-logo";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">الصفحة غير موجودة</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          الصفحة التي تبحث عنها غير موجودة أو تم نقلها.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            العودة إلى الرئيسية
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
    recoverChunkLoadError(error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">تعذّر تحميل الصفحة</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          حدث خطأ غير متوقع. يمكنك المحاولة مجددًا أو العودة إلى الرئيسية.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button
            onClick={() => {
              if (isChunkLoadError(error)) {
                window.location.reload();
                return;
              }
              void router.invalidate();
              reset();
            }}
          >
            حاول مجددًا
          </Button>
          <Button asChild variant="outline">
            <a href="/">العودة إلى الرئيسية</a>
          </Button>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "منصة المستشار القانونية — خدمات واستشارات قانونية في اليمن" },
      {
        name: "description",
        content:
          "منصة خدمات واستشارات قانونية يمنية في صنعاء: استشارات فورية، حجز المواعيد والتوكيلات، فحص البصائر، نماذج العقود، الحاسبات والمحكمة الافتراضية.",
      },
      { property: "og:site_name", content: "منصة المستشار القانونية" },
      { property: "og:locale", content: "ar_YE" },
      {
        property: "og:title",
        content: "منصة المستشار القانونية — خدمات واستشارات قانونية في اليمن",
      },
      {
        property: "og:description",
        content:
          "منصة خدمات واستشارات قانونية يمنية في صنعاء: استشارات فورية، حجز المواعيد والتوكيلات، فحص البصائر، نماذج العقود، الحاسبات والمحكمة الافتراضية.",
      },
      { property: "og:type", content: "website" },
      { name: "theme-color", content: "#050A15" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "apple-mobile-web-app-title", content: "المستشار" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        name: "twitter:title",
        content: "منصة المستشار القانونية — خدمات واستشارات قانونية في اليمن",
      },
      {
        name: "twitter:description",
        content:
          "استشارات قانونية، حجز المواعيد والتوكيلات، فحص البصائر، نماذج العقود، الحاسبات الشرعية والمحكمة الافتراضية.",
      },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/__l5e/assets-v1/aecbf1e8-7f24-4322-91c5-63eb3b2c2a47/icons-apple-touch-icon.png" },
      { rel: "apple-touch-startup-image", href: "/__l5e/assets-v1/1b2c0c0a-47a3-402a-8768-a0d68d9ecbb4/icons-pwa-splash-royal.jpg" },
      {
        rel: "apple-touch-startup-image",
        href: "/__l5e/assets-v1/1b2c0c0a-47a3-402a-8768-a0d68d9ecbb4/icons-pwa-splash-royal.jpg",
        media: "(orientation: portrait)",
      },
      { rel: "manifest", href: "/api/manifest" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800;900&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

const LEGAL_SERVICE_JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "LegalService",
  name: "منصة المستشار القانونية",
  description:
    "منصة خدمات واستشارات قانونية يمنية في صنعاء: استشارات فورية، حجز المواعيد والتوكيلات، فحص البصائر، نماذج العقود، الحاسبات القانونية والمحكمة الافتراضية.",
  areaServed: {
    "@type": "Country",
    name: "Yemen",
  },
  address: {
    "@type": "PostalAddress",
    addressLocality: "صنعاء",
    addressCountry: "YE",
  },
  inLanguage: "ar",
});

function BrandLogoHeadSync() {
  const { data: brandLogo } = useBrandLogo();
  const { data: platformIdentity } = usePlatformIdentity();
  useEffect(() => {
    if (brandLogo) {
      syncHeadBrandIcons(brandLogo);
    }
  }, [brandLogo]);
  useEffect(() => {
    if (platformIdentity) {
      syncHeadPlatformIdentity(platformIdentity);
    }
  }, [platformIdentity]);
  return null;
}

function RootShell({ children }: { children: ReactNode }) {
  useEffect(() => {
    const cleanupRecovery = installChunkRecovery();
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      if (import.meta.env.DEV) {
        navigator.serviceWorker
          .getRegistrations()
          .then((regs) => Promise.all(regs.map((r) => r.unregister())))
          .catch(() => undefined);
        if ("caches" in window) {
          window.caches
            .keys()
            .then((keys) =>
              Promise.all(
                keys
                  .filter((k) => k.startsWith("almostashar-"))
                  .map((k) => window.caches.delete(k)),
              ),
            )
            .catch(() => undefined);
        }
      } else {
        navigator.serviceWorker.register("/sw.js").catch(() => undefined);
      }
    }
    return cleanupRecovery;
  }, []);
  return (
    <html lang="ar" dir="rtl" className="dark" data-theme="dark" suppressHydrationWarning>
      <head>
        <HeadContent />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: LEGAL_SERVICE_JSON_LD }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var root = document.documentElement;
                  var enforceDark = function() {
                    if (!root.classList.contains('dark')) root.classList.add('dark');
                    if (root.getAttribute('data-theme') !== 'dark') root.setAttribute('data-theme', 'dark');
                  };
                  enforceDark();
                  localStorage.setItem('theme', 'dark');
                  new MutationObserver(enforceDark).observe(root, { attributes: true, attributeFilter: ['class', 'data-theme'] });

                  var hideBadge = localStorage.getItem('hide_lovable_badge');
                  if (hideBadge === null || hideBadge !== 'false') {
                    document.documentElement.classList.add('hide-lovable-badge');
                  }

                  if (${JSON.stringify(import.meta.env.DEV)}) {
                    if ('serviceWorker' in navigator) {
                      navigator.serviceWorker.getRegistrations().then(function(regs) {
                        for (var i = 0; i < regs.length; i++) regs[i].unregister();
                      }).catch(function() {});
                    }
                    if ('caches' in window) {
                      caches.keys().then(function(keys) {
                        for (var i = 0; i < keys.length; i++) {
                          if (keys[i].indexOf('almostashar-') === 0) caches.delete(keys[i]);
                        }
                      }).catch(function() {});
                    }
                  }

                  var chunkRe = /failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed/i;
                  var tryBootRecover = function(msg) {
                    if (!msg || !chunkRe.test(String(msg)) || !navigator.onLine) return;
                    var now = Date.now();
                    var prev = Number(sessionStorage.getItem('almostashar:chunk-recovery'));
                    if (prev > 0 && now - prev < 60000) return;
                    sessionStorage.setItem('almostashar:chunk-recovery', String(now));
                    window.location.reload();
                  };
                  window.addEventListener('error', function(e) {
                    tryBootRecover((e && e.error && e.error.message) || (e && e.message));
                  });
                  window.addEventListener('unhandledrejection', function(e) {
                    var r = e && e.reason;
                    tryBootRecover((r && r.message) || r);
                  });
                } catch(e) {}
              })();
            `,
          }}
        />
      </head>
      <body className="min-h-screen bg-[var(--bg-body)] text-[var(--text-main)] antialiased transition-colors duration-300">
        {children}
        <Scripts />
      </body>
    </html>
  );
}

export function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const path = useRouterState({ select: (s) => s.location.pathname });

  // في مسارات الإدارة (/admin) يتولى شريط الإدارة الجديد وقشرة لوحة التحكم التنقل الكامل بدلاً من شريط الزوار السفلي
  const isAdminRoute = path === "/admin" || path.startsWith("/admin/");

  const isAuthRoute = path === "/auth";
  const isAdvisorRoute = path === "/advisor" || path.startsWith("/advisor/");
  const hidePublicChrome = isAdminRoute || isAuthRoute || isAdvisorRoute;
  const hideWelcomeScreens = isAdminRoute || isAuthRoute;

  return (
    <QueryClientProvider client={queryClient}>
      <BrandLogoHeadSync />
      <LovableBadgeGuard />
      <SplashScreen respectOnboarding={!hideWelcomeScreens} />
      {!hideWelcomeScreens && <OnboardingScreens />}
      {!hidePublicChrome && <MainHeader />}
      <div className={hidePublicChrome ? "min-h-screen" : "pt-14 sm:pt-16 min-h-screen"}>
        {!hidePublicChrome && <NewsTickerBar />}
        {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
        <Outlet />
      </div>
      {!hidePublicChrome && <BottomNav />}
      {!hidePublicChrome && <ConsultationWidget />}
      <AuthProfileCompletionModal />
      <Toaster position="top-center" />
    </QueryClientProvider>
  );
}

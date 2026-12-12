import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { encode as encodePng } from "fast-png";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ADMIN_NAV_GROUPS } from "@/components/admin/admin-navigation-config";
import {
  BRAND_LOGO_CACHE_KEY,
  cacheBrandLogo,
  clearBrandLogoPreview,
  DEFAULT_BRAND_LOGO_CONFIG,
  DEFAULT_BRAND_LOGO_URL,
  DEFAULT_BRAND_LOGO_URLS,
  DEFAULT_PLATFORM_IDENTITY,
  rememberBrandLogoPreview,
  syncHeadBrandIcons,
  syncHeadPlatformIdentity,
  validateLogoDimensions,
  validateLogoFileClient,
} from "@/lib/brand-logo";
import { BrandEmblem } from "@/components/BrandEmblem";
import { MainHeader } from "@/components/main-header";
import { SplashScreen } from "@/components/SplashScreen";
import { AuthScreen } from "@/components/AuthScreen";
import { AdminSystemSettings } from "@/components/admin/admin-notifications-and-settings";

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    className,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    to?: string;
    activeOptions?: unknown;
    activeProps?: unknown;
  }) => {
    const { activeOptions: _, activeProps: __, ...domProps } = props;
    return (
      <a href={to} className={className} {...domProps}>
        {children}
      </a>
    );
  },
  useRouterState: () => ({ location: { pathname: "/" } }),
}));

vi.mock("@/components/side-drawer", () => ({
  SideDrawer: () => <div data-testid="side-drawer" />,
  BellLink: () => <div data-testid="bell-link" />,
}));

function buildPngHeaderFile(name: string, type: string, width: number, height: number): File {
  const pngBytes = encodePng({
    width,
    height,
    data: new Uint8ClampedArray(width * height * 4),
    channels: 4,
    depth: 8,
  });
  return new File([pngBytes as unknown as BlobPart], name, { type });
}

describe("توحيد الشعار وترتيب إدارة المحاكم وفحص المتصفح", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    document.head.innerHTML = `
      <meta name="apple-mobile-web-app-title" content="${DEFAULT_PLATFORM_IDENTITY.name}" />
      <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
      <link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png" />
      <link rel="manifest" href="/api/manifest" />
    `;
  });

  afterEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    clearBrandLogoPreview();
  });

  it("1. يجعل إدارة المحاكم والنيابات هي الأخيرة في مجموعة إدارة المحتوى", () => {
    const contentGroup = ADMIN_NAV_GROUPS.find((g) => g.id === "content");
    expect(contentGroup).toBeDefined();

    const itemIds = contentGroup!.items.map((item) => item.id);
    expect(itemIds[itemIds.length - 1]).toBe("courts");
    expect(contentGroup!.defaultTab).toBe("lawyers");
    expect(itemIds).toEqual(["lawyers", "library", "media", "courts"]);
  });

  it("2. يتحقق من صيغة وأبعاد شعار المنصة في المتصفح (PNG حتى 4096×4096 مع دعم التوسيط والتصغير التلقائي)", async () => {
    expect(validateLogoDimensions(512, 512).ok).toBe(true);
    expect(validateLogoDimensions(1024, 1024).ok).toBe(true);

    const nonSquare = validateLogoDimensions(512, 600);
    expect(nonSquare.ok).toBe(true);
    expect(nonSquare.needsSquarePad).toBe(true);
    expect(nonSquare.needsDownscale).toBe(false);

    const largeLogo = validateLogoDimensions(2048, 2048);
    expect(largeLogo.ok).toBe(true);
    expect(largeLogo.needsDownscale).toBe(true);

    expect(validateLogoDimensions(4096, 4096).ok).toBe(true);
    expect(validateLogoDimensions(400, 400).ok).toBe(false);
    expect(validateLogoDimensions(4500, 4500).ok).toBe(false);

    const jpgFile = new File([new Uint8Array([0xff, 0xd8, 0xff])], "logo.jpg", {
      type: "image/jpeg",
    });
    const jpgRes = await validateLogoFileClient(jpgFile);
    expect(jpgRes.ok).toBe(false);
    expect(jpgRes.error).toMatch(/PNG/);

    const badDimPng = buildPngHeaderFile("logo.png", "image/png", 256, 256);
    const badDimRes = await validateLogoFileClient(badDimPng);
    expect(badDimRes.ok).toBe(false);
    expect(badDimRes.error).toMatch(/512×512/);
  });

  it("3. يستبدل شعار الميزان بالشعار المخصص في الهيدر وشاشة البداية وتسجيل الدخول مع إبقاء اسم المنصة", () => {
    cacheBrandLogo({
      isCustom: true,
      logoWebpUrl: "storage:banners:brand-logo/1700/logo.webp",
      faviconPngUrl: "storage:banners:brand-logo/1700/favicon.png",
      appleTouchUrl: "storage:banners:brand-logo/1700/apple-touch-icon.png",
      pwa192Url: "storage:banners:brand-logo/1700/icon-192.png",
      pwa512Url: "storage:banners:brand-logo/1700/icon-512.png",
      pwaMaskable512Url: "storage:banners:brand-logo/1700/icon-maskable-512.png",
      width: 512,
      height: 512,
      updatedAt: "2026-11-13T10:00:00.000Z",
    });
    expect(window.localStorage.getItem(BRAND_LOGO_CACHE_KEY)).not.toBeNull();

    const expectedSrc = "/api/brand-icon?variant=webp&v=2026-11-13T10%3A00%3A00.000Z";

    const emblem = render(<BrandEmblem />);
    const emblemImg = emblem.getByRole("img", { name: "شعار منصة المستشار القانونية" });
    expect(emblemImg).toHaveAttribute("src", expectedSrc);
    emblem.unmount();

    const header = render(<MainHeader />);
    expect(header.getByText("منصة المستشار القانوني اليمني")).toBeInTheDocument();
    expect(header.getByText("لمكتب المحامي عصام عبدالله مرفق وشركائه")).toBeInTheDocument();
    expect(header.getByRole("img", { name: "شعار منصة المستشار القانونية" })).toHaveAttribute(
      "src",
      expectedSrc,
    );
    header.unmount();

    const splash = render(<SplashScreen forceShow />);
    expect(splash.getByText("منصة المستشار القانوني اليمني")).toBeInTheDocument();
    expect(splash.getByRole("img", { name: "شعار منصة المستشار القانونية" })).toHaveAttribute(
      "src",
      expectedSrc,
    );
    expect(splash.queryByTestId("scale-icon")).not.toBeInTheDocument();
    splash.unmount();

    const auth = render(<AuthScreen />);
    expect(auth.getByText("منصة المستشار القانوني اليمني")).toBeInTheDocument();
    expect(auth.getByRole("img", { name: "شعار منصة المستشار القانونية" })).toHaveAttribute(
      "src",
      expectedSrc,
    );
    auth.unmount();
  });

  it("4. يحدّث أيقونة التبويب وiOS ورابط PWA Manifest تلقائياً عند تغيير الشعار أو استعادة الافتراضي", () => {
    syncHeadBrandIcons({
      ...DEFAULT_BRAND_LOGO_CONFIG,
      isCustom: true,
      logoWebpUrl: "storage:banners:brand-logo/v2/logo.webp",
      updatedAt: "2026-11-13T12:00:00.000Z",
    });

    expect(document.querySelector('link[rel="icon"]')?.getAttribute("href")).toBe(
      "/api/brand-icon?variant=favicon&v=2026-11-13T12%3A00%3A00.000Z",
    );
    expect(document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute("href")).toBe(
      "/api/brand-icon?variant=apple&v=2026-11-13T12%3A00%3A00.000Z",
    );
    expect(document.querySelector('link[rel="manifest"]')?.getAttribute("href")).toBe(
      "/api/manifest?v=2026-11-13T12%3A00%3A00.000Z",
    );

    syncHeadBrandIcons(DEFAULT_BRAND_LOGO_CONFIG);
    expect(document.querySelector('link[rel="icon"]')?.getAttribute("href")).toBe("/favicon.svg");
    expect(document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute("href")).toBe(
      "/icons/apple-touch-icon.png",
    );
    expect(document.querySelector('link[rel="manifest"]')?.getAttribute("href")).toBe(
      "/api/manifest",
    );

    syncHeadPlatformIdentity({
      name: "منصة المستشار القانونية",
      subtitle: "صنعاء - الجمهورية اليمنية",
      updatedAt: "2026-11-20T10:00:00.000Z",
    });
    expect(
      document.querySelector('meta[name="apple-mobile-web-app-title"]')?.getAttribute("content"),
    ).toBe("منصة المستشار القانونية");
    expect(document.querySelector('link[rel="manifest"]')?.getAttribute("href")).toBe(
      "/api/manifest?idv=2026-11-20T10%3A00%3A00.000Z",
    );
  });

  it("5. يعرض لوحة رفع وإدارة شعار المنصة الموحد في صفحة إعدادات النظام", () => {
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={qc}>
        <AdminSystemSettings />
      </QueryClientProvider>,
    );

    expect(screen.getByText("شعار وهوية المنصة الموحدة")).toBeInTheDocument();
    expect(screen.getByText("PNG حصراً")).toBeInTheDocument();
    expect(screen.getByText("شفافة بدون خلفية مصمتة")).toBeInTheDocument();
    expect(screen.getByText(/512×512 حتى 4096×4096 بكسل/)).toBeInTheDocument();

    expect(screen.getByText("شاشة البداية الترحيبية (Splash Screen)")).toBeInTheDocument();
    expect(screen.getByText("الحالة الحالية: معطّلة (افتراضياً)")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "تشغيل شاشة البداية" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "معاينة الوضع الداكن" })).toBeInTheDocument();
  });

  it("6. يعتمد الشعار الرسمي الموحد للوضعين ويمنع اختفاء الشعار المرفوع عند تعذر نقطة الخادم", async () => {
    expect(DEFAULT_BRAND_LOGO_URL).toBeTruthy();
    expect(DEFAULT_BRAND_LOGO_URLS.light).toBe(DEFAULT_BRAND_LOGO_URL);
    expect(DEFAULT_BRAND_LOGO_URLS.dark).toBe(DEFAULT_BRAND_LOGO_URL);

    const updatedAt = "2026-11-19T12:30:00.000Z";
    const previewDataUrl =
      "data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=";
    rememberBrandLogoPreview(updatedAt, previewDataUrl);
    cacheBrandLogo({
      isCustom: true,
      logoWebpUrl: "storage:banners:brand-logo/1900/logo.webp",
      logoPublicUrl:
        "https://example.supabase.co/storage/v1/object/public/banners/brand-logo/1900/logo.webp",
      faviconPngUrl: null,
      appleTouchUrl: null,
      pwa192Url: null,
      pwa512Url: null,
      pwaMaskable512Url: null,
      width: 512,
      height: 512,
      updatedAt,
    });

    render(<BrandEmblem />);
    const img = screen.getByRole("img", { name: "شعار منصة المستشار القانونية" });
    expect(img).toHaveAttribute(
      "src",
      "/api/brand-icon?variant=webp&v=2026-11-19T12%3A30%3A00.000Z",
    );

    // محاكاة فشل نقطة الخادم /api/brand-icon -> يسترد فوراً المعاينة المباشرة ولا يختفي الشعار
    fireEvent.error(img);
    await waitFor(() => {
      expect(img).toHaveAttribute("src", previewDataUrl);
    });

    // محاكاة فشل الرابط المباشر أيضاً -> يعود للشعار الرسمي الموحد قبل أيقونة الطوارئ
    fireEvent.error(img);
    await waitFor(() => {
      expect(img).toHaveAttribute("src", DEFAULT_BRAND_LOGO_URL);
    });
  });
});

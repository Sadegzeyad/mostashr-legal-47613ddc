import { render, screen, fireEvent, act } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { SplashScreen, isStandalonePwaLaunch } from "@/components/SplashScreen";
import { ONBOARDING_SEEN_KEY } from "@/components/OnboardingScreens";
import { cacheSplashScreenConfig } from "@/lib/brand-logo";

function mockStandaloneMode(standalone: boolean) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query === "(display-mode: standalone)" ? standalone : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

describe("شاشة إقلاع نظام PWA الملكية (كحلي وذهبي + ظهور تلقائي في PWA)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    window.sessionStorage.clear();
    window.localStorage.clear();
    document.documentElement.classList.remove("dark");
    document.documentElement.setAttribute("data-theme", "light");
    mockStandaloneMode(false);
    Object.defineProperty(window.navigator, "standalone", {
      writable: true,
      configurable: true,
      value: false,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    window.sessionStorage.clear();
    window.localStorage.clear();
    document.documentElement.classList.remove("dark");
    document.documentElement.removeAttribute("data-theme");
    mockStandaloneMode(false);
    Object.defineProperty(window.navigator, "standalone", {
      writable: true,
      configurable: true,
      value: false,
    });
  });

  it("تكون معطّلة افتراضياً في المتصفح العادي ولا تظهر إلا عند التفعيل من لوحة التحكم أو فتح PWA", () => {
    expect(isStandalonePwaLaunch()).toBe(false);
    const { container } = render(<SplashScreen />);
    expect(container.firstChild).toBeNull();
    expect(window.sessionStorage.getItem("almostashar_splash_seen")).toBeNull();
  });

  it("تظهر تلقائياً عند فتح التطبيق المثبّت (PWA standalone) حتى لو كان مفتاح المتصفح معطّلاً", () => {
    mockStandaloneMode(true);
    expect(isStandalonePwaLaunch()).toBe(true);

    render(<SplashScreen />);

    const overlay = screen.getByRole("presentation", { name: "شاشة البداية الترحيبية" });
    expect(overlay).toHaveAttribute("data-splash-mode", "pwa");
    expect(overlay).toHaveAttribute("data-splash-theme", "dark");
    expect(overlay).toHaveClass("from-[#050A15]", "via-[#0B1629]", "to-[#050A15]");
    expect(window.sessionStorage.getItem("almostashar_splash_seen")).toBe("1");
  });

  it("تتعرف على وضع التطبيق المثبّت في iOS Safari عبر navigator.standalone", () => {
    Object.defineProperty(window.navigator, "standalone", {
      writable: true,
      configurable: true,
      value: true,
    });
    expect(isStandalonePwaLaunch()).toBe(true);

    render(<SplashScreen />);
    expect(screen.getByRole("presentation", { name: "شاشة البداية الترحيبية" })).toHaveAttribute(
      "data-splash-mode",
      "pwa",
    );
  });

  it("تعرض الهوية الكحلية الملكية الموحّدة مع الإطار الهندسي الذهبي والإضاءة الخافتة وشريط التقدم", () => {
    cacheSplashScreenConfig({ enabled: true, updatedAt: "2026-11-19T12:00:00.000Z" });
    render(<SplashScreen />);

    expect(screen.getByText("منصة المستشار القانوني اليمني")).toBeInTheDocument();
    expect(screen.getByText("دليلك القانوني في اليمن")).toBeInTheDocument();
    expect(screen.getByText("لمكتب المحامي عصام عبدالله مرفق وشركائه")).toBeInTheDocument();
    expect(screen.getByText(/استشارات قانونية موثوقة/i)).toBeInTheDocument();
    expect(screen.getByText(/ومصادر قانونية دقيقة/i)).toBeInTheDocument();

    const overlay = screen.getByRole("presentation", { name: "شاشة البداية الترحيبية" });
    expect(overlay).toHaveAttribute("data-splash-theme", "dark");
    expect(overlay).toHaveClass(
      "splash-failsafe-overlay",
      "from-[#050A15]",
      "via-[#0B1629]",
      "to-[#050A15]",
    );

    const title = screen.getByRole("heading", { level: 1 });
    expect(title).toHaveClass("text-balance");

    const subtitle = screen.getByText("دليلك القانوني في اليمن");
    expect(subtitle).toHaveClass("text-[#F7EED5]");

    expect(screen.getByTestId("splash-geometric-frame")).toBeInTheDocument();
    expect(screen.getByTestId("splash-ambient-glow")).toBeInTheDocument();

    const defaultLogo = screen.getByRole("img", { name: "شعار منصة المستشار القانونية" });
    expect(defaultLogo.getAttribute("src")).toBeTruthy();
    fireEvent.error(defaultLogo);
    expect(screen.getByTestId("scale-icon")).toBeInTheDocument();

    const progressBar = screen.getByTestId("splash-progress-bar");
    expect(progressBar).toBeInTheDocument();
    expect(progressBar.parentElement).toHaveClass("h-0.5");

    const skipButton = screen.getByRole("button", { name: "تخطي شاشة البداية" });
    expect(skipButton).toHaveClass("min-h-[44px]", "text-[#F7EED5]");
  });

  it("تحتوي على زر تخطي مريح في الزاوية العلوية ولا تحتوي على روابط، وتغلق عند النقر عليه خلال 300ms", () => {
    cacheSplashScreenConfig({ enabled: true, updatedAt: "2026-11-19T12:00:00.000Z" });
    const { container } = render(<SplashScreen />);

    const buttons = container.querySelectorAll("button");
    const links = container.querySelectorAll("a");
    expect(buttons.length).toBe(1);
    expect(links.length).toBe(0);

    const skipButton = screen.getByRole("button", { name: "تخطي شاشة البداية" });
    expect(skipButton).toHaveTextContent("تخطي ✕");

    fireEvent.click(skipButton);
    const overlay = screen.getByRole("presentation", { name: "شاشة البداية الترحيبية" });
    expect(overlay).toHaveClass("opacity-0");
    expect(overlay).toHaveClass("pointer-events-none");

    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(container.firstChild).toBeNull();
  });

  it("تتلاشى وتختفي تلقائياً بعد 800ms ثم تُزال من DOM بعد تلاشي 300ms", () => {
    cacheSplashScreenConfig({ enabled: true, updatedAt: "2026-11-19T12:00:00.000Z" });
    const { container } = render(<SplashScreen />);

    const overlay = screen.getByRole("presentation", { name: "شاشة البداية الترحيبية" });
    expect(overlay).toHaveClass("opacity-100");
    expect(overlay).toHaveClass("duration-[300ms]");

    act(() => {
      vi.advanceTimersByTime(800);
    });

    expect(overlay).toHaveClass("opacity-0");
    expect(overlay).toHaveClass("pointer-events-none");

    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(container.firstChild).toBeNull();
  });

  it("تتيح التخطي الفوري عند النقر في أي مكان بالشاشة", () => {
    cacheSplashScreenConfig({ enabled: true, updatedAt: "2026-11-19T12:00:00.000Z" });
    const { container } = render(<SplashScreen />);

    const overlay = screen.getByRole("presentation", { name: "شاشة البداية الترحيبية" });
    expect(overlay).toHaveClass("opacity-100");

    fireEvent.click(overlay);

    expect(overlay).toHaveClass("opacity-0");
    expect(overlay).toHaveClass("pointer-events-none");

    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(container.firstChild).toBeNull();
  });

  it("تحفظ حالة المشاهدة في sessionStorage بعد التحميل ولا تتكرر في نفس الجلسة", () => {
    mockStandaloneMode(true);
    const first = render(<SplashScreen />);
    expect(window.sessionStorage.getItem("almostashar_splash_seen")).toBe("1");
    first.unmount();

    const second = render(<SplashScreen />);
    expect(second.container.firstChild).toBeNull();
  });

  it("تفك التضارب مع المطويات التعريفية: تختفي تلقائياً للمستخدم الجديد وتظهر للمستخدم العائد عند التفعيل", () => {
    mockStandaloneMode(true);

    const newUserView = render(<SplashScreen respectOnboarding />);
    expect(newUserView.container.firstChild).toBeNull();
    expect(window.sessionStorage.getItem("almostashar_splash_seen")).toBeNull();
    newUserView.unmount();

    window.localStorage.setItem(ONBOARDING_SEEN_KEY, "true");
    const returningView = render(<SplashScreen respectOnboarding />);
    expect(
      returningView.getByRole("presentation", { name: "شاشة البداية الترحيبية" }),
    ).toBeInTheDocument();
  });
});

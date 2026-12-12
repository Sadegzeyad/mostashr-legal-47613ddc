import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { BrandEmblem } from "@/components/BrandEmblem";
import { ONBOARDING_SEEN_KEY, OnboardingScreens } from "@/components/OnboardingScreens";
import { cacheBrandLogo, DEFAULT_BRAND_LOGO_URLS } from "@/lib/brand-logo";

describe("الشعار الافتراضي ثنائي المظهر وشاشة المطويات التعريفية (Onboarding)", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove("dark");
    document.documentElement.setAttribute("data-theme", "light");
  });

  afterEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove("dark");
    document.documentElement.removeAttribute("data-theme");
    vi.useRealTimers();
  });

  it("1. يعرض BrandEmblem الشعار الفاتح والداكن تلقائياً حسب المظهر مع أولوية للشعار المخصص", async () => {
    render(<BrandEmblem />);

    const img = screen.getByRole("img", { name: "شعار منصة المستشار القانونية" });
    expect(img).toHaveAttribute("src", DEFAULT_BRAND_LOGO_URLS.light);

    act(() => {
      document.documentElement.classList.add("dark");
      document.documentElement.setAttribute("data-theme", "dark");
    });

    await waitFor(() => {
      expect(img).toHaveAttribute("src", DEFAULT_BRAND_LOGO_URLS.dark);
    });

    // عند تفعيل شعار مخصص من الإدارة، تكون له الأولوية
    cacheBrandLogo({
      isCustom: true,
      logoWebpUrl: "storage:banners:brand-logo/1700/logo.webp",
      faviconPngUrl: null,
      appleTouchUrl: null,
      pwa192Url: null,
      pwa512Url: null,
      pwaMaskable512Url: null,
      width: 512,
      height: 512,
      updatedAt: "2026-11-18T10:00:00.000Z",
    });

    const customRender = render(<BrandEmblem />);
    const imgs = customRender.getAllByRole("img", { name: "شعار منصة المستشار القانونية" });
    expect(imgs[1]).toHaveAttribute(
      "src",
      "/api/brand-icon?variant=webp&v=2026-11-18T10%3A00%3A00.000Z",
    );
  });

  it("2. يعرض شاشة المطويات للمستخدم الجديد بأربع شرائح مع إمكانية التخطي مع خلفية المسند اليمنية", () => {
    render(<OnboardingScreens />);

    expect(screen.getByTestId("onboarding-overlay")).toBeInTheDocument();


    // التحقق من الخلفية التراثية وحروف المسند
    const heritageBg = screen.getByTestId("yemeni-heritage-bg");
    expect(heritageBg).toHaveTextContent("𐩣");
    expect(heritageBg.querySelectorAll("svg").length).toBeGreaterThanOrEqual(2);

    // التحقق من الشرائح الأربع
    expect(screen.getByText("منصة المستشار القانوني اليمني")).toBeInTheDocument();
    expect(screen.getByText("محكمة افتراضية ذكية")).toBeInTheDocument();
    expect(screen.getByText("حاسبات ومكتبة عقود")).toBeInTheDocument();
    expect(screen.getByText("استشارات ومتابعة آمنة")).toBeInTheDocument();
  });

  it("3. يحفظ اكتمال أول الاستخدام عند التخطي", () => {
    const onComplete = vi.fn();
    render(<OnboardingScreens onComplete={onComplete} />);
    fireEvent.click(screen.getByRole("button", { name: "تخطي" }));
    expect(window.localStorage.getItem(ONBOARDING_SEEN_KEY)).toBe("true");
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("4. يتنقل عبر الشرائح الأربع ويغير الزر إلى (ابدأ الآن) ويحفظ حالة الإتمام", () => {
    vi.useFakeTimers();
    const onComplete = vi.fn();
    const { container } = render(<OnboardingScreens onComplete={onComplete} />);

    const nextBtn = screen.getByTestId("onboarding-next-btn");
    const track = screen.getByTestId("onboarding-track");

    expect(nextBtn).toHaveTextContent("التالي");
    expect(track.style.transform).toContain("0%");

    fireEvent.click(nextBtn);
    expect(track.style.transform).toContain("100%");
    expect(nextBtn).toHaveTextContent("التالي");

    fireEvent.click(nextBtn);
    expect(track.style.transform).toContain("200%");
    expect(nextBtn).toHaveTextContent("التالي");

    fireEvent.click(nextBtn);
    expect(track.style.transform).toContain("300%");
    expect(nextBtn).toHaveTextContent("ابدأ الآن");

    fireEvent.click(nextBtn);
    expect(window.localStorage.getItem(ONBOARDING_SEEN_KEY)).toBe("true");
    expect(onComplete).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(350);
    });
    expect(container.firstChild).toBeNull();
  });

  it("5. لا يعيد عرض شاشة المطويات إذا كانت has_seen_onboarding مسجلة مسبقاً", () => {
    window.localStorage.setItem(ONBOARDING_SEEN_KEY, "true");
    const { container } = render(<OnboardingScreens />);
    expect(container.firstChild).toBeNull();
  });
});

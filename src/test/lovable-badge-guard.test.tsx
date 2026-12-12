import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, act, fireEvent } from "@testing-library/react";
import {
  LovableBadgeGuard,
  purgeBadgeElements,
  LOVABLE_BADGE_SELECTORS,
  LOVABLE_BADGE_EVENT,
  LOVABLE_BADGE_STORAGE_KEY,
} from "@/components/LovableBadgeGuard";
import { InternalSettingsCard } from "@/components/internal-settings-card";

describe("حارس شارة ورابط المنصة (Lovable Badge Guard System)", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.className = "";
    document.body.innerHTML = "";
  });

  afterEach(() => {
    document.documentElement.className = "";
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  describe("1. دالة التطهير المباشر (purgeBadgeElements)", () => {
    it("تقوم بحذف جميع العناصر المطابقة لمحددات شارة المنصة", () => {
      // إدراج عناصر مطابقة
      const badgeDiv = document.createElement("div");
      badgeDiv.id = "lovable-badge";
      document.body.appendChild(badgeDiv);

      const link1 = document.createElement("a");
      link1.href = "https://lovable.dev/projects/123";
      document.body.appendChild(link1);

      const link2 = document.createElement("a");
      link2.href = "https://lovable.app/invite";
      document.body.appendChild(link2);

      const customEl = document.createElement("lovable-badge");
      document.body.appendChild(customEl);

      const dataAttrEl = document.createElement("div");
      dataAttrEl.setAttribute("data-lovable-badge", "true");
      document.body.appendChild(dataAttrEl);

      const classEl = document.createElement("div");
      classEl.className = "floating-lovable-badge-container";
      document.body.appendChild(classEl);

      const iframeEl = document.createElement("iframe");
      iframeEl.src = "https://lovable.dev/embed";
      document.body.appendChild(iframeEl);

      // عنصر غير مطابق يجب أن يبقى
      const safeLink = document.createElement("a");
      safeLink.id = "safe-link";
      safeLink.href = "https://example.com/legal";
      safeLink.textContent = "خدمة قانونية";
      document.body.appendChild(safeLink);

      expect(
        document.querySelectorAll("#lovable-badge, a[href*='lovable.dev']").length,
      ).toBeGreaterThan(0);

      const removedCount = purgeBadgeElements(document.body);
      expect(removedCount).toBe(7);

      // التحقق من زوال العناصر
      expect(document.getElementById("lovable-badge")).toBeNull();
      expect(document.querySelector("a[href*='lovable.dev']")).toBeNull();
      expect(document.querySelector("a[href*='lovable.app']")).toBeNull();
      expect(document.querySelector("lovable-badge")).toBeNull();
      expect(document.querySelector("[data-lovable-badge]")).toBeNull();
      expect(document.querySelector(".floating-lovable-badge-container")).toBeNull();
      expect(document.querySelector("iframe[src*='lovable']")).toBeNull();

      // التحقق من بقاء العنصر الآمن
      expect(document.getElementById("safe-link")).not.toBeNull();
    });
  });

  describe("2. المكون الحارس (LovableBadgeGuard)", () => {
    it("يضيف فئة hide-lovable-badge إلى عنصر الجذر افتراضياً ويحذف أي شارة قائمة", async () => {
      // إدراج شارة مسبقة
      const preBadge = document.createElement("div");
      preBadge.id = "lovable-badge";
      document.body.appendChild(preBadge);

      render(<LovableBadgeGuard />);

      expect(document.documentElement.classList.contains("hide-lovable-badge")).toBe(true);
      expect(document.getElementById("lovable-badge")).toBeNull();
    });

    it("يراقب الـ DOM ويحذف فوراً أي شارة أو رابط يتم حقنه ديناميكياً", async () => {
      render(<LovableBadgeGuard />);

      await act(async () => {
        const injectedBadge = document.createElement("a");
        injectedBadge.id = "injected-badge";
        injectedBadge.href = "https://lovable.dev/edit";
        document.body.appendChild(injectedBadge);
      });

      // انتظار معالجة الـ MutationObserver
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(document.getElementById("injected-badge")).toBeNull();
    });

    it("يتجاوب فوراً مع أحداث التبديل المخصصة ويحدث فئة الجذر", async () => {
      render(<LovableBadgeGuard />);

      expect(document.documentElement.classList.contains("hide-lovable-badge")).toBe(true);

      // إرسال حدث إلغاء الإخفاء
      await act(async () => {
        window.dispatchEvent(new CustomEvent(LOVABLE_BADGE_EVENT, { detail: { hidden: false } }));
      });

      expect(document.documentElement.classList.contains("hide-lovable-badge")).toBe(false);

      // إعادة التفعيل
      await act(async () => {
        window.dispatchEvent(new CustomEvent(LOVABLE_BADGE_EVENT, { detail: { hidden: true } }));
      });

      expect(document.documentElement.classList.contains("hide-lovable-badge")).toBe(true);
    });
  });

  describe("3. تبديل الشارة في بطاقة الإعدادات الداخلية (InternalSettingsCard)", () => {
    it("يعرض مفتاح التبديل بحالة الحارس النشط ويستدعي onToggleBadge عند النقر", async () => {
      const handleToggle = vi.fn();

      render(
        <InternalSettingsCard
          badgeHidden={true}
          onToggleBadge={handleToggle}
          publicKeys={[]}
          serverKeys={[]}
        />,
      );

      // الانتقال لتبويب بيئة المنصة والشارة
      const platformTab = screen.getByRole("button", { name: /بيئة المنصة والشارة/ });
      fireEvent.click(platformTab);

      expect(screen.getByText("شارة ورابط المنصة (Lovable Badge Guard)")).toBeInTheDocument();
      expect(screen.getByText("مخفية (الحارس نشط)")).toBeInTheDocument();

      const toggleButton = screen.getByRole("button", { pressed: true });
      fireEvent.click(toggleButton);

      expect(handleToggle).toHaveBeenCalledWith(false);
    });
  });
});

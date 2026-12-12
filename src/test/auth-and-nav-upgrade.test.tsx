import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MainHeader } from "@/components/main-header";
import { BottomNav } from "@/components/bottom-nav";
import { AuthScreen } from "@/components/AuthScreen";
import { useConsultationModal } from "@/hooks/useConsultationModal";

// موك للراوتر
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
    // استبعاد activeOptions و activeProps لمنع التحذيرات
    const { activeOptions: _, activeProps: __, ...domProps } = props;
    return (
      <a href={to} className={className} {...domProps}>
        {children}
      </a>
    );
  },
  useRouterState: () => ({ location: { pathname: "/" } }),
}));

// موك للقائمة الجانبية
vi.mock("@/components/side-drawer", () => ({
  SideDrawer: () => <div data-testid="side-drawer" />,
  BellLink: () => <div data-testid="bell-link" />,
}));

let mockNavUser: { id: string } | null = null;
vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: mockNavUser, ready: true }),
}));

describe("تحديثات واجهة المستخدم (Header, BottomNav, AuthScreen)", () => {
  it("الهيدر: القائمة يميناً والشعار والاسم بالوسط في سطر واحد وجرس الإشعارات في الجانب الأيسر", () => {
    const { container } = render(<MainHeader />);

    // التأكد من عدم وجود رابط حسابي أو زر المساعد في الهيدر
    const accountLink = container.querySelector('a[href="/account"]');
    expect(accountLink).toBeNull();
    const advisorLink = container.querySelector('a[href="/advisor"]');
    expect(advisorLink).toBeNull();

    // التحقق من وجود العنوان الرسمي في سطر واحد صارم (white-space: nowrap) وخط متجاوب clamp()
    const title = screen.getByText("منصة المستشار القانوني اليمني");
    expect(title).toBeInTheDocument();
    expect(title.className).toContain("whitespace-nowrap");

    // التحقق من وجود العنوان الفرعي أسفله في سطر واحد
    const subtitle = screen.getByText("لمكتب المحامي عصام عبدالله مرفق وشركائه");
    expect(subtitle).toBeInTheDocument();
    expect(subtitle.className).toContain("whitespace-nowrap");

    // التحقق من تكبير شعار المنصة وتمدد الحاوية في المنتصف
    const emblemBox = screen.getByTestId("header-brand-emblem-box");
    expect(emblemBox).toHaveClass("h-14", "w-14");
    const brandLink = screen.getByLabelText("منصة المستشار القانوني اليمني - الرئيسية");
    expect(brandLink).toBeInTheDocument();
    expect(brandLink).toHaveClass("flex-1", "justify-center");

    // التأكد من ترتيب العناصر في الهيدر: [ القائمة الجانبية | الشعار والاسم | جرس الإشعارات ]
    const headerRow = container.querySelector("header > div");
    expect(headerRow).not.toBeNull();
    const children = Array.from(headerRow!.children);
    expect(children).toHaveLength(3);
    expect(children[0].querySelector('[data-testid="side-drawer"]')).not.toBeNull();
    expect(children[1]).toBe(brandLink);
    expect(children[2].querySelector('[data-testid="bell-link"]')).not.toBeNull();
  });

  it("الشريط السفلي: الترتيب [ الرئيسية | استشارة | المساعد الآلي | حسابي ] مع دائرة خضراء ونقطة متصل نابضة للمساعد الآلي", () => {
    const { container } = render(<BottomNav />);

    // التحقق من عدم وجود رابط خدماتي في الشريط السفلي
    expect(container.querySelector('a[href="/my-services"]')).toBeNull();

    // التحقق من وجود رابط المساعد الآلي إلى /advisor مع الدائرة الخضراء ونقطة الاتصال النابضة
    const advisorNavLink = container.querySelector('a[href="/advisor"]');
    expect(advisorNavLink).not.toBeNull();
    expect(advisorNavLink).toHaveTextContent("المساعد الآلي");

    const greenCircle = screen.getByTestId("assistant-green-circle");
    expect(greenCircle).toBeInTheDocument();
    expect(greenCircle.className).toContain("rounded-full");
    expect(greenCircle.className).toContain("emerald");

    const greenPulse = screen.getByTestId("assistant-green-pulse");
    expect(greenPulse).toBeInTheDocument();
    expect(greenPulse.innerHTML).toContain("animate-ping");
    expect(greenPulse.innerHTML).toContain("bg-emerald-500");

    // التحقق من الترتيب النهائي للأزرار الأربعة: [ الرئيسية | استشارة | المساعد الآلي | حسابي ]
    const navItems = Array.from(container.querySelectorAll("nav a, nav button"));
    expect(navItems).toHaveLength(4);
    expect(navItems[0]).toHaveTextContent("الرئيسية");
    expect(navItems[1]).toHaveTextContent("استشارة");
    expect(navItems[2]).toHaveTextContent("المساعد الآلي");
    expect(navItems[3]).toHaveTextContent("دخول");
    expect(navItems[3]).toHaveAttribute("href", "/auth");

    // التحقق من وجود الزر الأوسط للاستشارة والشارة الحمراء "مجاناً"
    const consultBtn = screen.getByRole("button", { name: /طلب استشارة قانونية مجانية/i });
    expect(consultBtn).toBeInTheDocument();

    const freeBadge = screen.getByText("مجاناً");
    expect(freeBadge).toBeInTheDocument();
    expect(freeBadge).toHaveClass("bg-red-600");

    // التحقق من أن النقر على الزر يفتح نافذة الاستشارة
    fireEvent.click(consultBtn);
    expect(useConsultationModal.getState().isOpen).toBe(true);

    // إعادة إغلاق النافذة
    useConsultationModal.getState().closeModal();
    expect(useConsultationModal.getState().isOpen).toBe(false);
  });

  it("المستخدم المسجل ينتقل من الشريط السفلي إلى حسابه", () => {
    mockNavUser = { id: "nav-user" };
    render(<BottomNav />);
    expect(screen.getByRole("link", { name: "حسابي" })).toHaveAttribute("href", "/account");
    expect(screen.queryByRole("link", { name: "دخول" })).not.toBeInTheDocument();
    mockNavUser = null;
  });

  it("شاشة الدخول (AuthScreen): الدخول والاشتراك وأزرار الدخول الاجتماعي", () => {
    render(<AuthScreen />);

    // العناوين والشعار
    expect(screen.getByText("منصة المستشار القانوني اليمني")).toBeInTheDocument();
    expect(screen.getByText("لمكتب المحامي عصام عبدالله مرفق وشركائه")).toBeInTheDocument();
    expect(screen.getByText(/استشارات قانونية موثوقة/i)).toBeInTheDocument();

    // الحقول الأساسية
    expect(screen.getByPlaceholderText("البريد الإلكتروني أو رقم الهاتف")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("كلمة المرور")).toBeInTheDocument();

    // الأزرار والتبويب المزدوج
    expect(screen.getByRole("button", { name: "تسجيل الدخول" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "تسجيل الدخول" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "إنشاء حساب" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "نسيت كلمة المرور؟" })).toBeInTheDocument();

    // التحقق من وجود أيقونة Google و Apple داخل الصف الأفقي وأيقونة الهاتف التلقائية عند كتابة رقم يبدأ بـ 7
    const googleBtn = screen.getByRole("button", { name: "المتابعة باستخدام Google" });
    const appleBtn = screen.getByRole("button", { name: "المتابعة باستخدام Apple" });
    expect(googleBtn.querySelector("svg")).not.toBeNull();
    expect(appleBtn.querySelector("svg")).not.toBeNull();

    const identifierInput = screen.getByPlaceholderText("البريد الإلكتروني أو رقم الهاتف");
    expect(screen.getByTestId("identifier-mail-icon")).toBeInTheDocument();
    fireEvent.change(identifierInput, { target: { value: "770313875" } });
    expect(screen.getByTestId("identifier-phone-icon")).toBeInTheDocument();
    fireEvent.change(identifierInput, { target: { value: "client@example.com" } });
    expect(screen.getByTestId("identifier-mail-icon")).toBeInTheDocument();

    // التبديل إلى وضع الاشتراك عبر التبويب المزدوج
    fireEvent.click(screen.getByRole("tab", { name: "إنشاء حساب" }));
    expect(screen.getByPlaceholderText("الاسم الكامل")).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/رقم الجوال/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "إنشاء الحساب" })).toBeInTheDocument();
  });
});

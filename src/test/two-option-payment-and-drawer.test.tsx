import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

let mockAuthState: {
  user: { id: string; email?: string; user_metadata?: Record<string, unknown> } | null;
  ready: boolean;
} = {
  user: null,
  ready: true,
};

let mockUserRoleRow: { role: string } | null = null;
const mockSignInWithPassword = vi.fn();

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    className,
    activeOptions: _activeOptions,
    activeProps: _activeProps,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    to?: string;
    activeOptions?: unknown;
    activeProps?: unknown;
  }) => (
    <a href={to} className={className} {...rest}>
      {children}
    </a>
  ),
  useNavigate: () => vi.fn(),
  useRouterState: ({ select }: { select: (s: { location: { pathname: string } }) => string }) =>
    select({ location: { pathname: "/account" } }),
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => mockAuthState,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      signInWithPassword: (...args: unknown[]) => mockSignInWithPassword(...args),
      signUp: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
      resetPasswordForEmail: vi.fn().mockResolvedValue({ error: null }),
    },
    from: vi.fn((table: string) => {
      if (table === "notifications") {
        return {
          select: vi.fn(() => ({
            gt: vi.fn().mockResolvedValue({ count: 0, error: null }),
          })),
        };
      }
      if (table === "user_roles") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              eq: vi.fn(() => ({
                maybeSingle: vi.fn().mockImplementation(async () => ({
                  data: mockUserRoleRow,
                  error: null,
                })),
              })),
            })),
          })),
        };
      }
      return {
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          })),
        })),
      };
    }),
  },
}));

import { SideDrawer } from "@/components/side-drawer";
import { AuthScreen } from "@/components/AuthScreen";
import {
  appendConsultationPaymentTag,
  extractConsultationPaymentTag,
  formatPaymentChoiceLabel,
} from "@/lib/payment-methods";

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
    },
  });
}

describe("القائمة الجانبية، التوجيه بعد الدخول، وتنسيق خيارات السداد", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthState = { user: null, ready: true };
    mockUserRoleRow = null;
    mockSignInWithPassword.mockResolvedValue({ error: null });
  });

  it("القائمة الجانبية تعرض «المستشار القانوني» و«الاقتراحات» بدون «الهوية الملكية» وتخفي لوحة الإدارة للزوار والمستخدمين العاديين", async () => {
    const qc = createTestQueryClient();
    const { rerender } = render(
      <QueryClientProvider client={qc}>
        <SideDrawer />
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "فتح القائمة الرئيسية" }));

    expect((await screen.findAllByText("منصة المستشار القانوني اليمني")).length).toBeGreaterThan(0);
    expect(screen.queryByText("الهوية الملكية")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "الاقتراحات" })).toHaveAttribute("href", "/feedback");
    expect(screen.queryByText("الآراء والتقييمات")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "لوحة الإدارة" })).not.toBeInTheDocument();

    // مستخدم مسجل بصلاحية مستخدم عادي (غير مشرف)
    mockAuthState = { user: { id: "user-normal", email: "user@example.com" }, ready: true };
    mockUserRoleRow = null;
    rerender(
      <QueryClientProvider client={createTestQueryClient()}>
        <SideDrawer />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.queryByRole("link", { name: "لوحة الإدارة" })).not.toBeInTheDocument();
    });

    // مستخدم مسجل بصلاحية admin في user_roles -> يظهر رابط لوحة الإدارة
    mockAuthState = { user: { id: "admin-1", email: "admin@example.com" }, ready: true };
    mockUserRoleRow = { role: "admin" };
    rerender(
      <QueryClientProvider client={createTestQueryClient()}>
        <SideDrawer />
      </QueryClientProvider>,
    );

    expect(await screen.findByRole("link", { name: "لوحة الإدارة" })).toHaveAttribute(
      "href",
      "/admin",
    );
  });

  it("دعوة دخول الزائر تفتح /auth وتغلق القائمة", () => {
    render(<QueryClientProvider client={createTestQueryClient()}><SideDrawer /></QueryClientProvider>);
    fireEvent.click(screen.getByRole("button", { name: "فتح القائمة الرئيسية" }));
    const link = screen.getByRole("link", { name: "تسجيل الدخول" });
    expect(link).toHaveAttribute("href", "/auth");
    fireEvent.click(link);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("الترحيب للمستخدم يعرض ملفه دون منحه رتبة من بياناته القابلة للتحرير", async () => {
    mockAuthState = { user: { id: "member", email: "member@example.com", user_metadata: { full_name: "عضو تجريبي", role: "admin" } }, ready: true };
    render(<QueryClientProvider client={createTestQueryClient()}><SideDrawer /></QueryClientProvider>);
    fireEvent.click(screen.getByRole("button", { name: "فتح القائمة الرئيسية" }));
    const link = await screen.findByRole("link", { name: "الملف الشخصي" });
    expect(link).toHaveAttribute("href", "/account");
    expect(screen.queryByRole("link", { name: "لوحة الإدارة" })).not.toBeInTheDocument();
    fireEvent.click(link);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("AuthScreen تستدعي onSuccess فور نجاح تسجيل الدخول لتوجيه المستخدم إلى الرئيسية", async () => {
    const onSuccess = vi.fn();
    render(<AuthScreen onSuccess={onSuccess} />);

    fireEvent.change(screen.getByPlaceholderText("البريد الإلكتروني أو رقم الهاتف"), {
      target: { value: "client@example.com" },
    });
    fireEvent.change(screen.getByPlaceholderText("كلمة المرور"), {
      target: { value: "secret123" },
    });

    fireEvent.click(screen.getByRole("button", { name: "تسجيل الدخول" }));

    await waitFor(() => {
      expect(mockSignInWithPassword).toHaveBeenCalledWith({
        email: "client@example.com",
        password: "secret123",
      });
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });
  });

  it("دوال وسم السداد تضيف وتستخلص طريقة السداد المختارة بدقة", () => {
    const laterLabel = formatPaymentChoiceLabel("later");
    expect(laterLabel).toBe("لاحقاً بعد التواصل مع المكتب");

    const walletLabel = formatPaymentChoiceLabel("now", {
      name: "بنك الكريمي (حساب مميز)",
      account_number: "3007123456",
    });
    expect(walletLabel).toBe("بنك الكريمي (حساب مميز) (3007123456)");

    const tagged = appendConsultationPaymentTag("نص استشارة قانونية واضحة", walletLabel);
    const parsed = extractConsultationPaymentTag(tagged);
    expect(parsed.cleanQuestion).toBe("نص استشارة قانونية واضحة");
    expect(parsed.paymentMethodTag).toBe("بنك الكريمي (حساب مميز) (3007123456)");
  });
});

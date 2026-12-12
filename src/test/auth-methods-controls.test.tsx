import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { AUTH_METHODS_KEY, DEFAULT_AUTH_METHODS } from "@/lib/auth-methods";
const mocks = vi.hoisted(() => ({ save: vi.fn(), config: { phone: true, email: true, google: true, apple: true } }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { value: mocks.config }, error: null }) }) }), upsert: mocks.save }) } }));
vi.mock("@/lib/brand-logo", () => ({ DEFAULT_PLATFORM_IDENTITY: { name: "المستشار", subtitle: "المكتب" }, usePlatformIdentity: () => ({ data: null }) }));
vi.mock("@/components/BrandEmblem", () => ({ BrandEmblem: () => null }));
import { AuthScreen } from "@/components/AuthScreen";
import { AdminAuthMethods } from "@/components/admin/admin-auth-methods";
function wrap(element: React.ReactNode) { const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } }); qc.setQueryData([AUTH_METHODS_KEY], mocks.config); return render(<QueryClientProvider client={qc}>{element}</QueryClientProvider>); }
beforeEach(() => { mocks.config = { ...DEFAULT_AUTH_METHODS }; mocks.save.mockReset().mockResolvedValue({ error: null }); });
describe("ربط إعدادات طرق الدخول", () => {
  it("الهاتف المعطل يجعل تسجيل الدخول بالبريد فقط", async () => {
    mocks.config.phone = false;
    wrap(<AuthScreen />);
    expect(await screen.findByRole("textbox", { name: /^البريد الإلكتروني$/ })).toHaveAttribute("placeholder", "البريد الإلكتروني");
    expect(screen.queryByRole("textbox", { name: "البريد الإلكتروني أو رقم الهاتف" })).toBeNull();
  });
  it("زر Google لا يظهر عند تعطيله", () => { mocks.config.google = false; wrap(<AuthScreen />); expect(screen.queryByRole("button", { name: "المتابعة باستخدام Google" })).toBeNull(); });
  it("زر Apple لا يظهر عند تعطيله", () => { mocks.config.apple = false; wrap(<AuthScreen />); expect(screen.queryByRole("button", { name: "المتابعة باستخدام Apple" })).toBeNull(); });
  it("حفظ خيارات الإدارة يخزن القيمة تحت المفتاح المطلوب", async () => {
    wrap(<AdminAuthMethods />);
    fireEvent.click(screen.getByRole("checkbox", { name: "تفعيل زر الدخول عبر Google" }));
    fireEvent.click(screen.getByRole("button", { name: "حفظ طرق الدخول" }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({ key: "auth_methods_config", value: { phone: true, email: true, google: false, apple: true } })));
  });
});

import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  formatWhatsAppUrl,
  formatYemeniRial,
  INITIAL_FALLBACK_CLIENTS,
  type ClientProfile,
} from "@/lib/client-crm";
import { AdminClientsCrm } from "@/components/admin/admin-clients-crm";
import { AdminClientModal } from "@/components/admin/admin-client-modal";

interface MockBuilder {
  then: <TResult1 = unknown, TResult2 = never>(
    onfulfilled?:
      ((value: { data: unknown; error: null }) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ) => Promise<TResult1 | TResult2>;
  catch: <TResult = never>(
    onrejected?: ((reason: unknown) => TResult | PromiseLike<TResult>) | null,
  ) => Promise<{ data: unknown; error: null } | TResult>;
  select: () => MockBuilder;
  order: () => MockBuilder;
  eq: () => MockBuilder;
  or: () => MockBuilder;
  limit: () => MockBuilder;
  maybeSingle: () => Promise<{ data: unknown; error: null }>;
  single: () => Promise<{ data: unknown; error: null }>;
  insert: () => Promise<{ data: unknown; error: null }>;
  update: () => MockBuilder;
  upsert: () => Promise<{ data: unknown; error: null }>;
}

function createMockBuilder(data: unknown = []): MockBuilder {
  const res = { data, error: null };
  const obj: MockBuilder = {
    then: (resolve, reject) => Promise.resolve(res).then(resolve, reject),
    catch: (reject) => Promise.resolve(res).catch(reject),
    select: () => obj,
    order: () => obj,
    eq: () => obj,
    or: () => obj,
    limit: () => obj,
    maybeSingle: () => Promise.resolve(res),
    single: () => Promise.resolve(res),
    insert: () => Promise.resolve(res),
    update: () => obj,
    upsert: () => Promise.resolve(res),
  };
  return obj;
}

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: vi.fn(() => createMockBuilder([])),
    auth: {
      resetPasswordForEmail: vi.fn(() => Promise.resolve({ data: {}, error: null })),
    },
  },
}));

function renderWithClient(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe("نظام إدارة العملاء وقاعدة المستخدمين (Client CRM System)", () => {
  it("1. اختبار دوال التنسيق المالي وروابط الواتساب المعتمدة", () => {
    // اختبار تنسيق الريال اليمني
    const formatted = formatYemeniRial(35000);
    expect(formatted).toMatch(/35|٣٥/);
    expect(formatted).toContain("ر.ي");

    // اختبار توليد رابط الواتساب برقم محلي بصيغة يمنية
    const waUrl1 = formatWhatsAppUrl("777123456", "أحمد الشامي");
    expect(waUrl1).toContain("https://wa.me/967777123456");
    expect(waUrl1).toContain(encodeURIComponent("أحمد الشامي"));

    // اختبار توليد رابط الواتساب مع رقم يبدأ بـ 0
    const waUrl2 = formatWhatsAppUrl("0771987654");
    expect(waUrl2).toContain("https://wa.me/967771987654");
  });

  it("2. شاشة إدارة العملاء (AdminClientsCrm) تعرض بطاقات المؤشرات (KPIs) وأزرار التصفية وقائمة المستخدمين", async () => {
    renderWithClient(<AdminClientsCrm />);

    // التحقق من عنوان الصفحة
    expect(screen.getByText("نظام إدارة العملاء وقاعدة المستخدمين (CRM)")).toBeInTheDocument();

    // التحقق من بطاقات المؤشرات العليا
    expect(screen.getByText("إجمالي قاعدة العملاء")).toBeInTheDocument();
    expect(screen.getByText("مشتركو VIP الملكي")).toBeInTheDocument();
    expect(screen.getByText("طلبات وخدمات معلقة")).toBeInTheDocument();
    expect(screen.getByText("إجمالي المدفوعات المعتمدة")).toBeInTheDocument();

    // التحقق من أزرار الفلترة الأربعة
    expect(screen.getByRole("button", { name: /^الكل/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /مشتركو VIP/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /محامون معتمدون/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /موقوفون/i })).toBeInTheDocument();

    // التحقق من ظهور أسماء العملاء الافتراضيين (في الجدول وبطاقات الجوال)
    expect((await screen.findAllByText("القاضي أحمد علي الشامي")).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("م. سمير يحيى الحداد").length).toBeGreaterThanOrEqual(1);

    // تصفية حسب VIP
    const vipFilterBtn = screen.getByRole("button", { name: /مشتركو VIP/i });
    fireEvent.click(vipFilterBtn);
    expect((await screen.findAllByText("القاضي أحمد علي الشامي")).length).toBeGreaterThanOrEqual(1);
  });

  it("3. البحث الفوري بالاسم أو رقم الهاتف يفلتر نتائج الجدول", async () => {
    renderWithClient(<AdminClientsCrm />);

    const searchInput = screen.getByPlaceholderText(
      "بحث بالاسم، رقم الهاتف، أو البريد الإلكتروني…",
    );
    fireEvent.change(searchInput, { target: { value: "فاطمة" } });

    // يجب ظهور فاطمة فقط واختفاء البقية
    expect((await screen.findAllByText("فاطمة محمد الأكوع")).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText("م. سمير يحيى الحداد")).not.toBeInTheDocument();

    // مسح حقل البحث
    const clearBtn = screen.getByText("مسح");
    fireEvent.click(clearBtn);
    expect((await screen.findAllByText("م. سمير يحيى الحداد")).length).toBeGreaterThanOrEqual(1);
  });

  it("4. نافذة ملف العميل (AdminClientModal) تعرض السجل والنشاط والمفاتيح الإدارية (VIP, Lawyer, Suspension)", async () => {
    const demoClient: ClientProfile = INITIAL_FALLBACK_CLIENTS[0]!;
    const handleOpenChange = vi.fn();

    renderWithClient(
      <AdminClientModal client={demoClient} open={true} onOpenChange={handleOpenChange} />,
    );

    // التحقق من بيانات الهيدر
    expect(screen.getByText("القاضي أحمد علي الشامي")).toBeInTheDocument();
    expect(screen.getByText("ahmed.alshami@example.com")).toBeInTheDocument();
    expect(screen.getByText("777123456")).toBeInTheDocument();
    expect(screen.getByText("مراسلة واتساب")).toBeInTheDocument();

    // التحقق من تبويب السجل والنشاط والمدفوعات
    expect(screen.getByText("السجل والنشاط والمدفوعات")).toBeInTheDocument();
    expect(screen.getByText("إجمالي المدفوعات")).toBeInTheDocument();
    expect(screen.getByText("الاستشارات القانونية")).toBeInTheDocument();
    expect(screen.getByText("طلبات الخدمات والعقود")).toBeInTheDocument();

    // الانتقال إلى تبويب الإجراءات الإدارية والصلاحيات
    const actionsTabBtn = screen.getByRole("button", {
      name: /الإجراءات الإدارية والصلاحيات/i,
    });
    fireEvent.click(actionsTabBtn);

    // التحقق من وجود مفاتيح التبديل الثلاثة
    expect(screen.getByText("عضوية VIP الملكية")).toBeInTheDocument();
    expect(screen.getByText("ترقية الحساب لمحامٍ معتمد")).toBeInTheDocument();
    expect(screen.getByText("إيقاف الحساب مؤقتاً (Soft Suspension)")).toBeInTheDocument();

    // التحقق من وجود زر استعادة كلمة المرور
    expect(
      screen.getByRole("button", { name: /إرسال رابط إعادة تعيين كلمة المرور/i }),
    ).toBeInTheDocument();

    // تفعيل مفتاح إيقاف الحساب مؤقتاً
    const suspendSwitch = screen.getByRole("switch", { name: "إيقاف الحساب مؤقتاً" });
    fireEvent.click(suspendSwitch);

    // زر حفظ التغييرات يصبح مفعلاً
    const saveBtn = screen.getByRole("button", { name: /حفظ التغييرات الإدارية/i });
    expect(saveBtn).not.toBeDisabled();
  });
});

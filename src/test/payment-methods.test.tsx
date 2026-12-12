import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { DEFAULT_PAYMENT_METHODS, PAYMENT_METHODS_SETTINGS_KEY } from "@/lib/payment-methods";
import { generateDeedWhatsAppUrl } from "@/lib/deed-audit";
import { AdminPaymentMethods } from "@/components/admin/admin-payment-methods";

// موك لـ Supabase
const mockUpsert = vi.fn().mockResolvedValue({ error: null });
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          maybeSingle: vi.fn().mockResolvedValue({
            data: { key: PAYMENT_METHODS_SETTINGS_KEY, value: DEFAULT_PAYMENT_METHODS },
            error: null,
          }),
        })),
      })),
      upsert: (...args: unknown[]) => mockUpsert(...args),
    })),
  },
}));

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
    },
  });
}

describe("إدارة طرق الدفع والمحافظ الإلكترونية (Payment Methods Management)", () => {
  beforeEach(() => {
    mockUpsert.mockClear();
  });

  describe("1. الثوابت والمحافظ الافتراضية المعتمدة", () => {
    it("تحتوي على المحافظ الأربع الأساسية (جوالي، كريمي، جيب، فلوسك)", () => {
      const ids = DEFAULT_PAYMENT_METHODS.map((m) => m.id);
      expect(ids).toContain("jawali");
      expect(ids).toContain("kuraimi");
      expect(ids).toContain("jeeb");
      expect(ids).toContain("floosak");
      expect(DEFAULT_PAYMENT_METHODS.length).toBeGreaterThanOrEqual(4);
    });

    it("تتضمن أرقام الحسابات وأسماء المستفيدين وحالة النشاط", () => {
      for (const method of DEFAULT_PAYMENT_METHODS) {
        expect(method.name).toBeTruthy();
        expect(method.account_number).toBeTruthy();
        expect(method.is_active).toBe(true);
      }
    });
  });

  describe("2. توليد رسالة الواتساب الموحدة مع طرق الدفع", () => {
    it("تتضمن خيار الدفع الافتراضي (لاحقاً بعد التواصل) عندما لا يختار المستخدم محفظة", () => {
      const url = generateDeedWhatsAppUrl({
        phone: "770313875",
        clientName: "أحمد العولقي",
        paymentMethodLabel: "لاحقاً بعد التواصل",
        fileName: "deed.pdf",
      });

      expect(url).toContain(encodeURIComponent("لاحقاً بعد التواصل"));
      expect(url).toContain(encodeURIComponent("5,000 ريال"));
    });

    it("تتضمن تفاصيل المحفظة المختارة ورقم الحساب عند السداد عبر المحافظ", () => {
      const url = generateDeedWhatsAppUrl({
        phone: "770313875",
        clientName: "سامي الصنعاني",
        paymentMethodLabel: "بنك الكريمي (3007123456)",
        transferNumber: "TRX-778899",
        fileName: "contract.pdf",
      });

      expect(url).toContain(encodeURIComponent("بنك الكريمي (3007123456)"));
      expect(url).toContain(encodeURIComponent("TRX-778899"));
    });
  });

  describe("3. واجهة إدارة طرق الدفع في لوحة التحكم (AdminPaymentMethods)", () => {
    it("تعرض عنوان الشاشة والمحافظ الافتراضية وزر الإضافة وزر الاستعادة", async () => {
      const qc = createTestQueryClient();
      render(
        <QueryClientProvider client={qc}>
          <AdminPaymentMethods />
        </QueryClientProvider>,
      );

      expect(screen.getByText("إدارة طرق الدفع والمحافظ الإلكترونية")).toBeInTheDocument();
      expect(screen.getByText("إضافة محفظة / بنك جديد")).toBeInTheDocument();
      expect(screen.getByText("استعادة الافتراضي")).toBeInTheDocument();

      // فحص ظهور أسماء المحافظ الافتراضية
      expect(await screen.findByText("محفظة جوالي")).toBeInTheDocument();
      expect(await screen.findByText("بنك الكريمي (حساب مميز)")).toBeInTheDocument();
      expect(await screen.findByText("محفظة جيب")).toBeInTheDocument();
      expect(await screen.findByText("محفظة فلوسك")).toBeInTheDocument();
    });

    it("تفتح نموذج إضافة محفظة جديدة عند النقر على زر الإضافة", async () => {
      const qc = createTestQueryClient();
      render(
        <QueryClientProvider client={qc}>
          <AdminPaymentMethods />
        </QueryClientProvider>,
      );

      const addBtn = screen.getByText("إضافة محفظة / بنك جديد");
      fireEvent.click(addBtn);

      expect(await screen.findByText("إضافة محفظة أو حساب بنكي جديد")).toBeInTheDocument();
      expect(screen.getByPlaceholderText("مثلاً: بنك الكريمي / محفظة جوالي")).toBeInTheDocument();
    });
  });
});

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  DEED_AUDIT_WALLET,
  DEED_AUDIT_WHATSAPP,
  validateAuditForm,
  generateDeedWhatsAppUrl,
  formatFileSize,
} from "@/lib/deed-audit";

let mockAuthState: {
  user: { id: string; user_metadata?: Record<string, unknown>; phone?: string } | null;
  ready: boolean;
} = {
  user: { id: "user-123", user_metadata: { full_name: "أحمد علي" }, phone: "770313875" },
  ready: true,
};

const mockInsert = vi.fn();
const mockFrom = vi.fn();
const mockWindowOpen = vi.fn();
let mockDeedAuditSingle: Record<string, unknown> | null = null;
let mockDeedAuditRows: Array<Record<string, unknown>> = [];

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, ...rest }: { children: React.ReactNode; to: string }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
  Navigate: () => null,
  createFileRoute: () => () => ({ component: () => <div /> }),
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => mockAuthState,
}));

vi.mock("@/hooks/useConsultations", () => ({
  useConsultations: () => ({ data: [], isPending: false, isError: false, refetch: vi.fn() }),
}));

vi.mock("@/hooks/useConsultationModal", () => ({
  useConsultationModal: () => ({ openModal: vi.fn() }),
}));

vi.mock("@/hooks/useAppData", () => ({
  useAppData: () => ({ cards: [], sections: [] }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (...args: unknown[]) => mockFrom(...args),
    storage: {
      from: vi.fn(() => ({
        upload: vi.fn().mockResolvedValue({ error: null }),
        createSignedUrl: vi.fn().mockResolvedValue({
          data: { signedUrl: "https://example.com/file.pdf" },
        }),
      })),
    },
  },
}));

import {
  DeedAuditHeroCard,
  DeedAuditSecurityGate,
  DeedAuditView,
} from "@/components/deed-audit-card";
import { UserOrdersAndConsultationsSection } from "@/routes/my-services";

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
    },
  });
}

describe("ميزة فحص البصائر والعقود ونظام الدفع (Deed & Contract Audit System)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    mockDeedAuditSingle = null;
    mockDeedAuditRows = [];
    mockAuthState = {
      user: { id: "user-123", user_metadata: { full_name: "أحمد علي" }, phone: "770313875" },
      ready: true,
    };
    mockInsert.mockImplementation(() => ({
      select: vi.fn(() => ({
        single: vi.fn().mockResolvedValue({
          data: { id: "da-123", tracking_number: "DA-123456" },
          error: null,
        }),
      })),
    }));
    mockFrom.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { phone: "770313875" },
                error: null,
              }),
            })),
          })),
        };
      }
      if (table === "deed_audits") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: mockDeedAuditSingle,
                error: null,
              }),
              order: vi.fn().mockResolvedValue({
                data: mockDeedAuditRows,
                error: null,
              }),
            })),
            order: vi.fn().mockResolvedValue({ data: mockDeedAuditRows, error: null }),
          })),
          insert: mockInsert,
          update: vi.fn().mockResolvedValue({ error: null }),
          delete: vi.fn().mockResolvedValue({ error: null }),
        };
      }
      return {
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
            order: vi.fn().mockResolvedValue({ data: [], error: null }),
          })),
          order: vi.fn().mockResolvedValue({ data: [], error: null }),
        })),
        insert: mockInsert,
        update: vi.fn().mockResolvedValue({ error: null }),
        delete: vi.fn().mockResolvedValue({ error: null }),
      };
    });
    vi.stubGlobal("open", mockWindowOpen);
    if (!URL.createObjectURL) {
      URL.createObjectURL = vi.fn(() => "blob:mock");
    }
    if (!URL.revokeObjectURL) {
      URL.revokeObjectURL = vi.fn();
    }
  });

  describe("1. دوال التحقق والقواعد المحاسبية والقانونية (Validation & Rules)", () => {
    it("يتحقق من رقم الجوال اليمني المكون من 9 أرقام ويبدأ بـ 7", () => {
      expect(
        validateAuditForm({
          phone: "770313875",
          hasFile: true,
        }),
      ).toBeNull();

      expect(
        validateAuditForm({
          phone: "123456",
          hasFile: true,
        }),
      ).toContain("رقم الجوال");

      expect(
        validateAuditForm({
          phone: "",
          hasFile: true,
        }),
      ).toContain("إلزامي");
    });

    it("يمنع إرسال الطلب في حال عدم اختيار ملف البصيرة أو العقد", () => {
      const result = validateAuditForm({
        phone: "770313875",
        hasFile: false,
      });
      expect(result).toContain("ملف أو صورة البصيرة أو العقد");
    });

    it("يفرض حداً أقصى لحجم الملف لا يتجاوز 5 ميجابايت (5MB Cap)", () => {
      const overLimitBytes = 6 * 1024 * 1024;
      const result = validateAuditForm({
        phone: "770313875",
        hasFile: true,
        fileSize: overLimitBytes,
      });
      expect(result).toContain("5 ميجابايت");
    });

    it("يرفض أنواع الملفات غير المدعومة ويقبل PDF والصور", () => {
      const invalidType = validateAuditForm({
        phone: "770313875",
        hasFile: true,
        fileType: "video/mp4",
      });
      expect(invalidType).toContain("نوع الملف غير مدعوم");

      const validPdf = validateAuditForm({
        phone: "770313875",
        hasFile: true,
        fileType: "application/pdf",
      });
      expect(validPdf).toBeNull();
    });

    it("ينشئ رابط الواتساب الصحيح شاملاً الرسوم ورقم الموكل وطريقة السداد", () => {
      const url = generateDeedWhatsAppUrl({
        phone: "770313875",
        clientName: "أحمد علي",
        requestId: "DA-12345",
        paymentMethodLabel: "لاحقاً بعد التواصل",
        transferNumber: "TX-998811",
        fileName: "deed_sample.pdf",
      });

      expect(url).toContain(DEED_AUDIT_WHATSAPP);
      expect(url).toContain(encodeURIComponent("5,000 ريال"));
      expect(url).toContain(encodeURIComponent("أحمد علي"));
      expect(url).toContain(encodeURIComponent("لاحقاً بعد التواصل"));
    });

    it("يقوم بتنسيق حجم الملفات بشكل مقروء", () => {
      expect(formatFileSize(500)).toBe("500 بايت");
      expect(formatFileSize(2048)).toBe("2.0 ك.ب");
      expect(formatFileSize(2 * 1024 * 1024)).toBe("2.0 م.ب");
    });
  });

  describe("2. بطاقة الخدمة (DeedAuditHeroCard)", () => {
    it("تعرض عنوان الخدمة ورسوم 5,000 ريال", () => {
      render(<DeedAuditHeroCard />);

      expect(screen.getByText("فحص البصائر والعقود القانونية")).toBeInTheDocument();
      expect(screen.getByText(/(5,000|٥٬٠٠٠) ريال يمني/)).toBeInTheDocument();
    });
  });

  describe("3. بوابة الأمان وحظر النتيجة (Security Gate)", () => {
    it("تعرض رسالة الحظر والانتظار عندما يكون الطلب قيد المراجعة المالية وتقرأ من جدول deed_audits", async () => {
      const onClearMock = vi.fn();
      render(<DeedAuditSecurityGate requestId="da-test-12345" onClear={onClearMock} />);

      await waitFor(() => {
        expect(mockFrom).toHaveBeenCalledWith("deed_audits");
      });

      expect(
        screen.getByText(
          /طلبك قيد المراجعة، سيتم تدقيق المستند وإشعارك فور تأكيد التحويل المالي من قبل الإدارة/i,
        ),
      ).toBeInTheDocument();
      expect(screen.getByText(new RegExp(DEED_AUDIT_WALLET))).toBeInTheDocument();
      expect(screen.getByText(/تأكيد الحوالة عبر الواتساب/i)).toBeInTheDocument();
    });

    it("تعرض التقرير القانوني والنتيجة فور اكتمال الفحص واعتماده في جدول deed_audits", async () => {
      mockDeedAuditSingle = {
        id: "da-approved-1",
        tracking_number: "DA-778899",
        applicant_name: "أحمد علي",
        phone: "770313875",
        payment_option: "now",
        payment_method: "محفظة جوالي",
        transfer_number: "TR-5544",
        payment_status: "verified",
        audit_status: "completed",
        legal_verdict: "البصيرة سليمة ومستوفية للأركان الشرعية والقانونية",
        legal_report: "تم فحص حدود العقار وتسلسل الملكية والتوقيعات وتبين سلامتها.",
        completed_at: "2026-11-19T10:00:00Z",
        created_at: "2026-11-18T10:00:00Z",
      };

      render(<DeedAuditSecurityGate requestId="da-approved-1" onClear={vi.fn()} />);

      expect(
        await screen.findByText(/تقرير فحص ومطابقة البصيرة \/ العقد \(مكتمل الدفع\)/i),
      ).toBeInTheDocument();
      expect(screen.getAllByText(/DA-778899/).length).toBeGreaterThan(0);
      expect(
        screen.getByText(/البصيرة سليمة ومستوفية للأركان الشرعية والقانونية/),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/تم فحص حدود العقار وتسلسل الملكية والتوقيعات وتبين سلامتها/),
      ).toBeInTheDocument();
    });
  });

  describe("4. المعاينة التفاعلية للزوار والنموذج المدمج (DeedAuditView)", () => {
    it("تفتح المعاينة الكاملة للزائر وتستدعي نافذة الدخول السريع الذكية فقط عند بدء الفحص الفعلي", async () => {
      mockAuthState = { user: null, ready: true };
      const qc = createTestQueryClient();
      render(
        <QueryClientProvider client={qc}>
          <DeedAuditView />
        </QueryClientProvider>,
      );

      expect(screen.queryByText("هذه الخدمة مخصصة للمستخدمين المسجلين")).not.toBeInTheDocument();
      expect(screen.getByText(/خطوات وشروط فحص البصيرة أو العقد/)).toBeInTheDocument();
      const fileInput = screen.getByLabelText("ملف أو صورة البصيرة أو العقد") as HTMLInputElement;
      const sampleFile = new File(["deed"], "guest-deed.pdf", { type: "application/pdf" });
      fireEvent.change(fileInput, { target: { files: [sampleFile] } });

      fireEvent.click(screen.getByRole("button", { name: /بدء الفحص الفعلي وإرسال الطلب/i }));
      expect(await screen.findByRole("dialog")).toBeInTheDocument();
      expect(mockInsert).not.toHaveBeenCalled();
    });

    it("تخفي شبكة الحسابات والإيصال افتراضياً عند لاحقاً وتكشفها عند التحويل الآن وتحفظ الطلب في deed_audits", async () => {
      const qc = createTestQueryClient();
      render(
        <QueryClientProvider client={qc}>
          <DeedAuditView />
        </QueryClientProvider>,
      );

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(screen.queryByPlaceholderText("770000000")).not.toBeInTheDocument();
      expect(screen.queryByPlaceholderText("اسم الموكل")).not.toBeInTheDocument();
      expect(screen.getByText(/لاحقاً بعد التواصل مع المكتب \(افتراضي\)/i)).toBeInTheDocument();
      expect(screen.queryByText("محفظة جوالي")).not.toBeInTheDocument();
      expect(screen.queryByLabelText("إثبات الحوالة")).not.toBeInTheDocument();

      // التبديل إلى طرق الدفع والتحويل الآن يكشف المحافظ وحقل الإيصال
      fireEvent.click(screen.getByRole("radio", { name: /طرق الدفع والتحويل الآن/i }));
      expect(await screen.findByText("محفظة جوالي")).toBeInTheDocument();
      expect(screen.getByText("3007123456")).toBeInTheDocument();
      expect(screen.getByLabelText("إثبات الحوالة")).toBeInTheDocument();

      // العودة إلى الخيار الافتراضي يخفي الشبكة والإيصال ويرسل كـ later
      fireEvent.click(screen.getByRole("radio", { name: /لاحقاً بعد التواصل مع المكتب/i }));
      expect(screen.queryByText("محفظة جوالي")).not.toBeInTheDocument();
      expect(screen.queryByLabelText("إثبات الحوالة")).not.toBeInTheDocument();

      const fileInput = screen.getByLabelText("ملف أو صورة البصيرة أو العقد") as HTMLInputElement;
      const sampleFile = new File(["deed"], "my-deed.pdf", { type: "application/pdf" });
      fireEvent.change(fileInput, { target: { files: [sampleFile] } });

      fireEvent.click(screen.getByRole("button", { name: /بدء الفحص الفعلي وإرسال الطلب/i }));

      await waitFor(() => {
        expect(mockInsert).toHaveBeenCalledTimes(1);
      });

      expect(mockFrom).toHaveBeenCalledWith("deed_audits");
      const payload = mockInsert.mock.calls[0][0];
      expect(payload.tracking_number).toMatch(/^DA-/);
      expect(payload.user_id).toBe("user-123");
      expect(payload.owner_name).toBe("أحمد علي");
      expect(payload.applicant_name).toBe("أحمد علي");
      expect(payload.phone).toBe("770313875");
      expect(payload.deed_type).toBe("my-deed.pdf");
      expect(payload.deed_file_url).toMatch(/^storage:consultations:deeds\/user-123\//);
      expect(payload.payment_option).toBe("later");
      expect(payload.payment_method).toBeNull();
      expect(payload.payment_status).toBe("unpaid");
      expect(payload.audit_status).toBe("pending_verification");

      await waitFor(() => {
        expect(mockWindowOpen).toHaveBeenCalledTimes(1);
      });
    });

    it("يحفظ خيار الدفع الفوري now مع اسم المحفظة وإيصال التحويل في جدول deed_audits", async () => {
      const qc = createTestQueryClient();
      render(
        <QueryClientProvider client={qc}>
          <DeedAuditView />
        </QueryClientProvider>,
      );

      const fileInput = screen.getByLabelText("ملف أو صورة البصيرة أو العقد") as HTMLInputElement;
      const sampleFile = new File(["deed"], "contract-sale.pdf", { type: "application/pdf" });
      fireEvent.change(fileInput, { target: { files: [sampleFile] } });

      fireEvent.click(screen.getByRole("radio", { name: /طرق الدفع والتحويل الآن/i }));
      const receiptInput = (await screen.findByLabelText("إثبات الحوالة")) as HTMLInputElement;
      const receiptFile = new File(["receipt"], "receipt.jpg", { type: "image/jpeg" });
      fireEvent.change(receiptInput, { target: { files: [receiptFile] } });

      fireEvent.click(screen.getByRole("button", { name: /بدء الفحص الفعلي وإرسال الطلب/i }));

      await waitFor(() => {
        expect(mockInsert).toHaveBeenCalledTimes(1);
      });

      const payload = mockInsert.mock.calls[0][0];
      expect(payload.payment_option).toBe("now");
      expect(payload.payment_method).toBe("محفظة جوالي");
      expect(payload.receipt_file_url).toMatch(/^storage:consultations:receipts\/user-123\//);
      expect(payload.payment_status).toBe("pending_verification");
      expect(payload.audit_status).toBe("pending_verification");
    });
  });

  describe("5. عرض طلبات فحص البصائر والعقود في صفحة خدماتي (UserOrdersAndConsultationsSection)", () => {
    it("يجلب ويعرض سجلات deed_audits الخاصة بالمستخدم مع رقم التتبع والحالة والتقرير القانوني", async () => {
      mockDeedAuditRows = [
        {
          id: "da-row-1",
          tracking_number: "DA-554433",
          user_id: "user-123",
          deed_type: "بصيرة أرض — حدة",
          property_location: "صنعاء - حدة",
          payment_option: "now",
          payment_method: "محفظة جوالي",
          payment_status: "verified",
          audit_status: "completed",
          legal_verdict: "سليمة قانونياً",
          legal_report: "لا توجد موانع أو نزاعات مسجلة على البصيرة.",
          created_at: "2026-11-18T12:00:00Z",
        },
      ];

      const qc = createTestQueryClient();
      render(
        <QueryClientProvider client={qc}>
          <UserOrdersAndConsultationsSection />
        </QueryClientProvider>,
      );

      expect(await screen.findByText(/طلبات فحص البصائر والعقود \(1\)/)).toBeInTheDocument();
      expect(screen.getByText("DA-554433")).toBeInTheDocument();
      expect(screen.getByText(/بصيرة أرض — حدة/)).toBeInTheDocument();
      expect(screen.getByText("مكتمل الفحص")).toBeInTheDocument();
      expect(screen.getByText(/سليمة قانونياً/)).toBeInTheDocument();
      expect(screen.getByText(/لا توجد موانع أو نزاعات مسجلة/)).toBeInTheDocument();
      expect(mockFrom).toHaveBeenCalledWith("deed_audits");
    });
  });
});

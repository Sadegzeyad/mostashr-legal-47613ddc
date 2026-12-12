import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const mockNavigate = vi.fn();
const mockInsert = vi.fn();
const mockWindowOpen = vi.fn();

let mockAuthState: {
  user: { id: string; user_metadata?: Record<string, unknown>; phone?: string } | null;
  ready: boolean;
} = {
  user: { id: "user-123", user_metadata: { full_name: "أحمد علي" }, phone: "771234567" },
  ready: true,
};

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, ...rest }: { children: React.ReactNode; to: string }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
  useNavigate: () => mockNavigate,
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => mockAuthState,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: vi.fn((table: string) => {
      if (table === "app_settings") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
            })),
          })),
        };
      }
      if (table === "profiles") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { phone: "771234567" },
                error: null,
              }),
            })),
          })),
        };
      }
      return {
        insert: mockInsert,
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          })),
        })),
      };
    }),
    storage: {
      from: vi.fn(() => ({
        upload: vi.fn().mockResolvedValue({ error: null }),
        createSignedUrl: vi.fn().mockResolvedValue({
          data: { signedUrl: "https://example.com/uploaded-doc.pdf" },
        }),
      })),
    },
  },
}));

import { ConsultationView } from "@/components/service-interactive-views";
import { LawsuitsBuilderView } from "@/components/lawsuits-builder-view";

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
    },
  });
}

describe("تطوير صفحة بطاقة الاستشارات وصفحة صياغة الدعاوى", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();

    mockAuthState = {
      user: { id: "user-123", user_metadata: { full_name: "أحمد علي" }, phone: "771234567" },
      ready: true,
    };

    mockInsert.mockImplementation(() => ({
      select: vi.fn(() => ({
        single: vi.fn().mockResolvedValue({
          data: { id: "req-consultation-1" },
          error: null,
        }),
      })),
    }));

    vi.stubGlobal("open", mockWindowOpen);
    vi.stubGlobal("scrollTo", vi.fn());
    if (!URL.createObjectURL) {
      URL.createObjectURL = vi.fn(() => "blob:mock-preview");
    }
    if (!URL.revokeObjectURL) {
      URL.revokeObjectURL = vi.fn();
    }
  });

  describe("1. بطاقة الاستشارات القانونية المدمجة للمستخدمين المسجلين (ConsultationView)", () => {
    it("تطلب تسجيل الدخول عند غياب الجلسة ولا تعرض حقول الاسم والجوال", () => {
      mockAuthState = { user: null, ready: true };
      const qc = createTestQueryClient();
      render(
        <QueryClientProvider client={qc}>
          <ConsultationView />
        </QueryClientProvider>,
      );

      expect(screen.getByText("هذه الخدمة مخصصة للمستخدمين المسجلين")).toBeInTheDocument();
      expect(screen.queryByPlaceholderText("770000000")).not.toBeInTheDocument();
      expect(screen.queryByPlaceholderText("الاسم الثلاثي")).not.toBeInTheDocument();
    });

    it("تخفي شبكة المحافظ وإشعار الحوالة افتراضياً وتكشفها عند اختيار التحويل الآن بدون حقول الاسم والجوال", async () => {
      const qc = createTestQueryClient();
      const { container } = render(
        <QueryClientProvider client={qc}>
          <ConsultationView />
        </QueryClientProvider>,
      );

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(screen.queryByPlaceholderText("770000000")).not.toBeInTheDocument();
      expect(screen.queryByPlaceholderText("الاسم الثلاثي")).not.toBeInTheDocument();

      expect(screen.getByLabelText(/نص الاستشارة والتفاصيل/i)).toBeInTheDocument();
      expect(screen.getByLabelText("رفع مستند الاستشارة")).toBeInTheDocument();
      expect(screen.getByText(/لاحقاً بعد التواصل مع المكتب \(افتراضي\)/i)).toBeInTheDocument();
      expect(screen.queryByText("محفظة جوالي")).not.toBeInTheDocument();
      expect(screen.queryByLabelText("رفع إشعار الحوالة")).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole("radio", { name: /طرق الدفع والتحويل الآن/i }));
      expect(await screen.findByText("محفظة جوالي")).toBeInTheDocument();
      expect(screen.getByText("3007123456")).toBeInTheDocument();
      expect(screen.getByLabelText("رفع إشعار الحوالة")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /إتمام الطلب/i })).toBeInTheDocument();

      // حقل نص استشارة واحد فقط بدون أي تكرار أو حقول اسم/جوال
      expect(container.querySelectorAll("textarea").length).toBe(1);
      expect(screen.getAllByRole("textbox").length).toBe(1);
    });

    it("تحفظ النص والملف وطريقة الدفع مع بيانات الحساب المسجل وتفتح الواتساب بالبيانات المنسقة", async () => {
      const qc = createTestQueryClient();
      render(
        <QueryClientProvider client={qc}>
          <ConsultationView />
        </QueryClientProvider>,
      );

      fireEvent.click(screen.getByRole("button", { name: "تجاري وشركات" }));

      fireEvent.change(screen.getByLabelText(/نص الاستشارة والتفاصيل/i), {
        target: { value: "أرغب في مراجعة بند الشرط الجزائي والاختصاص في عقد التوريد التجاري." },
      });

      const docInput = screen.getByLabelText("رفع مستند الاستشارة") as HTMLInputElement;
      const sampleFile = new File(["contract-body"], "company-contract.pdf", {
        type: "application/pdf",
      });
      fireEvent.change(docInput, { target: { files: [sampleFile] } });

      fireEvent.click(screen.getByRole("radio", { name: /طرق الدفع والتحويل الآن/i }));
      fireEvent.click(await screen.findByText("محفظة جوالي"));
      fireEvent.click(screen.getByRole("button", { name: /إتمام الطلب/i }));

      await waitFor(() => {
        expect(mockInsert).toHaveBeenCalledTimes(1);
      });

      const insertedPayload = mockInsert.mock.calls[0][0];
      expect(insertedPayload.card_id).toBe("consultation");
      expect(insertedPayload.user_id).toBe("user-123");
      expect(insertedPayload.details.topic_id).toBe("commercial");
      expect(insertedPayload.details.wallet_id).toBe("jawali");
      expect(insertedPayload.details.payment_option).toBe("محفظة جوالي");
      expect(insertedPayload.details.document_name).toBe("company-contract.pdf");
      expect(insertedPayload.details.consultation_text).toContain("بند الشرط الجزائي");
      expect(insertedPayload.details.client_name).toBe("أحمد علي");
      expect(insertedPayload.details.phone).toBe("771234567");

      await waitFor(() => {
        expect(mockWindowOpen).toHaveBeenCalledTimes(1);
      });
      const openedUrl = decodeURIComponent(mockWindowOpen.mock.calls[0][0] as string);
      expect(mockWindowOpen.mock.calls[0][0]).toContain("https://wa.me/967770313875?text=");
      expect(openedUrl).toContain("تجاري وشركات");
      expect(openedUrl).toContain("company-contract.pdf");
      expect(openedUrl).toContain("بند الشرط الجزائي");
      expect(openedUrl).toContain("771234567");
    });
  });

  describe("2. صفحة صياغة الدعاوى والطعون (LawsuitsBuilderView)", () => {
    it("تزيل الترويسة الداخلية والفوتر وتخفي المحافظ افتراضياً حتى اختيار التحويل الآن", async () => {
      const qc = createTestQueryClient();
      const { container } = render(
        <QueryClientProvider client={qc}>
          <LawsuitsBuilderView />
        </QueryClientProvider>,
      );

      expect(screen.queryByText(/Yemen Legal Aid Hub/i)).not.toBeInTheDocument();
      expect(container.querySelector("footer")).toBeNull();

      expect(screen.getByText("طرق السداد المعتمدة")).toBeInTheDocument();
      expect(screen.getByText(/لاحقاً بعد التواصل مع المكتب \(افتراضي\)/i)).toBeInTheDocument();
      expect(screen.queryByText("محفظة جوالي")).not.toBeInTheDocument();
      expect(screen.queryByLabelText("رفع إيصال السداد")).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole("radio", { name: /طرق الدفع والتحويل الآن/i }));
      expect(await screen.findByText("محفظة جوالي")).toBeInTheDocument();
      expect(screen.getByText("3007123456")).toBeInTheDocument();
      expect(screen.getByText("رفع إيصال السداد (اختياري)")).toBeInTheDocument();
      expect(screen.getByText(/١٠,٠٠٠ إلى ٥٠,٠٠٠ ريال يمني/)).toBeInTheDocument();
    });

    it("يحفظ طلب الصياغة برقم مرجعي والمرفقات مع موطن الطرفين", async () => {
      const qc = createTestQueryClient();
      render(
        <QueryClientProvider client={qc}>
          <LawsuitsBuilderView />
        </QueryClientProvider>,
      );

      expect(screen.getByText("طلب صياغة الدعاوي والدفوع والطعون")).toBeInTheDocument();
      expect(screen.queryByLabelText(/نوع القضية/i)).not.toBeInTheDocument();
      expect(screen.queryByText("اختر التصنيف")).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "استئناف" }));
      fireEvent.change(screen.getByLabelText(/اسم المحكمة/i), {
        target: { value: "المحكمة التجارية بأمانة العاصمة" },
      });
      fireEvent.change(screen.getByLabelText(/^اسم المدعي/i), {
        target: { value: "شركة النور للتجارة" },
      });
      fireEvent.change(screen.getByLabelText(/موطن المدعي/i), {
        target: { value: "صنعاء — حدة" },
      });
      fireEvent.change(screen.getByLabelText(/^اسم المدعى عليه/i), {
        target: { value: "مؤسسة الأمل" },
      });
      fireEvent.change(screen.getByLabelText(/موطن المدعى عليه/i), {
        target: { value: "صنعاء — التحرير" },
      });
      fireEvent.change(screen.getByLabelText(/تفاصيل الموضوع/i), {
        target: {
          value: "مطالبة بمستحقات توريد بضائع تجارية بموجب عقد موقع وفواتير مستحقة الأداء.",
        },
      });

      fireEvent.click(screen.getByRole("radio", { name: /طرق الدفع والتحويل الآن/i }));
      const receiptInput = (await screen.findByLabelText("رفع إيصال السداد")) as HTMLInputElement;
      const receiptFile = new File(["receipt"], "kuraimi-receipt.png", { type: "image/png" });
      fireEvent.change(receiptInput, { target: { files: [receiptFile] } });

      fireEvent.click(screen.getByRole("button", { name: /إرسال الطلب للمستشار/i }));

      await waitFor(() => {
        expect(mockInsert).toHaveBeenCalledTimes(1);
      });

      const payload = mockInsert.mock.calls[0][0];
      expect(payload.card_id).toBe("lawsuits");
      expect(payload.details.caseId).toMatch(/^LEG-\d{4}-[0-9a-f-]{36}$/);
      expect(payload.details.plaintiffAddress).toBe("صنعاء — حدة");
      expect(payload.details.defendantAddress).toBe("صنعاء — التحرير");
      expect(payload.details.receipt_name).toBe("kuraimi-receipt.png");
      expect(payload.details.receipt_path).toMatch(/^user-123\/lawsuits-receipts\//);
      expect(payload.attachments[0].path).toBe(payload.details.receipt_path);
      expect(payload.details.payment_option).toBe("محفظة جوالي");

      expect(await screen.findByText("تم استلام طلبك بنجاح")).toBeInTheDocument();
    });
  });
});

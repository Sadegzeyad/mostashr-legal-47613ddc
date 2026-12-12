import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ConsultationWidget } from "@/components/consultation-widget";
import { openConsultationModal, closeConsultationModal } from "@/hooks/useConsultationModal";
import { DEFAULT_PAYMENT_METHODS, PAYMENT_METHODS_SETTINGS_KEY } from "@/lib/payment-methods";

const mockConsultationsSubmit = vi.fn();
const mockUpload = vi.fn().mockResolvedValue({ error: null });
const mockWriteText = vi.fn().mockResolvedValue(undefined);

let mockAuthState: {
  user: { id: string; email?: string } | null;
  ready: boolean;
} = {
  user: { id: "user-1", email: "user@example.com" },
  ready: true,
};

let mockConsultationsRows: Array<Record<string, unknown>> = [];
let mockPaymentMethodsValue = [...DEFAULT_PAYMENT_METHODS];

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    onClick,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) => (
    <a href={to} onClick={onClick} {...rest}>
      {children}
    </a>
  ),
  useRouterState: ({ select }: { select: (s: { location: { pathname: string } }) => string }) =>
    select({ location: { pathname: "/" } }),
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => mockAuthState,
}));

vi.mock("@/hooks/useUserProfileInfo", () => ({
  useUserProfileInfo: () => ({ fullName: "خالد الصنعاني", phone: "771122334" }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: vi.fn((table: string) => {
      if (table === "consultations") {
        return {
          select: vi.fn(() => ({
            order: vi.fn(() => ({
              eq: vi.fn().mockImplementation(async () => ({
                data: mockConsultationsRows,
                error: null,
              })),
            })),
          })),
        };
      }
      if (table === "app_settings") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockImplementation(async () => ({
                data: {
                  key: PAYMENT_METHODS_SETTINGS_KEY,
                  value: mockPaymentMethodsValue,
                },
                error: null,
              })),
            })),
          })),
        };
      }
      return {};
    }),
    storage: {
      from: vi.fn(() => ({
        upload: mockUpload,
        remove: vi.fn().mockResolvedValue({ error: null }),
      })),
    },
  },
}));

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
    },
  });
}

describe("نافذة الاستشارة السريعة من الشريط السفلي (ConsultationWidget)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    closeConsultationModal();
    mockAuthState = {
      user: { id: "user-1", email: "user@example.com" },
      ready: true,
    };
    mockConsultationsRows = [];
    mockPaymentMethodsValue = [...DEFAULT_PAYMENT_METHODS];

    mockConsultationsSubmit.mockImplementation(async (_url: string, init?: RequestInit) => {
      const body = init?.body ? JSON.parse(String(init.body)) : {};
      return new Response(
        JSON.stringify({
          ok: true,
          tracking_number: "CONS-2026-0091",
          receivedBody: body,
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", mockConsultationsSubmit);

    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: mockWriteText },
      configurable: true,
    });
    if (!URL.createObjectURL) {
      URL.createObjectURL = vi.fn(() => "blob:mock-preview");
    }
    if (!URL.revokeObjectURL) {
      URL.revokeObjectURL = vi.fn();
    }
  });

  it("تفتح على الاستشارة المجانية الأولى بدون خانتي الإقرار والموافقة وترسلها مباشرة بدون إيصال", async () => {
    mockConsultationsRows = [];

    openConsultationModal();
    const qc = createTestQueryClient();
    render(
      <QueryClientProvider client={qc}>
        <ConsultationWidget />
      </QueryClientProvider>,
    );

    const textarea = await screen.findByLabelText(/السؤال القانوني/i);

    // التأكد من إزالة خانتي الإقرار والموافقة وخيارات الدفع للاستشارة الأولى
    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
    expect(screen.queryByText(/أقر بأن الرأي أولي/)).not.toBeInTheDocument();
    expect(screen.queryByText(/أوافق على حفظ بياناتي/)).not.toBeInTheDocument();
    expect(screen.queryByText("طرق الدفع المعتمدة")).not.toBeInTheDocument();
    expect(screen.getByText("الاستشارة الأولى المجانية")).toBeInTheDocument();

    fireEvent.change(textarea, {
      target: {
        value:
          "أرغب في معرفة الإجراءات القانونية لرفع دعوى فسخ عقد إيجار تجاري بسبب تأخر المستأجر عن السداد لمدة ستة أشهر.",
      },
    });
    fireEvent.submit(textarea.closest("form")!);

    await waitFor(() => {
      expect(mockConsultationsSubmit).toHaveBeenCalledTimes(1);
    });
    const [url, init] = mockConsultationsSubmit.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/consultations");
    const payload = JSON.parse(String(init.body));
    expect(payload.paymentReceipt).toBeNull();
    expect(payload.is_paid).toBeUndefined();
    expect(payload.amount).toBeUndefined();
  });

  it("تعرض الحسابات المعتمدة ورفع إيصال سند الدفع مباشرة بدون خيار لاحقاً للاستشارات التالية وتمنع الإرسال دون إيصال", async () => {
    mockConsultationsRows = [
      {
        id: "old-free",
        user_id: "user-1",
        full_name: "خالد الصنعاني",
        phone: "771122334",
        question: "تم استخدام الاستشارة المجانية مسبقاً",
        attachments: [],
        is_paid: false,
        legal_opinion: null,
        payment_receipt: null,
        payment_status: "unpaid",
        status: "new",
        tracking_number: "CONS-OLD-1",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ];

    mockPaymentMethodsValue = [
      ...DEFAULT_PAYMENT_METHODS,
      {
        id: "custom-bank",
        name: "بنك التضامن الإسلامي",
        icon: "Landmark",
        account_number: "99887766",
        description: "حساب المكتب",
        is_active: true,
        display_order: 5,
      },
      {
        id: "inactive-wallet",
        name: "محفظة معطلة",
        icon: "Wallet",
        account_number: "000000",
        description: "مخفية",
        is_active: false,
        display_order: 6,
      },
    ];

    openConsultationModal();
    const qc = createTestQueryClient();
    render(
      <QueryClientProvider client={qc}>
        <ConsultationWidget />
      </QueryClientProvider>,
    );

    // التأكد من عدم وجود خيار لاحقاً وظهور الحسابات المعتمدة ورفع الإيصال مباشرة
    expect(await screen.findByText("طرق الدفع المعتمدة")).toBeInTheDocument();
    expect(screen.queryByText(/لاحقاً بعد التواصل مع المكتب/)).not.toBeInTheDocument();
    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
    expect(screen.getByText("محفظة جوالي")).toBeInTheDocument();
    expect(screen.getByText("بنك الكريمي (حساب مميز)")).toBeInTheDocument();
    expect(screen.getByText("بنك التضامن الإسلامي")).toBeInTheDocument();
    expect(screen.queryByText("محفظة معطلة")).not.toBeInTheDocument();
    expect(screen.getByLabelText("اختيار إيصال السداد")).toBeInTheDocument();

    // التحقق من منع الإرسال عند غياب إيصال سند الدفع
    const textarea = screen.getByLabelText(/السؤال القانوني/i);
    fireEvent.change(textarea, {
      target: {
        value:
          "أرغب في استشارة قانونية تفصيلية حول قسمة تركة عقارية فيها عقارات متعددة داخل أمانة العاصمة صنعاء.",
      },
    });
    fireEvent.submit(textarea.closest("form")!);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "يرجى إرفاق إيصال سند الدفع لإرسال الاستشارة.",
    );
    expect(mockConsultationsSubmit).not.toHaveBeenCalled();

    // نسخ رقم الحساب
    const copyKuraimiBtn = screen.getByRole("button", {
      name: "نسخ رقم بنك الكريمي (حساب مميز)",
    });
    fireEvent.click(copyKuraimiBtn);

    await waitFor(() => {
      expect(mockWriteText).toHaveBeenCalledWith("3007123456");
    });
    expect(await screen.findByText("تم النسخ")).toBeInTheDocument();
  });

  it("تحافظ على قواعد التحقق (10-700 كلمة و5 مرفقات) وترسل الاستشارة المدفوعة مع إيصال سند الدفع الإلزامي", async () => {
    mockConsultationsRows = [
      {
        id: "old-free",
        user_id: "user-1",
        full_name: "خالد الصنعاني",
        phone: "771122334",
        question: "استشارة سابقة مجانية",
        attachments: [],
        is_paid: false,
        legal_opinion: null,
        payment_receipt: null,
        payment_status: "unpaid",
        status: "new",
        tracking_number: "CONS-OLD-2",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ];

    openConsultationModal();
    const qc = createTestQueryClient();
    render(
      <QueryClientProvider client={qc}>
        <ConsultationWidget />
      </QueryClientProvider>,
    );

    const textarea = await screen.findByLabelText(/السؤال القانوني/i);

    // إرسال نص أقل من 10 كلمات
    fireEvent.change(textarea, { target: { value: "سؤال قصير جداً" } });
    fireEvent.submit(textarea.closest("form")!);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "اكتب تفاصيل سؤالك في ١٠ كلمات على الأقل.",
    );

    // التحقق من حد 5 مرفقات
    const attachInput = screen.getByLabelText("اختيار المرفقات") as HTMLInputElement;
    const sixFiles = Array.from({ length: 6 }, (_, i) => {
      return new File(["data"], `doc-${i + 1}.pdf`, { type: "application/pdf" });
    });
    fireEvent.change(attachInput, { target: { files: sixFiles } });
    expect(await screen.findByRole("alert")).toHaveTextContent("يمكن إرفاق ٥ ملفات كحد أقصى.");

    // اختيار بنك الكريمي + رفع إيصال سند الدفع + إرسال
    fireEvent.click(await screen.findByText("بنك الكريمي (حساب مميز)"));
    fireEvent.change(textarea, {
      target: {
        value:
          "أرغب في معرفة الإجراءات القانونية لرفع دعوى فسخ عقد إيجار تجاري بسبب تأخر المستأجر عن السداد لمدة ستة أشهر.",
      },
    });
    const receiptInput = screen.getByLabelText("اختيار إيصال السداد") as HTMLInputElement;
    const receiptFile = new File(["img"], "receipt.png", { type: "image/png" });
    fireEvent.change(receiptInput, { target: { files: [receiptFile] } });

    fireEvent.submit(textarea.closest("form")!);

    await waitFor(() => {
      expect(mockConsultationsSubmit).toHaveBeenCalledTimes(1);
    });

    const [, init] = mockConsultationsSubmit.mock.calls[0] as [string, RequestInit];
    const payload = JSON.parse(String(init.body));
    expect(payload.paymentReceipt).toMatch(/^user-1\/.+\.png$/);
    expect(payload.question).toContain(
      "[طريقة السداد المختارة: بنك الكريمي (حساب مميز) (3007123456)]",
    );
    expect(await screen.findByText("CONS-2026-0091")).toBeInTheDocument();

    const waBtn = screen.getByRole("link", { name: /متابعة الاستشارة عبر واتساب/i });
    expect(waBtn.getAttribute("href")).toContain(encodeURIComponent("بنك الكريمي (حساب مميز)"));
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppointmentsPage } from "@/routes/appointments";
import { STATIC_CARDS } from "@/lib/static-catalog";

const mockInsert = vi.fn().mockResolvedValue({ error: null });
const mockWriteText = vi.fn().mockResolvedValue(undefined);
const mockPrint = vi.fn();

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: null, ready: true }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: vi.fn(() => ({
      insert: (...args: unknown[]) => mockInsert(...args),
    })),
  },
}));

vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-router")>();
  return {
    ...actual,
    Link: ({ children, to, ...rest }: { children: React.ReactNode; to: string }) => (
      <a href={to} {...rest}>
        {children}
      </a>
    ),
  };
});

vi.mock("@/components/app-ui", () => ({
  PageHeader: ({ title }: { title: string }) => (
    <header>
      <h1>{title}</h1>
    </header>
  ),
}));

vi.mock("@/lib/contact-info", () => ({
  useContactInfo: () => ({
    data: {
      whatsappPrimary: "967770313875",
      phones: [],
      socials: [],
      officeTitle: "مكتب المحامي عصام عبدالله مرفق",
      officeAddress: "صنعاء",
    },
  }),
  cleanWhatsappUrl: (phone: string, text?: string) =>
    `https://wa.me/${phone}${text ? `?text=${encodeURIComponent(text)}` : ""}`,
}));

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
    },
  });
}

describe("صفحة حجز المواعيد والتوكيلات القانونية (/appointments)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("print", mockPrint);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: mockWriteText },
      configurable: true,
    });
  });

  it("تربط بطاقة appointments في الكتالوج الثابت بمسار /appointments مع إبقاء contact_lawyer على /contact", () => {
    const apptCard = STATIC_CARDS.find((c) => c.id === "appointments");
    const contactCard = STATIC_CARDS.find((c) => c.id === "contact_lawyer");

    expect(apptCard?.action).toBe("/appointments");
    expect(contactCard?.action).toBe("/contact");
  });

  it("تتيح حجز موعد عبر اختيار طريقة اللقاء والفترة الزمنية وتوليد رقم APPT-YYYY-XXXX وتجهيز رابط واتساب", async () => {
    const qc = createTestQueryClient();
    render(
      <QueryClientProvider client={qc}>
        <AppointmentsPage />
      </QueryClientProvider>,
    );

    expect(screen.getByRole("tab", { name: "حجز موعد قانوني" })).toHaveAttribute(
      "aria-selected",
      "true",
    );

    fireEvent.click(screen.getByText(/جلسة مرئية عن بُعد/));
    fireEvent.click(screen.getByText("الفترة المسائية"));
    fireEvent.change(screen.getByLabelText("نوع النزاع أو الاستشارة"), {
      target: { value: "تركات ومنازعات ورثة" },
    });
    fireEvent.change(screen.getByLabelText("الاسم الكامل"), {
      target: { value: "عبدالله محمد الشرعبي" },
    });
    fireEvent.change(screen.getByLabelText(/رقم الهاتف/), {
      target: { value: "771234567" },
    });
    fireEvent.change(screen.getByLabelText(/ملخص موجز لموضوع المقابلة/), {
      target: { value: "مراجعة مستندات قسمة تركة عقارية في محافظة تعز." },
    });

    fireEvent.click(screen.getByRole("button", { name: /تأكيد الموعد عبر واتساب المكتب/ }));

    expect(await screen.findByText("تم تجهيز طلب الموعد بنجاح")).toBeInTheDocument();
    const apptCodeEl = screen.getByText(/^APPT-\d{4}-\d{4}$/);
    expect(apptCodeEl).toBeInTheDocument();

    expect(mockInsert).toHaveBeenCalledTimes(1);
    const waConfirmLink = screen.getByRole("link", { name: /تأكيد الحجز عبر واتساب/ });
    const rawHref = waConfirmLink.getAttribute("href") ?? "";
    const openedWa = decodeURIComponent(rawHref);
    expect(rawHref).toContain("https://wa.me/967770313875?text=");
    expect(openedWa).toContain("جلسة مرئية عن بُعد");
    expect(openedWa).toContain("الفترة المسائية");
    expect(openedWa).toContain("تركات ومنازعات ورثة");
    expect(openedWa).toContain("عبدالله محمد الشرعبي");
  });

  it("تعرض تبويب التوكيلات القضائية ودليل التوثيق ومولد المسودة مع النسخ والطباعة وطلب توكيل محامي المنصة", async () => {
    const qc = createTestQueryClient();
    render(
      <QueryClientProvider client={qc}>
        <AppointmentsPage />
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByRole("tab", { name: "التوكيلات القضائية والشرعية" }));

    expect(
      screen.getByText("أنواع التوكيلات الرسمية المعتمدة في القضاء اليمني"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/أصل البطاقة الشخصية الإلكترونية سارية المفعول للموكل/),
    ).toBeInTheDocument();
    expect(screen.getByText(/حضور شاهدي عدل مع إثباتات هويتهم/)).toBeInTheDocument();
    expect(screen.getByText(/التصديق على الوكالة من السفارة أو القنصلية/)).toBeInTheDocument();

    fireEvent.click(screen.getByText("توكيل بيع وإفراغ عقارات وأراضي"));
    fireEvent.change(screen.getByLabelText("اسم الموكل"), {
      target: { value: "سعيد قاسم الوصابي" },
    });
    fireEvent.change(screen.getByLabelText(/بيانات القضية أو العقار/), {
      target: { value: "قطعة أرض رقم 14 مربع حدة بصنعاء" },
    });

    fireEvent.click(screen.getByRole("button", { name: "عرض مسودة التوكيل المعتمدة" }));

    expect(screen.getAllByText(/سعيد قاسم الوصابي/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/قطعة أرض رقم 14 مربع حدة بصنعاء/).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole("button", { name: "نسخ النص" }));
    await waitFor(() => {
      expect(mockWriteText).toHaveBeenCalledTimes(1);
    });
    expect(mockWriteText.mock.calls[0][0]).toContain("سعيد قاسم الوصابي");

    fireEvent.click(screen.getByRole("button", { name: "طباعة" }));
    expect(mockPrint).toHaveBeenCalledTimes(1);

    const requestPoaLink = screen.getByRole("link", { name: "طلب توكيل محامي المنصة" });
    expect(requestPoaLink).toHaveAttribute(
      "href",
      expect.stringContaining("https://wa.me/967770313875?text="),
    );
    expect(decodeURIComponent(requestPoaLink.getAttribute("href") ?? "")).toContain(
      "توكيل بيع وإفراغ عقارات وأراضي",
    );
  });
});

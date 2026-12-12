import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AdminShell } from "@/components/admin/admin-shell";
import { AdminSplitWorkspace } from "@/components/admin/admin-ui";
import { AdminConsultations } from "@/components/admin-consultations";
import { AdminPaymentMethods } from "@/components/admin/admin-payment-methods";
import { AdminClientsCrm } from "@/components/admin/admin-clients-crm";
import { AdminNotifications } from "@/components/admin/admin-notifications-and-settings";
import { AdminMediaCenter } from "@/components/admin/admin-media-center";
import { AdminAiRagManager } from "@/components/admin/admin-ai-rag";

const { mockConsultations, mockNotifications } = vi.hoisted(() => ({
  mockConsultations: [
    {
      id: "cons-1",
      tracking_number: "CONS-2026-0001",
      full_name: "عبدالله الفقيه",
      phone: "777112233",
      question: "استفسار حول قسمة عقار موروث بين الورثة",
      attachments: [],
      is_paid: false,
      status: "new",
      legal_opinion: null,
      payment_receipt: null,
      payment_status: "free",
      created_at: "2026-06-01T10:00:00.000Z",
      updated_at: "2026-06-01T10:00:00.000Z",
    },
  ],
  mockNotifications: [
    {
      id: "notif-1",
      title: "إشعار تجريبي",
      body: "تفاصيل الإشعار التجريبي",
      action_url: "/courts",
      sent_at: "2026-06-01T10:00:00.000Z",
    },
  ],
}));

function makeChain(table: string) {
  const rows =
    table === "consultations"
      ? mockConsultations
      : table === "notifications"
        ? mockNotifications
        : [];
  const res = { data: rows, error: null };
  const chain: Record<string, unknown> = {
    then: (resolve: (v: unknown) => unknown, reject?: (r: unknown) => unknown) =>
      Promise.resolve(res).then(resolve, reject),
    catch: (reject: (r: unknown) => unknown) => Promise.resolve(res).catch(reject),
    select: () => chain,
    order: () => chain,
    limit: () => chain,
    eq: () => chain,
    in: () => chain,
    or: () => chain,
    maybeSingle: () => Promise.resolve({ data: null, error: null }),
    single: () => Promise.resolve({ data: null, error: null }),
    insert: () => Promise.resolve({ data: null, error: null }),
    update: () => chain,
    upsert: () => Promise.resolve({ data: null, error: null }),
    delete: () => chain,
  };
  return chain;
}

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: vi.fn((table: string) => makeChain(table)),
    storage: {
      from: vi.fn(() => ({
        createSignedUrl: vi
          .fn()
          .mockResolvedValue({ data: { signedUrl: "https://example.com" }, error: null }),
      })),
    },
    auth: {
      resetPasswordForEmail: vi.fn().mockResolvedValue({ data: {}, error: null }),
    },
  },
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    children,
    ...rest
  }: {
    to: string;
    children: React.ReactNode;
    className?: string;
    onClick?: () => void;
  }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("@/lib/media-center", async () => {
  const actual = await vi.importActual<typeof import("@/lib/media-center")>("@/lib/media-center");
  return {
    ...actual,
    fetchVideos: vi.fn().mockResolvedValue([
      {
        id: "vid-1",
        title: "فحص بصيرة العقار",
        video_url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        thumbnail_url: "https://example.com/thumb.jpg",
        description: "شرح عملي",
        views: 120,
        duration: "1:00",
        created_at: "2026-06-01T10:00:00.000Z",
      },
    ]),
    fetchPosts: vi.fn().mockResolvedValue([]),
    fetchMediaAuthors: vi.fn().mockResolvedValue(["المحامي / أحمد السماوي"]),
  };
});

function renderWithQuery(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

function expectFollowsInDom(earlier: Element, later: Element) {
  const relation = earlier.compareDocumentPosition(later);
  expect(relation & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
}

describe("تجربة استخدام لوحة التحكم: فتح مكان العمل أسفل القائمة والتمرير المباشر", () => {
  let scrollSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    scrollSpy = vi.fn();
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      writable: true,
      value: scrollSpy,
    });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ providers: [], activeProvidersCount: 0 }),
      }),
    );
  });

  it("1. AdminSplitWorkspace يفتح لوحة التفاصيل كدرج جانبي منزلق ويدعم الإغلاق وإعادة الفتح عند تبديل العنصر", () => {
    const { rerender } = render(
      <AdminSplitWorkspace
        hasDetail={false}
        detailTriggerKey={null}
        master={<div data-testid="master-list">قائمة العناصر</div>}
        detail={<div data-testid="detail-editor">محرر العنصر</div>}
      />,
    );

    expect(screen.queryByTestId("detail-editor")).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    rerender(
      <AdminSplitWorkspace
        hasDetail={true}
        detailTriggerKey="item-1:1"
        selectedTitle="العنصر الأول"
        master={<div data-testid="master-list">قائمة العناصر</div>}
        detail={<div data-testid="detail-editor">محرر العنصر</div>}
      />,
    );

    const dialog = screen.getByRole("dialog", { name: /العنصر الأول/i });
    expect(dialog).toHaveAttribute("data-workspace-panel", "open");
    expect(screen.getByTestId("detail-editor")).toBeInTheDocument();

    // إغلاق الدرج بزر الإغلاق
    fireEvent.click(screen.getByRole("button", { name: /إغلاق/i }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    // اختيار عنصر آخر يعيد فتح الدرج تلقائياً
    rerender(
      <AdminSplitWorkspace
        hasDetail={true}
        detailTriggerKey="item-2:2"
        selectedTitle="العنصر الثاني"
        master={<div data-testid="master-list">قائمة العناصر</div>}
        detail={<div data-testid="detail-editor">محرر العنصر</div>}
      />,
    );
    expect(screen.getByRole("dialog", { name: /العنصر الثاني/i })).toBeInTheDocument();

    // إغلاق الدرج بمفتاح Escape
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("2. AdminShell يخفي أسماء الجداول البرمجية ومسارات الكود من ترويسة صفحات الإدارة", () => {
    renderWithQuery(
      <AdminShell
        activeTab="consult"
        onSelectTab={vi.fn()}
        onSignOut={vi.fn()}
        badges={{
          pendingConsultations: 1,
          newRequests: 0,
          newFeedback: 0,
        }}
      >
        <div>محتوى القسم</div>
      </AdminShell>,
    );

    expect(
      screen.getByRole("heading", { level: 1, name: "الاستشارات القانونية" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/consultations/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/\/consultation-chat/i)).not.toBeInTheDocument();
  });

  it("3. AdminConsultations يفتح لوحة مراجعة الاستشارة في الدرج الجانبي المنزلق مع إمكانية إغلاقه", async () => {
    renderWithQuery(<AdminConsultations userId="admin-test" />);

    const openButtons = await screen.findAllByRole("button", { name: /^فتح$/i });
    expect(openButtons.length).toBeGreaterThan(0);

    fireEvent.click(openButtons[0]!);

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("data-workspace-panel", "open");

    fireEvent.click(screen.getByRole("button", { name: /^إغلاق$/i }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("4. AdminPaymentMethods يفتح نموذج إضافة طريقة الدفع في الدرج الجانبي المنزلق", async () => {
    renderWithQuery(<AdminPaymentMethods />);

    const addBtn = await screen.findByRole("button", { name: /إضافة محفظة \/ بنك جديد/i });
    fireEvent.click(addBtn);

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("data-workspace-panel", "open");
  });

  it("5. AdminClientsCrm يفتح ملف العميل أسفل الجدول بدون نافذة منبثقة ويبرز العميل المختار", async () => {
    renderWithQuery(<AdminClientsCrm />);

    const editBtns = await screen.findAllByRole("button", { name: /عرض وتعديل/i });
    expect(editBtns.length).toBeGreaterThan(0);

    scrollSpy.mockClear();
    fireEvent.click(editBtns[0]!);

    const panel = document.querySelector('[data-workspace-panel="open"]');
    expect(panel).not.toBeNull();
    expectFollowsInDom(editBtns[0]!, panel!);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getAllByText(/مختار حالياً · العرض بالأسفل/i).length).toBeGreaterThan(0);
    expect(scrollSpy).toHaveBeenCalled();
  });

  it("6. AdminNotifications يفتح نموذج إرسال الإشعار أسفل السجل ويمرر إليه مباشرة", async () => {
    renderWithQuery(<AdminNotifications />);

    const listTitle = await screen.findByText(/سجل الإشعارات والتنبيهات العامة/i);
    const sendBtn = screen.getByRole("button", { name: /إرسال إشعار جديد/i });

    scrollSpy.mockClear();
    fireEvent.click(sendBtn);

    const panel = document.querySelector('[data-workspace-panel="open"]');
    expect(panel).not.toBeNull();
    expectFollowsInDom(listTitle, panel!);
    expect(scrollSpy).toHaveBeenCalled();
  });

  it("7. AdminMediaCenter يفتح نموذج الإضافة ومشغل المعاينة أسفل القائمة مع التمرير", async () => {
    renderWithQuery(<AdminMediaCenter />);

    const listTitle = await screen.findByText(/قائمة الفيديوهات والشورتات/i);
    const addBtn = screen.getByRole("button", { name: /إضافة فيديو جديد/i });

    scrollSpy.mockClear();
    fireEvent.click(addBtn);

    await waitFor(() => {
      const panel = document.querySelector('[data-workspace-panel="open"]');
      expect(panel).not.toBeNull();
      expectFollowsInDom(listTitle, panel!);
      expect(scrollSpy).toHaveBeenCalled();
    });
  });

  it("8. AdminAiRagManager يضع نموذج إضافة المرجع أسفل سجل مصادر المعرفة ويمرر إليه عند الطلب", async () => {
    renderWithQuery(<AdminAiRagManager />);

    fireEvent.click(screen.getByRole("tab", { name: /قاعدة المعرفة ومحرك RAG/i }));

    const listTitle = await screen.findByText(/سجل مصادر المعرفة/i);
    const addSourceBtn = screen.getByRole("button", { name: /إضافة مرجع جديد/i });
    const panel = document.querySelector('[data-workspace-panel="open"]');

    expect(panel).not.toBeNull();
    expectFollowsInDom(listTitle, panel!);

    scrollSpy.mockClear();
    fireEvent.click(addSourceBtn);
    expect(scrollSpy).toHaveBeenCalled();
  });
});

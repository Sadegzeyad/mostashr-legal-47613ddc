import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { PlatformRatingCard } from "@/components/platform-rating-card";
import { STATIC_CARDS } from "@/lib/static-catalog";
import { FeedbackModal } from "@/components/feedback-modal";
import { openFeedbackModal, closeFeedbackModal } from "@/hooks/useFeedbackModal";
import { Tile } from "@/components/tile";
import { FeedbackPage } from "@/routes/feedback";

let mockAuthUser: {
  id: string;
  email?: string;
  phone?: string;
  user_metadata?: Record<string, unknown>;
} | null = null;

// موك للراوتر
vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    className,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { to?: string }) => (
    <a href={to} className={className} {...props}>
      {children}
    </a>
  ),
  useRouterState: () => ({ location: { pathname: "/" } }),
  useRouter: () => ({ history: { back: vi.fn() } }),
  createFileRoute: () => () => ({ component: () => <div /> }),
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: mockAuthUser, ready: true }),
}));

vi.mock("@/hooks/useUserProfileInfo", () => ({
  useUserProfileInfo: () => ({
    fullName: (mockAuthUser?.user_metadata?.full_name as string) || "",
    phone: mockAuthUser?.phone || "",
  }),
}));

// موك لـ Supabase
const mockInsert = vi.fn().mockResolvedValue({ error: null });
const mockFrom = vi.fn();
let mockPublishedReviews: Array<Record<string, unknown>> = [];
let mockUserFeedbackRows: Array<Record<string, unknown>> = [];

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (...args: unknown[]) => mockFrom(...args),
  },
}));

describe("ميزة الشكاوى والمقترحات وتقييم المنصة والتطبيق", () => {
  beforeEach(() => {
    closeFeedbackModal();
    mockAuthUser = null;
    mockPublishedReviews = [];
    mockUserFeedbackRows = [];
    mockInsert.mockClear();
    mockFrom.mockClear();
    localStorage.clear();

    mockFrom.mockImplementation((table: string) => {
      if (table === "platform_reviews") {
        const chain = {
          eq: vi.fn(() => chain),
          order: vi.fn(() => chain),
          then: (resolve: (value: unknown) => unknown) =>
            Promise.resolve(resolve({ data: mockPublishedReviews, error: null })),
        };
        return {
          select: vi.fn(() => chain),
          insert: (...args: unknown[]) => mockInsert(...args),
        };
      }
      if (table === "feedback") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              order: vi.fn().mockResolvedValue({ data: mockUserFeedbackRows, error: null }),
            })),
          })),
          insert: (...args: unknown[]) => mockInsert(...args),
        };
      }
      return {
        insert: (...args: unknown[]) => mockInsert(...args),
      };
    });
  });

  it("الكتالوج: بطاقة الشكاوى والمقترحات مسجلة بمسار /feedback وشارة صوتك مسموع", () => {
    const card = STATIC_CARDS.find((c) => c.id === "feedback");
    expect(card).toBeDefined();
    expect(card?.action).toBe("/feedback");
    expect(card?.title).toBe("مقترحات وشكاوى الجمهور");
    expect(card?.short_title).toBe("الشكاوى والمقترحات");
    expect(card?.badge).toBe("صوتك مسموع");
  });

  it("مكون Tile: يدعم خاصية onClick ويفتح النافذة عند النقر على البطاقة", () => {
    const handleClick = vi.fn();
    render(
      <Tile
        id="feedback"
        label="الشكاوى والمقترحات"
        icon="MessageSquareHeart"
        onClick={handleClick}
      />,
    );

    const button = screen.getByRole("button", { name: /الشكاوى والمقترحات/ });
    expect(button).toBeInTheDocument();
    fireEvent.click(button);
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it("نافذة الشكاوى والمقترحات (Modal): تفتح وتحتوي على الحقول المطلوبة وتحفظ في قاعدة البيانات", async () => {
    render(<FeedbackModal />);

    // في البداية النافذة مغلقة
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    // فتح النافذة
    openFeedbackModal();

    await waitFor(() => {
      expect(screen.getByRole("dialog")).toBeInTheDocument();
      expect(screen.getByText("الشكاوى والمقترحات")).toBeInTheDocument();
      expect(screen.getByText("كتابة التفاصيل")).toBeInTheDocument();
    });

    // التحقق من وجود الحقول الاختيارية لبيانات التواصل
    const nameInput = screen.getByLabelText(/الاسم الكريم/);
    const phoneInput = screen.getByLabelText(/رقم الهاتف/);
    const detailsInput = screen.getByLabelText(/كتابة التفاصيل/);

    expect(nameInput).toBeInTheDocument();
    expect(phoneInput).toBeInTheDocument();
    expect(detailsInput).toBeInTheDocument();

    // إدخال البيانات
    fireEvent.change(nameInput, { target: { value: "محمد عبد القادر" } });
    fireEvent.change(phoneInput, { target: { value: "771234567" } });
    fireEvent.change(detailsInput, {
      target: { value: "اقتراح إضافة تبويب مخصص لأحكام محكمة استئناف الأمانة الحديثة." },
    });

    // إرسال النموذج
    const submitBtn = screen.getByText("إرسال مباشرة للإدارة");
    fireEvent.click(submitBtn);

    // التحقق من استدعاء جدول feedback مباشرة وظهور شاشة النجاح
    await waitFor(() => {
      expect(mockFrom).toHaveBeenCalledWith("feedback");
      expect(mockInsert).toHaveBeenCalledTimes(1);
      expect(screen.getByText("تم استلام رسالتك بنجاح")).toBeInTheDocument();
      expect(screen.getByText(/FB-/)).toBeInTheDocument();
    });

    const modalPayload = mockInsert.mock.calls[0][0];
    expect(modalPayload.tracking_number).toMatch(/^FB-/);
    expect(modalPayload.name).toBe("محمد عبد القادر");
    expect(modalPayload.phone).toBe("771234567");
    expect(modalPayload.category).toBe("اقتراح تطوير ميزة");
    expect(modalPayload.message).toBe(
      "اقتراح إضافة تبويب مخصص لأحكام محكمة استئناف الأمانة الحديثة.",
    );
    expect(modalPayload.status).toBe("new");

    // إغلاق النافذة
    const closeBtn = screen.getByText("تم، إغلاق");
    fireEvent.click(closeBtn);

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("تقييم المنصة: يحفظ التقييم في جدول platform_reviews بحالة is_published=false لحين اعتماد الإدارة", async () => {
    mockAuthUser = { id: "user-rate-1", email: "r@example.com", phone: "770000000", user_metadata: { full_name: "مقيّم" } };
    localStorage.clear();
    render(<PlatformRatingCard />);

    // لا آراء افتراضية عند فراغ التقييمات المعتمدة
    expect(screen.queryByRole("region", { name: "آراء وتقييمات العملاء المعتمدة" })).not.toBeInTheDocument();

    // التحقق من ظهور عنوان التقييم
    expect(screen.getByText("كيف تقيّم تجربتك في منصة وتطبيق المُستشار؟")).toBeInTheDocument();

    // اختيار 5 نجوم
    const star5Btn = screen.getByLabelText("تقييم 5 نجوم");
    fireEvent.click(star5Btn);

    expect(screen.getByText("ممتازة واستثنائية")).toBeInTheDocument();
    expect(screen.queryByText(/ما الذي أعجبك أكثر في المنصة/)).not.toBeInTheDocument();

    // إدخال تعليق اختياري
    const commentInput = screen.getByPlaceholderText(/شاركنا انطباعك عن تجربتك مع المنصة/);
    fireEvent.change(commentInput, { target: { value: "تطبيق قانوني متكامل وممتاز جداً!" } });

    // الضغط على إرسال التقييم
    const submitBtn = screen.getByText("إرسال التقييم");
    fireEvent.click(submitBtn);

    // التحقق من الإرسال إلى جدول platform_reviews مع is_published: false (بانتظار الاعتماد)
    await waitFor(() => {
      expect(mockFrom).toHaveBeenCalledWith("platform_reviews");
      expect(mockInsert).toHaveBeenCalledTimes(1);
    });

    const reviewPayload = mockInsert.mock.calls[0][0];
    expect(reviewPayload.rating).toBe(5);
    expect(reviewPayload.comment).toBe("تطبيق قانوني متكامل وممتاز جداً!");
    expect(reviewPayload.is_published).toBe(false);

    // التحقق من ظهور بطاقة الشكر دون الادعاء بالنشر
    await waitFor(() => {
      expect(screen.getByText(/شكراً لتقييمك لمنصة المستشار/)).toBeInTheDocument();
      expect(screen.getByText("(5 من 5)")).toBeInTheDocument();
      expect(screen.queryByRole("region", { name: "آراء وتقييمات العملاء المعتمدة" })).not.toBeInTheDocument();
    });
  });

  it("تقييم المنصة: يعرض التقييمات المعتمدة المنشورة من جدول platform_reviews عند توفرها", async () => {
    mockPublishedReviews = [
      {
        id: "db-rev-1",
        author_name: "أ. سالم الحارثي",
        author_role: "مستشار قانوني — صنعاء",
        rating: 5,
        comment: "أفضل منصة قانونية يمنية لمتابعة المحاكم والعقود بدقة عالية.",
        tag: "ممتازة واستثنائية 🌟",
        is_featured: true,
        order_num: 1,
      },
    ];

    render(<PlatformRatingCard />);

    expect(await screen.findByText("أ. سالم الحارثي")).toBeInTheDocument();
    expect(
      screen.getByText("أفضل منصة قانونية يمنية لمتابعة المحاكم والعقود بدقة عالية."),
    ).toBeInTheDocument();
  });

  it("فشل إرسال التقييم لا يسجله محلياً أو يضيفه للآراء المنشورة", async () => {
    mockAuthUser = { id: "user-rate-1", email: "r@example.com", phone: "770000000", user_metadata: { full_name: "مقيّم" } };
    mockInsert.mockResolvedValueOnce({ error: { message: "رفض الحفظ" } });
    render(<PlatformRatingCard />);
    fireEvent.click(screen.getByLabelText("تقييم 4 نجوم"));
    fireEvent.click(screen.getByRole("button", { name: "إرسال التقييم" }));
    await waitFor(() => expect(mockInsert).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByRole("button", { name: "إرسال التقييم" })).not.toBeDisabled());
    expect(localStorage.getItem("almostashar:platform_rating")).toBeNull();
    expect(screen.queryByRole("region", { name: "آراء وتقييمات العملاء المعتمدة" })).not.toBeInTheDocument();
  });

  it("تعديل التقييم السابق: الضغط على زر تعديل يفتح نموذج التقييم من جديد", async () => {
    localStorage.setItem(
      "almostashar:platform_rating",
      JSON.stringify({ stars: 4, comment: "جيد جداً", date: new Date().toISOString() }),
    );

    render(<PlatformRatingCard />);
    expect(screen.getByText(/شكراً لتقييمك لمنصة المستشار/)).toBeInTheDocument();
    expect(screen.getByText("(4 من 5)")).toBeInTheDocument();

    const editBtn = screen.getByText("تعديل");
    fireEvent.click(editBtn);

    expect(screen.getByText(/كيف تقيّم تجربتك/)).toBeInTheDocument();
  });

  it("صندوق التقييم مخصص للتقييم والانطباعات فقط بدون رابط الشكاوى ويفصل آراء العملاء المعتمدة أسفله", () => {
    render(<PlatformRatingCard />);
    expect(screen.queryByRole("link", { name: "الشكاوى والمقترحات" })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "آراء وتقييمات العملاء المعتمدة" }),
    ).not.toBeInTheDocument();
  });

  it("صفحة الشكاوى والمقترحات (/feedback): تحفظ الشكوى في جدول feedback وتعرض سجل المستخدم السابق ورد الإدارة", async () => {
    mockAuthUser = {
      id: "user-fb-1",
      email: "client@example.com",
      phone: "771122334",
      user_metadata: { full_name: "خالد السماوي" },
    };
    mockUserFeedbackRows = [
      {
        id: "fb-1",
        tracking_number: "FB-900111",
        user_id: "user-fb-1",
        name: "خالد السماوي",
        phone: "771122334",
        email: "client@example.com",
        category: "اقتراح تطوير ميزة جديدة",
        message: "يرجى إضافة خاصية تصدير العقود بصيغة PDF مباشرة.",
        status: "replied",
        admin_reply: "شكراً لمقترحك، سيتم إدراج الميزة في التحديث القادم.",
        replied_at: "2026-11-18T10:00:00Z",
        created_at: "2026-11-17T10:00:00Z",
      },
    ];

    render(<FeedbackPage />);

    // التحقق من عرض سجل شكاوى ومقترحات المستخدم السابقة مع رد الإدارة
    expect(await screen.findByText("شكاواي ومقترحاتي السابقة")).toBeInTheDocument();
    expect(screen.getByText("#FB-900111")).toBeInTheDocument();
    expect(screen.getByText("يرجى إضافة خاصية تصدير العقود بصيغة PDF مباشرة.")).toBeInTheDocument();
    expect(
      screen.getByText("شكراً لمقترحك، سيتم إدراج الميزة في التحديث القادم."),
    ).toBeInTheDocument();

    // إرسال شكوى/مقترح جديد
    const textarea = screen.getByPlaceholderText(/اشرح المشكلة التي واجهتك/);
    fireEvent.change(textarea, {
      target: { value: "اقتراح إضافة تنبيهات لمواعيد الجلسات القضائية في الحساب." },
    });

    fireEvent.click(screen.getByRole("button", { name: /إرسال للإدارة مباشرة/ }));

    await waitFor(() => {
      expect(mockFrom).toHaveBeenCalledWith("feedback");
      expect(mockInsert).toHaveBeenCalledTimes(1);
    });

    const fbPayload = mockInsert.mock.calls[0][0];
    expect(fbPayload.tracking_number).toMatch(/^FB-/);
    expect(fbPayload.user_id).toBe("user-fb-1");
    expect(fbPayload.name).toBe("خالد السماوي");
    expect(fbPayload.phone).toBe("771122334");
    expect(fbPayload.email).toBe("client@example.com");
    expect(fbPayload.category).toBe("اقتراح تطوير ميزة جديدة");
    expect(fbPayload.message).toBe("اقتراح إضافة تنبيهات لمواعيد الجلسات القضائية في الحساب.");
    expect(fbPayload.status).toBe("new");

    expect(await screen.findByText("تم استلام رسالتك بنجاح!")).toBeInTheDocument();
  });
});

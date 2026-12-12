import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  ADMIN_NAV_GROUPS,
  ALL_ADMIN_NAV_ITEMS,
  FRONTEND_ADMIN_DB_MATRIX,
  resolveAdminGroup,
  resolveAdminNavItem,
  resolveLegacyTabTarget,
  type AdminTabId,
} from "@/components/admin/admin-navigation-config";
import { AdminShell } from "@/components/admin/admin-shell";
import { AdminOverview } from "@/components/admin/admin-overview";

let mockAdminCardsData: Array<Record<string, unknown>> = [];
const mockAdminCardsUpsert = vi.fn().mockResolvedValue({ error: null });

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        order: vi.fn().mockImplementation(async () => ({
          data: mockAdminCardsData,
          error: null,
        })),
        eq: vi.fn(() => ({
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
        })),
      })),
      upsert: (...args: unknown[]) => mockAdminCardsUpsert(...args),
      delete: vi.fn(() => ({ in: vi.fn().mockResolvedValue({ error: null }) })),
    })),
  },
}));

// محاكاة Link من TanStack Router لبيئة الاختبار المعزولة
vi.mock("@tanstack/react-router", async () => {
  const actual = await vi.importActual("@tanstack/react-router");
  return {
    ...actual,
    Link: ({
      to,
      children,
      className,
      onClick,
    }: {
      to: string;
      children: React.ReactNode;
      className?: string;
      onClick?: () => void;
    }) => (
      <a href={to} className={className} onClick={onClick}>
        {children}
      </a>
    ),
  };
});

describe("لوحة التحكم المؤسسية الجديدة وشريط الإدارة (Enterprise Admin Dashboard)", () => {
  it("1. هيكلة القائمة الإدارية في 4 مجموعات مركّزة (17 قسماً) مع دعم كامل للروابط القديمة", () => {
    expect(ADMIN_NAV_GROUPS.length).toBe(4);
    expect(ALL_ADMIN_NAV_ITEMS.length).toBe(17);

    // التأكد من التوافق العكسي مع التبويبات القديمة sec و card والمكتبة والإعلانات
    expect(resolveAdminNavItem("sec").id).toBe("catalog");
    expect(resolveAdminNavItem("card").id).toBe("catalog");
    expect(resolveLegacyTabTarget("laws")).toEqual({
      tab: "library",
      librarySubTab: "laws",
    });
    expect(resolveLegacyTabTarget("contracts")).toEqual({
      tab: "library",
      librarySubTab: "contracts",
    });
    expect(resolveLegacyTabTarget("research")).toEqual({
      tab: "library",
      librarySubTab: "research",
    });
    expect(resolveLegacyTabTarget("ads")).toEqual({
      tab: "promotions",
      promotionsSubTab: "ads",
    });
    expect(resolveLegacyTabTarget("notifications")).toEqual({
      tab: "promotions",
      promotionsSubTab: "notifications",
    });
    expect(resolveAdminGroup("feedback").id).toBe("operations");
    expect(resolveAdminGroup("clients_crm").id).toBe("operations");
    expect(resolveAdminGroup("ai_rag").id).toBe("system");
    expect(resolveAdminGroup("database").id).toBe("system");

    // التأكد من اكتمال خريطة الارتباط بين الواجهة الأمامية ولوحة التحكم وقاعدة البيانات
    expect(FRONTEND_ADMIN_DB_MATRIX.length).toBeGreaterThanOrEqual(14);
    const staticEntries = FRONTEND_ADMIN_DB_MATRIX.filter(
      (m) => m.managementType === "static_no_admin",
    );
    expect(staticEntries.length).toBeGreaterThanOrEqual(1);
  });

  it("2. شريط الإدارة الجديد (AdminShell) يعرض القائمة الجانبية، الشريط السفلي الذكي، وقائمة المزيد مع الحفاظ على الروابط الأساسية", () => {
    let currentTab: AdminTabId = "overview";
    const handleSelectTab = vi.fn((next: AdminTabId) => {
      currentTab = next;
    });
    const handleSignOut = vi.fn();

    render(
      <AdminShell
        activeTab={currentTab}
        onSelectTab={handleSelectTab}
        adminEmail="admin@almustashar.ye"
        onSignOut={handleSignOut}
        badges={{
          pendingConsultations: 3,
          newRequests: 2,
          newFeedback: 4,
        }}
      >
        <div data-testid="admin-active-view">محتوى القسم النشط</div>
      </AdminShell>,
    );

    // التحقق من وجود القائمة الجانبية وشريط التنقل الإداري السفلي وزر فتح القائمة الجانبية للجوال
    expect(
      screen.getByRole("complementary", { name: /القائمة الجانبية لإدارة المنصة/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: /شريط التنقل الإداري/i })).toBeInTheDocument();

    // التحقق من وجود زر معاينة المنصة والروابط المحفوظة (الرئيسية، خدماتي، حسابي)
    expect(screen.getByText("معاينة المنصة")).toBeInTheDocument();
    expect(screen.getAllByText("خدماتي").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("حسابي").length).toBeGreaterThanOrEqual(1);

    // اختبار فتح القائمة الجانبية المنزلقة من الزر العلوي والبحث السريع بداخلها
    const sideMenuBtn = screen.getByRole("button", { name: /فتح القائمة الجانبية/i });
    fireEvent.click(sideMenuBtn);
    const drawerDialog = screen.getByRole("dialog", { name: /فهرس أقسام الإدارة والروابط/i });
    expect(drawerDialog).toBeInTheDocument();

    const drawerSearch = screen.getByLabelText("بحث في قائمة الجوال الجانبية");
    fireEvent.change(drawerSearch, { target: { value: "المحاكم" } });
    expect(screen.getAllByText(/المحاكم والنيابات/i).length).toBeGreaterThanOrEqual(1);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    // اختبار فتح القائمة الجانبية عبر زر "الأقسام والمزيد" في الشريط السفلي الإداري للجوال
    const moreBtn = screen.getByRole("button", { name: /الأقسام والمزيد/i });
    fireEvent.click(moreBtn);
    expect(screen.getByText("فهرس أقسام الإدارة والروابط")).toBeInTheDocument();

    // النقر على قسم "الشكاوى والتقييمات" من القائمة الجانبية
    const feedbackBtns = screen.getAllByRole("button", {
      name: /الشكاوى والتقييمات/i,
    });
    fireEvent.click(feedbackBtns[0]!);
    expect(handleSelectTab).toHaveBeenCalledWith("feedback");
  });

  it("3. الصفحة الرئيسية للوحة التحكم (AdminOverview) تعرض ملخص العمل اليومي وبطاقات الإجراءات التشغيلية السريعة بدون تشتيت تقني", () => {
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const handleSelectTab = vi.fn();

    render(
      <QueryClientProvider client={qc}>
        <AdminOverview onSelectTab={handleSelectTab} />
      </QueryClientProvider>,
    );

    // التحقق من عنوان مركز المتابعة اليومي واختصارات العمليات السريعة
    expect(screen.getByText("ملخص العمل اليومي")).toBeInTheDocument();
    expect(screen.getByText("العمليات اليومية السريعة")).toBeInTheDocument();
    expect(screen.queryByText(/خريطة ارتباط الواجهة الأمامية/i)).not.toBeInTheDocument();

    // التحقق من تفاعل بطاقات المؤشرات التشغيلية
    fireEvent.click(screen.getByRole("button", { name: /استشارات بانتظار الرد/i }));
    expect(handleSelectTab).toHaveBeenCalledWith("consult");

    fireEvent.click(screen.getByRole("button", { name: /طلبات خدمات جديدة/i }));
    expect(handleSelectTab).toHaveBeenCalledWith("req");

    fireEvent.click(screen.getByRole("button", { name: /شكاوى ورسائل جديدة/i }));
    expect(handleSelectTab).toHaveBeenCalledWith("feedback");

    fireEvent.click(screen.getByRole("button", { name: /العملاء CRM/i }));
    expect(handleSelectTab).toHaveBeenCalledWith("clients_crm");
  });

  it("4. استرجاع حاسبة الرسوم القضائية (نسبة الرسوم من قيمة المطالبة المالية) مع الإبقاء على إزالة الحاسبات الثلاث الأخرى", async () => {
    const { STATIC_CARDS } = await import("@/lib/static-catalog");
    const { DELETED_CARD_IDS, DELETED_CALCULATOR_IDS } = await import("@/hooks/useAppData");
    const { compute, DEFAULT_COURT_FEES_CONFIG } = await import("@/lib/calc-engines");

    const removedCardIds = ["estates_calc", "compensation_calc", "tax_calc"];
    const removedCalcIds = ["compensation", "tax_grievance"];

    for (const id of removedCardIds) {
      expect(STATIC_CARDS.some((c) => c.id === id)).toBe(false);
      expect(DELETED_CARD_IDS.has(id)).toBe(true);
    }

    for (const id of removedCalcIds) {
      expect(DELETED_CALCULATOR_IDS.has(id)).toBe(true);
    }

    // التحقق من استرجاع بطاقة وحاسبة الرسوم القضائية
    expect(STATIC_CARDS.some((c) => c.id === "fees_calc")).toBe(true);
    expect(DELETED_CARD_IDS.has("fees_calc")).toBe(false);
    expect(DELETED_CALCULATOR_IDS.has("court_fees")).toBe(false);

    // التحقق من بطاقات قسم الحاسبات السبع المعتمدة بالترتيب المهني
    const remainingCalcCards = STATIC_CARDS.filter((c) => c.section_id === "calculators");
    expect(remainingCalcCards.map((c) => c.id)).toEqual([
      "inheritance_calc",
      "alimony_calc",
      "zakat_calc",
      "diya_calc",
      "end_service_calc",
      "fees_calc",
      "deadlines_calc",
    ]);

    // التحقق من حساب نسبة الرسوم القضائية من قيمة المطالبة المالية فقط
    const feesResult = compute(DEFAULT_COURT_FEES_CONFIG, { amount: "1000000" });
    expect(feesResult.ok).toBe(true);
    if (feesResult.ok) {
      expect(feesResult.total).toBe(20000);
      expect(feesResult.lines.some((l) => l.label === "قيمة المطالبة المالية")).toBe(true);
      expect(feesResult.lines.some((l) => l.label === "نسبة الرسوم القضائية المعتمدة")).toBe(true);
    }

    // التحقق من بقاء إزالة المحركات المحذوفة (grievance, sum)
    for (const engine of ["grievance", "sum"]) {
      const res = compute(
        {
          engine,
          kind: "formula",
          fields: [],
          params: [],
          assumptions: [],
          refs: [],
          tests: [],
        },
        {},
      );
      expect(res.ok).toBe(false);
    }
  });

  it("5. مكون InternalSettingsCard يعرض المفاتيح العامة والسرية والتبويبات الأربع ويتحكم في شارة المنصة", async () => {
    const { InternalSettingsCard } = await import("@/components/internal-settings-card");
    const handleToggleBadge = vi.fn();
    const handleRefresh = vi.fn();

    render(
      <InternalSettingsCard
        badgeHidden={true}
        onToggleBadge={handleToggleBadge}
        onRefresh={handleRefresh}
        publicKeys={[
          {
            label: "رابط خادم سوبابيس (Supabase URL)",
            name: "VITE_SUPABASE_URL",
            value: "https://example.supabase.co",
          },
        ]}
        serverKeys={[
          {
            label: "مفتاح دور الخدمة (Service Role Key)",
            name: "SUPABASE_SERVICE_ROLE_KEY",
            value: "••••••••••••1234",
            status: "configured",
            isSecret: true,
          },
          {
            label: "مفتاح Google Gemini (المحكمة الافتراضية)",
            name: "GEMINI_API_KEY",
            value: "غير مهيأ",
            status: "missing",
            isSecret: true,
          },
        ]}
      />,
    );

    expect(screen.getByText("الإعدادات ومفاتيح المشروع الشاملة")).toBeInTheDocument();
    expect(screen.getByText("VITE_SUPABASE_URL")).toBeInTheDocument();
    expect(screen.getByText("SUPABASE_SERVICE_ROLE_KEY")).toBeInTheDocument();
    expect(screen.getByText("GEMINI_API_KEY")).toBeInTheDocument();

    // اختبار إظهار المفتاح العام
    fireEvent.click(screen.getByRole("button", { name: /إظهار/i }));
    expect(screen.getByText("https://example.supabase.co")).toBeInTheDocument();

    // الانتقال إلى تبويب بيئة المنصة والشارة
    fireEvent.click(screen.getByRole("button", { name: /بيئة المنصة والشارة/i }));
    const badgeToggle = screen.getByRole("button", { pressed: true });
    fireEvent.click(badgeToggle);
    expect(handleToggleBadge).toHaveBeenCalledWith(false);
  });

  it("6. شاشة الأقسام والبطاقات الخدمية (AdminCatalog) تعرض بطاقات الصفحة الرئيسية الـ 15 وبطاقات الحاسبات الـ 7 وتستبعد البطاقات القديمة", async () => {
    const { AdminCatalog } = await import("@/components/admin/admin-catalog");
    const { STATIC_CARDS, STATIC_SECTIONS } = await import("@/lib/static-catalog");
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    expect(STATIC_SECTIONS.length).toBe(2);
    expect(STATIC_CARDS.length).toBe(22);
    expect(STATIC_CARDS.some((c) => c.id === "forms")).toBe(false);
    expect(STATIC_CARDS.some((c) => c.id === "prosecution_guide")).toBe(false);

    // التحقق من تسلسل الأولويات بدون فجوات أو تكرار في الكتالوج الثابت
    const homePriorities = STATIC_CARDS.filter((c) => c.section_id === "legal_services")
      .map((c) => c.priority)
      .sort((a, b) => (a ?? 0) - (b ?? 0));
    expect(homePriorities).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));

    const calcPriorities = STATIC_CARDS.filter((c) => c.section_id === "calculators")
      .map((c) => c.priority)
      .sort((a, b) => (a ?? 0) - (b ?? 0));
    expect(calcPriorities).toEqual([1, 2, 3, 4, 5, 6, 7]);

    render(
      <QueryClientProvider client={qc}>
        <AdminCatalog />
      </QueryClientProvider>,
    );

    // التحقق من وجود التبويبين الفعليين بالعدد الديناميكي لبطاقات الحاسبات
    expect(
      screen.getByRole("button", { name: /بطاقات الصفحة الرئيسية \(15\)/i }),
    ).toBeInTheDocument();
    const calcTabBtn = screen.getByRole("button", {
      name: /بطاقات الحاسبات القانونية \(7\)/i,
    });
    expect(calcTabBtn).toBeInTheDocument();

    // التحقق من وجود بطاقة المحكمة الافتراضية في تبويب الرئيسية
    expect(screen.getByText("المحكمة الافتراضية")).toBeInTheDocument();

    // الانتقال إلى تبويب بطاقات الحاسبات والتحقق من وجود حاسبة الرسوم القضائية وحاسبة مواعيد الطعن
    fireEvent.click(calcTabBtn);
    expect(screen.getAllByText("حاسبة المواريث الشرعية").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("حاسبة مستحقات العامل").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("حاسبة الرسوم القضائية").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("حاسبة مواعيد الطعن").length).toBeGreaterThanOrEqual(1);
  });

  it("7. إعدادات النظام (AdminSystemSettings) تتيح تعديل الاسم الرئيسي للمنصة والعنوان الفرعي وتعميمهما", async () => {
    const { AdminSystemSettings } =
      await import("@/components/admin/admin-notifications-and-settings");
    const {
      cachePlatformIdentity,
      getCachedPlatformIdentity,
      syncHeadPlatformIdentity,
      DEFAULT_PLATFORM_IDENTITY,
    } = await import("@/lib/brand-logo");
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    window.localStorage.removeItem("almostashar:platform_identity_v1");

    render(
      <QueryClientProvider client={qc}>
        <AdminSystemSettings />
      </QueryClientProvider>,
    );

    const nameInput = screen.getByLabelText("الاسم الرئيسي للمنصة") as HTMLInputElement;
    const subtitleInput = screen.getByLabelText("العنوان الفرعي أسفل الاسم") as HTMLInputElement;

    expect(nameInput.value).toBe(DEFAULT_PLATFORM_IDENTITY.name);
    expect(subtitleInput.value).toBe(DEFAULT_PLATFORM_IDENTITY.subtitle);

    fireEvent.change(nameInput, { target: { value: "منصة العدل القانونية" } });
    fireEvent.change(subtitleInput, { target: { value: "للاستشارات والخدمات القضائية" } });

    expect(nameInput.value).toBe("منصة العدل القانونية");
    expect(subtitleInput.value).toBe("للاستشارات والخدمات القضائية");
    expect(screen.getByRole("button", { name: /حفظ اسم المنصة/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /استعادة الاسم الافتراضي/i })).toBeInTheDocument();

    // التحقق من التخزين وتحديث عنوان المتصفح
    cachePlatformIdentity({
      name: "منصة العدل القانونية",
      subtitle: "للاستشارات والخدمات القضائية",
      updatedAt: "2026-11-17T00:00:00Z",
    });
    expect(getCachedPlatformIdentity().name).toBe("منصة العدل القانونية");
    syncHeadPlatformIdentity(getCachedPlatformIdentity());
    expect(document.title).toBe("منصة العدل القانونية — للاستشارات والخدمات القضائية");

    // التحقق من تنظيم الإعدادات في 3 تبويبات واضحة وإمكانية التنقل بينها
    expect(screen.getByRole("tab", { name: "الهوية والمظهر" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    fireEvent.click(screen.getByRole("tab", { name: "الأمان وسجل العمليات" }));
    expect(screen.getByText("سجل العمليات الإدارية")).toBeInTheDocument();

    window.localStorage.removeItem("almostashar:platform_identity_v1");
  });

  it("8. AdminCatalog يعيد تسلسل الأولويات دفعة واحدة (1..N) عند التحريك بالأسهم ويفرز ثانوياً بالاسم عند تساوي الأولوية", async () => {
    const { AdminCatalog } = await import("@/components/admin/admin-catalog");
    mockAdminCardsUpsert.mockClear();
    mockAdminCardsData = [
      // ترتيب معكوس مع أولوية مكررة (1) للتحقق من الفرز الثانوي بالاسم وإزالة التكرار عند التحريك
      { id: "end_service_calc", priority: 1, title: "حاسبة مستحقات العامل", visible: true },
      { id: "inheritance_calc", priority: 1, title: "حاسبة المواريث الشرعية", visible: true },
      { id: "alimony_calc", priority: 3, title: "حاسبة نفقة الأقارب والأولاد", visible: true },
      { id: "diya_calc", priority: 4, title: "حاسبة الدية والأروش", visible: true },
      { id: "zakat_calc", priority: 5, title: "حاسبة زكاة عروض التجارة", visible: true },
      { id: "fees_calc", priority: 6, title: "حاسبة الرسوم القضائية", visible: true },
      { id: "deadlines_calc", priority: 7, title: "حاسبة مواعيد الطعن", visible: true },
    ];

    try {
      const qc = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      });

      render(
        <QueryClientProvider client={qc}>
          <AdminCatalog initialSubTab="calculators" />
        </QueryClientProvider>,
      );

      // الانتظار حتى تُحمّل بيانات DB وتُفرز ثانوياً بالاسم: "حاسبة المواريث الشرعية" قبل "حاسبة مستحقات العامل"
      await waitFor(() => {
        const articles = screen.getAllByRole("article");
        expect(articles).toHaveLength(7);
        expect(articles[0]).toHaveTextContent("حاسبة المواريث الشرعية");
        expect(articles[1]).toHaveTextContent("حاسبة مستحقات العامل");
      });

      // الضغط على "تحريك للأسفل" لأول بطاقة لتبديل موقعها وإعادة ترقيم القائمة 1..7 دفعة واحدة
      const downButtons = screen.getAllByRole("button", { name: "تحريك للأسفل" });
      fireEvent.click(downButtons[0]!);

      await waitFor(() => {
        expect(mockAdminCardsUpsert).toHaveBeenCalledTimes(1);
      });

      const batchPayload = mockAdminCardsUpsert.mock.calls[0]![0] as Array<{
        id: string;
        priority: number;
      }>;
      expect(batchPayload).toHaveLength(7);
      expect(batchPayload.map((c) => c.priority)).toEqual([1, 2, 3, 4, 5, 6, 7]);
      expect(batchPayload[0]?.id).toBe("end_service_calc");
      expect(batchPayload[1]?.id).toBe("inheritance_calc");
      expect(batchPayload[5]?.id).toBe("fees_calc");
      expect(batchPayload[6]?.id).toBe("deadlines_calc");
    } finally {
      mockAdminCardsData = [];
    }
  });
});

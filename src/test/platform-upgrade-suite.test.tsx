import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import fs from "node:fs";
import path from "node:path";

import { DEFAULT_PLATFORM_IDENTITY, normalizePlatformIdentity } from "@/lib/brand-logo";
import { MainHeader } from "@/components/main-header";
import { computeAlimony } from "@/lib/alimony-engine";
import {
  computeCashTradeZakat,
  computeCropsZakat,
  computeGoldSilverZakat,
  computeLivestockZakat,
  CROPS_NISAB_KG,
  GOLD_NISAB_GRAMS,
  SILVER_NISAB_GRAMS,
} from "@/lib/zakat-engine";
import { AlimonyCalc } from "@/components/alimony-calc";
import { ZakatCalc } from "@/components/zakat-calc";
import {
  BOTTOM_PINNED_HOME_CARD_IDS,
  PROFESSIONAL_HOME_CARD_ORDER,
  STATIC_CARDS,
} from "@/lib/static-catalog";
import { PlatformRatingCard } from "@/components/platform-rating-card";
import { DeedAuditView } from "@/components/deed-audit-card";
import { LawsuitsBuilderView } from "@/components/lawsuits-builder-view";

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    ...rest
  }: {
    children: React.ReactNode;
    to: string;
    [k: string]: unknown;
  }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
  useNavigate: () => vi.fn(),
  useRouterState: ({ select }: { select: (s: { location: { pathname: string } }) => unknown }) =>
    select({ location: { pathname: "/" } }),
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: null, ready: true }),
}));

vi.mock("@/hooks/useUserProfileInfo", () => ({
  useUserProfileInfo: () => ({ fullName: "", phone: "" }),
}));

vi.mock("@/integrations/supabase/client", () => {
  const chain = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockResolvedValue({ data: [], error: null }),
    maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    insert: vi.fn().mockResolvedValue({ data: null, error: null }),
  };
  return {
    supabase: {
      from: vi.fn(() => chain),
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }),
        signInWithPassword: vi.fn().mockResolvedValue({ data: { user: null }, error: null }),
        signUp: vi.fn().mockResolvedValue({ data: { user: null, session: null }, error: null }),
      },
      storage: {
        from: vi.fn(() => ({
          upload: vi.fn().mockResolvedValue({ error: null }),
          createSignedUrl: vi.fn().mockResolvedValue({ data: { signedUrl: "" } }),
        })),
      },
    },
  };
});

function wrap(ui: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe("حزمة تطوير منصة المستشار القانوني اليمني", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  describe("1. الهوية البصرية وتكبير الشعار في الترويسة", () => {
    it("يفصل الاسم الرئيسي عن الفرعي ويضع كلمة وشركائه ضمن الاسم الفرعي فقط", () => {
      expect(DEFAULT_PLATFORM_IDENTITY.name).toBe("منصة المستشار القانوني اليمني");
      expect(DEFAULT_PLATFORM_IDENTITY.subtitle).toBe("لمكتب المحامي عصام عبدالله مرفق وشركائه");
      expect(DEFAULT_PLATFORM_IDENTITY.name).not.toContain("وشركائه");

      // ترقية الصيغة القديمة غير المعدّلة تلقائياً
      const upgraded = normalizePlatformIdentity({
        name: "منصة المستشار القانوني اليمني وشركائه",
        subtitle: "لمكتب المحامي عصام عبدالله مرفق",
      });
      expect(upgraded.name).toBe("منصة المستشار القانوني اليمني");
      expect(upgraded.subtitle).toBe("لمكتب المحامي عصام عبدالله مرفق وشركائه");
    });

    it("يعرض الشعار بحجم مكبّر ومتناسق مع النصين في MainHeader", () => {
      wrap(<MainHeader />);
      expect(screen.getByText("منصة المستشار القانوني اليمني")).toBeInTheDocument();
      expect(screen.getByText("لمكتب المحامي عصام عبدالله مرفق وشركائه")).toBeInTheDocument();

      const logoBox = screen.getByTestId("header-brand-emblem-box");
      expect(logoBox.className).toContain("h-14");
      expect(logoBox.className).toContain("w-14");
    });
  });

  describe("2. محركا حاسبة النفقة وحاسبة الزكاة الشاملة", () => {
    it("يحسب النفقة التقديرية وفق قانون الأحوال الشخصية اليمني ويطبق سقف التوازن القضائي", () => {
      const res = computeAlimony({
        monthlyIncome: 300000,
        monthlyObligations: 50000,
        financialStatus: "moderate",
        includeWife: true,
        includeHousing: true,
        includeClothing: true,
        childrenCount: 2,
        schoolChildrenCount: 1,
        relativesCount: 0,
      });

      expect(res.netDisposableIncome).toBe(250000);
      expect(res.totalBeneficiaries).toBe(3);
      expect(res.recommendedMonthly).toBeGreaterThan(0);
      expect(res.recommendedMonthly).toBeLessThanOrEqual(res.ceilingAmount);
      expect(res.annualRecommended).toBe(res.recommendedMonthly * 12);
      expect(res.items.length).toBeGreaterThanOrEqual(4);
    });
    it("يحسب زكاة المال وعروض التجارة بناءً على سعر جرام الذهب اليدوي ونصاب 85 جم", () => {
      expect(GOLD_NISAB_GRAMS).toBe(85);
      expect(SILVER_NISAB_GRAMS).toBe(595);

      const dueRes = computeCashTradeZakat({
        nisabBasis: "gold",
        gramPriceYer: 50000, // النصاب = 4,250,000 ريال
        cash: 2000000,
        tradeGoods: 4000000,
        receivables: 500000,
        debts: 500000,
        calendar: "hijri",
      });
      expect(dueRes.nisabYer).toBe(4250000);
      expect(dueRes.netZakatable).toBe(6000000);
      expect(dueRes.isDue).toBe(true);
      expect(dueRes.zakatDueYer).toBe(150000);

      const belowNisab = computeCashTradeZakat({
        nisabBasis: "gold",
        gramPriceYer: 50000,
        cash: 1000000,
        tradeGoods: 0,
        receivables: 0,
        debts: 0,
        calendar: "hijri",
      });
      expect(belowNisab.isDue).toBe(false);
      expect(belowNisab.zakatDueYer).toBe(0);
    });

    it("يحسب زكاة الذهب والفضة والزروع والأنعام بدقة شرعية", () => {
      // ذهب عيار 21 وزنه 120 جم => 105 جم صافي عيار 24 (أعلى من 85 جم)
      const goldRes = computeGoldSilverZakat({
        gold24Grams: 0,
        gold21Grams: 120,
        gold18Grams: 0,
        gold24GramPriceYer: 60000,
        silverGrams: 0,
        silverGramPriceYer: 0,
        calendar: "hijri",
      });
      expect(goldRes.pureGoldGrams).toBe(105);
      expect(goldRes.goldIsDue).toBe(true);
      expect(goldRes.goldZakatYer).toBe(157500);

      // زكاة الزروع (1000 كجم سقي طبيعي 10%)
      expect(CROPS_NISAB_KG).toBe(653);
      const cropsRes = computeCropsZakat({
        weightKg: 1000,
        irrigation: "natural",
        pricePerKgYer: 800,
      });
      expect(cropsRes.isDue).toBe(true);
      expect(cropsRes.zakatDueKg).toBe(100);
      expect(cropsRes.zakatDueYer).toBe(80000);

      // زكاة الأنعام (غنم 45 => شاة واحدة، إبل 25 => بنت مخاض، بقر 40 => مسنة)
      expect(
        computeLivestockZakat({ species: "sheep", count: 45, freeGrazing: true }).dueDescription,
      ).toContain("شاة واحدة");
      expect(
        computeLivestockZakat({ species: "camels", count: 25, freeGrazing: true }).dueDescription,
      ).toContain("بنت مخاض");
      expect(
        computeLivestockZakat({ species: "cattle", count: 40, freeGrazing: true }).dueDescription,
      ).toContain("مُسنّة");
      expect(
        computeLivestockZakat({ species: "sheep", count: 100, freeGrazing: false }).isDue,
      ).toBe(false);
    });

    it("يُلزم المستخدم بإدخال سعر جرام الذهب يدوياً في واجهة ZakatCalc قبل الاحتساب", () => {
      wrap(<ZakatCalc />);
      fireEvent.click(screen.getByRole("button", { name: "احسب الزكاة الشرعية" }));
      expect(screen.getByRole("alert")).toHaveTextContent(/سعر جرام الذهب/);
    });
  });

  describe("3. الترتيب المهني لبطاقات الخدمات وترحيل SQL 0016", () => {
    it("يرتّب الخدمات العقارية والعقود والتقاضي في المقدمة ويضع التواصل والشكاوى في النهاية", () => {
      const homeCards = STATIC_CARDS.filter((c) => c.section_id === "legal_services").sort(
        (a, b) => (a.priority ?? 99) - (b.priority ?? 99),
      );
      expect(homeCards[0]?.id).toBe("virtual_court");
      expect(homeCards[1]?.id).toBe("document_review");
      expect(homeCards[2]?.id).toBe("contract_templates");
      expect(homeCards[homeCards.length - 2]?.id).toBe("contact_lawyer");
      expect(homeCards[homeCards.length - 1]?.id).toBe("feedback");

      expect(BOTTOM_PINNED_HOME_CARD_IDS.has("contact_lawyer")).toBe(true);
      expect(BOTTOM_PINNED_HOME_CARD_IDS.has("feedback")).toBe(true);
      expect(PROFESSIONAL_HOME_CARD_ORDER.virtual_court).toBe(1);
      expect(PROFESSIONAL_HOME_CARD_ORDER.document_review).toBe(2);
      expect(PROFESSIONAL_HOME_CARD_ORDER.feedback).toBe(15);
    });
  });

  describe("4. فصل صندوق التقييمات عن الشكاوى وعرض الآراء المعتمدة بشكل مستقل", () => {
    it("يزيل شريط الشكاوى والمقترحات من صندوق التقييم ويفصل قسم الآراء المعتمدة تحته", () => {
      wrap(<PlatformRatingCard />);
      expect(screen.queryByRole("link", { name: /الشكاوى والمقترحات/ })).not.toBeInTheDocument();
      expect(screen.getByRole("region", { name: "تقييم المنصة والتطبيق" })).toBeInTheDocument();
      expect(
        screen.queryByRole("region", { name: "آراء وتقييمات العملاء المعتمدة" }),
      ).not.toBeInTheDocument();
    });
  });

  describe("5. معاينة الزوار وبوابة الدخول الذكية لفحص البصائر وصياغة الدعاوى", () => {
    it("يفتح واجهة فحص البصائر وخطواتها للزوار ويعرض نافذة الدخول الذكية فقط عند بدء الفحص الفعلي", () => {
      wrap(<DeedAuditView />);
      expect(screen.getByText("خطوات وشروط فحص البصيرة أو العقد")).toBeInTheDocument();
      const fileInput = screen.getByLabelText("ملف أو صورة البصيرة أو العقد") as HTMLInputElement;
      const sampleFile = new File(["deed-content"], "deed.pdf", { type: "application/pdf" });
      fireEvent.change(fileInput, { target: { files: [sampleFile] } });

      fireEvent.click(screen.getByRole("button", { name: /بدء الفحص الفعلي وإرسال الطلب/ }));
      expect(screen.getByRole("dialog")).toBeInTheDocument();
      expect(screen.getByText("تسجيل الدخول لبدء الفحص الفعلي")).toBeInTheDocument();
    });

    it("يسمح بإدخال طلب الصياغة للزائر ويطلب الدخول عند الحفظ", () => {
      wrap(<LawsuitsBuilderView />);
      fireEvent.change(screen.getByLabelText(/المحكمة/), {
        target: { value: "محكمة غرب الأمانة" },
      });
      fireEvent.change(screen.getByLabelText(/اسم المدعي/), { target: { value: "أحمد علي" } });
      fireEvent.change(screen.getByLabelText(/موطن المدعي/), { target: { value: "صنعاء - حدة" } });
      fireEvent.change(screen.getByLabelText(/اسم المدعى عليه/), {
        target: { value: "سالم محمد" },
      });
      fireEvent.change(screen.getByLabelText(/موطن المدعى عليه/), {
        target: { value: "صنعاء - التحرير" },
      });
      fireEvent.change(screen.getByLabelText(/تفاصيل الموضوع/), {
        target: { value: "المطالبة بتسليم عقار بموجب عقد بيع صحيح وموثق." },
      });

      fireEvent.click(screen.getByRole("button", { name: /إرسال الطلب للمستشار/ }));
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });
  });
});

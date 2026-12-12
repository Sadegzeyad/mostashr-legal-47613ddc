import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { EmployeeBenefitsCalc } from "@/components/employee-benefits-calc";
import { InheritanceCalc } from "@/components/inheritance-calc";
import { DiyaCalc } from "@/components/diya-calc";
import { CalcView } from "@/components/calc-view";
import { CourtsInteractiveMap } from "@/components/courts-map";
import { AdminAiRagManager } from "@/components/admin/admin-ai-rag";
import type { Config } from "@/lib/calc-engines";

const mockInsert = vi.fn();
const mockGetUser = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getUser: () => mockGetUser(),
    },
    from: vi.fn((table: string) => {
      if (table === "calculator_results") {
        return {
          insert: (...args: unknown[]) => mockInsert(...args),
        };
      }
      return {
        select: vi.fn(() => ({
          in: vi.fn().mockResolvedValue({ data: [], error: null }),
          order: vi.fn().mockResolvedValue({ data: [], error: null }),
          eq: vi.fn().mockResolvedValue({ data: [], error: null }),
        })),
        upsert: vi.fn().mockResolvedValue({ error: null }),
        insert: vi.fn().mockResolvedValue({ error: null }),
        update: vi.fn(() => ({ eq: vi.fn().mockResolvedValue({ error: null }) })),
        delete: vi.fn(() => ({ eq: vi.fn().mockResolvedValue({ error: null }) })),
      };
    }),
  },
}));

describe("تجربة المستخدم الموحدة: التغذية الراجعة المباشرة والحاسبات ودليل المحاكم", () => {
  let scrollSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();
    scrollSpy = vi.fn();
    Element.prototype.scrollIntoView =
      scrollSpy as unknown as typeof Element.prototype.scrollIntoView;
    mockGetUser.mockResolvedValue({ data: { user: { id: "u-1" } } });
    mockInsert.mockResolvedValue({ error: { message: "network timeout" } });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ providers: [], activeProvidersCount: 0 }),
      }),
    );
  });

  it("1. حاسبة مستحقات العامل تعرض أخطاء الحقول وتمرر لأول حقل خاطئ، وتظهر جدول التفاصيل دائماً عند النجاح", () => {
    render(<EmployeeBenefitsCalc />);

    // إرسال بدون تعبئة الحقول المطلوبة
    fireEvent.click(screen.getByRole("button", { name: "احسب المستحقات" }));

    expect(screen.getByText("أدخل تاريخ بدء العمل.")).toBeInTheDocument();
    expect(screen.getByText("أدخل تاريخ انتهاء العلاقة.")).toBeInTheDocument();
    expect(screen.getByText("أدخل الأجر الشهري الأخير برقم موجب صحيح.")).toBeInTheDocument();
    expect(screen.getByText("حقول مطلوبة")).toBeInTheDocument();
    expect(scrollSpy).toHaveBeenCalled();

    // تعبئة قيم صحيحة وإجراء الحساب
    fireEvent.change(screen.getByLabelText(/تاريخ بدء العمل/i), {
      target: { value: "2020-01-01" },
    });
    fireEvent.change(screen.getByLabelText(/تاريخ انتهاء العلاقة/i), {
      target: { value: "2024-01-01" },
    });
    fireEvent.change(screen.getByLabelText(/الأجر الشهري الأخير/i), {
      target: { value: "200000" },
    });

    fireEvent.click(screen.getByRole("button", { name: "احسب المستحقات" }));

    expect(screen.getByText("جدول تفاصيل حساب مستحقات العامل")).toBeInTheDocument();
    expect(screen.getByText("البند المستحق")).toBeInTheDocument();
  });

  it("2. حاسبة المواريث تعرض قيمة التركة بالأعلى بدون التجهيز والديون والوصية وتظهر الأجداد والأعمام مباشرة", () => {
    render(<InheritanceCalc />);

    // التحقق من وجود حقل قيمة التركة في الأعلى وإزالة التجهيز والديون والوصية
    const estateHeading = screen.getByText("١. قيمة التركة (اختياري)");
    const heirsHeading = screen.getByText("٢. تحديد الورثة الأحياء");
    expect(
      estateHeading.compareDocumentPosition(heirsHeading) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    expect(screen.getByLabelText("قيمة التركة (ريال)")).toBeInTheDocument();
    expect(screen.queryByText("التجهيز والدفن")).not.toBeInTheDocument();
    expect(screen.queryByText("الديون الثابتة")).not.toBeInTheDocument();
    expect(screen.queryByText("الوصية (بحدود الثلث)")).not.toBeInTheDocument();

    // التحقق من ظهور جميع الورثة (بما فيهم الأجداد والأعمام) دون زر إخفاء/إظهار
    expect(screen.getByText("الجد لأب")).toBeInTheDocument();
    expect(screen.getByText("الأعمام الأشقاء")).toBeInTheDocument();
    expect(screen.queryByText(/إضافة الأجداد/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "احسب الميراث" }));
    expect(
      screen.getByText("اختر وارثًا واحدًا على الأقل لإجراء القسمة الشرعية."),
    ).toBeInTheDocument();

    // إدخال قيمة التركة وإضافة ابن وبنت
    fireEvent.change(screen.getByLabelText("قيمة التركة (ريال)"), {
      target: { value: "3000000" },
    });
    fireEvent.click(screen.getByRole("button", { name: "زيادة الأبناء" }));
    fireEvent.click(screen.getByRole("button", { name: "زيادة البنات" }));
    fireEvent.click(screen.getByRole("button", { name: "احسب الميراث" }));

    expect(screen.getByText("جدول تفاصيل السهام والأنصبة الشرعية")).toBeInTheDocument();
    expect(screen.getByText("الوارث")).toBeInTheDocument();
    expect(screen.getByText("السند الشرعي")).toBeInTheDocument();

    // اختبار مربع التأكيد المضمن بدلاً من window.confirm
    fireEvent.click(screen.getByRole("button", { name: "إرسال للمحامي" }));
    expect(screen.getByText("تأكيد إرسال المسألة عبر واتساب")).toBeInTheDocument();
  });

  it("3. حاسبة الدية تعرض جدول خطوات وتفاصيل الحساب ظاهراً دائماً داخل بطاقة النتيجة", () => {
    render(<DiyaCalc />);
    fireEvent.click(screen.getByRole("button", { name: "احسب" }));

    expect(screen.getByText("جدول خطوات وتفاصيل الحساب")).toBeInTheDocument();
    expect(screen.getByText("المستحق التقديري النهائي")).toBeInTheDocument();
  });

  it("4. مكون CalcView يمرر للحقل الخاطئ، يعرض جدول التفاصيل دائماً، ويوفر زر إعادة المحاولة عند فشل الحفظ", async () => {
    const cfg: Config = {
      engine: "range",
      kind: "estimate",
      currency: "ريال",
      fields: [
        { key: "income", label: "الدخل الشهري", type: "number" },
        { key: "count", label: "عدد المعالين", type: "number" },
      ],
      params: [
        { key: "min_pct", label: "الحد الأدنى", value: 15 },
        { key: "max_pct", label: "الحد الأعلى", value: 25 },
      ],
      assumptions: ["تقدير إرشادي لنسبة النفقة من صافي الدخل."],
      refs: [],
      tests: [],
    };

    render(<CalcView title="حاسبة النفقة" cfg={cfg} available={true} calcId="nafaqa" />);

    // فحص الإرسال الناقص
    fireEvent.click(screen.getByRole("button", { name: "احسب" }));
    expect(screen.getByText("يرجى مراجعة المدخلات")).toBeInTheDocument();
    expect(scrollSpy).toHaveBeenCalled();

    // تعبئة الحقول والحساب
    fireEvent.change(screen.getByLabelText(/الدخل الشهري/i), { target: { value: "200000" } });
    fireEvent.change(screen.getByLabelText(/عدد المعالين/i), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "احسب" }));

    expect(screen.getByText("جدول خطوات وتفاصيل الحساب")).toBeInTheDocument();

    // محاولة الحفظ مع فشل الشبكة والتحقق من بقاء المدخلات وظهور زر إعادة المحاولة
    fireEvent.click(screen.getByRole("button", { name: "حفظ في حسابي" }));
    expect(screen.getByText("حفظ الحسبة في حسابك")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "تأكيد الحفظ" }));

    await waitFor(() => {
      expect(screen.getByText("تعذّر الحفظ")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "إعادة المحاولة" })).toBeInTheDocument();
    });
    expect(screen.getByLabelText(/الدخل الشهري/i)).toHaveValue("200000");
  });

  it("5. دليل المحاكم والنيابات يظهر خريطة المديريات وقائمة الجهات بدون نقاط أو تعقيدات", () => {
    const { container } = render(<CourtsInteractiveMap />);

    expect(container.querySelector("#outerLayer")).toBeInTheDocument();
    expect(container.querySelector("#innerLayer")).toBeInTheDocument();
    expect(container.querySelector("#pinsLayer")).not.toBeInTheDocument();
    expect(screen.getByLabelText("بحث في دليل المحاكم والنيابات")).toBeInTheDocument();
    expect(screen.getByText("جميع المحاكم والنيابات العامة")).toBeInTheDocument();
  });

  it("6. محرك المعرفة RAG في لوحة التحكم يتحقق من الحقول ويظهر تنبيهات مضمنة بجوار زر الحفظ", () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <AdminAiRagManager />
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByRole("tab", { name: /قاعدة المعرفة ومحرك RAG/i }));
    fireEvent.click(screen.getByRole("button", { name: /حفظ وفهرسة في محرك RAG/i }));

    expect(screen.getByText("عنوان المرجع أو القانون مطلوب.")).toBeInTheDocument();
    expect(screen.getByText("النص القانوني القابل للفهرسة مطلوب.")).toBeInTheDocument();
    expect(screen.getByText("بيانات ناقصة")).toBeInTheDocument();
    expect(scrollSpy).toHaveBeenCalled();
  });

  it("7. الملاحظة التقديرية والإرشادية تظهر في الأسفل تحت السند القانوني في جميع الحاسبات", () => {
    const assertDisclaimerAfterRef = (refHeadingText: string) => {
      const refHeading = screen.getByText(refHeadingText);
      const disclaimer = screen.getByText(/هذه النتيجة تقديرية وإرشادية، وقد لا تطابق نتيجة حالتك/);
      expect(
        refHeading.compareDocumentPosition(disclaimer) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    };

    const { unmount: u1 } = render(<DiyaCalc />);
    assertDisclaimerAfterRef("السند القانوني والمرجعية");
    u1();

    const { unmount: u2 } = render(<EmployeeBenefitsCalc />);
    assertDisclaimerAfterRef("السند القانوني والمرجعية");
    u2();

    const { unmount: u3 } = render(<InheritanceCalc />);
    assertDisclaimerAfterRef("الافتراضات والحدود والسند الشرعي");
    u3();

    const cfg: Config = {
      engine: "range",
      kind: "estimate",
      currency: "ريال",
      fields: [{ key: "income", label: "الدخل", type: "number" }],
      params: [
        { key: "min_pct", label: "الحد الأدنى", value: 15 },
        { key: "max_pct", label: "الحد الأعلى", value: 25 },
      ],
      assumptions: ["افتراض إرشادي."],
      refs: [],
      tests: [],
    };
    render(<CalcView title="حاسبة تجريبية" cfg={cfg} available={true} />);
    assertDisclaimerAfterRef("السند القانوني");
  });
});

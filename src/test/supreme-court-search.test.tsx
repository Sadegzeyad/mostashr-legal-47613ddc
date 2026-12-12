import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SupremeCourtSearch } from "@/components/SupremeCourtSearch";
import { SupremeCourtView } from "@/components/service-interactive-views";
import { MOCK_SUPREME_CASES } from "@/lib/supreme-court-data";

describe("بوابة المحكمة العليا المبسطة (SupremeCourtView & SupremeCourtSearch)", () => {
  it("تحافظ بيانات المراجع التجريبية على سلامة السجل عند الحاجة", () => {
    expect(MOCK_SUPREME_CASES.length).toBeGreaterThanOrEqual(4);
  });

  it("تعرض شرح الخدمة المطلوب فقط وتُظهر صفحة المحكمة العليا المدمجة مباشرة بدون تعقيد", () => {
    render(<SupremeCourtView />);

    // شرح الخدمة المطلوب
    expect(
      screen.getByText(
        "هذه الخدمة خاصة بالمحكمة العليا، كما في الجدول أدناه تقوم بإدخال اسمك ورقم القضية للاستعلام عن الطعون.",
      ),
    ).toBeInTheDocument();

    // إطار الصفحة الرسمية للمحكمة العليا
    const iframe = screen.getByTitle("صفحة الاستعلام في المحكمة العليا");
    expect(iframe).toBeInTheDocument();
    expect(iframe).toHaveAttribute("src", "https://ysc.org.ye/Search.aspx");

    // رابط الفتح في نافذة جديدة كخيار احتياطي بسيط
    const fallbackLink = screen.getByRole("link", {
      name: /فتح صفحة المحكمة العليا في نافذة جديدة/i,
    });
    expect(fallbackLink).toBeInTheDocument();
    expect(fallbackLink).toHaveAttribute("href", "https://ysc.org.ye/Search.aspx");
    expect(fallbackLink).toHaveAttribute("target", "_blank");

    // التأكد من إزالة التبويبات وأدوات التكبير والبحث التجريبي وبطاقات المبادئ
    expect(screen.queryByText("البحث الرسمي (مباشر)")).not.toBeInTheDocument();
    expect(screen.queryByText("البحث السريع (داخلي)")).not.toBeInTheDocument();
    expect(screen.queryByText("ملاءمة الشاشة")).not.toBeInTheDocument();
    expect(screen.queryByText("ميعاد الطعن المدني:")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /تكبير الصفحة/i })).not.toBeInTheDocument();
  });

  it("يعرض SupremeCourtSearch الإطار المدمج والرابط الخارجي مباشرة", () => {
    render(<SupremeCourtSearch />);

    const iframe = screen.getByTitle("صفحة الاستعلام في المحكمة العليا");
    expect(iframe).toHaveAttribute("src", "https://ysc.org.ye/Search.aspx");
    expect(
      screen.getByRole("link", { name: /فتح صفحة المحكمة العليا في نافذة جديدة/i }),
    ).toBeInTheDocument();
  });
});

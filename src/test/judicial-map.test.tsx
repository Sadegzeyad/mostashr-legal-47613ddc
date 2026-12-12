import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  CourtsInteractiveMap,
  SANA_COURTS_DATA,
  SANA_ALL_JUDICIAL_ENTITIES,
} from "@/components/courts-map";

describe("دليل المحاكم والنيابات — خريطة المديريات المبسطة", () => {
  it("تتضمن بيانات ٣٧ محكمة قضائية بالإضافة إلى النيابات العامة", () => {
    expect(SANA_COURTS_DATA.length).toBe(37);
    expect(SANA_ALL_JUDICIAL_ENTITIES.length).toBeGreaterThan(37);

    const supreme = SANA_COURTS_DATA.filter((c) => c.type === "supreme");
    const appeal = SANA_COURTS_DATA.filter((c) => c.type === "appeal");
    const specialized = SANA_COURTS_DATA.filter((c) => c.type === "specialized");
    const primary = SANA_COURTS_DATA.filter((c) => c.type === "primary");
    const prosecutions = SANA_ALL_JUDICIAL_ENTITIES.filter(
      (c) => c.type === "prosecution" || !!c.isProsecution,
    );

    expect(supreme.length).toBe(1);
    expect(appeal.length).toBe(2);
    expect(specialized.length).toBe(10);
    expect(primary.length).toBe(24);
    expect(prosecutions.length).toBeGreaterThanOrEqual(7);
    expect(primary[0]?.pairedProsecution).toBeDefined();
  });

  it("تعرض خريطة المديريات فقط بدون نقاط أو محدد اختصاص أو أشرطة تعقيد", () => {
    const { container } = render(<CourtsInteractiveMap />);

    expect(screen.getByText("دليل المحاكم والنيابات العامة")).toBeInTheDocument();

    // طبقات المديريات موجودة
    expect(container.querySelector("#outerLayer")).toBeInTheDocument();
    expect(container.querySelector("#innerLayer")).toBeInTheDocument();

    // إزالة طبقة النقاط ومحدد الاختصاص وأزرار التكبير والجدول والفلاتر الخمسة
    expect(container.querySelector("#pinsLayer")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("نوع النزاع القضائي")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("المديرية أو النطاق الجغرافي")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "تكبير الخريطة" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /استئناف وعليا/i })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /الجدول المنظم للمحاكم والنيابات/i }),
    ).not.toBeInTheDocument();
  }, 15000);

  it("تصفّي المحاكم بالنقر على مديرية في الخريطة وتقلص ارتفاع الخريطة وتنتقل بالتمرير السلس للمعلومات", () => {
    render(<CourtsInteractiveMap />);

    const mapFrame = screen.getByTestId("courts-map-frame");
    const resultsSection = screen.getByTestId("courts-results-section");
    const scrollSpy = { calledWith: null as ScrollIntoViewOptions | null };
    resultsSection.scrollIntoView = (opts?: boolean | ScrollIntoViewOptions) => {
      scrollSpy.calledWith = typeof opts === "object" ? opts : null;
    };

    expect(mapFrame).toHaveAttribute("data-map-compact", "false");

    const nahmTexts = screen.getAllByText("نهم");
    const nahmSvgText = nahmTexts.find((el) => el.tagName.toLowerCase() === "text") || nahmTexts[0];
    expect(nahmSvgText).toBeInTheDocument();

    const nahmGroup = nahmSvgText?.closest("g");
    expect(nahmGroup).toBeTruthy();
    if (nahmGroup) {
      fireEvent.click(nahmGroup);
    }

    expect(mapFrame).toHaveAttribute("data-map-compact", "true");
    expect(scrollSpy.calledWith).toEqual({ behavior: "smooth", block: "start" });
    expect(screen.getByText("محكمة نهم الابتدائية")).toBeInTheDocument();
    expect(screen.queryByText("محكمة مديرية التحرير الابتدائية")).not.toBeInTheDocument();

    // إلغاء التحديد يعيد القائمة الكاملة والحجم الطبيعي للخريطة
    fireEvent.click(screen.getByRole("button", { name: "إلغاء التحديد" }));
    expect(mapFrame).toHaveAttribute("data-map-compact", "false");
    expect(screen.getByText("محكمة مديرية التحرير الابتدائية")).toBeInTheDocument();
  });

  it("تتيح البحث النصي وتوسيع بطاقة المحكمة لإظهار الاختصاص والموقع", () => {
    render(<CourtsInteractiveMap />);

    const searchInput = screen.getByLabelText("بحث في دليل المحاكم والنيابات");
    fireEvent.change(searchInput, { target: { value: "التجارية" } });

    const commercialCard = screen.getByText("المحكمة التجارية الابتدائية بأمانة العاصمة");
    expect(commercialCard).toBeInTheDocument();
    expect(screen.queryByText("محكمة أرحب الابتدائية")).not.toBeInTheDocument();

    fireEvent.click(commercialCard);
    expect(screen.getByText(/الاختصاص المكاني:/i)).toBeInTheDocument();
    expect(screen.getByText(/المنازعات التجارية، الأوراق التجارية/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /فتح في خرائط Google/i })).toBeInTheDocument();
  });
});

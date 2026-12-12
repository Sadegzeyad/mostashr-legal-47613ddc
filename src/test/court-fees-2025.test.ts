import { createElement } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { computeCourtFees2025 } from "@/lib/court-fees-2025";
import { CourtFeesCalc } from "@/components/court-fees-calc";

afterEach(() => {
  cleanup();
});

describe("الرسوم القضائية — القرار 41 لسنة 2025", () => {
  it("5,000,000 = 150,000", () => expect(computeCourtFees2025(5_000_000).total).toBe(150_000));
  it("50,000,000 = 1,100,000", () =>
    expect(computeCourtFees2025(50_000_000).total).toBe(1_100_000));
  it("150,000,000 = 2,850,000", () =>
    expect(computeCourtFees2025(150_000_000).total).toBe(2_850_000));
  it("300,000 = 20,000 (الحد الأدنى)", () => {
    const r = computeCourtFees2025(300_000);
    expect(r.total).toBe(20_000);
    expect(r.minimumApplied).toBe(true);
  });
  it("تقسيم 80% عند القيد و20% عند الحكم", () => {
    const r = computeCourtFees2025(5_000_000);
    expect(r.atFiling).toBe(120_000);
    expect(r.atJudgment).toBe(30_000);
  });
});

describe("واجهة حاسبة الرسوم القضائية المبسطة", () => {
  it("تعرض حقلاً واحداً دون أساس التقدير ولا تظهر النتيجة إلا بعد النقر على زر الاحتساب", () => {
    render(createElement(CourtFeesCalc));

    expect(screen.queryByText(/أساس التقدير/)).not.toBeInTheDocument();
    expect(screen.queryByText(/صندوق دعم القضاء/)).not.toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();

    const input = screen.getByLabelText("قيمة الدعوى (بالريال اليمني)") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "5000000" } });

    expect(input.value).toBe("5,000,000");
    expect(screen.queryByText("إجمالي الرسم القضائي المستحق")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "احتساب الرسم القضائي" }));

    expect(screen.getByText("إجمالي الرسم القضائي المستحق")).toBeInTheDocument();
    expect(screen.getByText("سداد 80% عند قيد الدعوى")).toBeInTheDocument();
    expect(screen.getByText("سداد 20% المتبقية عند صدور الحكم")).toBeInTheDocument();
    expect(
      screen.getByText(/تنبيه قانوني:.*قرار رئيس مجلس القضاء الأعلى رقم \(41\) لسنة 2025م/),
    ).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByText(/صندوق دعم القضاء/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "إعادة ضبط" }));
    expect(input.value).toBe("");
    expect(screen.queryByText("إجمالي الرسم القضائي المستحق")).not.toBeInTheDocument();
  });

  it("تحتسب النتيجة عند الضغط على Enter داخل الحقل وتظهر الحد الأدنى للمبالغ الصغيرة", () => {
    render(createElement(CourtFeesCalc));

    const input = screen.getByLabelText("قيمة الدعوى (بالريال اليمني)");
    fireEvent.change(input, { target: { value: "300000" } });
    fireEvent.submit(input.closest("form")!);

    expect(screen.getByText("إجمالي الرسم القضائي المستحق")).toBeInTheDocument();
    expect(screen.getByText(/الحد الأدنى الإلزامي/)).toBeInTheDocument();
  });
});

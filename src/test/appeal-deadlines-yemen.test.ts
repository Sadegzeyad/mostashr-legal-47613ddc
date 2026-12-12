import { createElement } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { computeYemeniAppealDeadline } from "@/lib/appeal-deadlines-yemen";
import { AppealDeadlinesCalc } from "@/components/appeal-deadlines-calc";

afterEach(() => {
  cleanup();
});

describe("حاسبة مواعيد الطعن وفق القانون اليمني", () => {
  it("تحسب الاستئناف المدني 60 يوماً دون احتساب يوم البدء", () => {
    // 2026-01-01 + 60 يوم = 2026-03-02 (الاثنين — يوم عمل)
    const r = computeYemeniAppealDeadline("2026-01-01", "civil_appeal", "2026-01-10");
    expect(r).not.toBeNull();
    expect(r?.effectiveStartIso).toBe("2026-01-02");
    expect(r?.rawEndDateIso).toBe("2026-03-02");
    expect(r?.finalDeadlineIso).toBe("2026-03-02");
    expect(r?.extendedForWeekend).toBe(false);
    expect(r?.status).toBe("active");
  });

  it("تمدّد الميعاد تلقائياً إلى الأحد عند مصادفة يوم الجمعة", () => {
    // 2026-01-01 + 15 يوم = 2026-01-16 (الجمعة) -> يمتد إلى 2026-01-18 (الأحد)
    const r = computeYemeniAppealDeadline("2026-01-01", "criminal_appeal", "2026-01-10");
    expect(r?.rawEndDateIso).toBe("2026-01-16");
    expect(r?.finalDeadlineIso).toBe("2026-01-18");
    expect(r?.extendedForWeekend).toBe(true);
    expect(r?.originalWeekendDayName).toBe("الجمعة");
  });

  it("تمدّد الميعاد تلقائياً إلى الأحد عند مصادفة يوم السبت", () => {
    // 2026-01-02 + 15 يوم = 2026-01-17 (السبت) -> يمتد إلى 2026-01-18 (الأحد)
    const r = computeYemeniAppealDeadline("2026-01-02", "urgent_appeal", "2026-01-18");
    expect(r?.rawEndDateIso).toBe("2026-01-17");
    expect(r?.finalDeadlineIso).toBe("2026-01-18");
    expect(r?.extendedForWeekend).toBe(true);
    expect(r?.originalWeekendDayName).toBe("السبت");
    expect(r?.status).toBe("last_day");
    expect(r?.remainingDays).toBe(0);
  });

  it("تحسب التماس إعادة النظر (30 يوماً) والنقض الجزائي (40 يوماً) وحالة الانتهاء", () => {
    const rec = computeYemeniAppealDeadline("2026-01-01", "reconsideration", "2026-02-10");
    // 2026-01-01 + 30 = 2026-01-31 (السبت) -> الأحد 2026-02-01
    expect(rec?.finalDeadlineIso).toBe("2026-02-01");
    expect(rec?.status).toBe("expired");
    expect(rec?.remainingDays).toBe(-9);

    const crimCass = computeYemeniAppealDeadline("2026-01-01", "criminal_cassation", "2026-01-05");
    // 2026-01-01 + 40 = 2026-02-10 (الثلاثاء)
    expect(crimCass?.finalDeadlineIso).toBe("2026-02-10");
    expect(crimCass?.extendedForWeekend).toBe(false);
  });

  it("واجهة الحاسبة المبسطة تعرض النتيجة بعد النقر فقط وتدعم إعادة الضبط", () => {
    render(createElement(AppealDeadlinesCalc));

    expect(screen.queryByText("آخر موعد لتقديم الطعن")).not.toBeInTheDocument();

    const dateInput = screen.getByLabelText(
      "تاريخ استلام نسخة الحكم أو الإعلان به",
    ) as HTMLInputElement;
    fireEvent.change(dateInput, { target: { value: "2026-01-01" } });

    expect(screen.queryByText("آخر موعد لتقديم الطعن")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "احتساب آخر موعد للطعن" }));

    expect(screen.getByText("آخر موعد لتقديم الطعن")).toBeInTheDocument();
    expect(screen.getByText("2026-03-02")).toBeInTheDocument();
    expect(
      screen.getByText(/قانون المرافعات والتنفيذ المدني رقم \(40\) لسنة 2002م/),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "إعادة ضبط" }));
    expect(dateInput.value).toBe("");
    expect(screen.queryByText("آخر موعد لتقديم الطعن")).not.toBeInTheDocument();
  });
});

import { describe, it, expect } from "vitest";
import { computeEB } from "@/lib/employee-benefits";
const base = {
  start: "2020-01-01",
  end: "2021-01-01",
  reason: "dismissal",
  wage: 30000,
  freq: "monthly" as const,
  insured: false,
  notified: true,
  leave: 0,
  otDay: 0,
  otNight: 0,
  deductions: 0,
};
describe("مستحقات العامل", () => {
  it("بدل الإشعار الشهري 30 يوماً", () => {
    const r = computeEB({ ...base, insured: true, notified: false });
    expect(r.ok && r.net).toBe(30000);
  });
  it("الإضافي النهاري 1.5 والليلي 2", () => {
    const r = computeEB({ ...base, insured: true, otDay: 8, otNight: 8 });
    expect(r.ok && r.net).toBe(1500 + 2000);
  });
  it("التعسفي سقف 6 أشهر", () => {
    const r = computeEB({ ...base, insured: true, reason: "arbitrary" });
    expect(r.ok && r.net).toBe(180000);
  });
  it("يرفض تاريخ انتهاء قبل البدء", () => {
    expect(computeEB({ ...base, end: "2019-01-01" }).ok).toBe(false);
  });
});

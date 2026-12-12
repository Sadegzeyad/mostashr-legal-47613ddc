import { describe, expect, it } from "vitest";
import { lawsuitFailure, lawsuitWhatsApp } from "@/lib/lawsuit-request";
describe("طلب الصياغة", () => {
  it("يضم رقم الملف ونوع الطلب والمحكمة والأطراف في متابعة واتساب", () => {
    const url = new URL(lawsuitWhatsApp("967770313875", { caseId: "LEG-2026-1234", docLabel: "استئناف", court: "محكمة صنعاء", plaintiff: "أحمد", defendant: "سالم" }));
    expect(url.hostname).toBe("wa.me");
    expect(url.searchParams.get("text")).toContain("LEG-2026-1234");
    expect(url.searchParams.get("text")).toContain("استئناف");
    expect(url.searchParams.get("text")).toContain("محكمة صنعاء");
    expect(url.searchParams.get("text")).toContain("أحمد");
    expect(url.searchParams.get("text")).toContain("سالم");
  });
  it("يميز رفض الصلاحية عن فشل ربط الخدمة", () => {
    expect(lawsuitFailure({ code: "42501" })).toContain("صلاحيات");
    expect(lawsuitFailure({ code: "23503" })).toContain("ربط الطلب");
  });
});
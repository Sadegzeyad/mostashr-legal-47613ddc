import { describe, it, expect } from "vitest";
import { normalizeAuthMethods, requiresSocialProfileCompletion, passwordStrength } from "@/lib/auth-methods";
describe("قواعد طرق الدخول واستكمال الحساب", () => {
  it("تعطيل الهاتف لا يعطل البريد", () => { expect(normalizeAuthMethods({ phone: false })).toEqual({ phone: false, email: true, google: true, apple: true }); });
  it("تعطيل البريد لا يعطل الهاتف", () => { expect(normalizeAuthMethods({ email: false }).email).toBe(false); expect(normalizeAuthMethods({ email: false }).phone).toBe(true); });
  it("تعطيل Google مستقل", () => { expect(normalizeAuthMethods({ google: false }).google).toBe(false); expect(normalizeAuthMethods({ google: false }).apple).toBe(true); });
  it("تعطيل Apple مستقل", () => { expect(normalizeAuthMethods({ apple: false }).apple).toBe(false); expect(normalizeAuthMethods({ apple: false }).google).toBe(true); });
  it("حساب Google دون جوال يتطلب الاستكمال", () => { expect(requiresSocialProfileCompletion("google", null)).toBe(true); });
  it("حساب Apple دون جوال يتطلب الاستكمال", () => { expect(requiresSocialProfileCompletion("apple", "")).toBe(true); });
  it("الجوال المحفوظ ينهي طلب الاستكمال", () => { expect(requiresSocialProfileCompletion("google", "770123456")).toBe(false); });
  it("حساب البريد لا يفتح استكمال الدخول الاجتماعي", () => { expect(requiresSocialProfileCompletion("email", null)).toBe(false); });
  it("مؤشر القوة يستجيب لإضافة التنوع والطول", () => { expect(passwordStrength("abc")).toBe(0); expect(passwordStrength("Strong123!")).toBe(4); });
});

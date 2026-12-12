import { describe, expect, it } from "vitest";
import { authIssue } from "@/lib/auth-errors";
describe("تصنيف أخطاء المصادقة", () => {
  it("يربط كلمة المرور المسربة بحقل كلمة المرور", () => { expect(authIssue({ code: "weak_password", reasons: ["pwned"] }).field).toBe("password"); });
  it("يربط البريد المسجل بحقل البريد", () => { expect(authIssue({ code: "user_already_exists" }).field).toBe("email"); });
  it("يربط الهاتف غير الصحيح بحقل الهاتف", () => { expect(authIssue({ code: "phone_number_invalid" }).field).toBe("phone"); });
  it("يبقي أخطاء الاتصال بمستوى النموذج", () => { expect(authIssue(new TypeError("Failed to fetch")).field).toBeUndefined(); });
  it("لا يكشف الحقل الخاطئ في بيانات الدخول", () => { expect(authIssue({ code: "invalid_credentials" }).field).toBeUndefined(); });
});
export type AuthErrorField = "email" | "password" | "phone" | "fullName";
export interface AuthIssue { field?: AuthErrorField; message: string; code: string }

export function authIssue(error: unknown): AuthIssue {
  const item = error && typeof error === "object" ? error as Record<string, unknown> : {};
  const code = typeof item["code"] === "string" ? item["code"] : "unknown";
  const message = typeof item["message"] === "string" ? item["message"].toLowerCase() : "";
  const reasons = Array.isArray(item["reasons"]) ? item["reasons"] : [];
  if (code === "weak_password" || reasons.includes("pwned") || message.includes("pwned")) {
    return { field: "password", code, message: reasons.includes("pwned") || /breach|pwned|leaked/.test(message) ? "كلمة المرور شائعة أو ظهرت في تسريب؛ اختر كلمة مرور قوية وفريدة." : "كلمة المرور ضعيفة؛ اختر كلمة أطول تضم حروفاً وأرقاماً ورموزاً." };
  }
  if (code === "user_already_exists" || code === "email_exists") return { field: "email", code, message: "البريد الإلكتروني مسجل مسبقاً؛ سجل الدخول أو استعد كلمة المرور." };
  if (code === "email_address_invalid" || code === "validation_failed" && message.includes("email")) return { field: "email", code, message: "صيغة البريد الإلكتروني غير صحيحة." };
  if (code === "phone_number_invalid" || code === "validation_failed" && message.includes("phone")) return { field: "phone", code, message: "صيغة رقم الجوال غير صحيحة." };
  if (code === "invalid_credentials") return { code, message: "البريد أو الهاتف وكلمة المرور غير متطابقين؛ تحقق منها أو استعد كلمة المرور." };
  if (code === "email_not_confirmed") return { field: "email", code, message: "أكد بريدك الإلكتروني من رسالة التسجيل قبل الدخول." };
  if (code === "over_request_rate_limit" || code === "over_email_send_rate_limit") return { code, message: "محاولات كثيرة؛ انتظر قليلاً ثم أعد المحاولة." };
  if (error instanceof TypeError || /network|fetch|connection/.test(message)) return { code, message: "تعذر الاتصال؛ تحقق من الإنترنت ثم أعد المحاولة." };
  return { code, message: `تعذر إتمام العملية${code !== "unknown" ? ` (رمز: ${code})` : ""}؛ أعد المحاولة لاحقاً.` };
}
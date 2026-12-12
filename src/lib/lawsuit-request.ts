export function lawsuitFailure(error: unknown): string {
  const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
  if (code === "42501") return "لا تسمح صلاحيات حسابك بحفظ الطلب؛ أعد تسجيل الدخول أو تواصل مع المكتب.";
  if (code === "23503") return "تعذر ربط الطلب بحسابك أو بالخدمة؛ يرجى التواصل مع المكتب لتصحيح الربط.";
  if (code === "23505") return "سبق حفظ هذا الطلب؛ يمكنك متابعته في خدماتي.";
  if (code === "PGRST301" || code === "PGRST303") return "انتهت جلسة الدخول؛ سجل الدخول مجدداً ثم أعد المحاولة.";
  if (error instanceof Error && error.message.startsWith("تعذر رفع")) return error.message;
  if (error instanceof TypeError) return "تعذر الاتصال؛ تحقق من الإنترنت ثم أعد المحاولة. مدخلاتك محفوظة.";
  return `تعذر حفظ الطلب${code ? ` (رمز: ${code})` : ""}؛ مدخلاتك محفوظة. أعد المحاولة أو تواصل مع المكتب.`;
}

export function lawsuitWhatsApp(phone: string, fields: { caseId: string; docLabel: string; court: string; plaintiff: string; defendant: string }) {
  const text = [`متابعة طلب الصياغة: ${fields.caseId}`, `نوع الطلب: ${fields.docLabel}`, `المحكمة: ${fields.court}`, `المدعي: ${fields.plaintiff}`, `المدعى عليه: ${fields.defendant}`].join("\n");
  return `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
}
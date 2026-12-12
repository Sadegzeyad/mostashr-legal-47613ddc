export const CONSULTATION_PRICE = 2000;
export const MAX_WORDS = 700;
export const MAX_ATTACHMENTS = 5;
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const CONSULTATION_WHATSAPP = "967770313875";
export const ALLOWED_CONSULTATION_FILE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
];

export function wordCount(text: string) {
  return text.trim().split(/\s+/u).filter(Boolean).length;
}

export function normalizePhone(phone: string) {
  return phone
    .replace(/[٠-٩]/g, (c) => String("٠١٢٣٤٥٦٧٨٩".indexOf(c)))
    .replace(/[۰-۹]/g, (c) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(c)))
    .trim();
}

export function validateConsultation(
  name: string,
  phone: string,
  question: string,
  fileCount: number,
) {
  if (name.trim().length < 2) return "أدخل الاسم الكامل.";
  if (!/^7\d{8}$/.test(normalizePhone(phone))) return "رقم الجوال ٩ أرقام ويبدأ بـ٧.";
  if (wordCount(question) < 10) return "اكتب تفاصيل سؤالك في ١٠ كلمات على الأقل.";
  if (wordCount(question) > MAX_WORDS) return "الحد الأعلى للسؤال ٧٠٠ كلمة.";
  if (fileCount > MAX_ATTACHMENTS) return "يمكن إرفاق ٥ ملفات كحد أقصى.";
  return null;
}

export function validateConsultationOrderForm(params: {
  notes: string;
  hasFile: boolean;
  fileSize?: number;
  fileType?: string;
}): string | null {
  const hasNotes = params.notes.trim().length >= 5;
  if (!hasNotes && !params.hasFile) {
    return "يرجى كتابة نص الاستشارة أو إرفاق ملف المستند المطلوب مراجعته.";
  }
  if (params.hasFile && params.fileSize && params.fileSize > MAX_FILE_BYTES) {
    return "حجم المستند يتجاوز الحد الأقصى المسموح به (5 ميجابايت).";
  }
  if (
    params.hasFile &&
    params.fileType &&
    !ALLOWED_CONSULTATION_FILE_TYPES.includes(params.fileType)
  ) {
    return "نوع الملف غير مدعوم؛ يرجى رفع صورة (JPG, PNG, WEBP) أو ملف PDF.";
  }
  return null;
}

export function generateConsultationWhatsAppUrl(params: {
  phone?: string;
  clientName?: string;
  topicLabel?: string;
  requestId?: string;
  paymentMethodLabel?: string;
  fileName?: string;
  hasReceipt?: boolean;
  notes?: string;
}): string {
  const lines = [
    "السلام عليكم، أرغب في إتمام طلب استشارة قانونية:",
    "",
    params.topicLabel ? `⚖️ مجال الاستشارة: ${params.topicLabel}` : "",
    params.requestId ? `🔖 رقم الطلب: #${params.requestId.slice(0, 12)}` : "",
    params.clientName?.trim() ? `👤 الاسم: ${params.clientName.trim()}` : "",
    params.phone ? `📱 الجوال: ${params.phone}` : "",
    params.notes?.trim() ? `📝 نص الاستشارة: ${params.notes.trim()}` : "",
    params.fileName ? `📄 المستند المرفق: ${params.fileName}` : "",
    params.paymentMethodLabel ? `💳 طريقة الدفع: ${params.paymentMethodLabel}` : "",
    params.hasReceipt ? "🧾 تم إرفاق صورة إشعار الحوالة" : "",
    "",
    "— أُرسل من منصة المستشار",
  ].filter(Boolean);

  return `https://wa.me/${CONSULTATION_WHATSAPP}?text=${encodeURIComponent(lines.join("\n"))}`;
}

export const CONSULTATION_STATUS: Record<string, string> = {
  new: "بانتظار المراجعة",
  in_review: "قيد المراجعة",
  answered: "تم الرد",
  closed: "مغلقة",
};

export const JAWALI_WALLET = "770313875";

export function isPhoneIdentifier(value: string) {
  return /^7\d{8}$/.test(normalizePhone(value));
}

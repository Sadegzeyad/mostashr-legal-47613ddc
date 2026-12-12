import { normalizePhone } from "@/lib/consultation-rules";

export const DEED_AUDIT_SERVICE_TITLE = "فحص البصائر والعقود القانونية الأخرى";
export const DEED_AUDIT_FEE = 5000; // 5,000 ريال يمني
export const DEED_AUDIT_WALLET = "770313875"; // محفظة جوالي الافتراضية
export const DEED_AUDIT_BENEFICIARY = "المحامي / عصام عبدالله مرفق";
export const DEED_AUDIT_SUPPORT_PHONE = "770313875";
export const DEED_AUDIT_WHATSAPP = "967770313875";
export const MAX_AUDIT_FILE_BYTES = 5 * 1024 * 1024; // 5 ميجابايت كحد أقصى

export const ALLOWED_FILE_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} بايت`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} ك.ب`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} م.ب`;
}

export function validateDeedDocumentFile(params: {
  hasFile: boolean;
  fileSize?: number;
  fileType?: string;
}): string | null {
  if (!params.hasFile) {
    return "يرجى اختيار ملف أو صورة البصيرة أو العقد المراد فحصه.";
  }
  if (params.fileSize && params.fileSize > MAX_AUDIT_FILE_BYTES) {
    return "حجم الملف يتجاوز الحد الأقصى المسموح به (5 ميجابايت).";
  }
  if (params.fileType && !ALLOWED_FILE_TYPES.includes(params.fileType)) {
    return "نوع الملف غير مدعوم؛ يرجى رفع صورة (JPG, PNG, WEBP) أو ملف PDF.";
  }
  return null;
}

export function validateAuditForm(params: {
  phone: string;
  hasFile: boolean;
  fileSize?: number;
  fileType?: string;
}): string | null {
  const normPhone = normalizePhone(params.phone);
  if (!normPhone) return "رقم الجوال إلزامي لإتمام الطلب والتواصل معك.";
  if (!/^7\d{8}$/.test(normPhone)) {
    return "رقم الجوال يجب أن يتكون من ٩ أرقام ويبدأ بـ ٧ (مثال: 770000000).";
  }
  return validateDeedDocumentFile(params);
}

export function generateDeedWhatsAppUrl(params: {
  phone?: string;
  clientName?: string;
  requestId?: string;
  amount?: string | number;
  paymentMethodLabel?: string;
  transferNumber?: string;
  fileName?: string;
}): string {
  const name = params.clientName?.trim() || "موكل";
  const reqId = params.requestId ? `#${params.requestId.slice(0, 8)}` : "جديد";
  const fee = params.amount || "5,000 ريال";
  const baseMethod = params.paymentMethodLabel || "تحويل إلكتروني";
  const method = params.transferNumber
    ? `${baseMethod} (رقم الإشعار: ${params.transferNumber})`
    : baseMethod;

  const message = `مرحباً، قمت برفع مستند لفحصه. الاسم: ${name}، رقم الطلب: ${reqId}، المبلغ: ${fee}، طريقة الدفع: ${method}`;

  return `https://wa.me/${DEED_AUDIT_WHATSAPP}?text=${encodeURIComponent(message)}`;
}

export async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (error) => reject(error);
  });
}

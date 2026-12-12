import { z } from "zod";

export const MAX_ADVISOR_ATTACHMENT_BYTES = 10 * 1024 * 1024;
export const ADVISOR_ATTACHMENT_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"] as const;
export const advisorAttachmentSchema = z.object({
  path: z.string().min(1).max(320),
  name: z.string().min(1).max(200),
  mimeType: z.enum(ADVISOR_ATTACHMENT_TYPES),
  size: z.number().int().positive().max(MAX_ADVISOR_ATTACHMENT_BYTES),
});
export type AdvisorAttachment = z.infer<typeof advisorAttachmentSchema>;

export function validateAdvisorAttachmentFile(file: Pick<File, "size" | "type">): string | null {
  if (file.size > MAX_ADVISOR_ATTACHMENT_BYTES) return "الحد الأعلى للمرفق 10MB.";
  if (file.size === 0) return "الملف فارغ.";
  if (!(ADVISOR_ATTACHMENT_TYPES as readonly string[]).includes(file.type)) return "أرفق صورة JPG أو PNG أو WebP أو ملف PDF.";
  return null;
}

export function isOwnedAdvisorAttachmentPath(path: string, userId: string): boolean {
  return path.startsWith(`${userId}/advisor/`) && path.length <= 320 &&
    !path.includes("..") && !path.includes("\\") && !path.includes("%") &&
    path.split("/").every(Boolean);
}
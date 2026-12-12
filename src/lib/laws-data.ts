import { openStorageFile } from "@/lib/storage-url";
/**
 * محرك وقواعد بيانات القوانين والتشريعات اليمنية (PDF)
 * يتوافق مع هيكلة جدول content في Supabase
 */

export interface LawItem {
  id: string;
  title: string;
  description: string | null;
  category: "yemeni" | "amended";
  file_url: string | null;
  type: string;
  visible: boolean;
  downloads_count?: number | null;
  file_size?: number | null;
  created_at?: string;
}

/**
 * القوانين المرجعية الافتراضية الموثوقة لمنصة المُستشار
 * لضمان الظهور الفوري ومطابقة التصميم المرفق في حال عدم وجود سجلات بقاعدة البيانات
 */
export const DEFAULT_YEMENI_LAWS: LawItem[] = [];

/**
 * تسميات التصنيفات باللغة العربية
 */
export const LAW_CATEGORIES = {
  all: "الكل",
  yemeni: "القوانين اليمنية",
  amended: "القوانين اليمنية المعدلة",
} as const;

export type LawCategoryFilter = keyof typeof LAW_CATEGORIES;

/**
 * فلترة وتصفية القوانين بناء على التبويب والبحث
 */
export function filterLaws(
  laws: LawItem[],
  categoryFilter: LawCategoryFilter,
  searchQuery: string,
): LawItem[] {
  const query = searchQuery.trim().toLowerCase();

  return laws.filter((law) => {
    // 1. التحقق من الظهور
    if (law.visible === false) return false;

    // 2. التحقق من التبويب
    if (categoryFilter !== "all" && law.category !== categoryFilter) {
      return false;
    }

    // 3. التحقق من البحث في العنوان والوصف
    if (query) {
      const matchTitle = law.title?.toLowerCase().includes(query) ?? false;
      const matchDesc = law.description?.toLowerCase().includes(query) ?? false;
      return matchTitle || matchDesc;
    }

    return true;
  });
}

/**
 * فتح أو تنزيل ملف القانون
 */
export function handleLawDownload(law: LawItem): void {
  if (law.file_url && (law.file_url.startsWith("http") || law.file_url.startsWith("storage:"))) {
    void openStorageFile(law.file_url);
    return;
  }

  // في حال كان الرابط محلياً أو افتراضياً، إنشاء ملف نصي أو PDF للتنزيل الفوري
  const content = `الجمهورية اليمنية — منصة المُستشار
========================================
اسم التشريع: ${law.title}
التفاصيل: ${law.description || "وثيقة تشريعية يمنية معتمدة"}
التصنيف: ${law.category === "amended" ? "قانون يمني معدل" : "قانون يمني أصلي"}
تاريخ الأرشفة: ${new Date(law.created_at || Date.now()).toLocaleDateString("ar-YE")}
========================================
ملاحظة: هذا الملف استرشادي من المكتبة القانونية الرقمية لمنصة المُستشار.`;

  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${law.title.replace(/\s+/g, "_")}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

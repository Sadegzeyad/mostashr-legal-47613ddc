import { openStorageFile } from "@/lib/storage-url";
/**
 * محرك وقواعد بيانات البحوث والدراسات القانونية (PDF)
 * يتوافق مع هيكلة جدول content في Supabase
 */

export interface ResearchItem {
  id: string;
  title: string;
  description: string | null;
  category: "studies" | "reports" | "articles";
  file_url: string | null;
  type: string;
  visible: boolean;
  downloads_count?: number | null;
  file_size?: number | null;
  created_at?: string;
}

export type ResearchCategoryFilter = "all" | "studies" | "reports" | "articles";

export const DEFAULT_YEMENI_RESEARCH: ResearchItem[] = [];

export function filterResearch(
  items: ResearchItem[],
  category: ResearchCategoryFilter,
  search: string,
): ResearchItem[] {
  return items.filter((item) => {
    if (!item.visible) return false;
    if (category !== "all" && item.category !== category) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchTitle = item.title.toLowerCase().includes(q);
      const matchDesc = item.description?.toLowerCase().includes(q) || false;
      return matchTitle || matchDesc;
    }
    return true;
  });
}

export function handleResearchDownload(item: ResearchItem) {
  if (item.file_url) {
    void openStorageFile(item.file_url);
  } else {
    const blob = new Blob([`عنوان البحث: ${item.title}\nالوصف: ${item.description || ""}`], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${item.title}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }
}

import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Download,
  Search,
  BookOpen,
  FileText,
  ExternalLink,
  Loader2,
  FolderOpen,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  ResearchItem,
  ResearchCategoryFilter,
  filterResearch,
  handleResearchDownload,
} from "@/lib/research-data";
import { PageHeader } from "@/components/app-ui";

export const Route = createFileRoute("/research")({
  head: () => ({
    meta: [
      { title: "البحوث والدراسات القانونية — منصة المُستشار" },
      {
        name: "description",
        content: "المكتبة البحثية والدراسات القانونية المتخصصة في التشريعات اليمنية والمقارنة.",
      },
      { property: "og:title", content: "البحوث والدراسات القانونية — المُستشار" },
      {
        property: "og:description",
        content: "تصفح وتحميل الدراسات والتقارير والمقالات القانونية المحكمة.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResearchPage,
});

export function ResearchPage() {
  const navigate = useNavigate();
  const [activeCategory, setActiveCategory] = useState<ResearchCategoryFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // استعلام جلب البحوث من جدول content بنوع research
  const { data: dbResearch = [], isLoading: isLoadingResearch } = useQuery<ResearchItem[]>({
    queryKey: ["research-catalog"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("content")
        .select(
          "id, title, description, category, file_url, type, visible, downloads_count, file_size, created_at",
        )
        .eq("type", "research")
        .eq("visible", true)
        .order("created_at", { ascending: false });

      if (error) {
        console.warn("Could not fetch remote research, using catalog:", error);
        return [];
      }
      return (data as unknown as ResearchItem[]) ?? [];
    },
    staleTime: 300_000,
  });

  const allResearch: ResearchItem[] = dbResearch;
  const displayedResearch = filterResearch(allResearch, activeCategory, searchQuery);

  return (
    <div className="min-h-screen bg-background pb-28 text-foreground" dir="rtl">
      <PageHeader title="البحوث والدراسات القانونية" />
      <main className="mx-auto max-w-xl p-4 space-y-4">
        {/* Search Bar */}
        <div className="relative">
          <Search className="absolute right-3.5 top-3.5 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="ابحث في عنوان أو محتوى البحث..."
            className="w-full rounded-2xl border border-border bg-card pr-11 pl-4 py-3 text-sm outline-none focus:border-secondary transition-all shadow-sm"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {/* Category Tabs */}
        <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {(
            [
              ["all", "الكل"],
              ["studies", "الدراسات القانونية"],
              ["reports", "التقارير الدورية"],
              ["articles", "المقالات المحكمة"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setActiveCategory(key)}
              className={`px-4 py-2.5 rounded-2xl text-xs font-bold whitespace-nowrap transition-all shadow-sm ${
                activeCategory === key
                  ? "bg-secondary text-secondary-foreground shadow-secondary/20 shadow-md"
                  : "bg-card hover:bg-muted text-muted-foreground hover:text-foreground border border-border/50"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Research List */}
        {isLoadingResearch ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-secondary" />
            <p className="text-xs text-muted-foreground">جاري تحميل البحوث والدراسات...</p>
          </div>
        ) : displayedResearch.length === 0 ? (
          <div className="text-center py-16 bg-card rounded-3xl p-6 border border-border/50 shadow-sm space-y-3">
            <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mx-auto text-muted-foreground">
              <FolderOpen className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-sm">لا توجد نتائج مطابقة</h3>
            <p className="text-xs text-muted-foreground max-w-xs mx-auto">
              جرب تغيير كلمة البحث أو اختيار تصنيف آخر للوصول إلى المادة القانونية المطلوبة.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {displayedResearch.map((item) => (
              <div
                key={item.id}
                className="bg-card rounded-3xl p-4.5 border border-border/50 shadow-sm hover:shadow-md transition-all flex flex-col gap-3 group"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1.5 flex-1">
                    <span className="inline-block text-[11px] px-2.5 py-0.5 rounded-full bg-secondary/10 text-secondary font-bold">
                      {item.category === "studies"
                        ? "دراسة قانونية"
                        : item.category === "reports"
                          ? "تقرير دوري"
                          : "مقالة محكمة"}
                    </span>
                    <h2 className="font-bold text-sm sm:text-base leading-snug group-hover:text-secondary transition-colors">
                      {item.title}
                    </h2>
                    {item.description && (
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {item.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-border/40">
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <FileText className="w-3.5 h-3.5 text-secondary" />
                    <span>
                      {/\.(?:docx?)(?:$|\?)/i.test(item.file_url || "")
                        ? "ملف Word موثق"
                        : "ملف موثق"}
                    </span>
                  </div>

                  <button
                    onClick={() => handleResearchDownload(item)}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-secondary/10 hover:bg-secondary/20 text-secondary font-bold text-xs transition-colors shadow-sm"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>تنزيل / معاينة</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

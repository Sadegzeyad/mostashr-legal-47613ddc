import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Download,
  Search,
  BookOpen,
  FileText,
  FileSignature,
  Copy,
  ExternalLink,
  Loader2,
  FolderOpen,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  LawItem,
  LawCategoryFilter,
  filterLaws,
  handleLawDownload,
} from "@/lib/laws-data";
import { downloadText } from "@/components/side-drawer";
import { PageHeader } from "@/components/app-ui";
import { openStorageFile } from "@/lib/storage-url";

export const Route = createFileRoute("/library")({
  head: () => ({
    meta: [
      { title: "القوانين والتشريعات (PDF) — منصة المُستشار" },
      {
        name: "description",
        content: "المكتبة الرقمية للقوانين اليمنية وتعديلاتها، قابلة للمعاينة والتحميل المباشر.",
      },
      { property: "og:title", content: "القوانين والتشريعات (PDF) — المُستشار" },
      {
        property: "og:description",
        content: "تصفح وتحميل القوانين والتشريعات اليمنية المعتمدة والمعدلة.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LibraryPage,
});

export function LibraryPage() {
  const navigate = useNavigate();
  const [sectionTab, setSectionTab] = useState<"laws" | "templates">("laws");
  const [activeCategory, setActiveCategory] = useState<LawCategoryFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // استعلام جلب القوانين من جدول content
  const { data: dbLaws = [], isLoading: isLoadingLaws } = useQuery<LawItem[]>({
    queryKey: ["laws-catalog"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("content")
        .select(
          "id, title, description, category, file_url, type, visible, downloads_count, file_size, created_at",
        )
        .eq("type", "law").eq("visible", true)
        .order("created_at", { ascending: false });

      if (error) {
        console.warn("Could not fetch remote laws, using catalog:", error);
        return [];
      }
      return (data as unknown as LawItem[]) ?? [];
    },
    staleTime: 300_000,
  });

  // استعلام النماذج القانونية القديمة لضمان عدم فقدان أي محتوى
  const { data: dbTemplates = [], isLoading: isLoadingTemplates } = useQuery({
    queryKey: ["library-templates"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("content")
        .select("id, type, title, description, category, file_url")
        .eq("type", "template").eq("visible", true)
        .order("created_at", { ascending: false });

      if (error) return [];
      return data ?? [];
    },
    staleTime: 300_000,
  });

  // دمج القوانين المجلوبة من قاعدة البيانات مع القوانين المرجعية الافتراضية
  const allLaws: LawItem[] = dbLaws;

  // تطبيق الفلترة والتصفية
  const displayedLaws = filterLaws(allLaws, activeCategory, searchQuery);

  const filteredTemplates = dbTemplates.filter((t) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      t.title?.toLowerCase().includes(q) ||
      t.description?.toLowerCase().includes(q) ||
      t.category?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-background pb-28 text-foreground" dir="rtl">
      <PageHeader
        title={sectionTab === "laws" ? "القوانين والتشريعات" : "نماذج المحررات والعقود"}
        action={
          <div className="flex items-center bg-card p-1 rounded-xl border border-border/50 text-xs">
            <button
              onClick={() => setSectionTab("laws")}
              className={`px-2.5 py-1 rounded-lg font-bold transition-colors ${
                sectionTab === "laws"
                  ? "bg-secondary text-secondary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              القوانين
            </button>
            <button
              onClick={() => setSectionTab("templates")}
              className={`px-2.5 py-1 rounded-lg font-bold transition-colors ${
                sectionTab === "templates"
                  ? "bg-secondary text-secondary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              النماذج
            </button>
          </div>
        }
      />

      <main className="mx-auto max-w-xl space-y-4 p-4">
        {sectionTab === "laws" ? (
          <>
            {/* شريط التبويبات والتصفية العلوي (مطابق تماماً للتصميم المرفق) */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
              {(
                [
                  ["all", "الكل"],
                  ["yemeni", "القوانين اليمنية"],
                  ["amended", "القوانين اليمنية المعدلة"],
                ] as const
              ).map(([catKey, label]) => {
                const isActive = activeCategory === catKey;
                return (
                  <button
                    key={catKey}
                    onClick={() => setActiveCategory(catKey)}
                    className={`shrink-0 rounded-full px-5 py-2 text-xs sm:text-sm font-bold transition-all ${
                      isActive
                        ? "border border-[#C29B38] text-[#C29B38] bg-[#C29B38]/10 shadow-xs"
                        : "bg-card border border-border/80 text-muted-foreground hover:text-foreground hover:border-border"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {/* شريط البحث السريع */}
            <div className="relative">
              <Search className="absolute right-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
              <input
                type="search"
                className="w-full rounded-2xl border border-border/80 bg-card pr-10 pl-4 py-2.5 text-xs sm:text-sm outline-none placeholder:text-muted-foreground focus:border-[#C29B38] transition-colors"
                placeholder="ابحث في أسماء ونصوص القوانين..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            {/* محتوى قائمة القوانين */}
            {isLoadingLaws ? (
              <div className="space-y-3 pt-2">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-20 w-full animate-pulse rounded-2xl bg-card border border-border/40 p-4"
                  />
                ))}
              </div>
            ) : displayedLaws.length === 0 ? (
              <div className="rounded-3xl bg-card p-10 text-center border border-border/60 shadow-xs space-y-2 mt-4">
                <FolderOpen className="h-10 w-10 text-muted-foreground/50 mx-auto" />
                <h3 className="font-bold text-sm text-foreground">لا توجد تشريعات مطابقة للبحث</h3>
                <p className="text-xs text-muted-foreground">
                  جرب البحث بكلمة أخرى أو تغيير التبويب المختار.
                </p>
              </div>
            ) : (
              <div className="space-y-3 pt-1">
                {displayedLaws.map((law) => (
                  <article
                    key={law.id}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-card p-4 shadow-xs border border-border/60 hover:border-border transition-all"
                  >
                    {/* الجانب الأيمن: تفاصيل القانون وعنوانه */}
                    <div className="min-w-0 flex-1">
                      <h3 className="text-base font-bold text-foreground leading-snug">
                        {law.title}
                      </h3>
                      {law.description && (
                        <p className="text-xs text-muted-foreground mt-0.5 font-medium line-clamp-1">
                          {law.description}
                        </p>
                      )}
                      <div className="flex items-center gap-2 mt-1.5">
                        <span
                          className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            law.category === "amended"
                              ? "bg-amber-500/10 text-amber-600 border border-amber-500/20"
                              : "bg-[#C29B38]/10 text-[#C29B38] border border-[#C29B38]/20"
                          }`}
                        >
                          {law.category === "amended" ? "قانون معدل" : "قانون أصلي"}
                        </span>
                        {law.file_size && (
                          <span className="text-[10px] text-muted-foreground/70">
                            {(law.file_size / 1024 / 1024).toFixed(1)} ميجابايت
                          </span>
                        )}
                      </div>
                    </div>

                    {/* الجانب الأيسر: زر التنزيل الذهبي المتطابق مع لقطة الشاشة */}
                    <button
                      onClick={() => handleLawDownload(law)}
                      aria-label={`تنزيل ${law.title}`}
                      className="shrink-0 rounded-xl border border-[#C29B38] text-[#C29B38] bg-transparent hover:bg-[#C29B38]/10 px-3.5 py-1.5 flex items-center gap-1.5 text-xs font-bold transition-colors active:scale-95"
                    >
                      <Download className="h-4 w-4" />
                      <span>تنزيل</span>
                    </button>
                  </article>
                ))}
              </div>
            )}
          </>
        ) : (
          /* تبويب نماذج العقود والمحررات المسبق */
          <div className="space-y-3">
            {/* شريط البحث في النماذج */}
            <div className="relative">
              <Search className="absolute right-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
              <input
                type="search"
                className="w-full rounded-2xl border border-border/80 bg-card pr-10 pl-4 py-2.5 text-xs sm:text-sm outline-none placeholder:text-muted-foreground focus:border-[#C29B38] transition-colors"
                placeholder="ابحث في نماذج العقود واللوائح..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            {isLoadingTemplates ? (
              <div className="py-12 text-center text-muted-foreground">
                <Loader2 className="h-6 w-6 animate-spin mx-auto text-secondary mb-2" />
                <p className="text-xs">جارٍ تحميل النماذج القانونية…</p>
              </div>
            ) : filteredTemplates.length === 0 ? (
              <div className="rounded-3xl bg-card p-8 text-center text-muted-foreground border border-border">
                <FileSignature className="h-8 w-8 text-muted-foreground/50 mx-auto mb-2" />
                <p className="text-sm font-bold">لا توجد نماذج مضافة حالياً</p>
              </div>
            ) : (
              filteredTemplates.map((x) => (
                <article
                  key={x.id}
                  className="flex items-center gap-3 rounded-2xl bg-card p-4 shadow-xs border border-border/60"
                >
                  <BookOpen className="h-7 w-7 shrink-0 text-secondary" />
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-sm text-foreground truncate">{x.title}</h3>
                    <p className="line-clamp-1 text-xs text-muted-foreground mt-0.5">
                      {x.category || "نموذج قانوني"}
                      {x.type === "template" ? "" : ` — ${x.description || ""}`}
                    </p>
                  </div>
                  {x.type === "template" && x.description && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        aria-label="نسخ"
                        onClick={() => {
                          navigator.clipboard.writeText(x.description!);
                          toast.success("تم نسخ النموذج");
                        }}
                        className="grid h-9 w-9 place-items-center rounded-xl bg-background text-secondary border border-border/50 hover:bg-secondary/10"
                      >
                        <Copy className="h-4 w-4" />
                      </button>
                      <button
                        aria-label="تحميل"
                        onClick={() => downloadText(x.title ?? "نموذج", x.description!)}
                        className="grid h-9 w-9 place-items-center rounded-xl bg-background text-secondary border border-border/50 hover:bg-secondary/10"
                      >
                        <Download className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                  {x.file_url && (
                    <a
                      href={x.file_url}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => {
                        e.preventDefault();
                        void openStorageFile(x.file_url);
                      }}
                      aria-label="تحميل"
                      className="grid h-9 w-9 place-items-center rounded-xl bg-background text-secondary border border-border/50 hover:bg-secondary/10"
                    >
                      <Download className="h-4 w-4" />
                    </a>
                  )}
                </article>
              ))
            )}
          </div>
        )}
      </main>
    </div>
  );
}

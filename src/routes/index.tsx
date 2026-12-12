import { createFileRoute } from "@tanstack/react-router";
import { Search, X } from "lucide-react";
import { useGlobalSearch } from "@/hooks/useGlobalSearch";
import { EmptyState } from "@/components/app-ui";
import { Tile } from "@/components/tile";
import { useAppData } from "@/hooks/useAppData";
import { BannerCarousel } from "@/components/banner-carousel";
import { PlatformRatingCard } from "@/components/platform-rating-card";
import { BOTTOM_PINNED_HOME_CARD_IDS, PROFESSIONAL_HOME_CARD_ORDER } from "@/lib/static-catalog";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "المُستشار — منصة الخدمات القانونية في صنعاء" },
      {
        name: "description",
        content: "خدمات قانونية وأدوات وحاسبات ومكتبة قانونية يمنية في مكان واحد.",
      },
      { property: "og:title", content: "المُستشار — منصة الخدمات القانونية" },
      {
        property: "og:description",
        content: "خدمات قانونية وأدوات وحاسبات ومكتبة قانونية يمنية في مكان واحد.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Home,
});

function Home() {
  const { cards } = useAppData();
  const { searchQuery, setSearchQuery } = useGlobalSearch();
  const term = searchQuery.trim();
  const results = term
    ? cards.filter((c) => `${c.title} ${c.description ?? ""}`.includes(term))
    : [];

  // استبعاد بطاقات الحاسبات الفردية من الرئيسية ودمجها في بطاقة "حاسبات قانونية" موحدة
  // مع ضمان الترتيب المهني وتثبيت بطاقتي التواصل والشكاوى في نهاية شبكة الخدمات
  const nonCalcCards = cards
    .filter((c) => c.section_id !== "calculators" && c.visible && !c.hidden)
    .sort((a, b) => {
      const aBottom = BOTTOM_PINNED_HOME_CARD_IDS.has(a.id) ? 1 : 0;
      const bBottom = BOTTOM_PINNED_HOME_CARD_IDS.has(b.id) ? 1 : 0;
      if (aBottom !== bBottom) return aBottom - bBottom;

      const aOrder = PROFESSIONAL_HOME_CARD_ORDER[a.id] ?? a.priority ?? 99;
      const bOrder = PROFESSIONAL_HOME_CARD_ORDER[b.id] ?? b.priority ?? 99;
      return aOrder - bOrder;
    });

  const coreCards = nonCalcCards.filter((c) => !BOTTOM_PINNED_HOME_CARD_IDS.has(c.id));
  const bottomSupportCards = nonCalcCards.filter((c) => BOTTOM_PINNED_HOME_CARD_IDS.has(c.id));
  const insertIndex = Math.min(2, coreCards.length);

  const getCardTo = (id: string): string => {
    if (id === "virtual_court") return "/virtual-court";
    if (id === "feedback") return "/feedback";
    if (id === "contact_lawyer") return "/contact";
    if (id === "appointments") return "/appointments";
    if (id === "courts_guide") return "/courts";
    if (id === "know_rights") return "/know-rights";
    if (id === "lawsuits") return "/lawsuits";
    if (id === "supreme_court") return "/supreme-court";
    if (id === "lawyers") return "/lawyers";
    if (id === "media") return "/media";
    return "/service/$id";
  };

  const mapCard = (c: (typeof nonCalcCards)[number]) => ({
    key: c.id,
    to: getCardTo(c.id),
    onClick: undefined,
    id: c.id,
    icon: c.id === "media" ? "Play" : c.icon,
    label: c.short_title || c.title,
  });

  const homeCards = [
    ...coreCards.slice(0, insertIndex).map(mapCard),
    {
      key: "calculators",
      to: "/calculators" as const,
      onClick: undefined,
      id: "calculators",
      icon: "Calculator",
      label: "حاسبات قانونية",
    },
    ...coreCards.slice(insertIndex).map(mapCard),
    ...bottomSupportCards.map(mapCard),
  ];

  return (
    <div className="min-h-screen pb-28">
      <main className="mx-auto max-w-xl space-y-4 px-4 pt-3">
        <BannerCarousel />

        {/* شريط بحث نحيف أسفل البانر */}
        <div className="relative">
          <label className="flex items-center gap-2.5 rounded-full bg-card px-3.5 py-0 shadow-[var(--soft-shadow)] border border-[var(--gold-border)] focus-within:border-[var(--gold-primary)] transition-colors">
            <Search className="h-4 w-4 shrink-0 text-[var(--gold-primary)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث عن خدمة، حاسبة، قانون..."
              className="h-9 flex-1 bg-transparent text-xs outline-none placeholder:text-muted-foreground text-foreground"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="مسح البحث"
                className="p-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-[var(--gold-wash)] transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </label>
        </div>


        {term ? (
          results.length ? (
            <div className="grid grid-cols-3 gap-3">
              {results.map((c) => {
                const mapped = mapCard(c);
                return (
                  <Tile
                    key={mapped.key}
                    to={mapped.to}
                    id={mapped.id}
                    icon={mapped.icon}
                    label={mapped.label}
                    onClick={mapped.onClick}
                  />
                );
              })}
            </div>
          ) : (
            <EmptyState title="لا توجد نتائج" text="جرّب كلمة بحث أخرى." />
          )
        ) : (
          <>
            <h2 className="text-base font-black text-[var(--text-gold)]">الخدمات القانونية</h2>
            <div className="grid grid-cols-3 gap-3">
              {homeCards.map((c) => (
                <Tile
                  key={c.key}
                  to={c.to}
                  id={c.id}
                  icon={c.icon}
                  label={c.label}
                  onClick={c.onClick}
                />
              ))}
            </div>

            <div
              role="separator"
              aria-hidden="true"
              className="mx-auto my-5 h-0.5 w-full max-w-xl rounded-full bg-linear-to-l from-transparent via-gold-primary to-transparent opacity-80"
            />

            {/* تقييم المنصة والتطبيق بنظام النجوم أسفل الكروت */}
            <PlatformRatingCard />
          </>
        )}
      </main>
    </div>
  );
}

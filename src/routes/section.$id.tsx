import { createFileRoute } from "@tanstack/react-router";
import { EmptyState, PageHeader } from "@/components/app-ui";
import { Tile, TileSkeleton } from "@/components/tile";
import { ACTIVE_CATALOG_CARD_IDS } from "@/lib/static-catalog";
import { DELETED_CARD_IDS, useAppData } from "@/hooks/useAppData";

export const Route = createFileRoute("/section/$id")({
  head: () => ({
    meta: [
      { title: "القسم — المُستشار" },
      { name: "description", content: "خدمات القسم القانوني في منصة المُستشار." },
      { property: "og:title", content: "القسم — المُستشار" },
      { property: "og:description", content: "خدمات القسم القانوني في منصة المُستشار." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SectionPage,
});

function SectionPage() {
  const { id } = Route.useParams();
  const { sections, cards, isLoading, isError, refetch } = useAppData();
  const section = sections.find((s) => s.id === id);

  const sectionCards = cards
    .filter(
      (c) =>
        c.section_id === id &&
        c.visible !== false &&
        !c.hidden &&
        ACTIVE_CATALOG_CARD_IDS.has(c.id) &&
        !DELETED_CARD_IDS.has(c.id),
    )
    .sort((a, b) => (a.priority ?? 5) - (b.priority ?? 5));

  const getSectionCardTo = (cardId: string, action?: string | null): string => {
    if (cardId === "virtual_court") return "/virtual-court";
    if (cardId === "feedback") return "/feedback";
    if (cardId === "contact_lawyer") return "/contact";
    if (cardId === "appointments") return "/appointments";
    if (cardId === "courts_guide") return "/courts";
    if (cardId === "know_rights") return "/know-rights";
    if (cardId === "lawsuits") return "/lawsuits";
    if (cardId === "supreme_court") return "/supreme-court";
    if (cardId === "lawyers") return "/lawyers";
    if (cardId === "media") return "/media";
    if (action && action.startsWith("/") && !action.startsWith("/service/")) return action;
    return "/service/$id";
  };

  return (
    <div className="min-h-screen pb-28">
      <PageHeader title={section?.short_title || section?.title || "القسم"} />
      <main className="mx-auto max-w-xl space-y-4 px-4 pt-3">
        {section?.description && (
          <p className="text-center text-xs text-muted-foreground">{section.description}</p>
        )}
        {isLoading && sectionCards.length === 0 ? (
          <TileSkeleton />
        ) : isError && sectionCards.length === 0 ? (
          <EmptyState title="تعذّر الاتصال" onRetry={refetch} />
        ) : !sectionCards.length ? (
          <EmptyState title="لا توجد خدمات بعد" />
        ) : (
          <div className="grid grid-cols-3 gap-3">
            {sectionCards.map((c) => (
              <Tile
                key={c.id}
                to={getSectionCardTo(c.id, c.action)}
                id={c.id}
                icon={c.icon}
                label={c.short_title || c.title}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

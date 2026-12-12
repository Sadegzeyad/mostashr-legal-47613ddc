import { createFileRoute } from "@tanstack/react-router";
import { Heart } from "lucide-react";
import { EmptyState, PageHeader, ServiceCard, SkeletonGrid } from "@/components/app-ui";
import { useAppData } from "@/hooks/useAppData";
import { useFavorites } from "@/hooks/useFavorites";

export const Route = createFileRoute("/favorites")({
  head: () => ({
    meta: [
      { title: "المفضلة — المُستشار" },
      { name: "description", content: "خدماتك القانونية المفضلة في منصة المُستشار." },
      { property: "og:title", content: "المفضلة — المُستشار" },
      { property: "og:description", content: "خدماتك القانونية المفضلة في منصة المُستشار." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Favorites,
});

function Favorites() {
  const { cards, isLoading } = useAppData();
  const fav = useFavorites();
  const list = cards.filter((c) => fav.has(c.id));
  return (
    <div className="min-h-screen pb-24">
      <PageHeader title="المفضلة" />
      <main className="mx-auto max-w-5xl space-y-4 p-4">
        {isLoading ? (
          <SkeletonGrid />
        ) : list.length === 0 ? (
          <>
            <EmptyState
              icon={<Heart className="h-10 w-10" />}
              title="لا توجد خدمات مفضلة بعد"
              text="أضف خدماتك المهمة لتصل إليها بسرعة. هذه بعض الاقتراحات:"
            />
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              {cards.slice(0, 3).map((c) => (
                <ServiceCard key={c.id} card={c} />
              ))}
            </div>
          </>
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
            {list.map((c) => (
              <ServiceCard key={c.id} card={c} onRemove={() => fav.toggle(c.id)} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

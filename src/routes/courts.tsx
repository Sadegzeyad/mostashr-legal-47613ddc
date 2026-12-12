import { createFileRoute } from "@tanstack/react-router";
import { CourtsGuideView } from "@/components/courts-guide-view";

export const Route = createFileRoute("/courts")({
  head: () => ({
    meta: [
      { title: "دليل المحاكم والنيابات في اليمن — المستشار" },
      {
        name: "description",
        content: "دليل شامل لاختصاصات ومقرات المحاكم والنيابات الابتدائية والاستئنافية في اليمن.",
      },
      { property: "og:title", content: "دليل المحاكم والنيابات في اليمن — المستشار" },
      {
        property: "og:description",
        content: "دليل شامل لاختصاصات ومقرات المحاكم والنيابات الابتدائية والاستئنافية في اليمن.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CourtsPage,
});

function CourtsPage() {
  return (
    <div className="min-h-screen pb-20 bg-background text-foreground transition-colors duration-200">
      <main className="mx-auto max-w-5xl p-0 sm:p-3">
        <CourtsGuideView showBackButton />
      </main>
    </div>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { LawyersView } from "@/components/lawyers-view";
import { PageHeader } from "@/components/app-ui";

export const Route = createFileRoute("/lawyers")({
  head: () => ({
    meta: [
      { title: "دليل نخبة المحامين المعتمدين — المستشار" },
      {
        name: "description",
        content: "دليل المحامين والمستشارين المعتمدين للترافع والاستشارات القانونية التخصصية.",
      },
      { property: "og:title", content: "دليل نخبة المحامين المعتمدين — المستشار" },
      {
        property: "og:description",
        content: "دليل المحامين والمستشارين المعتمدين للترافع والاستشارات القانونية التخصصية.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LawyersPage,
});

function LawyersPage() {
  return (
    <div className="min-h-screen pb-24 bg-background text-foreground transition-colors duration-200">
      <PageHeader title="نخبة المحامين المعتمدين" />
      <main className="mx-auto max-w-4xl p-4">
        <LawyersView />
      </main>
    </div>
  );
}

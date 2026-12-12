import { createFileRoute } from "@tanstack/react-router";
import { KnowRightsView } from "@/components/know-rights-view";
import { PageHeader } from "@/components/app-ui";

export const Route = createFileRoute("/know-rights")({
  head: () => ({
    meta: [
      { title: "دليل اعرف حقك القانوني — المستشار" },
      {
        name: "description",
        content:
          "حقوقك الدستورية والقانونية في التوقيف، التفتيش، الحبس الاحتياطي، وحماية الملكية في القانون اليمني.",
      },
      { property: "og:title", content: "دليل اعرف حقك القانوني — المستشار" },
      {
        property: "og:description",
        content:
          "حقوقك الدستورية والقانونية في التوقيف، التفتيش، الحبس الاحتياطي، وحماية الملكية في القانون اليمني.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: KnowRightsPage,
});

function KnowRightsPage() {
  return (
    <div className="min-h-screen pb-24 bg-background text-foreground transition-colors duration-200">
      <PageHeader title="اعرف حقك القانوني" />
      <main className="mx-auto max-w-4xl p-4">
        <KnowRightsView />
      </main>
    </div>
  );
}

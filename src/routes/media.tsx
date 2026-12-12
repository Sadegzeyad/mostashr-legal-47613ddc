import { createFileRoute } from "@tanstack/react-router";
import { MediaCenterView } from "@/components/media/MediaCenterView";
import { PageHeader } from "@/components/app-ui";

export const Route = createFileRoute("/media")({
  head: () => ({
    meta: [
      { title: "المركز الإعلامي والمنشورات — المستشار" },
      {
        name: "description",
        content: "المنشورات التوعوية والفيديوهات والشورتات الحقوقية والجريدة الرسمية.",
      },
      { property: "og:title", content: "المركز الإعلامي والمنشورات — المستشار" },
      {
        property: "og:description",
        content: "المنشورات التوعوية والفيديوهات والشورتات الحقوقية والجريدة الرسمية.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MediaPage,
});

function MediaPage() {
  return (
    <div className="min-h-screen pb-24 bg-background text-foreground transition-colors duration-200">
      <PageHeader title="المركز الإعلامي والمنشورات" />
      <main className="mx-auto max-w-4xl p-4">
        <MediaCenterView />
      </main>
    </div>
  );
}

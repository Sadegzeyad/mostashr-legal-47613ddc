import { createFileRoute } from "@tanstack/react-router";
import { SupremeCourtView } from "@/components/service-interactive-views";
import { PageHeader } from "@/components/app-ui";

export const Route = createFileRoute("/supreme-court")({
  head: () => ({
    meta: [
      { title: "المحكمة العليا — الاستعلام عن الطعون | المستشار" },
      {
        name: "description",
        content:
          "هذه الخدمة خاصة بالمحكمة العليا، كما في الجدول أدناه تقوم بإدخال اسمك ورقم القضية للاستعلام عن الطعون.",
      },
      { property: "og:title", content: "المحكمة العليا — الاستعلام عن الطعون | المستشار" },
      {
        property: "og:description",
        content:
          "هذه الخدمة خاصة بالمحكمة العليا، كما في الجدول أدناه تقوم بإدخال اسمك ورقم القضية للاستعلام عن الطعون.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SupremeCourtPage,
});

function SupremeCourtPage() {
  return (
    <div className="min-h-screen pb-24 bg-background text-foreground transition-colors duration-200">
      <PageHeader title="المحكمة العليا" />
      <main className="mx-auto max-w-4xl p-4">
        <SupremeCourtView />
      </main>
    </div>
  );
}

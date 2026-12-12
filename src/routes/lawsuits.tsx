import { createFileRoute } from "@tanstack/react-router";
import { LawsuitsBuilderView } from "@/components/lawsuits-builder-view";
import { PageHeader } from "@/components/app-ui";

export const Route = createFileRoute("/lawsuits")({
  head: () => ({
    meta: [
      { title: "صياغة الدعاوى والطعون والمذكرات القضائية — المستشار" },
      {
        name: "description",
        content: "أرسل بيانات الدعوى أو الطعن ومرفقاته إلى مستشار مختص، وتابع طلب الصياغة برقم مرجعي أو عبر واتساب.",
      },
      { property: "og:title", content: "صياغة الدعاوى والطعون والمذكرات القضائية — المستشار" },
      {
        property: "og:description",
        content: "أرسل بيانات الدعوى أو الطعن ومرفقاته إلى مستشار مختص، وتابع طلب الصياغة برقم مرجعي أو عبر واتساب.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LawsuitsPage,
});

function LawsuitsPage() {
  return (
    <div className="min-h-screen pb-28 bg-background text-foreground transition-colors duration-200">
      <PageHeader title="صياغة الدعاوى والطعون" />
      <main className="mx-auto max-w-xl px-3.5 py-4 sm:max-w-2xl sm:px-4">
        <LawsuitsBuilderView />
      </main>
    </div>
  );
}

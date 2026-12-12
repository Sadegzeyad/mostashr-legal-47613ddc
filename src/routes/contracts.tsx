import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  ArrowRight,
  Copy,
  Download,
  Eye,
  FileSignature,
  Search,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";
import { useAppData } from "@/hooks/useAppData";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, PageHeader, SkeletonGrid } from "@/components/app-ui";
import {
  buildContractDocumentHtml,
  filterContracts,
  printContract,
  type ContractTemplate,
} from "@/lib/contracts-data";

import { getPlatformBaseUrl } from "@/lib/rbac";

const contractsCanonicalUrl = () => {
  const base = getPlatformBaseUrl();
  return base ? `${base}/contracts` : "/contracts";
};

export const Route = createFileRoute("/contracts")({
  head: () => {
    const url = contractsCanonicalUrl();
    return {
      meta: [
        { title: "نماذج العقود القانونية اليمنية — المستشار" },
        {
          name: "description",
          content:
            "مكتبة مسودات عقود يمنية مصنفة للمعاينة والنسخ والطباعة، مع ضرورة المراجعة القانونية قبل التوقيع.",
        },
        { property: "og:title", content: "نماذج العقود القانونية اليمنية — المستشار" },
        {
          property: "og:description",
          content:
            "مسودات عقود الملكية والمنفعة والضمان والعقود التجارية والتوثيق للمعاينة والطباعة.",
        },
        { property: "og:type", content: "website" },
        { property: "og:url", content: url },
        { name: "twitter:card", content: "summary" },
      ],
      links: [{ rel: "canonical", href: url }],
    };
  },
  component: Contracts,
});

function Contracts() {
  const { contracts, contractsLoading, contractsError, refetchContracts } = useAppData();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [selected, setSelected] = useState<ContractTemplate | null>(null);
  const categories = [
    ...new Set(
      contracts.map((item) => item.category).filter((value): value is string => Boolean(value)),
    ),
  ];
  const results = filterContracts(contracts, query, category);
  const download = (item: ContractTemplate) => {
    if (!printContract(item)) toast.error("اسمح بفتح النوافذ المنبثقة ثم حاول مجددًا");
  };
  async function copy(item: ContractTemplate) {
    try {
      await navigator.clipboard.writeText(item.description ?? "");
      toast.success("تم نسخ النموذج");
    } catch {
      toast.error("تعذّر النسخ؛ يمكنك تحديد النص من المعاينة");
    }
  }
  return (
    <div className="min-h-screen pb-28">
      <PageHeader title="نماذج العقود القانونية" />
      <main className="mx-auto max-w-3xl space-y-5 px-4 pt-5">
        <section className="flex items-start gap-3 border-b border-border pb-5">
          <FileSignature className="mt-1 h-10 w-10 shrink-0 text-secondary" />
          <div>
            <p className="text-xs font-bold text-secondary">المستشار القانونية · صنعاء</p>
            <h2 className="mt-1 !text-xl">مكتبة نماذج العقود اليمنية</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              مسودات استرشادية — ليست وثائق رسمية معتمدة.
            </p>
          </div>
        </section>
        <label className="flex items-center gap-2 rounded-xl border border-border bg-card px-3">
          <Search className="h-5 w-5 shrink-0 text-secondary" />
          <input
            aria-label="البحث في نماذج العقود"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث عن عقد أو تصنيف…"
            className="h-12 min-w-0 flex-1 bg-transparent text-sm outline-none"
          />
        </label>
        <div role="group" aria-label="تصنيفات العقود" className="flex gap-2 overflow-x-auto pb-2">
          {[{ id: "all", label: "الكل" }, ...categories.map((label) => ({ id: label, label }))].map(
            (item) => (
              <Button
                key={item.id}
                variant={category === item.id ? "secondary" : "outline"}
                aria-pressed={category === item.id}
                onClick={() => setCategory(item.id)}
                className="shrink-0 rounded-full"
              >
                {item.label}
              </Button>
            ),
          )}
        </div>
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {results.length.toLocaleString("ar-YE")} نموذج
        </p>
        {contractsLoading ? (
          <SkeletonGrid />
        ) : contractsError ? (
          <EmptyState title="تعذّر تحميل النماذج" onRetry={() => refetchContracts()} />
        ) : !results.length ? (
          <EmptyState title="لا توجد نماذج مطابقة" text="جرّب كلمة بحث أو تصنيفًا آخر." />
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {results.map((item) => (
              <article
                key={item.id}
                className="flex flex-col rounded-2xl border border-border bg-card p-4 shadow-[var(--soft-shadow)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-gold-wash text-secondary">
                    <FileSignature className="h-6 w-6" />
                  </span>
                  <span className="text-xs text-muted-foreground">{item.category}</span>
                </div>
                <h3 className="mt-3 text-base font-bold">{item.title}</h3>
                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                  {item.description
                    ?.split("البند الأول — موضوع الاتفاق:")[1]
                    ?.split("البند الثاني")[0]
                    ?.trim() || "مسودة تحتاج مراجعة محامٍ قبل التوقيع."}
                </p>
                <div className="mt-auto grid grid-cols-3 gap-2 pt-4">
                  <Button variant="secondary" className="min-h-10 px-2" onClick={() => setSelected(item)}>
                    <Eye />
                    معاينة
                  </Button>
                  <Button variant="outline" className="min-h-10 px-2" onClick={() => download(item)}>
                    <Download />
                    PDF
                  </Button>
                  <Button variant="outline" className="min-h-10 px-2" onClick={() => copy(item)}>
                    <Copy />
                    نسخ
                  </Button>
                </div>
              </article>
            ))}
          </div>
        )}
        <p className="flex items-start gap-2 border-t border-border pt-4 text-xs leading-relaxed text-muted-foreground">
          <ShieldAlert className="h-4 w-4 shrink-0 text-secondary" />
          هذه المسودات لا تغني عن مراجعة محامٍ مختص واستكمال متطلبات التوثيق والتسجيل قبل التوقيع.
        </p>
      </main>
      <Dialog
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <DialogContent
          className="flex h-[92dvh] w-[calc(100%-16px)] max-w-4xl flex-col gap-3 rounded-2xl p-3 sm:p-4"
          dir="rtl"
        >
          <DialogTitle className="pl-6 pr-8 !text-base !tracking-normal leading-relaxed sm:!text-lg">
            {selected?.title}
          </DialogTitle>
          <DialogDescription>مسودة استرشادية — غير معتمدة رسميًا.</DialogDescription>
          {selected ? (
            <iframe
              title={`معاينة ${selected.title ?? "العقد"}`}
              srcDoc={buildContractDocumentHtml(selected, { logoSrc: "/__l5e/assets-v1/d9456bf6-515c-468c-b87d-54f02146c54e/platform-logo.png" })}
              className="min-h-0 w-full flex-1 rounded-xl border border-border bg-[#e9e6dd]"
            />
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                if (selected) download(selected);
              }}
            >
              <Download />
              تحميل PDF
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                if (selected) copy(selected);
              }}
            >
              <Copy />
              نسخ النص
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

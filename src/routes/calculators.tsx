import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Calculator } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/app-ui";
import { useAppData } from "@/hooks/useAppData";
import { getIcon } from "@/lib/icons";
import { ACTIVE_CATALOG_CARD_IDS } from "@/lib/static-catalog";

export const Route = createFileRoute("/calculators")({
  head: () => ({
    meta: [
      { title: "دليل الحاسبات القانونية والشرعية — المُستشار" },
      {
        name: "description",
        content:
          "دليل الحاسبات القانونية والشرعية اليمنية: المواريث، النفقة، الزكاة، الدية والأروش، مستحقات العامل، الرسوم القضائية ومواعيد الطعن.",
      },
      { property: "og:title", content: "دليل الحاسبات القانونية والشرعية — المُستشار" },
      {
        property: "og:description",
        content: "أدوات حسابية شرعية وقانونية دقيقة وفق القوانين اليمنية النافذة.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CalculatorsHubPage,
});

const CALC_LAW_REF_BY_ID: Record<string, string> = {
  inheritance: "قانون الأحوال الشخصية اليمني",
  nafaqa: "المواد 148–167 أحوال شخصية",
  zakat: "قانون الزكاة اليمني والشريعة",
  diya: "قانون الجرائم والعقوبات اليمني",
  end_service: "قانون العمل اليمني رقم 5 لسنة 1995م",
  court_fees: "قرار رئيس مجلس القضاء الأعلى رقم (41) لسنة 2025م",
  deadlines: "قانون المرافعات والتنفيذ المدني",
};

function extractCalculatorId(action?: string | null, fallbackCardId?: string): string {
  if (action && action.startsWith("/calculator/")) {
    const id = action.slice("/calculator/".length).trim();
    if (id) return id;
  }
  return fallbackCardId ?? "inheritance";
}

export function CalculatorsHubPage() {
  const { cards, isError, refetch } = useAppData();

  const calculatorCards = cards
    .filter(
      (c) =>
        c.section_id === "calculators" &&
        c.visible !== false &&
        !c.hidden &&
        ACTIVE_CATALOG_CARD_IDS.has(c.id),
    )
    .sort((a, b) => (a.priority ?? 99) - (b.priority ?? 99));

  return (
    <div className="min-h-screen pb-28">
      <PageHeader title="الحاسبات القانونية والشرعية" />
      <main className="mx-auto max-w-3xl space-y-5 p-4">
        <section className="rounded-2xl bg-primary p-5 text-primary-foreground shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold text-secondary">
            <Calculator className="h-4 w-4" />
            <span>دليل الحاسبات المعتمدة ({calculatorCards.length})</span>
          </div>
          <h1 className="mt-1.5 text-lg font-black sm:text-xl">
            جميع الحاسبات القانونية والشرعية في مكان واحد
          </h1>
          <p className="mt-1 text-xs leading-relaxed opacity-85 sm:text-sm">
            اختر الحاسبة المطلوبة للحصول على تفصيل حسابي واضح مع السند القانوني وإمكانية النسخ
            والطباعة والحفظ في حسابك.
          </p>
        </section>

        {isError && calculatorCards.length === 0 ? (
          <EmptyState title="تعذّر تحميل الحاسبات" onRetry={refetch} />
        ) : calculatorCards.length === 0 ? (
          <EmptyState
            title="لا توجد حاسبات مفعّلة حالياً"
            text="يمكن تفعيل الحاسبات أو تعديل ظهورها من قسم الكتالوج في لوحة التحكم."
          />
        ) : (
          <section
            aria-label="قائمة الحاسبات المتاحة"
            className="grid grid-cols-1 gap-3 sm:grid-cols-2"
          >
            {calculatorCards.map((card) => {
              const Icon = getIcon(card.icon);
              const calcId = extractCalculatorId(card.action, card.id);
              const lawRef = CALC_LAW_REF_BY_ID[calcId] ?? "القانون اليمني النافذ";
              return (
                <Link
                  key={card.id}
                  to="/calculator/$id"
                  params={{ id: calcId }}
                  className="group flex flex-col justify-between gap-3 rounded-2xl border border-border bg-card p-4 text-right shadow-xs transition hover:border-secondary"
                >
                  <div className="flex items-start gap-3">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-[var(--gold-border)] bg-[var(--gold-wash)] text-[var(--gold-primary)]">
                      <Icon className="h-6 w-6" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-1">
                      <h2 className="text-sm font-black text-foreground group-hover:text-secondary transition-colors">
                        {card.title || card.short_title}
                      </h2>
                      {card.description ? (
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {card.description}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-border/70 pt-2.5 text-[11px]">
                    <span className="text-muted-foreground truncate">{lawRef}</span>
                    <span className="inline-flex items-center gap-1 font-bold text-secondary shrink-0 whitespace-nowrap">
                      <span>فتح الحاسبة</span>
                      <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </section>
        )}
      </main>
    </div>
  );
}

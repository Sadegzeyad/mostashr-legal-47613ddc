import { useEffect, useState } from "react";
import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/app-ui";
import { CalcView } from "@/components/calc-view";
import { EmployeeBenefitsCalc } from "@/components/employee-benefits-calc";
import { DiyaCalc } from "@/components/diya-calc";
import { InheritanceCalc } from "@/components/inheritance-calc";
import { AlimonyCalc } from "@/components/alimony-calc";
import { ZakatCalc } from "@/components/zakat-calc";
import { CourtFeesCalc } from "@/components/court-fees-calc";
import { AppealDeadlinesCalc } from "@/components/appeal-deadlines-calc";
import { supabase } from "@/integrations/supabase/client";
import { DEFAULT_COURT_FEES_CONFIG, type Config } from "@/lib/calc-engines";
import { DELETED_CALCULATOR_IDS } from "@/hooks/useAppData";
import {
  CALCULATOR_TITLES,
  clearCalculatorPrefill,
  readCalculatorPrefill,
} from "@/lib/calc-prefill";

export const Route = createFileRoute("/calculator/$id")({
  validateSearch: (search: Record<string, unknown>): { saved?: string } => ({
    saved: typeof search.saved === "string" && search.saved.trim() ? search.saved : undefined,
  }),
  head: () => ({
    meta: [
      { title: "حاسبة قانونية — المُستشار" },
      { name: "description", content: "حاسبة قانونية إرشادية مع السند القانوني وطريقة الحساب." },
      { property: "og:title", content: "حاسبة قانونية — المُستشار" },
      { property: "og:description", content: "نتيجة تقديرية مع شرح وسند قانوني." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  const { id } = Route.useParams();
  const { saved } = Route.useSearch();
  const isBuiltin =
    id === "inheritance" ||
    id === "end_service" ||
    id === "diya" ||
    id === "nafaqa" ||
    id === "zakat" ||
    id === "court_fees" ||
    id === "deadlines";
  const [prefillInputs, setPrefillInputs] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    const cached = readCalculatorPrefill(id);
    if (cached && (!saved || !cached.savedId || cached.savedId === saved)) {
      setPrefillInputs(cached.inputs);
      clearCalculatorPrefill(id);
      return;
    }
    setPrefillInputs(null);
  }, [id, saved]);

  const savedResultQuery = useQuery({
    queryKey: ["saved-calculator-result", id, saved],
    enabled: Boolean(saved && !prefillInputs && !DELETED_CALCULATOR_IDS.has(id)),
    queryFn: async () => {
      const { data: row } = await supabase
        .from("calculator_results")
        .select("id,calculator_id,inputs")
        .eq("id", saved ?? "")
        .maybeSingle();
      if (row?.inputs && typeof row.inputs === "object" && !Array.isArray(row.inputs)) {
        return row.inputs as Record<string, unknown>;
      }
      return null;
    },
  });

  const resolvedInitialInputs = prefillInputs ?? savedResultQuery.data ?? null;

  const { data, isLoading } = useQuery({
    queryKey: ["calculator", id],
    enabled: !DELETED_CALCULATOR_IDS.has(id),
    queryFn: async () =>
      (await supabase.from("calculators").select("*").eq("id", id).maybeSingle()).data,
  });

  if (DELETED_CALCULATOR_IDS.has(id)) {
    return <Navigate to="/calculators" replace />;
  }

  const live =
    (data?.status === "published" && Boolean(data.published)) ||
    (id === "court_fees" && (!data || data.status !== "stopped"));
  const cfg = ((data?.status === "published" && data.published ? data.published : data?.draft) ??
    (id === "court_fees" ? DEFAULT_COURT_FEES_CONFIG : undefined)) as unknown as Config | undefined;
  const pageTitle = CALCULATOR_TITLES[id] ?? data?.title ?? "الحاسبة";
  const pageDescription =
    data?.description ??
    (id === "court_fees"
      ? "حساب نسبة الرسوم القضائية المستحقة من قيمة المطالبة المالية."
      : id === "deadlines"
        ? "احتساب آخر موعد نظامي للطعن وفق القانون اليمني."
        : null);

  return (
    <div className="min-h-screen pb-24">
      <PageHeader title={pageTitle} fallbackTo="/calculators" />
      <main className="mx-auto max-w-2xl space-y-4 p-4">
        {resolvedInitialInputs && isBuiltin && (
          <div className="rounded-xl border border-[var(--gold-border)] bg-[var(--gold-wash)] px-3.5 py-2.5 text-xs font-bold text-foreground">
            تم استرجاع مدخلات الحسبة المحفوظة — يمكنك مراجعتها أو تعديلها ثم إعادة الحساب.
          </div>
        )}

        {isBuiltin ? (
          <>
            {id === "inheritance" ? (
              <InheritanceCalc initialInputs={resolvedInitialInputs} />
            ) : id === "nafaqa" ? (
              <AlimonyCalc initialInputs={resolvedInitialInputs} />
            ) : id === "zakat" ? (
              <ZakatCalc initialInputs={resolvedInitialInputs} />
            ) : id === "court_fees" ? (
              <CourtFeesCalc initialInputs={resolvedInitialInputs} />
            ) : id === "deadlines" ? (
              <AppealDeadlinesCalc initialInputs={resolvedInitialInputs} />
            ) : id === "end_service" ? (
              <EmployeeBenefitsCalc initialInputs={resolvedInitialInputs} />
            ) : (
              <DiyaCalc initialInputs={resolvedInitialInputs} />
            )}
          </>
        ) : isLoading && !cfg ? (
          <div className="space-y-3 rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
            جارٍ تحميل الحاسبة…
          </div>
        ) : !cfg ? (
          <div className="space-y-3 rounded-2xl border border-border bg-card p-6 text-center">
            <p className="font-bold text-foreground">الحاسبة غير موجودة.</p>
            <Link
              to="/calculators"
              className="inline-flex min-h-[44px] sm:min-h-[40px] items-center justify-center rounded-xl bg-secondary px-4 text-xs font-bold text-primary-foreground"
            >
              العودة إلى دليل الحاسبات
            </Link>
          </div>
        ) : (
          <>
            {pageDescription && <p className="text-sm text-muted-foreground">{pageDescription}</p>}
            <CalcView
              title={pageTitle}
              cfg={cfg}
              available={!!live}
              calcId={data?.id ?? id}
              initialInputs={resolvedInitialInputs}
            />
          </>
        )}
      </main>
    </div>
  );
}

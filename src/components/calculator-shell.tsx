import type { ReactNode } from "react";
import { BookOpen, Calculator, Scale } from "lucide-react";
import { DISCLAIMER } from "@/lib/calc-engines";

export interface BreakdownRow {
  item: string;
  basis: string;
  value: string;
  highlight?: boolean;
  isDanger?: boolean;
}

export function CalculatorBreakdownTable({
  title = "جدول خطوات وتفاصيل الحساب",
  rows,
  headers = ["البيان", "الأساس / المعادلة", "القيمة"],
}: {
  title?: string;
  rows: BreakdownRow[];
  headers?: [string, string, string];
}) {
  if (!rows.length) return null;
  return (
    <div className="space-y-2 rounded-2xl border border-border bg-background/70 p-3">
      <div className="flex items-center gap-2 text-xs font-extrabold text-primary dark:text-secondary">
        <Calculator className="h-4 w-4 text-secondary" />
        <span>{title}</span>
      </div>
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-[360px] text-right text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/60 text-muted-foreground">
              <th className="px-3 py-2 font-bold">{headers[0]}</th>
              <th className="px-3 py-2 font-bold">{headers[1]}</th>
              <th className="px-3 py-2 text-left font-bold">{headers[2]}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row, idx) => (
              <tr
                key={`${row.item}-${idx}`}
                className={
                  row.highlight
                    ? "bg-secondary/10 font-extrabold text-foreground"
                    : "hover:bg-muted/30"
                }
              >
                <td className="px-3 py-2.5 font-semibold text-foreground">{row.item}</td>
                <td className="px-3 py-2.5 text-xs text-muted-foreground">{row.basis}</td>
                <td
                  className={`px-3 py-2.5 text-left font-bold tabular-nums whitespace-nowrap ${
                    row.isDanger
                      ? "text-destructive"
                      : row.highlight
                        ? "text-secondary"
                        : "text-foreground"
                  }`}
                >
                  {row.value}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function CalculatorLegalRefBox({
  title = "السند القانوني والمرجعية",
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-4 shadow-xs">
      <div className="flex items-center gap-2 border-b border-border pb-2 text-xs font-extrabold text-primary dark:text-secondary">
        <BookOpen className="h-4 w-4 text-secondary" />
        <span>{title}</span>
      </div>
      <div className="mt-2.5 text-xs leading-relaxed text-muted-foreground">{children}</div>
    </section>
  );
}

export function CalculatorDisclaimerBox({ disclaimer }: { disclaimer?: string }) {
  return (
    <p className="rounded-2xl border border-secondary/40 bg-secondary/10 px-3.5 py-2.5 text-xs leading-relaxed text-foreground sm:text-sm">
      ⚠️ {disclaimer || DISCLAIMER}
    </p>
  );
}

export function CalculatorHeaderCard({
  title,
  subtitle,
  kicker = "حاسبة قانونية استرشادية",
}: {
  title: string;
  subtitle?: string | null;
  kicker?: string;
  disclaimer?: string;
}) {
  return (
    <div className="overflow-hidden rounded-2xl bg-primary p-4 text-primary-foreground shadow-sm">
      <div className="flex items-center gap-2 text-xs font-bold text-secondary">
        <Scale className="h-4 w-4" />
        <span>{kicker}</span>
      </div>
      <h2 className="mt-1 text-lg font-extrabold sm:text-xl">{title}</h2>
      {subtitle && <p className="mt-1 text-xs leading-relaxed opacity-85 sm:text-sm">{subtitle}</p>}
    </div>
  );
}

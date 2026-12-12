import { useState } from "react";
import { Loader2, Printer, Share2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StoredFile } from "@/components/consultation-files";
import { CONSULTATION_STATUS } from "@/lib/consultation-rules";
import type { Consultation } from "@/hooks/useConsultations";
import { toast } from "sonner";

export function ConsultationList({
  rows,
  onArchive,
  archivingId,
}: {
  rows: Consultation[];
  onArchive?: (row: Consultation) => Promise<void> | void;
  archivingId?: string | null;
}) {
  const [confirmId, setConfirmId] = useState<string | null>(null);

  async function share(r: Consultation) {
    const text = `${r.tracking_number}\n${r.legal_opinion ?? ""}\nرأي أولي استرشادي لا يغني عن الاستشارة التفصيلية.`;
    try {
      if (navigator.share) await navigator.share({ title: "رأي المستشار القانوني", text });
      else {
        await navigator.clipboard.writeText(text);
        toast.success("تم نسخ الرأي");
      }
    } catch {
      /* user cancelled */
    }
  }
  function print(r: Consultation) {
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.documentElement.lang = "ar";
    w.document.documentElement.dir = "rtl";
    w.document.title = `المستشار — ${r.tracking_number}`;
    const content: [string, string][] = [
      ["h1", "منصة المستشار القانونية"],
      ["p", r.tracking_number],
      ["h2", "السؤال"],
      ["p", r.question],
      ["h2", "الرأي الأولي"],
      ["p", r.legal_opinion ?? ""],
      ["p", "رأي أولي استرشادي غير ملزم ولا يعد حكمًا قضائيًا."],
    ];
    for (const [tag, text] of content) {
      const el = w.document.createElement(tag);
      el.textContent = text;
      el.style.whiteSpace = "pre-wrap";
      w.document.body.append(el);
    }
    w.document.close();
    w.print();
  }

  return (
    <div className="space-y-3">
      {rows.map((r) => {
        const isBusy = archivingId === r.id;
        return (
          <article
            key={r.id}
            className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-[var(--soft-shadow)]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span dir="ltr" className="font-bold">
                  {r.tracking_number}
                </span>
                <span className="text-secondary">{CONSULTATION_STATUS[r.status] ?? r.status}</span>
              </div>

              {onArchive && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => setConfirmId((cur) => (cur === r.id ? null : r.id))}
                  aria-label={`حذف الاستشارة ${r.tracking_number}`}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/5 px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-500/15 dark:text-red-400 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>حذف</span>
                </button>
              )}
            </div>

            {onArchive && confirmId === r.id && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-red-500/35 bg-red-500/10 p-3 text-xs"
              >
                <p className="font-bold text-red-700 dark:text-red-300">
                  هل تريد إلغاء وأرشفة هذه الاستشارة وإخفاءها من قائمتك؟
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      void Promise.resolve(onArchive(r)).finally(() => setConfirmId(null));
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                    <span>{isBusy ? "جارٍ الحذف…" : "تأكيد الحذف"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => setConfirmId(null)}
                    className="inline-flex min-h-[40px] items-center rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-bold text-foreground hover:bg-muted transition-colors cursor-pointer"
                  >
                    تراجع
                  </button>
                </div>
              </div>
            )}

            <p className="text-xs text-muted-foreground">
              {r.is_paid ? "استشارة تفصيلية — ٢٬٠٠٠ ريال" : "الاستشارة الأولى المجانية"} ·{" "}
              {new Date(r.created_at).toLocaleDateString("ar-YE")}
            </p>
            {r.is_paid && (
              <p className="text-xs text-muted-foreground">
                {r.payment_status === "verified"
                  ? "تم اعتماد السداد"
                  : r.payment_status === "pending_review"
                    ? "إيصال السداد قيد المراجعة"
                    : r.payment_status === "rejected"
                      ? "لم يُعتمد إيصال السداد؛ تواصل مع المكتب"
                      : "بانتظار ترتيبات السداد مع المكتب"}
              </p>
            )}
            <p className="whitespace-pre-wrap break-words text-sm">{r.question}</p>
            <div className="flex flex-wrap gap-2">
              {r.attachments.map((p, i) => (
                <StoredFile key={p} path={p} label={`المرفق ${i + 1}`} />
              ))}
            </div>
            {r.status === "answered" && r.legal_opinion ? (
              <div className="space-y-3 border-t border-border pt-3">
                <h3 className="font-bold">الرأي الأولي من المكتب</h3>
                <p className="whitespace-pre-wrap break-words text-sm leading-7">
                  {r.legal_opinion}
                </p>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => print(r)}>
                    <Printer />
                    طباعة / PDF
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => share(r)}>
                    <Share2 />
                    مشاركة الرأي
                  </Button>
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                الزمن المستهدف للرد الأولي ٢٤ ساعة؛ قد يختلف بحسب المراجعة.
              </p>
            )}
          </article>
        );
      })}
    </div>
  );
}

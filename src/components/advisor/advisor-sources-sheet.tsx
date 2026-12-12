import { useEffect, useMemo, useState } from "react";
import { BookOpen, Check, Copy, ExternalLink, ShieldCheck, X } from "lucide-react";
import type { AdvisorGroundedSource } from "@/lib/project-knowledge-rag";
import { openStorageFile } from "@/lib/storage-url";

interface AdvisorSourcesSheetProps {
  open: boolean;
  sources: AdvisorGroundedSource[];
  onClose: () => void;
}

type TierFilter = "all" | "official" | "project";

export function AdvisorSourcesSheet({ open, sources, onClose }: AdvisorSourcesSheetProps) {
  const [filter, setFilter] = useState<TierFilter>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFilter("all");
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const counts = useMemo(() => {
    const official = sources.filter((s) => s.trustTier === 1).length;
    const project = sources.filter((s) => s.trustTier !== 1).length;
    return { all: sources.length, official, project };
  }, [sources]);

  const visibleSources = useMemo(() => {
    if (filter === "official") return sources.filter((s) => s.trustTier === 1);
    if (filter === "project") return sources.filter((s) => s.trustTier !== 1);
    return sources;
  }, [sources, filter]);

  const handleCopyExcerpt = async (src: AdvisorGroundedSource) => {
    const payload = [src.title, src.lawNumber || "", src.excerpt].filter(Boolean).join("\n");
    try {
      await navigator.clipboard.writeText(payload);
      setCopiedId(src.id);
      window.setTimeout(() => setCopiedId((cur) => (cur === src.id ? null : cur)), 1800);
    } catch {
      // ignore clipboard denial
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center lg:items-stretch lg:justify-end print:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="المصادر والمراجع المعتمدة"
    >
      <button
        type="button"
        aria-label="إغلاق لوحة المصادر"
        onClick={onClose}
        className="fixed inset-0 bg-black/60 transition-opacity"
      />

      <div className="relative z-10 flex h-[84dvh] max-h-[720px] w-full max-w-xl flex-col rounded-t-[24px] border-t border-[var(--gold-border)] bg-card shadow-2xl animate-in slide-in-from-bottom-6 duration-200 lg:h-full lg:max-h-none lg:max-w-md lg:rounded-t-none lg:rounded-r-none lg:border-t-0 lg:border-r lg:slide-in-from-left-6">
        {/* مقبض السحب على الجوال */}
        <div className="flex justify-center pt-3 pb-1 lg:hidden" aria-hidden="true">
          <span className="h-1.5 w-10 rounded-full bg-muted-foreground/30" />
        </div>

        {/* الترويسة */}
        <div className="flex items-center justify-between gap-2 border-b border-border/70 px-4 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-[var(--gold-wash)] text-[var(--gold-primary)]">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-base! leading-tight! font-extrabold text-foreground">
                المصادر والمراجع المعتمدة
              </h2>
              <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                {sources.length} مرجع موثق استندت إليه هذه الإجابة
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق المصادر"
            className="grid min-h-[44px] min-w-[44px] shrink-0 place-items-center rounded-[12px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-primary)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* تبويبات التصفية السريعة عند وجود أكثر من فئة */}
        {counts.official > 0 && counts.project > 0 ? (
          <div className="border-b border-border/60 px-4 py-2.5">
            <div className="grid grid-cols-3 gap-1 rounded-[12px] bg-muted/60 p-1">
              {(
                [
                  ["all", `الكل (${counts.all})`],
                  ["official", `تشريع رسمي (${counts.official})`],
                  ["project", `المكتبة والمنصة (${counts.project})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`min-h-[38px] rounded-[9px] px-2 text-xs font-bold transition-colors whitespace-nowrap tabular-nums ${
                    filter === key
                      ? "bg-card text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {/* قائمة المصادر بوضوح وبدون تكديس صناديق داخل صناديق */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-2">
          {visibleSources.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <BookOpen className="h-8 w-8 text-muted-foreground/50" />
              <p className="mt-2 text-xs font-bold text-foreground">
                لا توجد مراجع ضمن هذا التصنيف
              </p>
            </div>
          ) : (
            <ol className="divide-y divide-border/70">
              {visibleSources.map((src, idx) => {
                const isCopied = copiedId === src.id;
                const tierLabel =
                  src.trustTier === 1
                    ? "مرجع رسمي · أولوية عليا"
                    : src.trustTier === 2
                      ? "مرجع معتمد بالمنصة"
                      : "محتوى توعوي وبحثي";

                return (
                  <li key={`${src.id}-${idx}`} className="py-4 space-y-2">
                    {/* بيانات وصفية نظيفة بدون كبسولات مزدحمة */}
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                      <span
                        className={`font-bold ${
                          src.trustTier === 1
                            ? "text-emerald-700 dark:text-emerald-400"
                            : "text-[var(--gold-primary)]"
                        }`}
                      >
                        {src.originLabel}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{tierLabel}</span>
                      {src.articleNumber ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-foreground tabular-nums">
                            المادة ({src.articleNumber})
                          </span>
                        </>
                      ) : null}
                    </div>

                    <h3 className="text-sm font-extrabold leading-snug text-foreground">
                      {src.title}
                    </h3>

                    {src.lawNumber || src.officialSource ? (
                      <p className="text-xs font-medium text-muted-foreground">
                        {[src.lawNumber, src.officialSource].filter(Boolean).join(" · ")}
                      </p>
                    ) : null}

                    <div className="rounded-[12px] border border-border/60 bg-background/70 p-3 text-xs leading-7 text-foreground/90 whitespace-pre-line">
                      {src.excerpt}
                    </div>

                    {src.adenDivergenceNote ? (
                      <div className="rounded-[10px] border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed font-semibold text-amber-900 dark:text-amber-200">
                        ⚠️ اختلاف تشريعي (صنعاء مقابل عدن): {src.adenDivergenceNote}
                      </div>
                    ) : null}

                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => void handleCopyExcerpt(src)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] border border-border/80 bg-background px-3 text-xs font-bold text-foreground transition-colors hover:border-[var(--gold-primary)] whitespace-nowrap"
                      >
                        {isCopied ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span>تم النسخ</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                            <span>نسخ النص</span>
                          </>
                        )}
                      </button>

                      {src.fileUrl ? (
                        <button
                          type="button"
                          onClick={() => void openStorageFile(src.fileUrl!)}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] bg-[var(--gold-wash)] px-3 text-xs font-bold text-[var(--gold-primary)] transition-colors hover:opacity-90 whitespace-nowrap"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          <span>فتح الملف المرفق</span>
                        </button>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}

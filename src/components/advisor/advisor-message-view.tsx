import { useState } from "react";
import { Check, ChevronLeft, Copy, Scale, ShieldCheck } from "lucide-react";
import { parseAdvisorMessageBlocks, parseInlineBoldSegments } from "@/lib/advisor-format";
import type { AdvisorGroundedSource } from "@/lib/project-knowledge-rag";

function InlineFormattedText({ text }: { text: string }) {
  const segments = parseInlineBoldSegments(text);
  return (
    <>
      {segments.map((seg, idx) =>
        seg.bold ? (
          <strong key={idx} className="font-extrabold text-foreground">
            {seg.text}
          </strong>
        ) : (
          <span key={idx}>{seg.text}</span>
        ),
      )}
    </>
  );
}

export function AdvisorFormattedMessage({ content }: { content: string }) {
  const blocks = parseAdvisorMessageBlocks(content);
  if (blocks.length === 0) return null;

  return (
    <div className="space-y-3.5 break-words text-[15px] leading-8 text-foreground">
      {blocks.map((block, idx) => {
        if (block.type === "heading") {
          return (
            <h3
              key={idx}
              className="pt-1 first:pt-0 text-[15px] font-extrabold tracking-tight text-[var(--text-gold)]"
            >
              {block.text}
            </h3>
          );
        }

        if (block.type === "quote") {
          return (
            <blockquote
              key={idx}
              className="rounded-[12px] border border-[var(--gold-border)] bg-[var(--gold-wash)]/65 px-4 py-3 text-sm leading-7 text-foreground"
            >
              <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold text-[var(--gold-primary)]">
                <Scale className="h-3.5 w-3.5 shrink-0" />
                <span>نص مقتبس للمراجعة</span>
              </div>
              {block.lines.map((line, lineIdx) => (
                <p key={lineIdx} className={lineIdx > 0 ? "mt-1.5" : ""}>
                  <InlineFormattedText text={line} />
                </p>
              ))}
            </blockquote>
          );
        }

        if (block.type === "ul") {
          return (
            <ul key={idx} className="space-y-2 pr-4 list-disc marker:text-[var(--gold-primary)]">
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx} className="leading-7">
                  <InlineFormattedText text={item} />
                </li>
              ))}
            </ul>
          );
        }

        if (block.type === "ol") {
          return (
            <ol
              key={idx}
              className="space-y-2 pr-5 list-decimal marker:font-bold marker:text-[var(--gold-primary)]"
            >
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx} className="leading-7">
                  <InlineFormattedText text={item} />
                </li>
              ))}
            </ol>
          );
        }

        if (block.type === "notice") {
          return (
            <div
              key={idx}
              className="rounded-[12px] border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs leading-relaxed font-semibold text-amber-900 dark:text-amber-200"
            >
              <InlineFormattedText text={block.text} />
            </div>
          );
        }

        return (
          <p key={idx} className="whitespace-pre-line leading-7">
            <InlineFormattedText text={block.text} />
          </p>
        );
      })}
    </div>
  );
}

interface AdvisorAssistantCardProps {
  content: string;
  sources?: AdvisorGroundedSource[];
  onOpenSources: (sources: AdvisorGroundedSource[]) => void;
}

export function AdvisorAssistantCard({
  content,
  sources,
  onOpenSources,
}: AdvisorAssistantCardProps) {
  const [copied, setCopied] = useState(false);
  const hasSources = Boolean(sources && sources.length > 0);
  const primarySource = sources?.[0];

  const handleCopy = async () => {
    if (!content.trim()) return;
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <article className="rounded-[16px] border border-border/70 bg-card px-4 py-4 sm:px-5 sm:py-5 shadow-[var(--soft-shadow)]">
      <div className="mb-4 flex items-center gap-2 text-xs font-bold text-text-gold"><Scale className="h-4 w-4" /><span>المستشار · التحليل القانوني</span></div>
      {content ? (
        <AdvisorFormattedMessage content={content} />
      ) : (
        <div className="flex items-center gap-2.5 py-1 text-sm text-muted-foreground">
          <Scale className="h-4 w-4 shrink-0 animate-pulse text-[var(--gold-primary)]" />
          <span>يبحث في التشريعات اليمنية ومراجع المنصة ويصوغ الإجابة…</span>
        </div>
      )}

      {content ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
          {hasSources && sources ? (
            <button
              type="button"
              onClick={() => onOpenSources(sources)}
              className="group flex min-h-[44px] min-w-0 max-w-full flex-1 items-center justify-between gap-2 rounded-[12px] bg-[var(--gold-wash)]/70 px-3 text-right transition-colors hover:bg-[var(--gold-wash)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-primary)] sm:flex-initial"
            >
              <span className="flex min-w-0 items-center gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 text-secondary" />
                <span className="min-w-0">
                  <span className="block text-xs font-extrabold text-foreground whitespace-nowrap tabular-nums">
                    المصادر المعتمدة ({sources.length})
                  </span>
                  {primarySource ? (
                    <span className="block max-w-[200px] truncate text-[11px] text-muted-foreground sm:max-w-[280px]">
                      {primarySource.title}
                    </span>
                  ) : null}
                </span>
              </span>
              <ChevronLeft className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-x-0.5" />
            </button>
          ) : (
            <span className="text-[11px] text-muted-foreground">
              المستشار القانوني الذكي · صنعاء
            </span>
          )}

          <button
            type="button"
            onClick={() => void handleCopy()}
            aria-label="نسخ الإجابة"
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-[12px] border border-border/70 bg-background px-3 text-xs font-bold text-muted-foreground transition-colors hover:border-[var(--gold-primary)] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-primary)] whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-secondary" />
                <span className="text-secondary">تم النسخ</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>نسخ</span>
              </>
            )}
          </button>
        </div>
      ) : null}
    </article>
  );
}

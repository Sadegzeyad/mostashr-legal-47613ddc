import { useState } from "react";
import { toast } from "sonner";
import {
  BookOpen,
  ChevronDown,
  Copy,
  Printer,
  Share2,
  ShieldCheck,
  Scale,
  Siren,
} from "lucide-react";
import { LEGAL_GUIDES, type LegalGuide } from "@/lib/legal-guides";

export function LegalGuideView({ guideId }: { guideId: string }) {
  const guide: LegalGuide | undefined = LEGAL_GUIDES[guideId];
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    [guide?.sections[0]?.id ?? ""]: true,
  });

  if (!guide) {
    return null;
  }

  const toggleSection = (id: string) => {
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const expandAll = () => {
    const all: Record<string, boolean> = {};
    guide.sections.forEach((s) => (all[s.id] = true));
    setOpenSections(all);
  };

  const copyGuide = async () => {
    const text =
      `${guide.title}\n${guide.badge}\n${guide.description}\n\n` +
      guide.sections
        .map(
          (s, i) =>
            `${s.title}\nالسند القانوني: ${s.lawBasis}\n${s.summary}\n` +
            s.points.map((p) => `• ${p}`).join("\n") +
            (s.tips ? `\nإرشادات عملية:\n` + s.tips.map((t) => `💡 ${t}`).join("\n") : ""),
        )
        .join("\n\n---\n\n") +
      `\n\nمنصة المُستشار القانونية — اليمن`;

    if (navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      toast.success("تم نسخ محتوى الدليل بالكامل للحافظة");
    }
  };

  const shareGuide = async () => {
    if (navigator.share) {
      await navigator
        .share({
          title: guide.title,
          text: guide.description,
          url: window.location.href,
        })
        .catch(() => {});
    } else {
      await copyGuide();
    }
  };

  const GuideIcon =
    guide.id === "know_rights" ? ShieldCheck : guide.id === "courts_guide" ? Scale : Siren;

  return (
    <div className="space-y-6">
      {/* Header Info */}
      <section className="rounded-2xl border border-border bg-card p-5 text-center shadow-[var(--soft-shadow)]">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-gold-wash text-secondary">
          <GuideIcon className="h-9 w-9" />
        </span>
        <span className="mt-3 inline-block rounded-full bg-secondary/10 px-3 py-1 text-xs font-bold text-secondary">
          {guide.badge}
        </span>
        <h2 className="mt-2 text-xl font-extrabold text-foreground">{guide.title}</h2>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{guide.description}</p>
      </section>

      {/* Accordion Sections */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1 text-xs text-muted-foreground">
          <span>المحاور النظامية ({guide.sections.length})</span>
          <button
            type="button"
            onClick={expandAll}
            className="font-bold text-secondary hover:underline"
          >
            فتح كافة المحاور
          </button>
        </div>

        {guide.sections.map((section) => {
          const isOpen = !!openSections[section.id];
          return (
            <div
              key={section.id}
              className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-all"
            >
              <button
                type="button"
                onClick={() => toggleSection(section.id)}
                className="flex w-full items-center justify-between p-4 text-right transition-colors hover:bg-muted/30"
              >
                <div className="space-y-1">
                  <span className="block text-[11px] font-semibold text-secondary">
                    {section.lawBasis}
                  </span>
                  <h3 className="text-sm font-extrabold text-foreground">{section.title}</h3>
                </div>
                <ChevronDown
                  className={`h-5 w-5 shrink-0 text-muted-foreground transition-transform duration-200 ${
                    isOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {isOpen && (
                <div className="border-t border-border bg-background/50 p-4 pt-3 text-xs leading-relaxed">
                  <p className="font-semibold text-foreground">{section.summary}</p>

                  <ul className="mt-3 list-inside list-disc space-y-1.5 text-muted-foreground">
                    {section.points.map((pt, i) => (
                      <li key={i}>{pt}</li>
                    ))}
                  </ul>

                  {section.tips && section.tips.length > 0 && (
                    <div className="mt-3.5 space-y-1 rounded-xl border border-secondary/30 bg-gold-wash p-3">
                      <p className="font-bold text-foreground">💡 توجيه عملي مباشر:</p>
                      <ul className="list-inside list-disc space-y-1 text-muted-foreground">
                        {section.tips.map((tip, i) => (
                          <li key={i}>{tip}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Action Buttons */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm print:hidden">
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={copyGuide}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-border py-2.5 text-xs font-bold text-foreground transition-colors hover:bg-muted"
          >
            <Copy className="h-3.5 w-3.5 text-secondary" />
            نسخ الدليل
          </button>
          <button
            type="button"
            onClick={() => {
              expandAll();
              setTimeout(() => window.print(), 100);
            }}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-border py-2.5 text-xs font-bold text-foreground transition-colors hover:bg-muted"
          >
            <Printer className="h-3.5 w-3.5 text-secondary" />
            طباعة PDF
          </button>
          <button
            type="button"
            onClick={shareGuide}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-border py-2.5 text-xs font-bold text-foreground transition-colors hover:bg-muted"
          >
            <Share2 className="h-3.5 w-3.5 text-secondary" />
            مشاركة
          </button>
        </div>
      </section>

      {/* Footer disclaimer */}
      <footer className="rounded-xl border border-border bg-muted/40 p-3 text-[11px] leading-relaxed text-muted-foreground">
        <b>تنبيه نظامي:</b> {guide.disclaimer}
      </footer>
    </div>
  );
}

import { useEffect } from "react";
import { X, PlayCircle } from "lucide-react";
import { MediaCenterView } from "@/components/media/MediaCenterView";

interface MediaCenterModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultTab?: "videos" | "posts";
}

export function MediaCenterModal({
  open,
  onOpenChange,
  defaultTab = "videos",
}: MediaCenterModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onOpenChange]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div
        dir="rtl"
        className="relative flex flex-col h-[94vh] w-full max-w-4xl rounded-3xl border border-[var(--gold-border)] bg-[var(--bg-body)] shadow-2xl overflow-hidden"
      >
        {/* شريط الإغلاق العلوي */}
        <div className="flex items-center justify-between border-b border-[var(--gold-border)] bg-card px-4 py-3 shrink-0">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--gold-wash)] text-[var(--gold-primary)]">
              <PlayCircle className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-black text-foreground">المركز الإعلامي والمنشورات</h2>
              <span className="text-[10px] text-muted-foreground">
                مقاطع توعوية وشورتات حقوقية ومقالات قانونية متجددة
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="إغلاق النافذة"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-secondary/50 text-muted-foreground hover:bg-secondary hover:text-foreground transition active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* جسم النافذة القابل للتمرير */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <MediaCenterView initialTab={defaultTab} />
        </div>
      </div>
    </div>
  );
}

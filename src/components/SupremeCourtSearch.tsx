import { useState, useRef, useEffect } from "react";
import { ExternalLink } from "lucide-react";

const OFFICIAL_PORTAL_URL = "https://ysc.org.ye/Search.aspx";
const VIRTUAL_DESKTOP_WIDTH = 980;
const VIRTUAL_IFRAME_HEIGHT = 720;

export function SupremeCourtSearch() {
  const iframeContainerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState<number>(VIRTUAL_DESKTOP_WIDTH);

  useEffect(() => {
    const el = iframeContainerRef.current;
    if (!el) return;

    const updateWidth = () => {
      if (el.clientWidth > 0) {
        setContainerWidth(el.clientWidth);
      }
    };

    updateWidth();
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(updateWidth);
      observer.observe(el);
      return () => observer.disconnect();
    }
  }, []);

  const autoFitScale = containerWidth > 0 ? Math.min(1, containerWidth / VIRTUAL_DESKTOP_WIDTH) : 1;
  const scaledHeight = Math.max(460, Math.round(VIRTUAL_IFRAME_HEIGHT * autoFitScale));

  return (
    <div className="space-y-3">
      <div
        ref={iframeContainerRef}
        className="relative w-full overflow-hidden rounded-2xl border border-[var(--gold-border)] bg-white shadow-sm"
        style={{ height: `${scaledHeight}px` }}
      >
        <div
          style={{
            width: `${VIRTUAL_DESKTOP_WIDTH}px`,
            height: `${VIRTUAL_IFRAME_HEIGHT}px`,
            transform: `scale(${autoFitScale})`,
            transformOrigin: "top right",
          }}
        >
          <iframe
            src={OFFICIAL_PORTAL_URL}
            title="صفحة الاستعلام في المحكمة العليا"
            className="h-full w-full border-0 bg-white"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
          />
        </div>
      </div>

      <div className="flex justify-center">
        <a
          href={OFFICIAL_PORTAL_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--gold-border)] bg-card px-4 py-2 text-xs font-bold text-foreground hover:border-[var(--gold-primary)] hover:text-[var(--gold-primary)] transition"
        >
          <ExternalLink className="h-4 w-4 text-[var(--gold-primary)]" />
          <span>فتح صفحة المحكمة العليا في نافذة جديدة</span>
        </a>
      </div>
    </div>
  );
}

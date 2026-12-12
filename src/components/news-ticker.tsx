import { useState, useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Megaphone, ArrowLeft, X, ExternalLink } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SEEN_KEY } from "@/components/side-drawer";

export interface AnnouncementData {
  id: string;
  text: string;
  link?: string | null;
  badge?: string;
  updatedAt?: string | null;
}

export const DISMISS_KEY = "almostashar_ticker_dismissed_id";

function getInitialDismissedId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(DISMISS_KEY);
  } catch {
    return null;
  }
}

export function NewsTickerBar() {
  const [dismissedId, setDismissedId] = useState<string | null>(getInitialDismissedId);
  const [seenTimestamp, setSeenTimestamp] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      return window.localStorage.getItem(SEEN_KEY);
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const syncStorage = () => {
      try {
        const storedDismiss = window.localStorage.getItem(DISMISS_KEY);
        if (storedDismiss) setDismissedId(storedDismiss);
        const storedSeen = window.localStorage.getItem(SEEN_KEY);
        if (storedSeen) setSeenTimestamp(storedSeen);
      } catch {
        // ignore storage access errors
      }
    };

    syncStorage();
    window.addEventListener("storage", syncStorage);
    window.addEventListener("almostashar:notifications_read", syncStorage);
    return () => {
      window.removeEventListener("storage", syncStorage);
      window.removeEventListener("almostashar:notifications_read", syncStorage);
    };
  }, []);

  const { data: announcement } = useQuery<AnnouncementData | null>({
    queryKey: ["news-ticker-announcement"],
    queryFn: async () => {
      // قصر استعلام الشريط حصرياً على الإعلانات العامة للإدارة من جدول app_settings (key = 'announcement')
      try {
        const { data: settingData } = await supabase
          .from("app_settings")
          .select("value, updated_at")
          .eq("key", "announcement")
          .maybeSingle();

        if (settingData?.value && typeof settingData.value === "object") {
          const val = settingData.value as {
            text?: string;
            link?: string;
            badge?: string;
            active?: boolean;
            id?: string;
          };
          if (val.active !== false && val.text && val.text.trim().length > 0) {
            return {
              id: val.id || `setting_announcement_${settingData.updated_at || "v1"}`,
              text: val.text.trim(),
              link: val.link || null,
              badge: val.badge || "تنويه",
              updatedAt: settingData.updated_at ?? null,
            };
          }
        }
      } catch {
        // ignore
      }

      return null;
    },
    staleTime: 5 * 60_000,
  });

  const isMarkedRead = Boolean(
    announcement?.updatedAt &&
    seenTimestamp &&
    new Date(seenTimestamp).getTime() >= new Date(announcement.updatedAt).getTime(),
  );

  // إذا لم يكن هناك إعلان عام أو كان مقروءاً أو تم إغلاقه بشكل دائم في localStorage، يُخفى الشريط نهائياً
  if (!announcement || (dismissedId && dismissedId === announcement.id) || isMarkedRead) {
    return null;
  }

  const handleDismiss = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDismissedId(announcement.id);
    try {
      window.localStorage.setItem(DISMISS_KEY, announcement.id);
    } catch {
      // ignore
    }
  };

  const isInternal = !!announcement.link?.startsWith("/");

  const ContentBody = (
    <div className="flex flex-1 items-center gap-2 min-w-0 overflow-hidden text-xs">
      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--gold-primary)] px-2 py-0.5 text-[10px] font-black text-[#050a15] shrink-0 shadow-xs">
        <Megaphone className="h-3 w-3 stroke-[2.2]" />
        <span>{announcement.badge || "تنويه"}</span>
      </span>

      <p
        className="flex-1 truncate font-medium text-foreground leading-normal"
        title={announcement.text}
      >
        {announcement.text}
      </p>

      {announcement.link && (
        <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[var(--gold-primary)] hover:underline shrink-0">
          <span>التفاصيل</span>
          {isInternal ? <ArrowLeft className="h-3 w-3" /> : <ExternalLink className="h-3 w-3" />}
        </span>
      )}
    </div>
  );

  return (
    <aside
      aria-label="شريط التنبيهات والإعلانات"
      className="relative z-30 border-b border-[var(--gold-border)] bg-[var(--gold-wash)] px-3 py-1.5 text-foreground transition-all duration-200"
    >
      <div className="mx-auto flex max-w-2xl items-center justify-between gap-2">
        {announcement.link ? (
          isInternal ? (
            <Link
              to={announcement.link as never}
              className="flex-1 min-w-0 hover:opacity-90 transition-opacity"
            >
              {ContentBody}
            </Link>
          ) : (
            <a
              href={announcement.link}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 min-w-0 hover:opacity-90 transition-opacity"
            >
              {ContentBody}
            </a>
          )
        ) : (
          ContentBody
        )}

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="إغلاق التنويه"
          title="إغلاق"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-[var(--gold-wash)] hover:text-foreground transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </aside>
  );
}

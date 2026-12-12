import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type TouchEvent,
} from "react";
import {
  X,
  Heart,
  Share2,
  Eye,
  Calendar,
  Volume2,
  VolumeX,
  Play,
  MessageSquare,
  Sparkles,
  ChevronUp,
  ChevronDown,
} from "lucide-react";
import { toast } from "sonner";
import { type VideoItem, getYouTubeEmbedUrl, incrementVideoViews } from "@/lib/media-center";

interface ReelsPlayerProps {
  video: VideoItem;
  videos?: VideoItem[];
  onClose: () => void;
  onViewsUpdated?: (videoId: string, updatedViews: number) => void;
}

export function ReelsPlayer({ video, videos, onClose, onViewsUpdated }: ReelsPlayerProps) {
  const playlist = useMemo(() => {
    if (videos && videos.length > 0) return videos;
    return [video];
  }, [videos, video]);

  const initialIdx = useMemo(() => {
    const found = playlist.findIndex((item) => item.id === video.id);
    return found >= 0 ? found : 0;
  }, [playlist, video.id]);

  const [activeReelIndex, setActiveReelIndex] = useState<number>(initialIdx);
  const [likedVideoIds, setLikedVideoIds] = useState<Record<string, boolean>>({});
  const [viewsById, setViewsById] = useState<Record<string, number>>(() =>
    Object.fromEntries(playlist.map((item) => [item.id, item.views || 0])),
  );
  const [isMuted, setIsMuted] = useState<boolean>(false);

  const feedRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<(HTMLElement | null)[]>([]);
  const viewedIdsRef = useRef<Set<string>>(new Set());
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    setActiveReelIndex(initialIdx);
    const slideEl = slideRefs.current[initialIdx];
    if (slideEl && typeof slideEl.scrollIntoView === "function") {
      slideEl.scrollIntoView({ behavior: "auto", block: "start" });
    }
  }, [initialIdx]);

  const currentVideo = playlist[activeReelIndex] ?? video;

  // زيادة عدد المشاهدات تلقائياً عند فتح أو تمرير الفيديو النشط
  useEffect(() => {
    if (!currentVideo || viewedIdsRef.current.has(currentVideo.id)) return;
    viewedIdsRef.current.add(currentVideo.id);
    void incrementVideoViews(currentVideo.id, currentVideo.views).then((updated) => {
      setViewsById((prev) => ({ ...prev, [currentVideo.id]: updated }));
      onViewsUpdated?.(currentVideo.id, updated);
    });
  }, [currentVideo, onViewsUpdated]);

  const scrollToReel = useCallback(
    (targetIndex: number) => {
      if (playlist.length === 0) return;
      const wrapped = (targetIndex + playlist.length) % playlist.length;
      setActiveReelIndex(wrapped);
      const slideEl = slideRefs.current[wrapped];
      if (slideEl && typeof slideEl.scrollIntoView === "function") {
        slideEl.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    },
    [playlist.length],
  );

  const stepReel = useCallback(
    (direction: "next" | "prev") => {
      if (playlist.length <= 1) return;
      scrollToReel(direction === "next" ? activeReelIndex + 1 : activeReelIndex - 1);
    },
    [playlist.length, activeReelIndex, scrollToReel],
  );

  // إغلاق بمفتاح Escape والتنقل بـ ArrowUp / ArrowDown
  useEffect(() => {
    const handleWindowKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowDown" && playlist.length > 1) {
        e.preventDefault();
        stepReel("next");
      } else if (e.key === "ArrowUp" && playlist.length > 1) {
        e.preventDefault();
        stepReel("prev");
      }
    };
    window.addEventListener("keydown", handleWindowKeyDown);
    return () => window.removeEventListener("keydown", handleWindowKeyDown);
  }, [onClose, playlist.length, stepReel]);

  const handleFeedScroll = () => {
    const rootEl = feedRef.current;
    if (!rootEl || rootEl.clientHeight <= 0) return;
    const idx = Math.round(rootEl.scrollTop / rootEl.clientHeight);
    if (idx >= 0 && idx < playlist.length && idx !== activeReelIndex) {
      setActiveReelIndex(idx);
    }
  };

  const handleFeedTouchStart = (e: TouchEvent<HTMLElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleFeedTouchEnd = (e: TouchEvent<HTMLElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || playlist.length <= 1) return;
    const touch = e.changedTouches[0] ?? e.touches[0];
    if (!touch) return;

    const deltaY = touch.clientY - start.y;
    const deltaX = touch.clientX - start.x;
    if (Math.abs(deltaY) >= 45 && Math.abs(deltaY) >= Math.abs(deltaX)) {
      stepReel(deltaY < 0 ? "next" : "prev");
    }
  };

  const handleFeedKeyDown = (e: ReactKeyboardEvent<HTMLElement>) => {
    if (playlist.length <= 1) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      e.stopPropagation();
      stepReel("next");
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      e.stopPropagation();
      stepReel("prev");
    }
  };

  const handleToggleLike = (item: VideoItem) => {
    setLikedVideoIds((prev) => {
      const next = !prev[item.id];
      toast.success(next ? "تم الإعجاب بالفيديو!" : "تم إلغاء الإعجاب");
      return { ...prev, [item.id]: next };
    });
  };

  const handleShare = async (item: VideoItem) => {
    const shareData = {
      title: item.title,
      text: `${item.title} - منصة المُستشار القانونية`,
      url: item.video_url || window.location.href,
    };
    try {
      if (navigator.share && navigator.canShare && navigator.canShare(shareData)) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(window.location.href);
        toast.success("تم نسخ رابط الفيديو إلى الحافظة!");
      }
    } catch {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("تم نسخ الرابط بنجاح.");
    }
  };

  const handleConsultationShortcut = () => {
    toast.info("هل لديك استفسار حول هذا الموضوع؟ يمكنك طلب استشارة قانونية تخصصية فوراً.");
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={currentVideo.title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-md transition-all animate-in fade-in duration-200"
    >
      {/* حاوية الريلز العمودية ملء الشاشة (Vertical Reel Container 9:16) */}
      <div className="relative h-full w-full max-w-[440px] sm:h-[92vh] sm:rounded-3xl overflow-hidden bg-black flex flex-col justify-between shadow-2xl border border-white/10">
        {/* الشريط العلوي الشفاف مع مؤشر الترتيب وزر الإغلاق */}
        <div className="absolute top-0 inset-x-0 z-30 flex items-center justify-between p-4 bg-gradient-to-b from-black/80 via-black/40 to-transparent">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--gold-primary)]/20 px-2.5 py-1 text-[11px] font-bold text-[var(--gold-primary)] border border-[var(--gold-primary)]/30 backdrop-blur-sm">
              <Sparkles className="h-3 w-3" />
              فيديو توعوي قصير
            </span>
            <span
              data-testid="video-order-indicator"
              className="rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-bold text-white/90 border border-white/15 tabular-nums"
            >
              {activeReelIndex + 1} / {playlist.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق المشغل"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20 text-white hover:bg-white/30 backdrop-blur-md transition active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* شريط التمرير العمودي المستمر بين الفيديوهات */}
        <div
          ref={feedRef}
          data-testid="reels-feed"
          tabIndex={0}
          onScroll={handleFeedScroll}
          onTouchStart={handleFeedTouchStart}
          onTouchEnd={handleFeedTouchEnd}
          onKeyDown={handleFeedKeyDown}
          className="h-full w-full overflow-y-auto snap-y snap-mandatory scrollbar-none focus:outline-none"
        >
          {playlist.map((item, idx) => {
            const isActive = idx === activeReelIndex;
            const shouldRenderMedia = Math.abs(idx - activeReelIndex) <= 1;
            const youtubeEmbedUrl = getYouTubeEmbedUrl(item.video_url);
            const isDirectVideo =
              !youtubeEmbedUrl &&
              (item.video_url.endsWith(".mp4") ||
                item.video_url.endsWith(".webm") ||
                !item.video_url.includes("youtube"));
            const isLiked = Boolean(likedVideoIds[item.id]);
            const itemViews = viewsById[item.id] ?? item.views ?? 0;
            const likesCount = Math.floor((item.views || 100) * 0.12) + (isLiked ? 1 : 0);

            return (
              <section
                key={item.id}
                ref={(el) => {
                  slideRefs.current[idx] = el;
                }}
                role="region"
                aria-label={item.title}
                data-reel-index={idx}
                data-active={isActive ? "true" : "false"}
                className="relative h-full w-full shrink-0 snap-start snap-always overflow-hidden bg-black flex items-center justify-center"
              >
                {/* مساحة عرض الفيديو */}
                <div className="relative h-full w-full flex items-center justify-center overflow-hidden">
                  {shouldRenderMedia ? (
                    youtubeEmbedUrl ? (
                      <iframe
                        src={youtubeEmbedUrl}
                        title={item.title}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        className="h-full w-full border-0 object-cover"
                      />
                    ) : isDirectVideo ? (
                      <video
                        src={item.video_url}
                        poster={item.thumbnail_url}
                        autoPlay={isActive}
                        playsInline
                        loop
                        muted={isMuted}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="relative h-full w-full">
                        <img
                          src={item.thumbnail_url}
                          alt={item.title}
                          className="h-full w-full object-cover opacity-80"
                        />
                        <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                          <a
                            href={item.video_url}
                            target="_blank"
                            rel="noreferrer"
                            className="flex flex-col items-center gap-2 rounded-2xl bg-[var(--gold-primary)] px-5 py-3 font-bold text-white shadow-xl hover:opacity-95"
                          >
                            <Play className="h-6 w-6 fill-white" />
                            <span className="text-xs">مشاهدة الفيديو عبر المصدر الخارجي</span>
                          </a>
                        </div>
                      </div>
                    )
                  ) : (
                    <img
                      src={item.thumbnail_url}
                      alt={item.title}
                      className="h-full w-full object-cover opacity-80"
                    />
                  )}
                </div>

                {/* أزرار التفاعل والتنقل الجانبية */}
                <div className="absolute bottom-28 left-3 z-30 flex flex-col items-center gap-3.5 text-white">
                  {/* زر الإعجاب */}
                  <button
                    type="button"
                    onClick={() => handleToggleLike(item)}
                    aria-label="أعجبني"
                    className="group flex flex-col items-center gap-1"
                  >
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-full backdrop-blur-md transition active:scale-90 ${
                        isLiked
                          ? "bg-red-500 text-white shadow-lg shadow-red-500/40"
                          : "bg-black/50 text-white hover:bg-black/70 border border-white/20"
                      }`}
                    >
                      <Heart className={`h-5 w-5 transition ${isLiked ? "fill-white" : ""}`} />
                    </div>
                    <span className="text-[11px] font-bold drop-shadow tabular-nums">
                      {likesCount.toLocaleString("ar-YE")}
                    </span>
                  </button>

                  {/* زر الاستفسار / الاستشارة */}
                  <button
                    type="button"
                    onClick={handleConsultationShortcut}
                    aria-label="استشارة قانونية"
                    className="group flex flex-col items-center gap-1"
                  >
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70 border border-white/20 backdrop-blur-md transition active:scale-90">
                      <MessageSquare className="h-5 w-5" />
                    </div>
                    <span className="text-[11px] font-bold drop-shadow">استفسار</span>
                  </button>

                  {/* زر المشاركة */}
                  <button
                    type="button"
                    onClick={() => void handleShare(item)}
                    aria-label="مشاركة الفيديو"
                    className="group flex flex-col items-center gap-1"
                  >
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70 border border-white/20 backdrop-blur-md transition active:scale-90">
                      <Share2 className="h-5 w-5" />
                    </div>
                    <span className="text-[11px] font-bold drop-shadow">مشاركة</span>
                  </button>

                  {/* تحكم الصوت (للفيديوهات المباشرة) */}
                  {isDirectVideo && (
                    <button
                      type="button"
                      onClick={() => setIsMuted(!isMuted)}
                      aria-label={isMuted ? "تشغيل الصوت" : "كتم الصوت"}
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70 border border-white/20 backdrop-blur-md transition"
                    >
                      {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                    </button>
                  )}

                  {/* أزرار التنقل العمودي بين الريلز */}
                  {playlist.length > 1 && (
                    <div className="flex flex-col items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => stepReel("prev")}
                        aria-label="الفيديو السابق"
                        className="flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white border border-white/20 backdrop-blur-md hover:bg-black/75 transition active:scale-95"
                      >
                        <ChevronUp className="h-5 w-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => stepReel("next")}
                        aria-label="الفيديو التالي"
                        className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--gold-primary)] text-[#050a15] shadow-md hover:opacity-95 transition active:scale-95"
                      >
                        <ChevronDown className="h-5 w-5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* الشريط السفلي للعنوان والوصف والمعلومات */}
                <div
                  className="absolute bottom-0 inset-x-0 z-20 p-4 pt-10 text-white bg-gradient-to-t from-black/95 via-black/75 to-transparent text-right"
                  dir="rtl"
                >
                  <h2 className="text-sm font-black leading-snug line-clamp-2 text-white drop-shadow">
                    {item.title}
                  </h2>

                  {item.description && (
                    <p className="mt-1.5 text-xs text-white/80 line-clamp-2 leading-relaxed">
                      {item.description}
                    </p>
                  )}

                  <div className="mt-2.5 flex flex-wrap items-center gap-2.5 text-[11px] text-white/65">
                    <span className="inline-flex items-center gap-1">
                      <Eye className="h-3 w-3 text-[var(--gold-primary)]" />
                      <span>{itemViews.toLocaleString("ar-YE")} مشاهدة</span>
                    </span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      <span>{new Date(item.created_at).toLocaleDateString("ar-YE")}</span>
                    </span>
                    {item.duration && (
                      <>
                        <span>•</span>
                        <span>{item.duration}</span>
                      </>
                    )}
                    {playlist.length > 1 && (
                      <>
                        <span>•</span>
                        <span className="text-[var(--gold-primary)] font-bold">
                          اسحب للأعلى للفيديو التالي
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}

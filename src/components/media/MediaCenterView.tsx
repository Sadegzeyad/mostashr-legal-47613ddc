import { useState, useEffect, useCallback } from "react";
import {
  Play,
  FileText,
  Heart,
  Share2,
  Eye,
  Calendar,
  Search,
  User,
  ChevronDown,
  ChevronUp,
  Sparkles,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import {
  type VideoItem,
  type PostItem,
  fetchVideos,
  fetchPosts,
  togglePostLike,
  isPostLikedLocally,
} from "@/lib/media-center";
import { ReelsPlayer } from "./ReelsPlayer";

interface MediaCenterViewProps {
  initialTab?: "videos" | "posts";
}

export function MediaCenterView({ initialTab = "videos" }: MediaCenterViewProps) {
  const [activeTab, setActiveTab] = useState<"videos" | "posts">(initialTab);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedVideo, setSelectedVideo] = useState<VideoItem | null>(null);
  const [expandedPosts, setExpandedPosts] = useState<Record<string, boolean>>({});

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [vData, pData] = await Promise.all([fetchVideos(), fetchPosts()]);
      setVideos(vData);
      setPosts(pData);
    } catch (err) {
      console.warn("Failed to load media center data:", err);
      toast.error("تعذر تحديث المحتوى من الخادم، تم عرض المحتوى المحفوظ.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredVideos = videos.filter(
    (v) =>
      v.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (v.description && v.description.toLowerCase().includes(searchQuery.toLowerCase())),
  );

  const filteredPosts = posts.filter(
    (p) =>
      p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.author_name.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const handleViewsUpdated = useCallback((videoId: string, updatedViews: number) => {
    setVideos((prev) => prev.map((v) => (v.id === videoId ? { ...v, views: updatedViews } : v)));
  }, []);

  const toggleExpandPost = (id: string) => {
    setExpandedPosts((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const handleLikePost = async (post: PostItem) => {
    const { isLiked, newLikes } = await togglePostLike(post.id, post.likes);
    setPosts((prev) => prev.map((p) => (p.id === post.id ? { ...p, likes: newLikes } : p)));
    toast.success(isLiked ? "تم تسجيل إعجابك بالمنشور" : "تم إلغاء الإعجاب");
  };

  const handleSharePost = async (post: PostItem) => {
    const shareData = {
      title: post.title,
      text: `${post.title}\n\nبقلم: ${post.author_name}\nمنصة المُستشار القانونية`,
      url: window.location.href,
    };
    try {
      if (navigator.share && navigator.canShare && navigator.canShare(shareData)) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(`${post.title}\n${window.location.href}`);
        toast.success("تم نسخ رابط المنشور بنجاح!");
      }
    } catch {
      await navigator.clipboard.writeText(`${post.title}\n${window.location.href}`);
      toast.success("تم نسخ الرابط إلى الحافظة.");
    }
  };

  return (
    <div dir="rtl" className="w-full space-y-4">
      {/* الترويسة وشريط التبويبات */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[var(--gold-border)] bg-card p-4 shadow-[var(--soft-shadow)]">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--gold-wash)] text-[var(--gold-primary)]">
              <Sparkles className="h-4 w-4" />
            </span>
            <h1 className="text-base font-black text-foreground">المركز الإعلامي القانوني</h1>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            مقاطع فيديو توعوية قصيرة ومنشورات وقراءات قانونية متخصصة.
          </p>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-[var(--gold-border)]/60 bg-[var(--bg-body)] p-1">
          <button
            type="button"
            onClick={() => setActiveTab("videos")}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              activeTab === "videos"
                ? "bg-[var(--gold-primary)] text-[#050a15] shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>الفيديوهات ({videos.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("posts")}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              activeTab === "posts"
                ? "bg-[var(--gold-primary)] text-[#050a15] shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>المنشورات القانونية ({posts.length})</span>
          </button>
        </div>
      </div>

      {/* البحث والتحديث */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <label className="flex items-center gap-2 rounded-xl border border-[var(--gold-border)] bg-card px-3 py-1 shadow-sm focus-within:border-[var(--gold-primary)] transition">
            <Search className="h-4 w-4 text-[var(--gold-primary)] shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === "videos" ? "ابحث في الفيديوهات..." : "ابحث في المنشورات والمقالات..."
              }
              className="h-9 flex-1 bg-transparent text-xs outline-none text-foreground placeholder:text-muted-foreground"
            />
          </label>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          disabled={loading}
          aria-label="تحديث المحتوى"
          className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--gold-border)] bg-card text-muted-foreground hover:text-foreground hover:border-[var(--gold-primary)] transition disabled:opacity-50"
        >
          <RefreshCw
            className={`h-4 w-4 ${loading ? "animate-spin text-[var(--gold-primary)]" : ""}`}
          />
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl border border-[var(--gold-border)]/40 bg-card p-3"
            />
          ))}
        </div>
      ) : activeTab === "videos" ? (
        filteredVideos.length === 0 ? (
          <div className="rounded-2xl border border-[var(--gold-border)] bg-card p-8 text-center text-muted-foreground">
            <p className="text-sm font-bold">لا توجد مقاطع فيديو مطابقة للبحث</p>
            <p className="text-xs mt-1">جرّب كلمة بحث أخرى أو تحقق من الاتصال.</p>
          </div>
        ) : (
          /* قائمة الفيديوهات المصغرة وبجانبها العنوان — وعند النقر تفتح كريلز ملء الشاشة */
          <div
            data-testid="videos-thumbnail-list"
            className="grid grid-cols-1 md:grid-cols-2 gap-3"
          >
            {filteredVideos.map((video) => (
              <div
                key={video.id}
                onClick={() => setSelectedVideo(video)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedVideo(video);
                  }
                }}
                className="group flex items-center gap-3.5 rounded-2xl border border-[var(--gold-border)] bg-card p-3 text-right shadow-sm transition-all hover:border-[var(--gold-primary)] hover:shadow-md cursor-pointer active:scale-[0.99]"
              >
                {/* الصورة المصغرة للفيديو على اليمين */}
                <div className="relative h-24 w-28 shrink-0 overflow-hidden rounded-xl bg-black/80 border border-border/50">
                  <img
                    src={video.thumbnail_url}
                    alt={video.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105 opacity-90"
                  />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/30 group-hover:bg-black/15 transition">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--gold-primary)]/90 text-[#050a15] shadow-md transition group-hover:scale-110">
                      <Play className="h-4 w-4 fill-current ml-0.5" />
                    </span>
                  </div>
                  {video.duration && (
                    <span className="absolute bottom-1 left-1 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-mono text-white">
                      {video.duration}
                    </span>
                  )}
                </div>

                {/* العنوان والتفاصيل بجانب المصغرة */}
                <div className="flex-1 min-w-0 flex flex-col justify-between h-full py-0.5">
                  <div>
                    <h3 className="text-xs sm:text-sm font-extrabold text-foreground leading-snug line-clamp-2 group-hover:text-[var(--gold-primary)] transition">
                      {video.title}
                    </h3>
                    {video.description && (
                      <p className="mt-1 text-[11px] text-muted-foreground line-clamp-1 leading-relaxed">
                        {video.description}
                      </p>
                    )}
                  </div>

                  <div className="mt-2.5 flex items-center justify-between text-[10px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1 font-medium">
                      <Eye className="h-3 w-3 text-[var(--gold-primary)]" />
                      <span>{video.views.toLocaleString("ar-YE")} مشاهدة</span>
                    </span>

                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      <span>{new Date(video.created_at).toLocaleDateString("ar-YE")}</span>
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : filteredPosts.length === 0 ? (
        <div className="rounded-2xl border border-[var(--gold-border)] bg-card p-8 text-center text-muted-foreground">
          <p className="text-sm font-bold">لا توجد منشورات مطابقة للبحث</p>
          <p className="text-xs mt-1">يمكنك كتابة كلمة بحث أخرى أو إعادة التعيين.</p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredPosts.map((post) => {
            const isExpanded = Boolean(expandedPosts[post.id]);
            const liked = isPostLikedLocally(post.id);

            return (
              <article
                key={post.id}
                className="rounded-2xl border border-[var(--gold-border)] bg-card p-4 sm:p-5 shadow-sm transition hover:shadow-md"
              >
                <div className="flex items-center justify-between border-b border-border/50 pb-3 mb-3">
                  <div className="flex items-center gap-2.5">
                    {post.author_avatar ? (
                      <img
                        src={post.author_avatar}
                        alt={post.author_name}
                        referrerPolicy="no-referrer"
                        className="h-9 w-9 rounded-full object-cover border border-[var(--gold-border)]"
                      />
                    ) : (
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--gold-wash)] text-[var(--gold-primary)] border border-[var(--gold-border)]">
                        <User className="h-4 w-4" />
                      </div>
                    )}
                    <div>
                      <h4 className="text-xs font-bold text-foreground">{post.author_name}</h4>
                      <span className="text-[10px] text-muted-foreground inline-flex items-center gap-1">
                        <Calendar className="h-2.5 w-2.5" />
                        <span>{new Date(post.created_at).toLocaleDateString("ar-YE")}</span>
                      </span>
                    </div>
                  </div>

                  <span className="text-[11px] font-bold text-[var(--gold-primary)]">
                    قراءة قانونية
                  </span>
                </div>

                <h3 className="text-sm font-black text-foreground leading-snug">{post.title}</h3>

                <div className="mt-2.5 rounded-xl bg-[var(--bg-body)]/60 border border-border/60 p-3.5 text-xs text-foreground/90 leading-relaxed">
                  <p className={`whitespace-pre-wrap ${isExpanded ? "" : "line-clamp-4"}`}>
                    {post.content}
                  </p>

                  <button
                    type="button"
                    onClick={() => toggleExpandPost(post.id)}
                    className="mt-2.5 inline-flex min-h-[36px] items-center gap-1 text-[11px] font-bold text-[var(--gold-primary)] hover:underline"
                  >
                    <span>{isExpanded ? "عرض أقل" : "اقرأ المزيد..."}</span>
                    {isExpanded ? (
                      <ChevronUp className="h-3 w-3" />
                    ) : (
                      <ChevronDown className="h-3 w-3" />
                    )}
                  </button>
                </div>

                <div className="mt-3.5 flex items-center justify-between border-t border-border/50 pt-3">
                  <button
                    type="button"
                    onClick={() => void handleLikePost(post)}
                    className={`flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                      liked
                        ? "bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/30"
                        : "bg-secondary/40 text-muted-foreground hover:text-foreground hover:bg-secondary border border-transparent"
                    }`}
                  >
                    <Heart className={`h-4 w-4 ${liked ? "fill-red-500 text-red-500" : ""}`} />
                    <span>{liked ? "معجب" : "أعجبني"}</span>
                    <span className="text-[11px] font-mono">({post.likes})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleSharePost(post)}
                    className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:border-[var(--gold-primary)] transition"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    <span>مشاركة</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* مشغل الريلز ملء الشاشة عند فتح أي فيديو مع السحب العمودي المستمر */}
      {selectedVideo && (
        <ReelsPlayer
          video={selectedVideo}
          videos={filteredVideos}
          onClose={() => setSelectedVideo(null)}
          onViewsUpdated={handleViewsUpdated}
        />
      )}
    </div>
  );
}

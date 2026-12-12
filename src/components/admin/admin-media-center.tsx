import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  ExternalLink,
  Eye,
  FileText,
  Heart,
  ImagePlus,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  UserPlus,
  Video,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { uploadOptimizedMediaThumbnail } from "@/lib/image-upload";
import {
  DEFAULT_MEDIA_AUTHORS,
  type PostItem,
  type VideoItem,
  addMediaAuthor,
  createPost,
  createVideo,
  deletePost,
  deleteVideo,
  fetchMediaAuthors,
  fetchPosts,
  fetchVideos,
  getYouTubeEmbedUrl,
  removeMediaAuthor,
  updatePost,
  updateVideo,
} from "@/lib/media-center";
import { scrollToFirstError } from "@/lib/form-feedback";
import {
  FIELD_ERROR_RING,
  FieldErrorText,
  InlineFeedbackBanner,
} from "@/components/ui/action-feedback";
import {
  ADMIN_BTN_PRIMARY_CLS,
  ADMIN_BTN_SECONDARY_CLS,
  ADMIN_INPUT_CLS,
  ADMIN_SELECT_CLS,
  ADMIN_SELECTED_CARD_CLS,
  ADMIN_TEXTAREA_CLS,
  AdminInlineConfirm,
  AdminPanel,
  AdminSelectedIndicator,
  AdminStickyFormBar,
  scrollWorkspaceIntoView,
  useScrollIntoViewOnChange,
  type AdminFormFeedback,
} from "@/components/admin/admin-ui";

export function AdminMediaCenter() {
  const [activeTab, setActiveTab] = useState<"videos" | "posts">("videos");
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [authors, setAuthors] = useState<string[]>(DEFAULT_MEDIA_AUTHORS);
  const [loading, setLoading] = useState<boolean>(true);
  const [showAddPanel, setShowAddPanel] = useState<boolean>(false);
  const [editingVideoId, setEditingVideoId] = useState<string | null>(null);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [previewVideo, setPreviewVideo] = useState<VideoItem | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [videoTitle, setVideoTitle] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [videoThumbnail, setVideoThumbnail] = useState("");
  const [videoDescription, setVideoDescription] = useState("");
  const [videoViews] = useState(150);

  const [postTitle, setPostTitle] = useState("");
  const [postContent, setPostContent] = useState("");
  const [postAuthor, setPostAuthor] = useState<string>(DEFAULT_MEDIA_AUTHORS[0] ?? "");
  const [newAuthorName, setNewAuthorName] = useState("");
  const [addingAuthor, setAddingAuthor] = useState(false);

  const [saving, setSaving] = useState(false);
  const [uploadingThumb, setUploadingThumb] = useState(false);

  const [fieldErrs, setFieldErrs] = useState<Record<string, string>>({});
  const [formFeedback, setFormFeedback] = useState<AdminFormFeedback | null>(null);
  const [panelFeedback, setPanelFeedback] = useState<AdminFormFeedback | null>(null);
  const [authorFeedback, setAuthorFeedback] = useState<AdminFormFeedback | null>(null);

  const [addNonce, setAddNonce] = useState(0);
  const [previewNonce, setPreviewNonce] = useState(0);

  const videoTitleRef = useRef<HTMLInputElement | null>(null);
  const videoUrlRef = useRef<HTMLInputElement | null>(null);
  const postTitleRef = useRef<HTMLInputElement | null>(null);
  const postAuthorRef = useRef<HTMLSelectElement | null>(null);
  const postContentRef = useRef<HTMLTextAreaElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const addPanelRef = useRef<HTMLElement | null>(null);
  const previewPanelRef = useRef<HTMLElement | null>(null);

  useScrollIntoViewOnChange(showAddPanel ? addNonce : null, addPanelRef, showAddPanel);
  useScrollIntoViewOnChange(
    previewVideo ? `${previewVideo.id}-${previewNonce}` : null,
    previewPanelRef,
    Boolean(previewVideo),
  );

  const handleOpenPreview = (vid: VideoItem) => {
    setPreviewVideo(vid);
    setPreviewNonce((n) => n + 1);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    setPanelFeedback(null);
    try {
      const [vData, pData, aData] = await Promise.all([
        fetchVideos(),
        fetchPosts(),
        fetchMediaAuthors(),
      ]);
      setVideos(vData);
      setPosts(pData);
      setAuthors(aData);
      if (aData.length > 0) {
        setPostAuthor((prev) => (prev && aData.includes(prev) ? prev : aData[0]!));
      }
    } catch (err) {
      setPanelFeedback({
        tone: "error",
        title: "تعذّر تحميل بيانات المركز الإعلامي",
        message: err instanceof Error ? err.message : "حدث خطأ أثناء الاتصال بالخادم.",
        onRetry: () => void loadAll(),
        onDismiss: () => setPanelFeedback(null),
      });
      toast.error("تعذر تحميل البيانات من الخادم.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleAddAuthor = async () => {
    const clean = newAuthorName.trim();
    if (!clean) {
      setAuthorFeedback({
        tone: "error",
        message: "يرجى كتابة اسم الكاتب أولاً.",
        onDismiss: () => setAuthorFeedback(null),
      });
      return;
    }
    setAddingAuthor(true);
    setAuthorFeedback(null);
    try {
      const updated = await addMediaAuthor(clean);
      setAuthors(updated);
      setPostAuthor(clean);
      setNewAuthorName("");
      setAuthorFeedback({
        tone: "success",
        message: `تمت إضافة الكاتب «${clean}» وتحديده في القائمة.`,
        onDismiss: () => setAuthorFeedback(null),
      });
      toast.success(`تمت إضافة الكاتب "${clean}" وتحديده في القائمة.`);
    } catch {
      setAuthorFeedback({
        tone: "error",
        message: "تعذّر إضافة الكاتب الجديد.",
        onRetry: () => void handleAddAuthor(),
        onDismiss: () => setAuthorFeedback(null),
      });
      toast.error("تعذر إضافة الكاتب الجديد.");
    } finally {
      setAddingAuthor(false);
    }
  };

  const handleRemoveSelectedAuthor = async () => {
    if (!postAuthor || authors.length <= 1) return;
    setAuthorFeedback(null);
    try {
      const updated = await removeMediaAuthor(postAuthor);
      setAuthors(updated);
      setPostAuthor(updated[0] ?? "");
      setAuthorFeedback({
        tone: "info",
        message: "تمت إزالة الكاتب المحدد من القائمة.",
        onDismiss: () => setAuthorFeedback(null),
      });
      toast.success("تمت إزالة الكاتب من القائمة.");
    } catch {
      setAuthorFeedback({
        tone: "error",
        message: "تعذّر إزالة الكاتب من القائمة.",
        onDismiss: () => setAuthorFeedback(null),
      });
      toast.error("تعذر إزالة الكاتب.");
    }
  };

  const closeFormPanel = () => {
    setShowAddPanel(false);
    setEditingVideoId(null);
    setEditingPostId(null);
    setFormFeedback(null);
    setFieldErrs({});
  };

  const startEditVideo = (vid: VideoItem) => {
    setActiveTab("videos");
    setEditingVideoId(vid.id);
    setEditingPostId(null);
    setVideoTitle(vid.title);
    setVideoUrl(vid.video_url);
    setVideoThumbnail(vid.thumbnail_url);
    setVideoDescription(vid.description ?? "");
    setFieldErrs({});
    setFormFeedback(null);
    setShowAddPanel(true);
    setAddNonce((n) => n + 1);
  };

  const startEditPost = (post: PostItem) => {
    setActiveTab("posts");
    setEditingPostId(post.id);
    setEditingVideoId(null);
    setPostTitle(post.title);
    setPostContent(post.content);
    setPostAuthor(post.author_name || authors[0] || DEFAULT_MEDIA_AUTHORS[0]!);
    setFieldErrs({});
    setFormFeedback(null);
    setShowAddPanel(true);
    setAddNonce((n) => n + 1);
  };

  const submitVideo = async () => {
    if (saving || uploadingThumb) return;
    const errs: Record<string, string> = {};
    if (!videoTitle.trim()) {
      errs.videoTitle = "يرجى إدخال عنوان الفيديو.";
    }
    if (!videoUrl.trim()) {
      errs.videoUrl = "يرجى إدخال رابط المشاهدة (YouTube أو MP4).";
    }
    setFieldErrs(errs);
    if (Object.keys(errs).length > 0) {
      setFormFeedback({
        tone: "error",
        message: "يرجى استكمال الحقول المطلوبة المحددة.",
        onDismiss: () => setFormFeedback(null),
      });
      scrollToFirstError(Object.keys(errs), {
        videoTitle: videoTitleRef.current,
        videoUrl: videoUrlRef.current,
      });
      return;
    }

    setSaving(true);
    setFormFeedback(null);
    try {
      const thumb =
        videoThumbnail.trim() ||
        "https://images.unsplash.com/photo-1450133064473-71024230f91b?auto=format&fit=crop&w=600&q=80";

      if (editingVideoId) {
        const updated = await updateVideo(editingVideoId, {
          title: videoTitle.trim(),
          video_url: videoUrl.trim(),
          thumbnail_url: thumb,
          description: videoDescription.trim(),
        });
        setVideos((prev) => prev.map((v) => (v.id === updated.id ? updated : v)));
        if (previewVideo?.id === updated.id) setPreviewVideo(updated);
        closeFormPanel();
        setVideoTitle("");
        setVideoUrl("");
        setVideoThumbnail("");
        setVideoDescription("");
        setPanelFeedback({
          tone: "success",
          message: `تم تحديث مقطع الفيديو «${updated.title}» في قاعدة البيانات السحابية.`,
          onDismiss: () => setPanelFeedback(null),
        });
        toast.success("تم تحديث مقطع الفيديو بنجاح!");
      } else {
        const created = await createVideo({
          title: videoTitle.trim(),
          video_url: videoUrl.trim(),
          thumbnail_url: thumb,
          description: videoDescription.trim() || undefined,
          views: Number(videoViews) || 100,
          duration: "1:00",
        });

        setVideos((prev) => [created, ...prev]);
        closeFormPanel();
        setVideoTitle("");
        setVideoUrl("");
        setVideoThumbnail("");
        setVideoDescription("");
        setPanelFeedback({
          tone: "success",
          message: `تمت إضافة ونشر مقطع الفيديو «${created.title}» بنجاح.`,
          onDismiss: () => setPanelFeedback(null),
        });
        toast.success("تمت إضافة مقطع الفيديو بنجاح!");
      }
    } catch (err) {
      setFormFeedback({
        tone: "error",
        title: editingVideoId ? "تعذّر تحديث الفيديو" : "تعذّر حفظ الفيديو",
        message: err instanceof Error ? err.message : "حدث خطأ أثناء حفظ الفيديو في القاعدة.",
        onRetry: () => void submitVideo(),
        onDismiss: () => setFormFeedback(null),
      });
      toast.error("حدث خطأ أثناء حفظ الفيديو.");
    } finally {
      setSaving(false);
    }
  };

  const handleAddVideo = (e: React.FormEvent) => {
    e.preventDefault();
    void submitVideo();
  };

  const submitPost = async () => {
    if (saving) return;
    const errs: Record<string, string> = {};
    if (!postTitle.trim()) {
      errs.postTitle = "يرجى إدخال عنوان المنشور.";
    }
    if (!postAuthor.trim()) {
      errs.postAuthor = "يرجى اختيار الكاتب من القائمة أو إضافة كاتب جديد.";
    }
    if (!postContent.trim()) {
      errs.postContent = "يرجى كتابة المحتوى القانوني للمقال.";
    }
    setFieldErrs(errs);
    if (Object.keys(errs).length > 0) {
      setFormFeedback({
        tone: "error",
        message: "يرجى استكمال الحقول المطلوبة المحددة.",
        onDismiss: () => setFormFeedback(null),
      });
      scrollToFirstError(Object.keys(errs), {
        postTitle: postTitleRef.current,
        postAuthor: postAuthorRef.current,
        postContent: postContentRef.current,
      });
      return;
    }

    setSaving(true);
    setFormFeedback(null);
    try {
      if (editingPostId) {
        const updated = await updatePost(editingPostId, {
          title: postTitle.trim(),
          content: postContent.trim(),
          author_name: postAuthor.trim(),
        });
        setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        closeFormPanel();
        setPostTitle("");
        setPostContent("");
        setPanelFeedback({
          tone: "success",
          message: `تم تحديث المقال القانوني «${updated.title}» في قاعدة البيانات السحابية.`,
          onDismiss: () => setPanelFeedback(null),
        });
        toast.success("تم تحديث المقال القانوني بنجاح!");
      } else {
        const created = await createPost({
          title: postTitle.trim(),
          content: postContent.trim(),
          author_name: postAuthor.trim(),
          likes: 0,
        });

        setPosts((prev) => [created, ...prev]);
        closeFormPanel();
        setPostTitle("");
        setPostContent("");
        setPanelFeedback({
          tone: "success",
          message: `تم نشر المقال القانوني «${created.title}» بنجاح.`,
          onDismiss: () => setPanelFeedback(null),
        });
        toast.success("تم نشر المقال القانوني بنجاح!");
      }
    } catch (err) {
      setFormFeedback({
        tone: "error",
        title: editingPostId ? "تعذّر تحديث المقال" : "تعذّر نشر المقال",
        message: err instanceof Error ? err.message : "حدث خطأ أثناء حفظ المنشور.",
        onRetry: () => void submitPost(),
        onDismiss: () => setFormFeedback(null),
      });
      toast.error("حدث خطأ أثناء حفظ المنشور.");
    } finally {
      setSaving(false);
    }
  };

  const handleAddPost = (e: React.FormEvent) => {
    e.preventDefault();
    void submitPost();
  };

  const confirmDeleteVideo = async (id: string) => {
    if (deletingId) return;
    setDeletingId(id);
    setPanelFeedback(null);
    try {
      await deleteVideo(id);
      setConfirmDeleteId(null);
      setVideos((prev) => prev.filter((v) => v.id !== id));
      if (previewVideo?.id === id) setPreviewVideo(null);
      setPanelFeedback({
        tone: "success",
        message: "تم حذف الفيديو بنجاح.",
        onDismiss: () => setPanelFeedback(null),
      });
      toast.success("تم حذف الفيديو بنجاح.");
    } catch (err) {
      setConfirmDeleteId(null);
      setPanelFeedback({
        tone: "error",
        message: err instanceof Error ? err.message : "تعذّر حذف الفيديو.",
        onRetry: () => void confirmDeleteVideo(id),
        onDismiss: () => setPanelFeedback(null),
      });
      toast.error("تعذر حذف الفيديو.");
    } finally {
      setDeletingId(null);
    }
  };

  const confirmDeletePost = async (id: string) => {
    if (deletingId) return;
    setDeletingId(id);
    setPanelFeedback(null);
    try {
      await deletePost(id);
      setConfirmDeleteId(null);
      setPosts((prev) => prev.filter((p) => p.id !== id));
      setPanelFeedback({
        tone: "success",
        message: "تم حذف المنشور بنجاح.",
        onDismiss: () => setPanelFeedback(null),
      });
      toast.success("تم حذف المنشور بنجاح.");
    } catch (err) {
      setConfirmDeleteId(null);
      setPanelFeedback({
        tone: "error",
        message: err instanceof Error ? err.message : "تعذّر حذف المنشور.",
        onRetry: () => void confirmDeletePost(id),
        onDismiss: () => setPanelFeedback(null),
      });
      toast.error("تعذر حذف المنشور.");
    } finally {
      setDeletingId(null);
    }
  };

  const previewEmbedUrl = previewVideo ? getYouTubeEmbedUrl(previewVideo.video_url) : null;
  const previewDirectVideo = previewVideo
    ? /\.(mp4|webm|ogg)(\?|$)/i.test(previewVideo.video_url)
    : false;

  return (
    <div dir="rtl" className="space-y-4">
      <AdminPanel
        title="إدارة المركز الإعلامي (الفيديوهات والمنشورات)"
        subtitle="إضافة وإدارة محتوى الفيديوهات والشورتات، والمقالات والمنشورات التوعوية."
        actions={
          <>
            <button
              type="button"
              onClick={() => void loadAll()}
              disabled={loading}
              className={ADMIN_BTN_SECONDARY_CLS}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>تحديث</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (showAddPanel) {
                  closeFormPanel();
                } else {
                  setEditingVideoId(null);
                  setEditingPostId(null);
                  setVideoTitle("");
                  setVideoUrl("");
                  setVideoThumbnail("");
                  setVideoDescription("");
                  setPostTitle("");
                  setPostContent("");
                  setFormFeedback(null);
                  setFieldErrs({});
                  setShowAddPanel(true);
                  setAddNonce((n) => n + 1);
                }
              }}
              className={ADMIN_BTN_PRIMARY_CLS}
            >
              {showAddPanel ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              <span>
                {showAddPanel
                  ? "إغلاق النموذج"
                  : activeTab === "videos"
                    ? "إضافة فيديو جديد"
                    : "إضافة منشور قانوني"}
              </span>
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setActiveTab("videos");
                setFormFeedback(null);
                setFieldErrs({});
              }}
              className={`inline-flex min-h-[44px] sm:min-h-0 items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                activeTab === "videos"
                  ? "bg-[#0F2E36] text-[#C9A24A]"
                  : "border border-border bg-background text-muted-foreground hover:text-foreground"
              }`}
            >
              <Video className="h-3.5 w-3.5" />
              <span>الفيديوهات والشورتات</span>
              <span className="font-mono text-[11px] tabular-nums">({videos.length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab("posts");
                setFormFeedback(null);
                setFieldErrs({});
              }}
              className={`inline-flex min-h-[44px] sm:min-h-0 items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                activeTab === "posts"
                  ? "bg-[#0F2E36] text-[#C9A24A]"
                  : "border border-border bg-background text-muted-foreground hover:text-foreground"
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>المنشورات والمقالات</span>
              <span className="font-mono text-[11px] tabular-nums">({posts.length})</span>
            </button>
          </div>

          {panelFeedback ? (
            <InlineFeedbackBanner
              tone={panelFeedback.tone}
              title={panelFeedback.title}
              message={panelFeedback.message}
              onRetry={panelFeedback.onRetry}
              onDismiss={panelFeedback.onDismiss}
            />
          ) : null}
        </div>
      </AdminPanel>

      <div ref={listRef} className="space-y-4">
        {/* قائمة الفيديوهات */}
        {activeTab === "videos" && (
          <AdminPanel noPadding title={`قائمة الفيديوهات والشورتات (${videos.length})`}>
            {videos.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                لا توجد مقاطع فيديو مضافة بعد.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {videos.map((vid) => {
                  const isSelected = previewVideo?.id === vid.id;
                  return (
                    <article
                      key={vid.id}
                      aria-current={isSelected ? "true" : undefined}
                      className={`p-3.5 md:px-4 md:py-3 transition-colors ${
                        isSelected ? ADMIN_SELECTED_CARD_CLS : "hover:bg-muted/20"
                      }`}
                    >
                      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <div className="relative h-14 w-20 md:h-12 md:w-16 rounded-lg overflow-hidden bg-black shrink-0">
                            <img
                              src={vid.thumbnail_url}
                              alt={vid.title}
                              className="h-full w-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => handleOpenPreview(vid)}
                              aria-label={`تشغيل ${vid.title}`}
                              className="absolute inset-0 flex items-center justify-center bg-black/30 hover:bg-black/10 text-white transition"
                            >
                              <Play className="h-4 w-4 fill-white" />
                            </button>
                          </div>

                          <div className="min-w-0 flex-1 space-y-1">
                            <h4 className="text-xs font-extrabold text-foreground line-clamp-2 md:line-clamp-1">
                              {vid.title}
                            </h4>
                            {vid.description ? (
                              <p className="text-[11px] text-muted-foreground line-clamp-1">
                                {vid.description}
                              </p>
                            ) : null}
                            <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground tabular-nums">
                              <span className="inline-flex items-center gap-1 font-mono">
                                <Eye className="h-3 w-3 text-[#C9A24A]" />
                                {vid.views.toLocaleString("ar-YE")} مشاهدة
                              </span>
                              <span>{new Date(vid.created_at).toLocaleDateString("ar-YE")}</span>
                            </div>
                            {isSelected ? (
                              <AdminSelectedIndicator
                                label="قيد المعاينة بالأسفل"
                                className="mt-1"
                              />
                            ) : null}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOpenPreview(vid)}
                            className={`flex-1 md:flex-none ${
                              isSelected ? ADMIN_BTN_PRIMARY_CLS : ADMIN_BTN_SECONDARY_CLS
                            }`}
                            title="معاينة الفيديو"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>{isSelected ? "قيد المعاينة" : "معاينة"}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => startEditVideo(vid)}
                            aria-label={`تعديل ${vid.title}`}
                            title="تعديل الفيديو"
                            className="inline-flex min-h-[44px] min-w-[44px] md:min-h-[34px] md:min-w-[34px] items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:border-[#C9A24A] hover:text-foreground"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <a
                            href={vid.video_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[44px] min-w-[44px] md:min-h-[34px] md:min-w-[34px] items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:text-foreground"
                            title="فتح الرابط الخارجي"
                            aria-label={`فتح رابط ${vid.title}`}
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDeleteId((cur) => (cur === vid.id ? null : vid.id))
                            }
                            aria-label={`حذف ${vid.title}`}
                            title="حذف الفيديو"
                            className="inline-flex min-h-[44px] min-w-[44px] md:min-h-[34px] md:min-w-[34px] items-center justify-center rounded-lg border border-red-600/25 bg-red-600/5 text-red-600 hover:bg-red-600/15 dark:text-red-400"
                          >
                            <Trash2 className="h-4 w-4 md:h-3.5 md:w-3.5" />
                          </button>
                        </div>
                      </div>

                      {confirmDeleteId === vid.id && (
                        <div className="pt-2.5">
                          <AdminInlineConfirm
                            message={`تأكيد حذف الفيديو «${vid.title}»؟`}
                            busy={deletingId === vid.id}
                            onConfirm={() => void confirmDeleteVideo(vid.id)}
                            onCancel={() => setConfirmDeleteId(null)}
                          />
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </AdminPanel>
        )}

        {/* قائمة المنشورات */}
        {activeTab === "posts" && (
          <AdminPanel noPadding title={`قائمة المنشورات والمقالات القانونية (${posts.length})`}>
            {posts.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                لا توجد منشورات مضافة بعد.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {posts.map((post) => (
                  <article
                    key={post.id}
                    className="p-3.5 md:px-4 md:py-3 space-y-2 hover:bg-muted/20 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <h4 className="text-xs font-extrabold text-foreground">{post.title}</h4>
                        <p className="text-[11px] text-muted-foreground line-clamp-2">
                          {post.content}
                        </p>
                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground tabular-nums">
                          <span className="font-medium text-foreground">{post.author_name}</span>
                          <span className="inline-flex items-center gap-1 font-mono text-red-600 dark:text-red-400">
                            <Heart className="h-3 w-3 fill-current" />
                            {post.likes}
                          </span>
                          <span>{new Date(post.created_at).toLocaleDateString("ar-YE")}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditPost(post)}
                          aria-label={`تعديل ${post.title}`}
                          title="تعديل المنشور"
                          className="inline-flex min-h-[44px] min-w-[44px] md:min-h-[34px] md:min-w-[34px] items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:border-[#C9A24A] hover:text-foreground"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDeleteId((cur) => (cur === post.id ? null : post.id))
                          }
                          aria-label={`حذف ${post.title}`}
                          title="حذف المنشور"
                          className="inline-flex min-h-[44px] min-w-[44px] md:min-h-[34px] md:min-w-[34px] items-center justify-center rounded-lg border border-red-600/25 bg-red-600/5 text-red-600 hover:bg-red-600/15 dark:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {confirmDeleteId === post.id && (
                      <AdminInlineConfirm
                        message={`تأكيد حذف المنشور «${post.title}»؟`}
                        busy={deletingId === post.id}
                        onConfirm={() => void confirmDeletePost(post.id)}
                        onCancel={() => setConfirmDeleteId(null)}
                      />
                    )}
                  </article>
                ))}
              </div>
            )}
          </AdminPanel>
        )}
      </div>

      {/* نموذج الإضافة أسفل القائمة مباشرة مع انتقال سلس */}
      {showAddPanel && (
        <section
          ref={addPanelRef}
          data-workspace-panel="open"
          role="region"
          aria-label={
            activeTab === "videos"
              ? editingVideoId
                ? "تعديل مقطع فيديو"
                : "إضافة مقطع فيديو جديد"
              : editingPostId
                ? "تعديل منشور قانوني"
                : "إضافة منشور قانوني جديد"
          }
          className="scroll-mt-20 overflow-hidden rounded-xl border border-[#C9A24A]/50 bg-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/25 px-4 py-3">
            <h3 className="text-sm font-extrabold text-foreground">
              {activeTab === "videos"
                ? editingVideoId
                  ? "تعديل مقطع الفيديو"
                  : "إضافة مقطع فيديو جديد"
                : editingPostId
                  ? "تعديل المنشور القانوني"
                  : "إضافة منشور قانوني جديد"}
            </h3>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => scrollWorkspaceIntoView(listRef.current)}
                className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] font-bold text-muted-foreground hover:text-foreground"
              >
                <ArrowUp className="h-3 w-3" />
                <span>العودة للقائمة</span>
              </button>
              <button
                type="button"
                onClick={closeFormPanel}
                aria-label="إغلاق النموذج"
                className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] items-center justify-center rounded-lg border border-border bg-background p-1 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {activeTab === "videos" ? (
            <form onSubmit={handleAddVideo} noValidate className="text-xs">
              <div className="space-y-3 p-4 sm:p-5">
                <div>
                  <label className="block font-bold text-foreground mb-1">عنوان الفيديو *</label>
                  <input
                    ref={videoTitleRef}
                    type="text"
                    value={videoTitle}
                    onChange={(e) => {
                      setVideoTitle(e.target.value);
                      if (fieldErrs.videoTitle) setFieldErrs((p) => ({ ...p, videoTitle: "" }));
                    }}
                    placeholder="مثال: خطوات فحص بصيرة العقار وتجنب التزوير"
                    className={`${ADMIN_INPUT_CLS} ${fieldErrs.videoTitle ? FIELD_ERROR_RING : ""}`}
                  />
                  <FieldErrorText message={fieldErrs.videoTitle} />
                </div>

                <div>
                  <label className="block font-bold text-foreground mb-1">
                    رابط الفيديو (YouTube Shorts أو رابط مباشر MP4) *
                  </label>
                  <input
                    ref={videoUrlRef}
                    type="url"
                    dir="ltr"
                    value={videoUrl}
                    onChange={(e) => {
                      setVideoUrl(e.target.value);
                      if (fieldErrs.videoUrl) setFieldErrs((p) => ({ ...p, videoUrl: "" }));
                    }}
                    placeholder="https://www.youtube.com/shorts/..."
                    className={`${ADMIN_INPUT_CLS} ${fieldErrs.videoUrl ? FIELD_ERROR_RING : ""}`}
                  />
                  <FieldErrorText message={fieldErrs.videoUrl} />
                </div>

                <div>
                  <label className="block font-bold text-foreground mb-1">
                    الصورة المصغرة (رابط أو رفع صورة) - اختياري
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="url"
                      dir="ltr"
                      value={videoThumbnail}
                      onChange={(e) => setVideoThumbnail(e.target.value)}
                      placeholder="https://..."
                      className={`${ADMIN_INPUT_CLS} flex-1`}
                    />
                    <label className="inline-flex min-h-[44px] sm:min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-xs font-bold text-foreground hover:border-[#C9A24A] whitespace-nowrap">
                      <ImagePlus className="h-3.5 w-3.5 text-[#C9A24A]" />
                      <span>{uploadingThumb ? "جارٍ الضغط..." : "رفع صورة"}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        disabled={uploadingThumb}
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          setUploadingThumb(true);
                          setFormFeedback(null);
                          try {
                            const { url, stats } = await uploadOptimizedMediaThumbnail(file);
                            setVideoThumbnail(url);
                            setFormFeedback({
                              tone: "success",
                              message: `تم ضغط الصورة المصغرة بنجاح (توفير ${stats.savingsPercent}%).`,
                              onDismiss: () => setFormFeedback(null),
                            });
                          } catch (err) {
                            setFormFeedback({
                              tone: "error",
                              message:
                                err instanceof Error ? err.message : "تعذّر رفع الصورة المصغرة",
                              onDismiss: () => setFormFeedback(null),
                            });
                          } finally {
                            setUploadingThumb(false);
                            e.target.value = "";
                          }
                        }}
                      />
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-foreground mb-1">وصف مختصر للمقطع</label>
                  <textarea
                    rows={2}
                    value={videoDescription}
                    onChange={(e) => setVideoDescription(e.target.value)}
                    placeholder="أبرز ما يتناوله هذا المقطع التوعوي..."
                    className={ADMIN_TEXTAREA_CLS}
                  />
                </div>
              </div>

              <AdminStickyFormBar
                feedback={formFeedback}
                saveType="submit"
                saveLabel={editingVideoId ? "حفظ تعديلات الفيديو" : "حفظ ونشر الفيديو"}
                savingLabel="جارٍ الحفظ..."
                isSaving={saving || uploadingThumb}
                onCancel={closeFormPanel}
              />
            </form>
          ) : (
            <form onSubmit={handleAddPost} noValidate className="text-xs">
              <div className="space-y-3 p-4 sm:p-5">
                <div>
                  <label className="block font-bold text-foreground mb-1">عنوان المنشور *</label>
                  <input
                    ref={postTitleRef}
                    type="text"
                    value={postTitle}
                    onChange={(e) => {
                      setPostTitle(e.target.value);
                      if (fieldErrs.postTitle) setFieldErrs((p) => ({ ...p, postTitle: "" }));
                    }}
                    placeholder="مثال: أحكام وضوابط الشيك بدون رصيد في القانون التجاري"
                    className={`${ADMIN_INPUT_CLS} ${fieldErrs.postTitle ? FIELD_ERROR_RING : ""}`}
                  />
                  <FieldErrorText message={fieldErrs.postTitle} />
                </div>

                <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-3">
                  <label htmlFor="post-author-select" className="block font-bold text-foreground">
                    الكاتب / المستشار *
                  </label>
                  <div className="flex items-center gap-2">
                    <select
                      ref={postAuthorRef}
                      id="post-author-select"
                      aria-label="اختر الكاتب"
                      value={postAuthor}
                      onChange={(e) => {
                        setPostAuthor(e.target.value);
                        if (fieldErrs.postAuthor) setFieldErrs((p) => ({ ...p, postAuthor: "" }));
                      }}
                      className={`${ADMIN_SELECT_CLS} flex-1 ${fieldErrs.postAuthor ? FIELD_ERROR_RING : ""}`}
                    >
                      {authors.map((author) => (
                        <option key={author} value={author}>
                          {author}
                        </option>
                      ))}
                    </select>
                    {authors.length > 1 && (
                      <button
                        type="button"
                        onClick={() => void handleRemoveSelectedAuthor()}
                        title="حذف الكاتب المحدد من القائمة"
                        aria-label="حذف الكاتب المحدد"
                        className="flex h-10 w-10 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-red-600 hover:bg-red-500/10 transition"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <FieldErrorText message={fieldErrs.postAuthor} />

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={newAuthorName}
                      onChange={(e) => setNewAuthorName(e.target.value)}
                      aria-label="إضافة كاتب جديد"
                      placeholder="إضافة كاتب جديد (مثال: المحامي / أحمد السماوي)"
                      className={ADMIN_INPUT_CLS}
                    />
                    <button
                      type="button"
                      disabled={addingAuthor}
                      onClick={() => void handleAddAuthor()}
                      className={ADMIN_BTN_SECONDARY_CLS}
                    >
                      <UserPlus className="h-3.5 w-3.5 text-[#C9A24A]" />
                      <span>{addingAuthor ? "جارٍ..." : "إضافة كاتب"}</span>
                    </button>
                  </div>

                  {authorFeedback ? (
                    <InlineFeedbackBanner
                      tone={authorFeedback.tone}
                      message={authorFeedback.message}
                      onRetry={authorFeedback.onRetry}
                      onDismiss={authorFeedback.onDismiss}
                    />
                  ) : null}
                </div>

                <div>
                  <label className="block font-bold text-foreground mb-1">المحتوى القانوني *</label>
                  <textarea
                    ref={postContentRef}
                    rows={6}
                    value={postContent}
                    onChange={(e) => {
                      setPostContent(e.target.value);
                      if (fieldErrs.postContent) setFieldErrs((p) => ({ ...p, postContent: "" }));
                    }}
                    placeholder="اكتب نص المقال أو المنشور التوعوي بالتفصيل..."
                    className={`${ADMIN_TEXTAREA_CLS} ${fieldErrs.postContent ? FIELD_ERROR_RING : ""}`}
                  />
                  <FieldErrorText message={fieldErrs.postContent} />
                </div>
              </div>

              <AdminStickyFormBar
                feedback={formFeedback}
                saveType="submit"
                saveLabel={editingPostId ? "حفظ تعديلات المقال" : "نشر المقال"}
                savingLabel="جارٍ الحفظ..."
                isSaving={saving}
                onCancel={closeFormPanel}
              />
            </form>
          )}
        </section>
      )}

      {/* مشغل معاينة الفيديو أسفل القائمة */}
      {previewVideo && (
        <section
          ref={previewPanelRef}
          data-workspace-panel="open"
          role="region"
          aria-label={`معاينة: ${previewVideo.title}`}
          className="scroll-mt-20 overflow-hidden rounded-xl border border-[#C9A24A] bg-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/25 px-4 py-2.5">
            <h3 className="truncate text-xs font-extrabold text-foreground">
              {previewVideo.title}
            </h3>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => scrollWorkspaceIntoView(listRef.current)}
                className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] font-bold text-muted-foreground hover:text-foreground"
              >
                <ArrowUp className="h-3 w-3" />
                <span>العودة للقائمة</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewVideo(null)}
                aria-label="إغلاق المعاينة"
                className={ADMIN_BTN_SECONDARY_CLS}
              >
                <X className="h-3.5 w-3.5" />
                <span>إغلاق</span>
              </button>
            </div>
          </div>
          <div className="relative aspect-video w-full bg-black">
            {previewEmbedUrl ? (
              <iframe
                src={previewEmbedUrl}
                title={previewVideo.title}
                className="h-full w-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : previewDirectVideo ? (
              <video
                src={previewVideo.video_url}
                controls
                autoPlay
                playsInline
                className="h-full w-full object-contain"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-white">
                <Play className="h-8 w-8 text-[#C9A24A]" />
                <a
                  href={previewVideo.video_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={ADMIN_BTN_PRIMARY_CLS}
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>فتح رابط الفيديو</span>
                </a>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

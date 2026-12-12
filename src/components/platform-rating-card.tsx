import { useState, useEffect, useMemo } from "react";
import { Star, CheckCircle2, Edit3, Send, Quote, Award } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";

const STORAGE_KEY = "almostashar:platform_rating";

const STAR_LABELS: Record<number, string> = {
  1: "تحتاج إلى تحسين كبير",
  2: "مقبولة",
  3: "جيدة ومفيدة",
  4: "جيدة جداً ومتميزة",
  5: "ممتازة واستثنائية",
};

interface DisplayReview {
  id: string;
  author: string;
  role: string;
  stars: number;
  text: string;
  tag?: string | null;
  createdAt?: string | null;
}

export function PlatformRatingCard() {
  const { user } = useAuth();
  const [rating, setRating] = useState<number>(0);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [comment, setComment] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [publishedReviews, setPublishedReviews] = useState<DisplayReview[]>([]);
  const [submittedRating, setSubmittedRating] = useState<{
    stars: number;
    comment?: string;
    author?: string;
    date: string;
  } | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);

  // استرجاع التقييم المحفوظ محلياً لمنع تكرار السؤال
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        setSubmittedRating(parsed);
        setRating(parsed.stars || 5);
        if (parsed.comment) setComment(parsed.comment);
        if (parsed.author) setAuthorName(parsed.author);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const fetchPublishedReviews = async (): Promise<DisplayReview[] | null> => {
    try {
      const table = supabase.from("platform_reviews");
      if (!table || typeof table.select !== "function") return null;
      const query = table
        .select(
          "id, author_name, author_role, rating, comment, tag, is_featured, order_num, created_at",
        )
        .eq("is_published", true);

      const ordered =
        typeof query?.order === "function"
          ? query.order("created_at", { ascending: false })
          : query;

      const result = await ordered;
      if (result?.error || !Array.isArray(result?.data)) return null;

      return result.data
        .filter((row) => row && typeof row.rating === "number")
        .map((row) => ({
          id: row.id,
          author: row.author_name?.trim() || "مستفيد من المنصة",
          role: row.author_role?.trim() || "مستخدم منصة المستشار",
          stars: Math.min(5, Math.max(1, Math.round(row.rating))),
          text: row.comment?.trim() || "",
          tag: row.tag,
          createdAt: row.created_at ?? null,
        }));
    } catch {
      return null;
    }
  };

  // لا تُعرض آراء أو إحصاءات غير مستمدة من التقييمات المنشورة.
  useEffect(() => {
    let active = true;

    void fetchPublishedReviews().then((mapped) => {
      if (active && mapped) {
        setPublishedReviews(mapped);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  const visibleReviews = publishedReviews;

  const averageRating = useMemo(() => {
    if (publishedReviews.length === 0) return null;
    const total = publishedReviews.reduce((acc, item) => acc + item.stars, 0);
    return (total / publishedReviews.length).toFixed(1);
  }, [publishedReviews]);

  const handleSubmitRating = async (starsToSubmit?: number) => {
    const finalStars = starsToSubmit || rating;
    if (!finalStars) {
      toast.error("يرجى اختيار عدد النجوم أولاً");
      return;
    }

    setLoading(true);
    if (!user) {
      toast.error("يرجى تسجيل الدخول لإرسال تقييمك.");
      return;
    }
    const trimmedComment = comment.trim();
    const trimmedAuthor = authorName.trim();
    const nowIso = new Date().toISOString();
    const payload = {
      stars: finalStars,
      comment: trimmedComment || undefined,
      author: trimmedAuthor || undefined,
      date: nowIso,
    };

    const accountName =
      ((user?.user_metadata?.["full_name"] ?? user?.user_metadata?.["name"]) as string) || "";
    const resolvedAuthor = trimmedAuthor || accountName.trim() || "زائر كريم";
    const resolvedRole = user ? "عضو مسجل" : "زائر المنصة";

    try {
      const { error: insertError } = await supabase.from("platform_reviews").insert({
        user_id: user?.id ?? null,
        author_name: resolvedAuthor,
        author_role: resolvedRole,
        rating: finalStars,
        comment: trimmedComment || "",
        tag: STAR_LABELS[finalStars] ?? null,
        is_published: false,
        is_featured: false,
      });

      if (insertError) throw insertError;
      setSubmittedRating(payload);
      setIsEditing(false);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      } catch {
        // نجاح الحفظ السحابي لا يعتمد على التخزين المحلي.
      }
      toast.success("شكراً لتقييمك! أُرسل إلى الإدارة للمراجعة قبل النشر.");
    } catch {
      toast.error("تعذّر إرسال تقييمك؛ يرجى المحاولة مجدداً.");
    } finally {
      setLoading(false);
    }
  };

  const activeStars = hoverRating || rating;

  return (
    <div className="space-y-4">
      {/* 1. صندوق تقييم المنصة المخصص للتقييم النجمي والانطباعات فقط */}
      <section
        aria-label="تقييم المنصة والتطبيق"
        className="rounded-3xl border border-[var(--gold-border)] bg-card p-4 sm:p-5 shadow-[var(--soft-shadow)] relative overflow-hidden transition-all duration-300"
      >
        <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-[var(--gold-border)] via-[var(--gold-primary)] to-[var(--gold-border)]" />

        {submittedRating && !isEditing ? (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-right">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-[var(--gold-wash)] text-[var(--gold-primary)] shadow-xs">
                <CheckCircle2 className="h-5 w-5" />
              </span>
              <div>
                <div className="flex items-center gap-1.5 justify-start">
                  <span className="text-xs sm:text-sm font-black text-foreground">
                    شكراً لتقييمك لمنصة المستشار
                  </span>
                  <span className="text-xs text-[var(--gold-primary)] font-bold tabular-nums">
                    ({submittedRating.stars} من 5)
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  {submittedRating.comment
                    ? `«${submittedRating.comment}» — التقييم المرسل يخضع لمراجعة الإدارة قبل النشر.`
                    : "التقييم المرسل يخضع لمراجعة الإدارة قبل النشر."}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="flex items-center gap-0.5 text-amber-400">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    className={`h-4 w-4 ${
                      s <= submittedRating.stars ? "fill-amber-400 text-amber-400" : "text-muted/30"
                    }`}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[var(--gold-border)] bg-[var(--gold-wash)] px-3 py-1 text-[11px] font-bold text-[var(--gold-primary)] hover:opacity-90 transition-all whitespace-nowrap"
              >
                <Edit3 className="h-3 w-3" />
                <span>تعديل</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="text-center space-y-3">
            <div className="space-y-1">
              <p className="text-xs font-bold text-[var(--gold-primary)]">تقييم تجربتك في المنصة</p>
              <h3 className="text-sm sm:text-base font-black text-foreground">
                كيف تقيّم تجربتك في منصة وتطبيق المُستشار؟
              </h3>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                اختر عدد النجوم وشاركنا انطباعك عن الخدمات القانونية المقدمة.
              </p>
            </div>

            {/* صف النجوم التفاعلية */}
            <div className="flex flex-col items-center gap-2 py-1">
              <div
                className="flex items-center justify-center gap-2 sm:gap-3 direction-ltr"
                onMouseLeave={() => setHoverRating(0)}
              >
                {[1, 2, 3, 4, 5].map((star) => {
                  const isFilled = star <= activeStars;
                  return (
                    <button
                      key={star}
                      type="button"
                      aria-label={`تقييم ${star} نجوم`}
                      onMouseEnter={() => setHoverRating(star)}
                      onClick={() => setRating(star)}
                      className="min-h-[44px] min-w-[44px] grid place-items-center rounded-xl hover:scale-110 active:scale-95 transition-transform"
                    >
                      <Star
                        className={`h-7 w-7 sm:h-8 sm:w-8 transition-colors ${
                          isFilled
                            ? "fill-amber-400 text-amber-400 drop-shadow-[0_2px_8px_rgba(251,191,36,0.35)]"
                            : "text-muted-foreground/30 hover:text-muted-foreground/60"
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              <span className="min-h-[20px] text-xs font-bold text-[var(--gold-primary)] transition-all">
                {activeStars ? STAR_LABELS[activeStars] : "اضغط على النجوم للتقييم"}
              </span>
            </div>

            {rating > 0 && (
              <div className="space-y-2.5 pt-1 text-right animate-in fade-in duration-300">
                <input
                  type="text"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="الاسم أو الصفة لإبراز تقييمك (اختياري)..."
                  className="w-full min-h-[44px] rounded-xl border border-border bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-[var(--gold-primary)]"
                />

                <textarea
                  rows={2}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="شاركنا انطباعك عن تجربتك مع المنصة (اختياري)..."
                  className="w-full rounded-2xl border border-border bg-background p-2.5 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-[var(--gold-primary)] resize-none"
                />

                <div className="flex items-center justify-center gap-2">
                  <Button
                    type="button"
                    disabled={loading}
                    onClick={() => handleSubmitRating()}
                    variant="secondary"
                    className="min-h-[44px] rounded-xl px-6 text-xs font-black"
                  >
                    <Send className="h-3.5 w-3.5 rotate-180" />
                    <span>{loading ? "جارٍ الحفظ..." : "إرسال التقييم"}</span>
                  </Button>

                  {isEditing && (
                    <button
                      type="button"
                      onClick={() => setIsEditing(false)}
                      className="min-h-[44px] rounded-xl border border-border px-4 py-2 text-xs font-bold text-muted-foreground hover:bg-muted/30"
                    >
                      إلغاء
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 2. قسم مستقل ومفصول بصرياً لعرض آراء وتقييمات العملاء المعتمدة أسفل صندوق التقييم */}
      {visibleReviews.length > 0 && <section aria-label="آراء وتقييمات العملاء المعتمدة" className="space-y-3 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--gold-wash)] text-[var(--gold-primary)] border border-[var(--gold-border)]">
              <Award className="h-5 w-5" />
            </span>
            <div className="text-right">
              <h3 className="text-sm font-black text-foreground">
                آراء وتقييمات المستفيدين المعتمدة
              </h3>
              <p className="text-[11px] text-muted-foreground">
                متوسط التقييم {averageRating} من 5 · {visibleReviews.length} رأي منشور
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 text-xs font-black text-foreground tabular-nums">
            <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
            <span>{averageRating}</span>
            <span className="text-[11px] font-medium text-muted-foreground">/ 5</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {visibleReviews.map((rev) => (
            <article
              key={rev.id}
              className="rounded-2xl border border-border bg-card p-3.5 text-right space-y-2 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-0.5 text-amber-400">
                  {Array.from({ length: rev.stars }).map((_, i) => (
                    <Star key={i} className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <Quote className="h-3.5 w-3.5 text-[var(--gold-primary)]/50" />
              </div>

              <p className="text-xs leading-relaxed text-foreground/90">{rev.text}</p>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/60 text-[11px]">
                <span className="font-bold text-[var(--text-gold)] truncate">{rev.author}</span>
                <span className="text-muted-foreground shrink-0">
                  {rev.role}
                  {rev.createdAt ? ` · ${new Date(rev.createdAt).toLocaleDateString("ar-YE")}` : ""}
                </span>
              </div>
            </article>
          ))}
        </div>
      </section>}
    </div>
  );
}

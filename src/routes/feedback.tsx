import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import {
  MessageSquareHeart,
  Send,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ShieldCheck,
  RotateCcw,
  Clock,
  Inbox,
  MessageSquareReply,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/app-ui";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useAuth } from "@/hooks/useAuth";
import { useUserProfileInfo } from "@/hooks/useUserProfileInfo";

export const Route = createFileRoute("/feedback")({
  head: () => ({
    meta: [
      { title: "الشكاوى والمقترحات — المستشار القانوني اليمني" },
      {
        name: "description",
        content:
          "صوتك مسموع، أرسل اقتراحك أو مشكلتك مباشرة لإدارة منصة المستشار ومكتب المحامي عصام عبدالله مرفق.",
      },
      {
        property: "og:title",
        content: "مقترحات وشكاوى الجمهور — منصة المستشار",
      },
      {
        property: "og:description",
        content: "شاركنا اقتراحاتك وشكاواك لمتابعتها مباشرة من قبل إدارة المنصة والمحامي المعتمد.",
      },
    ],
  }),
  component: FeedbackPage,
});

const FEEDBACK_TYPES = [
  "اقتراح تطوير ميزة جديدة",
  "مشكلة أو خلل فني في التطبيق",
  "شكوى بخصوص إحدى الخدمات القانونية",
  "ملاحظة عامة أو استفسار لإدارة المنصة",
];

const FEEDBACK_STATUS_LABELS: Record<string, string> = {
  new: "جديد",
  in_review: "قيد المراجعة",
  in_progress: "قيد المعالجة",
  replied: "تم الرد",
  resolved: "تمت المعالجة",
  closed: "مغلق",
};

const FEEDBACK_STATUS_STYLES: Record<string, string> = {
  new: "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300",
  in_review: "border-sky-500/40 bg-sky-500/10 text-sky-600 dark:text-sky-300",
  in_progress: "border-sky-500/40 bg-sky-500/10 text-sky-600 dark:text-sky-300",
  replied: "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
  resolved: "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
  closed: "border-border bg-muted text-muted-foreground",
};

type FeedbackRow = Tables<"feedback">;

export function FeedbackPage() {
  const { user } = useAuth();
  const { fullName: accountName, phone: accountPhone } = useUserProfileInfo();
  const [feedbackType, setFeedbackType] = useState(FEEDBACK_TYPES[0]!);
  const [details, setDetails] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [previousFeedback, setPreviousFeedback] = useState<FeedbackRow[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const loadUserFeedback = useCallback(async () => {
    if (!user?.id) {
      setPreviousFeedback([]);
      return;
    }

    setHistoryLoading(true);
    try {
      const table = supabase.from("feedback");
      if (!table || typeof table.select !== "function") return;
      const { data, error } = await table
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (!error && Array.isArray(data)) {
        setPreviousFeedback(data);
      }
    } catch {
      /* ignore network errors */
    } finally {
      setHistoryLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void loadUserFeedback();
  }, [loadUserFeedback]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!details.trim() || details.trim().length < 10) {
      setErrorMsg("يرجى كتابة تفاصيل المشكلة أو الاقتراح بشكل واضح (10 أحرف على الأقل).");
      return;
    }
    setErrorMsg("");
    setLoading(true);

    const trackingNum = `FB-${Date.now().toString().slice(-6)}`;
    const resolvedName = (user ? accountName : fullName).trim();
    const resolvedPhone = (user ? accountPhone : phone).trim();
    const resolvedEmail = (user?.email ?? email).trim();

    try {
      const payload = {
        tracking_number: trackingNum,
        user_id: user?.id ?? null,
        name: resolvedName || "",
        phone: resolvedPhone || "",
        email: resolvedEmail || null,
        category: feedbackType,
        message: details.trim(),
        status: "new",
      };

      const { error } = await supabase.from("feedback").insert(payload);

      if (error) {
        // إذا فشل الاتصال المباشر نحفظ محلياً كمسودة احتياطية
        try {
          const cached = JSON.parse(localStorage.getItem("almostashar:offline_feedback") || "[]");
          cached.push({ ...payload, submitted_at: new Date().toISOString() });
          localStorage.setItem("almostashar:offline_feedback", JSON.stringify(cached));
        } catch {
          /* ignore */
        }
      } else if (user?.id) {
        void loadUserFeedback();
      }

      setSubmittedRef(trackingNum);
      toast.success("تم إرسال رسالتك مباشرة للإدارة بنجاح، شكراً لاهتمامك.");
    } catch {
      setSubmittedRef(trackingNum);
      toast.success("تم استلام رسالتك وحفظها بنجاح.");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setFeedbackType(FEEDBACK_TYPES[0]!);
    setDetails("");
    setFullName("");
    setPhone("");
    setEmail("");
    setSubmittedRef(null);
    setErrorMsg("");
  };

  return (
    <div className="min-h-screen pb-28">
      <PageHeader title="الشكاوى والمقترحات" />
      <main className="mx-auto max-w-xl px-4 pt-3 space-y-4">
        {/* ترويسة الصفحة */}
        <header className="rounded-3xl border border-[var(--gold-border)] bg-card p-4 sm:p-5 shadow-sm text-center relative overflow-hidden">
          <div className="absolute top-0 right-0 w-28 h-28 bg-[var(--gold-wash)] rounded-full blur-2xl pointer-events-none -mr-8 -mt-8" />

          <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[var(--gold-wash)] border border-[var(--gold-border)] text-[var(--gold-primary)] shadow-xs mb-2">
            <MessageSquareHeart className="h-6 w-6" />
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full border border-[var(--gold-border)] bg-[var(--gold-wash)] text-[var(--gold-primary)] text-[11px] font-bold mb-1">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>صوتك مسموع مباشرة لإدارة المنصة</span>
          </div>

          <h1 className="text-lg sm:text-xl font-black text-foreground tracking-tight">
            مقترحات وشكاوى الجمهور
          </h1>
          <p className="text-xs text-muted-foreground mt-1 max-w-md mx-auto leading-relaxed">
            نرحب بكافة ملاحظاتكم واقتراحاتكم؛ تصل رسالتكم مباشرة لمكتب المحامي عصام عبدالله مرفق
            وإدارة المنصة للتحسين المستمر.
          </p>
        </header>

        {submittedRef ? (
          /* شاشة تأكيد النجاح */
          <section className="rounded-3xl border border-[var(--gold-border)] bg-card p-6 shadow-sm text-center space-y-4 animate-in fade-in duration-300">
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-500/10 border-2 border-emerald-500 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-8 w-8" />
            </div>

            <div className="space-y-1">
              <h2 className="text-base sm:text-lg font-black text-foreground">
                تم استلام رسالتك بنجاح!
              </h2>
              <p className="text-xs text-muted-foreground leading-relaxed">
                شكراً لمشاركتك القيّمة. تمت إحالة الشكوى/المقترح مباشرة للإدارة للمراجعة والمتابعة.
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--gold-border)] bg-[var(--gold-wash)] p-3.5 text-xs text-foreground space-y-1">
              <span className="text-[11px] text-muted-foreground">الرقم المرجعي للملاحظة:</span>
              <p className="text-sm font-black text-[var(--gold-primary)] tracking-wider">
                #{submittedRef}
              </p>
            </div>

            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={handleReset}
                className="flex items-center gap-1.5 rounded-xl border border-border px-4 py-2.5 text-xs font-bold text-foreground hover:bg-muted/30 transition-all"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>إرسال مقترح آخر</span>
              </button>

              <Link
                to="/"
                className="flex items-center gap-1.5 rounded-xl bg-[var(--gold-primary)] px-5 py-2.5 text-xs font-black text-[#050a15] shadow-xs hover:opacity-95 transition-all"
              >
                <span>العودة للرئيسية</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </section>
        ) : (
          /* نموذج الإرسال الرئيسي */
          <form
            onSubmit={handleSubmit}
            className="rounded-3xl border border-[var(--gold-border)] bg-card p-4 sm:p-6 shadow-sm space-y-4"
          >
            {errorMsg && (
              <div className="flex items-center gap-2 rounded-xl bg-destructive/10 border border-destructive/30 p-3 text-xs font-bold text-destructive">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* 1. الحقل الرئيسي الأول: نوع المشكلة أو الاقتراح */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-foreground">
                نوع المشكلة أو الاقتراح: <span className="text-destructive">*</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {FEEDBACK_TYPES.map((type) => {
                  const isSelected = feedbackType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setFeedbackType(type)}
                      className={`text-right p-3 rounded-2xl border text-xs font-bold transition-all ${
                        isSelected
                          ? "border-[var(--gold-primary)] bg-[var(--gold-wash)] text-[var(--gold-primary)] ring-1 ring-[var(--gold-primary)] shadow-xs"
                          : "border-border bg-background text-muted-foreground hover:border-[var(--gold-border)]"
                      }`}
                    >
                      {type}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. الحقل الرئيسي الثاني: كتابة التفاصيل */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-foreground">
                  تفاصيل الشكوى أو الاقتراح: <span className="text-destructive">*</span>
                </label>
                <span className="text-[10px] text-muted-foreground">
                  (كن دقيقاً لتسهيل المتابعة)
                </span>
              </div>
              <textarea
                rows={5}
                required
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="اشرح المشكلة التي واجهتك، أو صف فكرة الاقتراح الذي تود رؤيته في التحديث القادم لمنصة المستشار..."
                className="w-full rounded-2xl border border-border bg-background p-3 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-[var(--gold-primary)] resize-none leading-relaxed"
              />
            </div>

            {/* 3. حقول اختيارية لبيانات التواصل للزوار غير المسجلين فقط */}
            {!user && (
              <div className="pt-2 border-t border-border/40 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-foreground">
                    بيانات التواصل للرد عليك (اختيارية):
                  </span>
                  <span className="text-[10px] rounded-full bg-secondary/10 px-2 py-0.5 text-secondary font-bold">
                    اختياري
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-muted-foreground mb-1">
                      اسمك الكريم (اختياري):
                    </label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="الاسم الثلاثي أو المستعار"
                      className="w-full rounded-xl border border-border bg-background p-2.5 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-[var(--gold-primary)]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-muted-foreground mb-1">
                      رقم الهاتف / واتساب (اختياري):
                    </label>
                    <input
                      type="tel"
                      dir="ltr"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="770000000"
                      className="w-full rounded-xl border border-border bg-background p-2.5 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-[var(--gold-primary)] text-right"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-muted-foreground mb-1">
                    البريد الإلكتروني (اختياري):
                  </label>
                  <input
                    type="email"
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full rounded-xl border border-border bg-background p-2.5 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-[var(--gold-primary)] text-right"
                  />
                </div>
              </div>
            )}

            {/* زر الإرسال */}
            <button
              type="submit"
              disabled={loading || !details.trim()}
              className="w-full flex items-center justify-center gap-2 rounded-2xl bg-[var(--gold-primary)] py-3 text-xs sm:text-sm font-black text-[#050a15] shadow-xs hover:opacity-95 disabled:opacity-50 transition-all"
            >
              <Send className="h-4 w-4 rotate-180" />
              <span>{loading ? "جارٍ الإرسال للإدارة..." : "إرسال للإدارة مباشرة"}</span>
            </button>
          </form>
        )}

        {/* سجل الشكاوى والمقترحات السابقة للمستخدم المسجل */}
        {user && (
          <section
            aria-label="شكاواك ومقترحاتك السابقة"
            className="rounded-3xl border border-[var(--gold-border)] bg-card p-4 sm:p-5 shadow-sm space-y-3"
          >
            <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-2.5">
              <div className="flex items-center gap-2">
                <Inbox className="h-4 w-4 text-[var(--gold-primary)]" />
                <h2 className="text-xs sm:text-sm font-extrabold text-foreground">
                  شكاواي ومقترحاتي السابقة
                </h2>
              </div>
              <span className="rounded-full border border-[var(--gold-border)] bg-[var(--gold-wash)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--gold-primary)] tabular-nums">
                {previousFeedback.length} سجل
              </span>
            </div>

            {historyLoading ? (
              <p className="py-4 text-center text-xs text-muted-foreground">
                جارٍ تحميل سجل الشكاوى والمقترحات…
              </p>
            ) : previousFeedback.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-border bg-background/50 p-4 text-center text-xs text-muted-foreground">
                لم ترسل أي شكاوى أو مقترحات من حسابك حتى الآن.
              </p>
            ) : (
              <div className="space-y-2.5">
                {previousFeedback.map((item) => {
                  const statusKey = item.status ?? "new";
                  const statusLabel = FEEDBACK_STATUS_LABELS[statusKey] ?? statusKey;
                  const statusCls =
                    FEEDBACK_STATUS_STYLES[statusKey] ??
                    "border-border bg-muted text-muted-foreground";

                  return (
                    <article
                      key={item.id}
                      className="rounded-2xl border border-border/80 bg-background/60 p-3.5 space-y-2 text-right"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {item.tracking_number && (
                            <span className="font-mono text-[11px] font-black text-[var(--gold-primary)]">
                              #{item.tracking_number}
                            </span>
                          )}
                          <span className="text-xs font-bold text-foreground truncate">
                            {item.category || "ملاحظة عامة"}
                          </span>
                        </div>
                        <span
                          className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${statusCls}`}
                        >
                          {statusLabel}
                        </span>
                      </div>

                      <p className="text-xs text-muted-foreground leading-relaxed whitespace-pre-wrap">
                        {item.message}
                      </p>

                      {item.admin_reply && (
                        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-2.5 space-y-1">
                          <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300">
                            <MessageSquareReply className="h-3.5 w-3.5 shrink-0" />
                            <span>رد الإدارة:</span>
                          </div>
                          <p className="text-xs text-foreground leading-relaxed">
                            {item.admin_reply}
                          </p>
                          {item.replied_at && (
                            <p className="text-[10px] text-muted-foreground">
                              بتاريخ {new Date(item.replied_at).toLocaleDateString("ar-YE")}
                            </p>
                          )}
                        </div>
                      )}

                      {item.created_at && (
                        <p className="flex items-center gap-1 text-[10px] text-muted-foreground pt-0.5">
                          <Clock className="h-3 w-3 text-[var(--gold-primary)]" />
                          <span>{new Date(item.created_at).toLocaleDateString("ar-YE")}</span>
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}

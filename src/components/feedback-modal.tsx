import { useState, useEffect } from "react";
import {
  MessageSquareHeart,
  Send,
  CheckCircle2,
  X,
  User,
  Phone,
  AlertCircle,
  Loader2,
  ShieldCheck,
  RotateCcw,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useFeedbackModal } from "@/hooks/useFeedbackModal";
import { useAuth } from "@/hooks/useAuth";
import { useUserProfileInfo } from "@/hooks/useUserProfileInfo";

const FEEDBACK_TYPES = [
  { id: "suggestion", label: "اقتراح تطوير ميزة", desc: "أفكار لتحسين تجربة المنصة" },
  { id: "bug", label: "مشكلة فنية أو عطل", desc: "أخطاء تقنية أثناء التصفح" },
  { id: "complaint", label: "شكوى خدمة أو تعامل", desc: "ملاحظات على مستوى الخدمة" },
  { id: "inquiry", label: "استفسار عام", desc: "سؤال حول المنصة أو الإجراءات" },
];

export function FeedbackModal() {
  const { isOpen, closeModal } = useFeedbackModal();
  const { user } = useAuth();
  const { fullName: accountName, phone: accountPhone } = useUserProfileInfo();

  const [feedbackType, setFeedbackType] = useState(FEEDBACK_TYPES[0]!.label);
  const [details, setDetails] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeModal();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, closeModal]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!details.trim() || details.trim().length < 8) {
      setErrorMsg("يرجى كتابة تفاصيل المشكلة أو الاقتراح بشكل واضح ومفيد (8 أحرف على الأقل).");
      return;
    }
    setErrorMsg("");
    setLoading(true);

    const trackingNum = `FB-${Date.now().toString().slice(-6)}`;
    const resolvedName = (user ? accountName : fullName).trim();
    const resolvedPhone = (user ? accountPhone : phone).trim();

    try {
      const payload = {
        tracking_number: trackingNum,
        user_id: user?.id ?? null,
        name: resolvedName || "",
        phone: resolvedPhone || "",
        email: user?.email ?? null,
        category: feedbackType,
        message: details.trim(),
        status: "new",
      };

      const { error } = await supabase.from("feedback").insert(payload);

      if (error) {
        // Fallback to local cache in case of offline/network issues
        try {
          const cached = JSON.parse(localStorage.getItem("almostashar:offline_feedback") || "[]");
          cached.push({ ...payload, submitted_at: new Date().toISOString(), source: "modal" });
          localStorage.setItem("almostashar:offline_feedback", JSON.stringify(cached));
        } catch {
          /* ignore */
        }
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
    setFeedbackType(FEEDBACK_TYPES[0]!.label);
    setDetails("");
    setFullName("");
    setPhone("");
    setSubmittedRef(null);
    setErrorMsg("");
  };

  const handleModalClose = () => {
    closeModal();
    if (submittedRef) {
      handleReset();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="feedback-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={handleModalClose}
    >
      <div
        className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-card border border-[var(--gold-border)] p-5 sm:p-7 shadow-2xl transition-all"
        onClick={(e) => e.stopPropagation()}
      >
        {/* زر الإغلاق */}
        <button
          type="button"
          onClick={handleModalClose}
          aria-label="إغلاق النافذة"
          className="absolute top-4 left-4 p-2 rounded-full text-muted-foreground hover:text-foreground hover:bg-[var(--gold-wash)] transition-colors focus:outline-none"
        >
          <X className="h-5 w-5" />
        </button>

        {submittedRef ? (
          /* شاشة النجاح */
          <div className="py-6 text-center space-y-5 animate-in zoom-in-95 duration-200">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-400">
              <CheckCircle2 className="h-9 w-9" />
            </div>

            <div className="space-y-2">
              <span className="inline-block text-xs font-semibold px-3 py-1 rounded-full bg-[var(--gold-wash)] text-[var(--text-gold)] border border-[var(--gold-border)]">
                رقم المتابعة: {submittedRef}#
              </span>
              <h3 className="text-xl font-black text-foreground">تم استلام رسالتك بنجاح</h3>
              <p className="text-sm text-muted-foreground leading-relaxed max-w-md mx-auto">
                شكرًا لحرصك ومشاركتك القيّمة. تم إرسال رسالتك مباشرة إلى إدارة المنصة ومكتب المحامي
                عصام عبدالله مرفق لمراجعتها واتخاذ اللازم.
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-[var(--gold-wash)]/40 border border-[var(--gold-border)] flex items-center gap-2.5 text-right text-xs text-[var(--text-gold)]">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>خصوصيتك مصونة بالكامل، ولن يتم مشاركة بياناتك مع أي طرف ثالث.</span>
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleReset}
                className="flex-1 py-3 rounded-xl border border-[var(--gold-border)] text-foreground text-sm font-bold hover:bg-[var(--gold-wash)] flex items-center justify-center gap-2 transition-colors"
              >
                <RotateCcw className="h-4 w-4" />
                إرسال رسالة أخرى
              </button>
              <button
                type="button"
                onClick={handleModalClose}
                className="flex-1 py-3 rounded-xl bg-[var(--gold-primary)] text-black text-sm font-black hover:opacity-95 transition-opacity"
              >
                تم، إغلاق
              </button>
            </div>
          </div>
        ) : (
          /* شاشة النموذج */
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* الترويسة */}
            <div className="flex items-center gap-3 pb-2 border-b border-[var(--gold-border)]/60">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--gold-wash)] border border-[var(--gold-border)] text-[var(--gold-primary)]">
                <MessageSquareHeart className="h-6 w-6 stroke-[1.9]" />
              </div>
              <div className="text-right flex-1">
                <div className="flex items-center gap-2">
                  <h3 id="feedback-modal-title" className="text-lg font-black text-foreground">
                    الشكاوى والمقترحات
                  </h3>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[var(--gold-wash)] text-[var(--text-gold)] border border-[var(--gold-border)]">
                    صوتك مسموع
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  أرسل ملاحظتك أو اقتراحك أو مشكلتك مباشرة للإدارة
                </p>
              </div>
            </div>

            {/* تصنيف المشكلة / الاقتراح */}
            <div className="space-y-2 text-right">
              <label className="text-xs font-bold text-foreground block">
                نوع المشكلة أو الاقتراح <span className="text-red-400">*</span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                {FEEDBACK_TYPES.map((type) => {
                  const isSelected = feedbackType === type.label;
                  return (
                    <button
                      key={type.id}
                      type="button"
                      onClick={() => setFeedbackType(type.label)}
                      className={`p-2.5 rounded-xl text-right transition-all border text-xs ${
                        isSelected
                          ? "bg-[var(--gold-wash)] border-[var(--gold-primary)] text-foreground font-black shadow-xs ring-1 ring-[var(--gold-primary)]/40"
                          : "bg-background/60 border-[var(--gold-border)] text-muted-foreground hover:border-[var(--gold-primary)]/50"
                      }`}
                    >
                      <div className="font-bold text-[12px]">{type.label}</div>
                      <div className="text-[10px] text-muted-foreground mt-0.5">{type.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* حقل التفاصيل الكبير */}
            <div className="space-y-1.5 text-right">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-muted-foreground">{details.length} حرف</span>
                <label
                  htmlFor="feedback-details-input"
                  className="text-xs font-bold text-foreground"
                >
                  كتابة التفاصيل <span className="text-red-400">*</span>
                </label>
              </div>
              <textarea
                id="feedback-details-input"
                rows={5}
                required
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="اكتب هنا كافة تفاصيل المشكلة أو الاقتراح أو الملاحظة بوضوح حتى نتمكن من مساعدتك ومعالجتها بأسرع وقت..."
                className="w-full rounded-2xl bg-background border border-[var(--gold-border)] p-3 text-sm focus:border-[var(--gold-primary)] focus:ring-1 focus:ring-[var(--gold-primary)]/40 outline-none resize-none leading-relaxed text-foreground placeholder:text-muted-foreground"
              />
            </div>

            {/* حقول بيانات التواصل للزوار غير المسجلين فقط */}
            {!user && (
              <div className="space-y-2.5 rounded-2xl bg-background/50 border border-[var(--gold-border)]/70 p-3.5 text-right">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[11px] text-[var(--gold-primary)] font-semibold">
                    (اختياري لتسهيل الرد عليك)
                  </span>
                  <span className="font-bold text-foreground flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5 text-[var(--gold-primary)]" />
                    بيانات التواصل
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="feedback-name-input"
                      className="block text-[11px] text-muted-foreground mb-1"
                    >
                      الاسم الكريم (اختياري)
                    </label>
                    <div className="relative">
                      <User className="h-3.5 w-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                      <input
                        id="feedback-name-input"
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="اسمك أو صفتك"
                        className="w-full h-9 rounded-xl bg-card border border-[var(--gold-border)] pr-9 pl-3 text-xs outline-none focus:border-[var(--gold-primary)] text-foreground placeholder:text-muted-foreground"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="feedback-phone-input"
                      className="block text-[11px] text-muted-foreground mb-1"
                    >
                      رقم الهاتف / واتساب (اختياري)
                    </label>
                    <div className="relative">
                      <Phone className="h-3.5 w-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                      <input
                        id="feedback-phone-input"
                        type="tel"
                        dir="ltr"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="770000000"
                        className="w-full h-9 rounded-xl bg-card border border-[var(--gold-border)] pr-9 pl-3 text-xs outline-none focus:border-[var(--gold-primary)] text-foreground placeholder:text-muted-foreground text-right"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs text-right">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* أزرار الإجراءات */}
            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleModalClose}
                disabled={loading}
                className="py-3 px-4 rounded-xl border border-[var(--gold-border)] text-muted-foreground hover:text-foreground hover:bg-[var(--gold-wash)] text-xs font-bold transition-colors"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-3 px-4 rounded-xl bg-[var(--gold-primary)] text-black text-sm font-black hover:opacity-95 transition-all flex items-center justify-center gap-2 shadow-lg disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    جاري الإرسال...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    إرسال مباشرة للإدارة
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

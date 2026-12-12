import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { ArrowLeft, CheckCircle2, Lock, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { ensureOwnProfile } from "@/lib/ensure-profile";
import { EmptyState, FavIcon, PageHeader, SkeletonGrid } from "@/components/app-ui";
import { useAppData } from "@/hooks/useAppData";
import { useFavorites } from "@/hooks/useFavorites";
import { getIcon } from "@/lib/icons";
import { LegalGuideView } from "@/components/legal-guide-view";
import { LEGAL_GUIDES } from "@/lib/legal-guides";
import { ContractAuditView, ConsultationView } from "@/components/service-interactive-views";
import { DeedAuditView } from "@/components/deed-audit-card";
import { useServerFn } from "@tanstack/react-start";
import { phoneSignIn } from "@/lib/phone-auth.functions";

export const Route = createFileRoute("/service/$id")({
  head: () => ({
    meta: [
      { title: "تفاصيل الخدمة — المُستشار" },
      { name: "description", content: "تفاصيل الخدمة القانونية وخياراتها في منصة المُستشار." },
      { property: "og:title", content: "تفاصيل الخدمة — المُستشار" },
      {
        property: "og:description",
        content: "تفاصيل الخدمة القانونية وخياراتها في منصة المُستشار.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ServicePage,
});

function RequestBox({ cardId, cardTitle }: { cardId: string; cardTitle?: string }) {
  const { user } = useAuth();
  const [notes, setNotes] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "ok" | "err">("idle");
  const [showQuickAuth, setShowQuickAuth] = useState(false);
  const [authIdentifier, setAuthIdentifier] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const signInByPhone = useServerFn(phoneSignIn);

  const storageKey = `pending_service_request_${cardId}`;

  // استرجاع المسودة المحفوظة تلقائياً عند فتح الصفحة
  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        setNotes((curr) => (curr ? curr : saved));
      }
    } catch {
      // ignore
    }
  }, [storageKey]);

  // حفظ المسودة تلقائياً عند الكتابة
  const handleNotesChange = (val: string) => {
    setNotes(val);
    try {
      if (val.trim()) {
        localStorage.setItem(storageKey, val);
      } else {
        localStorage.removeItem(storageKey);
      }
    } catch {
      // ignore
    }
  };

  async function handleSend() {
    if (!notes.trim()) return;

    if (!user) {
      // حفظ المسودة محلياً وفتح نافذة الدخول السريع
      try {
        localStorage.setItem(storageKey, notes);
      } catch {
        // ignore
      }
      setShowQuickAuth(true);
      toast.info("تم حفظ مسودة طلبك محلياً؛ سجّل الدخول لإتمام الإرسال.");
      return;
    }

    setState("busy");
    await ensureOwnProfile(user);
    const { error } = await supabase
      .from("requests")
      .insert({ user_id: user.id, card_id: cardId, notes });

    if (error) {
      setState("err");
    } else {
      setState("ok");
      try {
        localStorage.removeItem(storageKey);
      } catch {
        // ignore
      }
      toast.success("تم استلام طلبك بنجاح");
    }
  }

  async function handleQuickSignIn(e: React.FormEvent) {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError("");
    try {
      if (authIdentifier.includes("@")) {
        const r = await supabase.auth.signInWithPassword({
          email: authIdentifier.trim(),
          password: authPassword,
        });
        if (r.error) throw new Error(r.error.message || "تعذّر تسجيل الدخول");
      } else {
        const s = await signInByPhone({ data: { phone: authIdentifier, password: authPassword } });
        const { error } = await supabase.auth.setSession({
          access_token: s.access_token,
          refresh_token: s.refresh_token,
        });
        if (error) throw error;
      }
      setShowQuickAuth(false);
      toast.success("تم تسجيل الدخول بنجاح! يمكنك الآن إرسال طلبك.");
    } catch {
      setAuthError("تعذّر الدخول: تأكد من رقم الهاتف أو البريد وكلمة المرور.");
    } finally {
      setAuthBusy(false);
    }
  }

  if (state === "ok") {
    return (
      <section className="space-y-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-5 text-center shadow-[var(--soft-shadow)]">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald-500 text-white">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h3 className="text-base font-extrabold text-foreground">
          تم استلام طلبك بنجاح ✓ تابعه في «خدماتي»
        </h3>
        <p className="text-xs leading-relaxed text-muted-foreground">
          تم توثيق طلبك في سجل الطلبات وسيقوم الفريق القانوني بدراسته والتواصل معك.
        </p>
        <div className="pt-2">
          <Link
            to="/my-services"
            className="inline-flex items-center gap-1.5 rounded-xl bg-secondary px-5 py-2.5 text-xs font-bold text-primary-foreground shadow transition hover:opacity-90"
          >
            <span>الانتقال إلى قائمة «خدماتي»</span>
            <ArrowLeft className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-[var(--soft-shadow)]">
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-sm font-bold text-foreground">
          <Send className="h-4 w-4 text-secondary" />
          إرسال طلب {cardTitle ? `«${cardTitle}»` : "قانوني"}
        </h3>
        {!user && (
          <span className="inline-flex items-center gap-1 text-[11px] text-secondary">
            <Lock className="h-3 w-3" />
            يتطلب تسجيل الدخول عند الإرسال
          </span>
        )}
      </div>

      <textarea
        value={notes}
        onChange={(e) => handleNotesChange(e.target.value)}
        placeholder="اكتب تفاصيل طلبك أو استفسارك هنا (تُحفظ مسودتك تلقائياً حتى لا تفقدها)..."
        className="min-h-24 w-full rounded-xl border border-border bg-background p-3 text-xs leading-relaxed outline-none focus:border-secondary"
      />

      {state === "err" && (
        <p className="text-xs text-destructive">تعذّر إرسال الطلب، يُرجى المحاولة مجددًا.</p>
      )}

      {/* تسجيل الدخول السريع عند عدم توفر جلسة */}
      {!user && showQuickAuth && (
        <form
          onSubmit={handleQuickSignIn}
          className="space-y-2.5 rounded-xl border border-secondary/30 bg-secondary/5 p-3 text-xs"
        >
          <div className="flex items-center justify-between">
            <span className="font-bold text-secondary">تسجيل الدخول السريع لإتمام الإرسال:</span>
            <Link to="/account" className="text-[11px] text-muted-foreground underline">
              صفحة الحساب الكاملة
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="text"
              value={authIdentifier}
              onChange={(e) => setAuthIdentifier(e.target.value)}
              placeholder="رقم الهاتف (7xxxxxxxx) أو البريد"
              required
              className="h-9 w-full rounded-lg border border-border bg-background px-2.5 text-xs outline-none focus:border-secondary"
            />
            <input
              type="password"
              value={authPassword}
              onChange={(e) => setAuthPassword(e.target.value)}
              placeholder="كلمة المرور"
              required
              className="h-9 w-full rounded-lg border border-border bg-background px-2.5 text-xs outline-none focus:border-secondary"
            />
          </div>

          {authError && <p className="text-[11px] text-destructive">{authError}</p>}

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={authBusy}
              className="flex-1 rounded-lg bg-secondary py-2 font-bold text-primary-foreground disabled:opacity-60"
            >
              {authBusy ? "جارٍ التحقق..." : "تسجيل الدخول ومتابعة الإرسال"}
            </button>
            <button
              type="button"
              onClick={() => setShowQuickAuth(false)}
              className="rounded-lg border border-border px-3 py-2 text-muted-foreground"
            >
              إلغاء
            </button>
          </div>
        </form>
      )}

      <button
        type="button"
        onClick={handleSend}
        disabled={state === "busy" || !notes.trim()}
        className="w-full rounded-xl bg-secondary py-3 text-xs font-bold text-primary-foreground shadow transition hover:opacity-95 disabled:opacity-60"
      >
        {state === "busy"
          ? "جارٍ إرسال الطلب..."
          : user
            ? "أرسل الطلب الآن"
            : "حفظ المسودة وإرسال الطلب"}
      </button>
    </section>
  );
}

// بطاقات الحاسبات تفتح الحاسبة الفعلية بدل صفحة الخدمة
const CALC_MAP: Record<string, string> = {
  date_calc: "deadlines",
  deadlines_calc: "deadlines",
  end_service_calc: "end_service",
  alimony_calc: "nafaqa",
  diya_calc: "diya",
  zakat_calc: "zakat",
  fees_calc: "court_fees",
};

// خريطة التحويل التلقائي للخدمات المرتبطة بمسارات مستقلة
const REDIRECT_MAP: Record<string, string> = {
  ai_advisor: "/advisor",
  contact_lawyer: "/contact",
  appointments: "/appointments",
  forms: "/contracts",
  laws: "/library",
  research: "/research",
  contract_templates: "/contracts",
  inheritance_calc: "/calculator/inheritance",
};

function ServicePage() {
  const { id } = Route.useParams();
  if (id === "courts_guide" || id === "prosecution_guide") return <Navigate to="/courts" />;
  if (id === "know_rights") return <Navigate to="/know-rights" />;
  if (id === "lawsuits") return <Navigate to="/lawsuits" />;
  if (id === "supreme_court") return <Navigate to="/supreme-court" />;
  if (id === "lawyers") return <Navigate to="/lawyers" />;
  if (id === "media") return <Navigate to="/media" />;
  if (
    id === "cheque_checker" ||
    id === "expats" ||
    id === "estates_calc" ||
    id === "compensation_calc" ||
    id === "tax_calc"
  ) {
    return <Navigate to="/" />;
  }
  if (CALC_MAP[id]) return <Navigate to="/calculator/$id" params={{ id: CALC_MAP[id] }} replace />;
  if (REDIRECT_MAP[id]) return <Navigate to={REDIRECT_MAP[id]} replace />;
  return <ServiceBody id={id} />;
}

function ServiceBody({ id }: { id: string }) {
  const { cards, isLoading, isError, refetch } = useAppData();
  const fav = useFavorites();
  const card = cards.find((c) => c.id === id);
  const subs = Array.isArray(card?.sub_cards) ? (card!.sub_cards as string[]) : [];
  const Icon = getIcon(card?.icon);

  // البطاقات التفاعلية المتخصصة المتبقية داخل صفحة الخدمة
  const isLegalGuide = Object.prototype.hasOwnProperty.call(LEGAL_GUIDES, id);
  const isDocumentReview = id === "document_review";
  const isConsultation = id === "consultation";

  if (id === "virtual_court" || card?.action === "/virtual-court") {
    return <Navigate to="/virtual-court" />;
  }
  if (id === "feedback" || card?.action === "/feedback") {
    return <Navigate to="/feedback" />;
  }

  return (
    <div className="min-h-screen pb-24">
      <PageHeader title={card?.title ?? "الخدمة"} />
      <main className="mx-auto max-w-2xl space-y-4 p-4">
        {isLoading ? (
          <SkeletonGrid />
        ) : isError ? (
          <EmptyState title="تعذّر الاتصال" onRetry={refetch} />
        ) : isLegalGuide ? (
          <>
            <LegalGuideView guideId={id} />
            <RequestBox cardId={id} cardTitle={card?.title ?? ""} />
          </>
        ) : isDocumentReview ? (
          <DeedAuditView />
        ) : isConsultation ? (
          <ConsultationView />
        ) : !card ? (
          <EmptyState title="الخدمة غير موجودة" />
        ) : (
          <>
            <section className="rounded-2xl border border-border bg-card p-5 text-center shadow-[var(--soft-shadow)]">
              <span className="mx-auto grid h-20 w-20 place-items-center rounded-2xl bg-gold-wash text-secondary">
                <Icon className="h-10 w-10" />
              </span>
              <h1 className="mt-3 text-xl font-extrabold">{card.title}</h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {card.description}
              </p>
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-secondary/10 px-3 py-1 text-xs font-semibold text-secondary">
                <CheckCircle2 className="h-3.5 w-3.5" />
                خدمة مفعلة ومتاحة للطلب
              </p>
            </section>
            {subs.length > 0 && (
              <section className="grid grid-cols-2 gap-2">
                {subs.map((s) => (
                  <div
                    key={s}
                    className="rounded-2xl border border-border bg-card p-3 text-center text-sm font-medium"
                  >
                    {s}
                  </div>
                ))}
              </section>
            )}
            <RequestBox cardId={card.id} cardTitle={card.title} />
            <button
              onClick={() => fav.toggle(card.id)}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-secondary bg-card py-3 font-bold text-secondary"
            >
              <FavIcon active={fav.has(card.id)} />
              {fav.has(card.id) ? "في المفضلة" : "أضف للمفضلة"}
            </button>
          </>
        )}
      </main>
    </div>
  );
}

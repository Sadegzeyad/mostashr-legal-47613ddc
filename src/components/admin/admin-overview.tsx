import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  CreditCard,
  Inbox,
  MessageSquareHeart,
  MessageSquareText,
  RefreshCw,
  Star,
  Users,
  Wallet,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { AdminTabId } from "@/components/admin/admin-navigation-config";
import { STATIC_CARDS } from "@/lib/static-catalog";
import { isConsultationArchived, isServiceRequestArchived } from "@/lib/record-archive";
import { InlineFeedbackBanner } from "@/components/ui/action-feedback";

interface AdminOverviewProps {
  onSelectTab: (tab: AdminTabId) => void;
}

const SERVICE_NAME_MAP = new Map<string, string>(
  STATIC_CARDS.map((card) => [card.id, card.short_title || card.title]),
);

function resolveServiceLabel(cardId: string | null | undefined): string {
  if (!cardId) return "طلب خدمة قانونية";
  return SERVICE_NAME_MAP.get(cardId) ?? "طلب خدمة قانونية";
}

const QUICK_OPERATIONS: {
  id: string;
  label: string;
  subtitle: string;
  tab: AdminTabId;
  icon: typeof MessageSquareText;
}[] = [
  {
    id: "qo-consult",
    label: "الاستشارات",
    subtitle: "مراجعة وإجابة",
    tab: "consult",
    icon: MessageSquareText,
  },
  {
    id: "qo-req",
    label: "طلبات الخدمات",
    subtitle: "متابعة وإنجاز",
    tab: "req",
    icon: Inbox,
  },
  {
    id: "qo-crm",
    label: "العملاء CRM",
    subtitle: "ملفات الموكلين",
    tab: "clients_crm",
    icon: Users,
  },
  {
    id: "qo-pay",
    label: "طرق الدفع",
    subtitle: "المحافظ والبنوك",
    tab: "payment_methods",
    icon: Wallet,
  },
  {
    id: "qo-courts",
    label: "المحاكم",
    subtitle: "الدليل والخرائط",
    tab: "courts",
    icon: Building2,
  },
  {
    id: "qo-feedback",
    label: "الشكاوى",
    subtitle: "والرد والتقييمات",
    tab: "feedback",
    icon: MessageSquareHeart,
  },
];

export function AdminOverview({ onSelectTab }: AdminOverviewProps) {
  const summaryQuery = useQuery({
    queryKey: ["admin-executive-overview"],
    queryFn: async () => {
      const [consultRes, reqRes, feedbackRes, reviewsRes] = await Promise.all([
        supabase
          .from("consultations")
          .select("id,tracking_number,full_name,status,is_paid,payment_status,created_at")
          .order("created_at", { ascending: false })
          .limit(80),
        supabase
          .from("requests")
          .select("id,card_id,status,notes,details,created_at")
          .order("created_at", { ascending: false })
          .limit(80),
        supabase
          .from("feedback")
          .select("id,status,created_at,name,category,message")
          .order("created_at", { ascending: false })
          .limit(80),
        supabase
          .from("platform_reviews")
          .select("id,rating,is_published,created_at")
          .order("created_at", { ascending: false })
          .limit(80),
      ]);

      return {
        consultations: consultRes.data ?? [],
        requests: reqRes.data ?? [],
        feedback: feedbackRes.data ?? [],
        platformReviews: reviewsRes.data ?? [],
      };
    },
  });

  const stats = useMemo(() => {
    const data = summaryQuery.data;
    const consultations = (data?.consultations ?? []).filter((c) => !isConsultationArchived(c));
    const allRequests = (data?.requests ?? []).filter((r) => !isServiceRequestArchived(r));
    const serviceRequests = allRequests.filter(
      (r) => r.card_id !== "feedback" && r.card_id !== "rating",
    );
    const feedbackItems = data?.feedback ?? [];
    const ratingItems = data?.platformReviews ?? [];

    const pendingConsultations = consultations.filter(
      (c) => c.status === "new" || c.status === "under_review" || c.status === "awaiting_payment",
    ).length;

    const pendingPayments = consultations.filter(
      (c) => c.is_paid && c.payment_status === "pending_review",
    ).length;

    const newServiceRequests = serviceRequests.filter(
      (r) => !r.status || r.status === "new",
    ).length;

    const newFeedbackCount = feedbackItems.filter((f) => !f.status || f.status === "new").length;

    const numericRatings = ratingItems
      .map((r) => {
        const stars = Number(r.rating);
        return Number.isFinite(stars) && stars >= 1 && stars <= 5 ? stars : null;
      })
      .filter((v): v is number => v !== null);

    const avgRating =
      numericRatings.length > 0
        ? (numericRatings.reduce((acc, n) => acc + n, 0) / numericRatings.length).toFixed(1)
        : null;

    const totalOpenTasks = pendingConsultations + newServiceRequests + newFeedbackCount;

    return {
      totalConsultations: consultations.length,
      pendingConsultations,
      pendingPayments,
      totalServiceRequests: serviceRequests.length,
      newServiceRequests,
      totalFeedback: feedbackItems.length,
      newFeedbackCount,
      totalRatings: numericRatings.length,
      avgRating,
      totalOpenTasks,
      recentConsultations: consultations.slice(0, 5),
      recentRequests: serviceRequests.slice(0, 5),
      recentFeedback: feedbackItems.slice(0, 4),
    };
  }, [summaryQuery.data]);

  const actionableAlerts = useMemo(() => {
    const list: {
      id: string;
      title: string;
      tab: AdminTabId;
      cta: string;
      priority: "urgent" | "normal";
    }[] = [];

    if (stats.pendingPayments > 0) {
      list.push({
        id: "alert-payments",
        title: `${stats.pendingPayments.toLocaleString("ar-YE")} إيصال سداد بانتظار المراجعة والاعتماد`,
        tab: "consult",
        cta: "مراجعة الإيصالات",
        priority: "urgent",
      });
    }

    if (stats.pendingConsultations > 0) {
      list.push({
        id: "alert-consults",
        title: `${stats.pendingConsultations.toLocaleString("ar-YE")} استشارة قانونية بانتظار الرد`,
        tab: "consult",
        cta: "فتح الاستشارات",
        priority: "urgent",
      });
    }

    if (stats.newServiceRequests > 0) {
      list.push({
        id: "alert-requests",
        title: `${stats.newServiceRequests.toLocaleString("ar-YE")} طلب خدمة جديد بحاجة للمتابعة`,
        tab: "req",
        cta: "فتح الطلبات",
        priority: "normal",
      });
    }

    if (stats.newFeedbackCount > 0) {
      list.push({
        id: "alert-feedback",
        title: `${stats.newFeedbackCount.toLocaleString("ar-YE")} رسالة أو شكوى جديدة من الجمهور`,
        tab: "feedback",
        cta: "قراءة الرسائل",
        priority: "normal",
      });
    }

    return list;
  }, [stats]);

  const formattedDate = useMemo(() => {
    try {
      return new Intl.DateTimeFormat("ar-YE", {
        weekday: "long",
        day: "numeric",
        month: "long",
      }).format(new Date());
    } catch {
      return "";
    }
  }, []);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 1. بطاقة القيادة اليومية المختصرة */}
      <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-muted-foreground tabular-nums">
              {formattedDate && <span>{formattedDate}</span>}
              {formattedDate && <span>·</span>}
              <span
                className={
                  stats.totalOpenTasks > 0
                    ? "text-amber-600 dark:text-amber-400 font-bold"
                    : "text-emerald-600 dark:text-emerald-400 font-bold"
                }
              >
                {stats.totalOpenTasks > 0
                  ? `${stats.totalOpenTasks.toLocaleString("ar-YE")} مهمة مفتوحة للمتابعة`
                  : "كل العمليات محدّثة"}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-foreground tracking-tight">
              ملخص العمل اليومي
            </h2>
            <p className="text-xs text-muted-foreground">
              أهم المهام المعلّقة وأحدث الاستشارات والطلبات الواردة في شاشة واحدة.
            </p>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            {stats.pendingConsultations > 0 && (
              <button
                type="button"
                onClick={() => onSelectTab("consult")}
                className="flex-1 sm:flex-initial inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-1.5 rounded-xl sm:rounded-lg bg-[#0F2E36] px-4 py-2 text-xs font-extrabold text-[#C9A24A] hover:bg-[#163C46] active:scale-[0.98] transition-all whitespace-nowrap"
              >
                <span>مراجعة الاستشارات</span>
                <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
              </button>
            )}

            <button
              type="button"
              onClick={() => void summaryQuery.refetch()}
              disabled={summaryQuery.isFetching}
              className="inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-1.5 rounded-xl sm:rounded-lg border border-border bg-background px-3.5 py-2 text-xs font-bold text-foreground hover:border-secondary active:scale-[0.98] disabled:opacity-50 whitespace-nowrap transition-all"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${summaryQuery.isFetching ? "animate-spin" : ""}`}
              />
              <span>تحديث</span>
            </button>
          </div>
        </div>
      </section>

      {summaryQuery.isError ? (
        <InlineFeedbackBanner
          tone="error"
          title="تعذّر تحديث ملخص لوحة المتابعة"
          message="حدث خطأ أثناء جلب أحدث البيانات."
          onRetry={() => void summaryQuery.refetch()}
        />
      ) : null}

      {/* 2. أربع بطاقات تشغيلية مركّزة وقابلة للنقر */}
      <section
        aria-label="المؤشرات التشغيلية اليومية"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3"
      >
        <button
          type="button"
          onClick={() => onSelectTab("consult")}
          className="group flex min-h-[112px] flex-col justify-between rounded-2xl border border-border bg-card p-3.5 sm:p-4 text-right transition-all hover:border-secondary active:scale-[0.98]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-muted-foreground leading-snug">
              استشارات بانتظار الرد
            </span>
            <MessageSquareText className="h-4 w-4 text-secondary shrink-0" />
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-extrabold tabular-nums text-foreground">
            {stats.pendingConsultations.toLocaleString("ar-YE")}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground tabular-nums">
            من إجمالي {stats.totalConsultations.toLocaleString("ar-YE")} استشارة
          </p>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab("consult")}
          className="group flex min-h-[112px] flex-col justify-between rounded-2xl border border-border bg-card p-3.5 sm:p-4 text-right transition-all hover:border-secondary active:scale-[0.98]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-muted-foreground leading-snug">
              إيصالات بانتظار الاعتماد
            </span>
            <CreditCard className="h-4 w-4 text-secondary shrink-0" />
          </div>
          <p
            className={`mt-2 text-2xl sm:text-3xl font-extrabold tabular-nums ${
              stats.pendingPayments > 0 ? "text-amber-600 dark:text-amber-400" : "text-foreground"
            }`}
          >
            {stats.pendingPayments.toLocaleString("ar-YE")}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">التحقق من السداد المالي</p>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab("req")}
          className="group flex min-h-[112px] flex-col justify-between rounded-2xl border border-border bg-card p-3.5 sm:p-4 text-right transition-all hover:border-secondary active:scale-[0.98]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-muted-foreground leading-snug">
              طلبات خدمات جديدة
            </span>
            <Inbox className="h-4 w-4 text-secondary shrink-0" />
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-extrabold tabular-nums text-foreground">
            {stats.newServiceRequests.toLocaleString("ar-YE")}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground tabular-nums">
            من إجمالي {stats.totalServiceRequests.toLocaleString("ar-YE")} طلب
          </p>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab("feedback")}
          className="group flex min-h-[112px] flex-col justify-between rounded-2xl border border-border bg-card p-3.5 sm:p-4 text-right transition-all hover:border-secondary active:scale-[0.98]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-muted-foreground leading-snug">
              شكاوى ورسائل جديدة
            </span>
            <MessageSquareHeart className="h-4 w-4 text-secondary shrink-0" />
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-extrabold tabular-nums text-foreground">
            {stats.newFeedbackCount.toLocaleString("ar-YE")}
          </p>
          <p className="mt-1.5 flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums">
            <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500 shrink-0" />
            <span>
              {stats.avgRating ? `تقييم المنصة ${stats.avgRating}/5` : "بانتظار التقييمات"}
            </span>
          </p>
        </button>
      </section>

      {/* 3. وصول سريع للعمليات اليومية */}
      <section aria-label="اختصارات العمليات اليومية" className="space-y-2">
        <h3 className="px-0.5 text-xs font-extrabold text-muted-foreground">
          العمليات اليومية السريعة
        </h3>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
          {QUICK_OPERATIONS.map((op) => {
            const OpIcon = op.icon;
            return (
              <button
                key={op.id}
                type="button"
                onClick={() => onSelectTab(op.tab)}
                className="flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-border bg-card p-2.5 text-center transition-all hover:border-secondary active:scale-[0.97]"
              >
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#0F2E36]/[0.07] text-[#0F2E36] dark:bg-[#C9A24A]/15 dark:text-[#C9A24A]">
                  <OpIcon className="h-4 w-4" />
                </span>
                <div className="min-w-0 w-full">
                  <p className="truncate text-[11px] font-extrabold text-foreground">{op.label}</p>
                  <p className="hidden sm:block truncate text-[10px] text-muted-foreground">
                    {op.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. شريط المهام العاجلة */}
      <section className="rounded-2xl border border-border bg-card overflow-hidden">
        {summaryQuery.isLoading ? (
          <div className="p-4 space-y-2.5">
            <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
            <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
          </div>
        ) : actionableAlerts.length === 0 ? (
          <div className="flex items-center gap-2.5 px-4 py-3.5 text-xs font-semibold text-foreground">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>جميع العمليات محدّثة — لا توجد استشارات أو طلبات معلّقة حالياً.</span>
          </div>
        ) : (
          <div className="divide-y divide-border/70">
            {actionableAlerts.map((alert) => (
              <div
                key={alert.id}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 px-4 py-3"
              >
                <div className="flex items-center gap-2 text-xs font-bold text-foreground">
                  <AlertTriangle
                    className={`h-4 w-4 shrink-0 ${
                      alert.priority === "urgent"
                        ? "text-amber-600 dark:text-amber-400"
                        : "text-secondary"
                    }`}
                  />
                  <span>{alert.title}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectTab(alert.tab)}
                  className="inline-flex min-h-[42px] sm:min-h-[34px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl sm:rounded-lg bg-[#0F2E36] px-3.5 py-2 sm:py-1.5 text-xs font-bold text-[#C9A24A] whitespace-nowrap active:scale-[0.98] transition-transform"
                >
                  <span>{alert.cta}</span>
                  <ArrowLeft className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 5. أحدث العمليات: عمودان واضحان بصفوف لمس مريحة */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* أحدث الاستشارات */}
        <section className="rounded-2xl border border-border bg-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <h3 className="text-sm font-extrabold text-foreground">أحدث الاستشارات الواردة</h3>
            <button
              type="button"
              onClick={() => onSelectTab("consult")}
              className="inline-flex min-h-[36px] items-center text-xs font-bold text-secondary hover:underline"
            >
              عرض الكل ←
            </button>
          </div>

          {summaryQuery.isLoading ? (
            <div className="p-4 space-y-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-11 animate-pulse rounded-lg bg-muted/60" />
              ))}
            </div>
          ) : stats.recentConsultations.length === 0 ? (
            <p className="p-6 text-center text-xs text-muted-foreground">
              لا توجد استشارات واردة حالياً.
            </p>
          ) : (
            <ul className="divide-y divide-border/60">
              {stats.recentConsultations.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => onSelectTab("consult")}
                    className="flex min-h-[58px] w-full items-center justify-between gap-3 px-4 py-3 text-right text-xs transition-colors hover:bg-muted/35 active:bg-muted/50"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-foreground">{c.full_name}</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                        {c.is_paid ? "مدفوعة" : "مجانية"} ·{" "}
                        {new Date(c.created_at).toLocaleDateString("ar-YE")}
                      </p>
                    </div>
                    <span className="shrink-0 font-bold text-secondary">مراجعة</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* أحدث الطلبات ورسائل الجمهور */}
        <section className="rounded-2xl border border-border bg-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <h3 className="text-sm font-extrabold text-foreground">أحدث طلبات الخدمات والرسائل</h3>
            <button
              type="button"
              onClick={() => onSelectTab("req")}
              className="inline-flex min-h-[36px] items-center text-xs font-bold text-secondary hover:underline"
            >
              عرض الطلبات ←
            </button>
          </div>

          {summaryQuery.isLoading ? (
            <div className="p-4 space-y-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-11 animate-pulse rounded-lg bg-muted/60" />
              ))}
            </div>
          ) : stats.recentRequests.length === 0 && stats.recentFeedback.length === 0 ? (
            <p className="p-6 text-center text-xs text-muted-foreground">
              لا توجد طلبات أو رسائل حديثة.
            </p>
          ) : (
            <ul className="divide-y divide-border/60">
              {stats.recentRequests.slice(0, 3).map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => onSelectTab("req")}
                    className="flex min-h-[58px] w-full items-center justify-between gap-3 px-4 py-3 text-right text-xs transition-colors hover:bg-muted/35 active:bg-muted/50"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-foreground">
                        {resolveServiceLabel(r.card_id)}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-muted-foreground tabular-nums">
                        {r.notes || "بدون ملاحظات إضافية"}
                        {r.created_at
                          ? ` · ${new Date(r.created_at).toLocaleDateString("ar-YE")}`
                          : ""}
                      </p>
                    </div>
                    <span className="shrink-0 font-bold text-secondary">متابعة</span>
                  </button>
                </li>
              ))}

              {stats.recentFeedback.slice(0, 2).map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => onSelectTab("feedback")}
                    className="flex min-h-[58px] w-full items-center justify-between gap-3 px-4 py-3 text-right text-xs transition-colors hover:bg-muted/35 active:bg-muted/50"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-foreground">
                        رسالة: {m.name || "زائر"}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                        {m.message || "ملاحظة عامة"}
                      </p>
                    </div>
                    <span className="shrink-0 font-bold text-secondary">قراءة</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

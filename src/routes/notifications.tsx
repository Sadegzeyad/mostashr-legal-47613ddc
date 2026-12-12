import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { SEEN_KEY } from "@/components/side-drawer";
import { EmptyState, PageHeader } from "@/components/app-ui";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/notifications")({
  head: () => ({
    meta: [
      { title: "الإشعارات — المُستشار" },
      { name: "description", content: "آخر إشعارات وتنبيهات منصة المُستشار." },
      { property: "og:title", content: "الإشعارات — المُستشار" },
      { property: "og:description", content: "آخر إشعارات منصة المُستشار." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Notifications,
});

export function Notifications() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [seenAt, setSeenAt] = useState<string>(() => {
    if (typeof window === "undefined") return "1970-01-01T00:00:00.000Z";
    try {
      return window.localStorage.getItem(SEEN_KEY) || "1970-01-01T00:00:00.000Z";
    } catch {
      return "1970-01-01T00:00:00.000Z";
    }
  });

  const markAllAsRead = useCallback(
    (showToast = false) => {
      const nowIso = new Date().toISOString();
      try {
        window.localStorage.setItem(SEEN_KEY, nowIso);
        window.dispatchEvent(new Event("almostashar:notifications_read"));
      } catch {
        // ignore storage errors
      }
      setSeenAt(nowIso);
      qc.setQueryData(["unread"], 0);
      void qc.invalidateQueries({ queryKey: ["unread"] });

      if (user?.id) {
        try {
          const tbl = supabase.from("notification_deliveries");
          if (tbl && typeof tbl.update === "function") {
            const upd = tbl.update({ read_at: nowIso });
            if (upd && typeof upd.eq === "function") {
              const eqUser = upd.eq("user_id", user.id);
              if (eqUser && typeof (eqUser as { is?: unknown }).is === "function") {
                void Promise.resolve(
                  (eqUser as unknown as { is: (c: string, v: null) => PromiseLike<unknown> }).is(
                    "read_at",
                    null,
                  ),
                ).catch(() => {});
              }
            }
          }
        } catch {
          // ignore if mocked or unavailable
        }
      }

      if (showToast) {
        toast.success("تم تحديد جميع الإشعارات كمقروءة");
      }
    },
    [qc, user?.id],
  );

  useEffect(() => {
    markAllAsRead(false);
  }, [markAllAsRead]);

  const {
    data = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["notifications", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notifications")
        .select("id,title,body,sent_at")
        .order("sent_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      const rows = data ?? [];

      const deliveryReadMap = new Map<string, string | null>();
      if (user?.id) {
        try {
          const tbl = supabase.from("notification_deliveries");
          if (tbl && typeof tbl.select === "function") {
            const q = tbl.select("notification_id,read_at");
            if (q && typeof q.eq === "function") {
              const scoped = q.eq("user_id", user.id);
              const res =
                scoped && typeof (scoped as { limit?: unknown }).limit === "function"
                  ? await (
                      scoped as unknown as {
                        limit: (n: number) => PromiseLike<{ data?: unknown[] }>;
                      }
                    ).limit(100)
                  : await scoped;
              if (Array.isArray(res?.data)) {
                for (const d of res.data as Array<{
                  notification_id: string;
                  read_at: string | null;
                }>) {
                  deliveryReadMap.set(d.notification_id, d.read_at);
                }
              }
            }
          }
        } catch {
          // ignore optional deliveries lookup error
        }
      }

      return rows.map((row) => ({
        ...row,
        deliveryReadAt: deliveryReadMap.get(row.id) ?? null,
        hasDeliveryRecord: deliveryReadMap.has(row.id),
      }));
    },
  });

  return (
    <div className="min-h-screen pb-24">
      <PageHeader
        title="الإشعارات"
        action={
          <button
            type="button"
            onClick={() => markAllAsRead(true)}
            className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--gold-border)] bg-[var(--gold-wash)] px-3 py-1.5 text-xs font-extrabold text-[var(--gold-primary)] hover:border-[var(--gold-primary)] active:scale-95 transition cursor-pointer"
          >
            <CheckCheck className="h-4 w-4 shrink-0" />
            <span>تحديد الكل كمقروء</span>
          </button>
        }
      />
      <main className="mx-auto max-w-xl space-y-3 p-4">
        {isLoading ? (
          <p className="text-center text-muted-foreground">جارٍ التحميل…</p>
        ) : isError ? (
          <EmptyState title="تعذّر تحميل الإشعارات" onRetry={() => refetch()} />
        ) : data.length === 0 ? (
          <EmptyState
            icon={<Bell className="h-10 w-10 text-secondary" />}
            title="لا توجد إشعارات"
            text="ستظهر هنا تحديثات طلباتك بعد تسجيل الدخول."
          />
        ) : (
          data.map((x) => {
            const isRead = x.hasDeliveryRecord
              ? Boolean(x.deliveryReadAt) ||
                !x.sent_at ||
                new Date(x.sent_at).getTime() <= new Date(seenAt).getTime()
              : !x.sent_at || new Date(x.sent_at).getTime() <= new Date(seenAt).getTime();
            return (
              <article
                key={x.id}
                data-read={isRead ? "true" : "false"}
                className={`rounded-2xl border p-4 shadow-sm transition-colors ${
                  isRead
                    ? "border-border/70 bg-card/80 opacity-85"
                    : "border-[var(--gold-border)] bg-card"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-bold text-foreground">{x.title}</h3>
                  <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
                    {isRead ? "مقروء" : "جديد"}
                  </span>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{x.body}</p>
              </article>
            );
          })
        )}
      </main>
    </div>
  );
}

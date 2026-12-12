import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { House, ShieldAlert } from "lucide-react";
import { BrandEmblem } from "@/components/BrandEmblem";
import { supabase } from "@/integrations/supabase/client";
import { checkUserIsAdmin } from "@/lib/rbac";
import { useAuth } from "@/hooks/useAuth";
import { AdminCalculators } from "@/components/admin-calculators";
import { AdminConsultations } from "@/components/admin-consultations";
import { AdminCourts } from "@/components/admin-courts";
import { AdminLawyers } from "@/components/admin-lawyers";
import { AdminShell, type AdminBadgeCounts } from "@/components/admin/admin-shell";
import { AdminOverview } from "@/components/admin/admin-overview";
import {
  AdminFeedbackAndRatings,
  AdminServiceRequests,
} from "@/components/admin/admin-requests-and-feedback";
import { AdminPaymentMethods } from "@/components/admin/admin-payment-methods";
import { AdminClientsCrm } from "@/components/admin/admin-clients-crm";
import { AdminEnterpriseOps } from "@/components/admin/admin-enterprise-ops";
import { AdminCatalog } from "@/components/admin/admin-catalog";
import { AdminMediaCenter } from "@/components/admin/admin-media-center";
import { AdminAiRagManager } from "@/components/admin/admin-ai-rag";
import { AdminDatabaseBackup } from "@/components/admin/admin-database-backup";
import { AdminSystemSettings } from "@/components/admin/admin-notifications-and-settings";
import { AdminLibraryHub, AdminPromotionsHub } from "@/components/admin/admin-hubs";
import {
  resolveLegacyTabTarget,
  type AdminTabId,
  type LibrarySubTab,
  type PromotionsSubTab,
} from "@/components/admin/admin-navigation-config";
import { isConsultationArchived, isServiceRequestArchived } from "@/lib/record-archive";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "مركز الإدارة والتحكم — المُستشار" },
      {
        name: "description",
        content:
          "نظام الإدارة المؤسسي المتكامل للطلبات والاستشارات والمحاكم والمحامين والمكتبة القانونية.",
      },
      { property: "og:title", content: "مركز الإدارة والتحكم — المُستشار" },
      { property: "og:description", content: "إدارة منصة المُستشار القانونية." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: () => <AdminDashboardView />,
});

const inp =
  "w-full rounded-xl border border-border bg-background p-3 text-sm outline-none focus:border-secondary transition-colors";

export function AdminDashboardView({ defaultTab = "overview" }: { defaultTab?: AdminTabId }) {
  const { user, ready } = useAuth();

  const initialTarget = useMemo(() => {
    if (typeof window !== "undefined") {
      const urlTab = new URLSearchParams(window.location.search).get("tab");
      if (urlTab) return resolveLegacyTabTarget(urlTab);
    }
    return resolveLegacyTabTarget(defaultTab);
  }, [defaultTab]);

  const [tab, setTab] = useState<AdminTabId>(initialTarget.tab);
  const [librarySubTab, setLibrarySubTab] = useState<LibrarySubTab>(
    initialTarget.librarySubTab ?? "laws",
  );
  const [promotionsSubTab, setPromotionsSubTab] = useState<PromotionsSubTab>(
    initialTarget.promotionsSubTab ?? "ads",
  );

  const { data: isAdmin, isLoading } = useQuery({
    queryKey: ["is-admin", user?.id],
    enabled: !!user,
    queryFn: async () => {
      if (!user) return false;
      return checkUserIsAdmin(supabase, user.id);
    },
  });

  // جلب عدادات المهام الفعلية فقط دون استعلامات زائدة
  const badgesQuery = useQuery({
    queryKey: ["admin-nav-badges"],
    enabled: !!user && !!isAdmin,
    queryFn: async (): Promise<AdminBadgeCounts> => {
      const [consultRes, reqRes, feedbackRes] = await Promise.all([
        supabase.from("consultations").select("id,status,is_paid,payment_status").limit(300),
        supabase.from("requests").select("id,card_id,status,details").limit(300),
        supabase.from("feedback").select("id,status").limit(300),
      ]);

      const consults = (consultRes.data ?? []).filter((c) => !isConsultationArchived(c));
      const reqs = (reqRes.data ?? []).filter((r) => !isServiceRequestArchived(r));
      const feedbackRows = feedbackRes.data ?? [];

      const pendingConsultations = consults.filter(
        (c) =>
          c.status === "new" ||
          c.status === "under_review" ||
          (c.is_paid && c.payment_status === "pending_review"),
      ).length;

      const newRequests = reqs.filter(
        (r) =>
          r.card_id !== "feedback" && r.card_id !== "rating" && (!r.status || r.status === "new"),
      ).length;

      const newFeedback = feedbackRows.filter((f) => !f.status || f.status === "new").length;

      return {
        pendingConsultations,
        newRequests,
        newFeedback,
      };
    },
  });

  const badges: AdminBadgeCounts = useMemo(
    () =>
      badgesQuery.data ?? {
        pendingConsultations: 0,
        newRequests: 0,
        newFeedback: 0,
      },
    [badgesQuery.data],
  );

  const handleSelectTab = (nextTab: AdminTabId) => {
    const resolved = resolveLegacyTabTarget(nextTab);
    setTab(resolved.tab);
    if (resolved.librarySubTab) setLibrarySubTab(resolved.librarySubTab);
    if (resolved.promotionsSubTab) setPromotionsSubTab(resolved.promotionsSubTab);

    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (resolved.tab === "overview") url.searchParams.delete("tab");
      else url.searchParams.set("tab", resolved.tab);
      window.history.replaceState({}, "", url.toString());
    }
  };

  if (!ready || (user && isLoading)) {
    return (
      <div
        dir="rtl"
        className="flex min-h-screen flex-col items-center justify-center bg-background p-6 text-center"
      >
        <div className="grid h-14 w-14 place-items-center overflow-hidden rounded-full text-[#C9A24A] mb-3">
          <BrandEmblem className="h-7 w-7" imgClassName="h-14 w-14 object-contain" />
        </div>
        <p className="text-sm font-extrabold text-foreground">جارٍ التحقق من صلاحيات المشرف…</p>
      </div>
    );
  }

  if (!user) {
    return <AdminLoginScreen />;
  }

  if (!isAdmin) {
    return (
      <div dir="rtl" className="flex min-h-screen items-center justify-center bg-background p-4">
        <section className="w-full max-w-md rounded-2xl border border-border bg-card p-6 text-center space-y-4">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-xl border border-destructive/25 bg-destructive/10 text-destructive">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <div className="space-y-1">
            <h1 className="text-base font-extrabold text-foreground">
              هذا الحساب لا يملك صلاحية الإدارة
            </h1>
            <p className="text-xs text-muted-foreground leading-relaxed">
              الوصول إلى لوحة التحكم مقصور على حسابات المشرفين المعتمدين في النظام.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 pt-2">
            <Link
              to="/"
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F2E36] py-2.5 text-xs font-extrabold text-[#C9A24A] border border-[#C9A24A]/30"
            >
              <House className="h-4 w-4" />
              <span>العودة إلى الرئيسية</span>
            </Link>
            <button
              type="button"
              onClick={() => void supabase.auth.signOut()}
              className="flex-1 rounded-xl border border-border bg-background py-2.5 text-xs font-bold text-foreground hover:bg-muted"
            >
              تسجيل الخروج وتبديل الحساب
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <AdminShell
      activeTab={tab}
      onSelectTab={handleSelectTab}
      adminEmail={user.email ?? ""}
      onSignOut={() => void supabase.auth.signOut()}
      badges={badges}
    >
      {tab === "overview" ? (
        <AdminOverview onSelectTab={handleSelectTab} />
      ) : tab === "consult" ? (
        <AdminConsultations userId={user.id} />
      ) : tab === "req" ? (
        <AdminServiceRequests />
      ) : tab === "feedback" ? (
        <AdminFeedbackAndRatings />
      ) : tab === "payment_methods" ? (
        <AdminPaymentMethods />
      ) : tab === "clients_crm" ? (
        <AdminClientsCrm />
      ) : tab === "enterprise_ops" ? (
        <AdminEnterpriseOps />
      ) : tab === "courts" ? (
        <AdminCourts adminEmail={user.email ?? ""} />
      ) : tab === "lawyers" ? (
        <AdminLawyers />
      ) : tab === "library" ? (
        <AdminLibraryHub initialSubTab={librarySubTab} />
      ) : tab === "media" ? (
        <AdminMediaCenter />
      ) : tab === "catalog" ? (
        <AdminCatalog />
      ) : tab === "calc" ? (
        <AdminCalculators />
      ) : tab === "promotions" ? (
        <AdminPromotionsHub initialSubTab={promotionsSubTab} />
      ) : tab === "ai_rag" ? (
        <AdminAiRagManager />
      ) : tab === "database" ? (
        <AdminDatabaseBackup adminEmail={user.email ?? ""} />
      ) : (
        <AdminSystemSettings />
      )}
    </AdminShell>
  );
}

function AdminLoginScreen() {
  const [email, setEmail] = useState("admin@admin.com");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password: pw,
    });
    setBusy(false);
    if (error) toast.error("بيانات الدخول غير صحيحة");
  };

  return (
    <div dir="rtl" className="flex min-h-screen items-center justify-center bg-background p-4">
      <form
        onSubmit={handleSignIn}
        className="w-full max-w-md space-y-4 rounded-2xl border border-border bg-card p-6"
      >
        <div className="flex items-center justify-between border-b border-border pb-4">
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 place-items-center overflow-hidden rounded-full text-[#C9A24A]">
              <BrandEmblem className="h-6 w-6" imgClassName="h-12 w-12 object-contain" />
            </span>
            <div>
              <h1 className="text-base font-extrabold text-foreground">
                دخول المشرف — مركز الإدارة
              </h1>
              <p className="text-xs text-muted-foreground">منصة المُستشار القانونية — صنعاء</p>
            </div>
          </div>
          <Link
            to="/"
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-bold text-foreground hover:border-[#C9A24A]"
          >
            <House className="h-3.5 w-3.5 text-[#C9A24A]" />
            <span>الرئيسية</span>
          </Link>
        </div>

        <div className="space-y-3">
          <label className="block space-y-1 text-xs font-bold text-foreground">
            <span>البريد الإلكتروني للمشرف</span>
            <input
              required
              type="email"
              className={inp}
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>

          <label className="block space-y-1 text-xs font-bold text-foreground">
            <span>كلمة المرور</span>
            <input
              required
              className={inp}
              dir="ltr"
              type="password"
              placeholder="••••••••"
              value={pw}
              onChange={(e) => setPw(e.target.value)}
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="h-11 w-full rounded-xl bg-[#0F2E36] border border-[#C9A24A]/35 font-extrabold text-[#C9A24A] hover:bg-[#163C46] disabled:opacity-50 transition-colors"
        >
          {busy ? "جارٍ تسجيل الدخول..." : "دخول إلى لوحة التحكم"}
        </button>
      </form>
    </div>
  );
}

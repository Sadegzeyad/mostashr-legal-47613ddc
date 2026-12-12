import { createFileRoute, Link } from "@tanstack/react-router";
import { createServerFn, useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowRight, Loader2, ShieldAlert } from "lucide-react";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabase } from "@/integrations/supabase/client";
import { checkUserIsAdmin } from "@/lib/rbac";
import { useAuth } from "@/hooks/useAuth";
import { InternalSettingsCard, type KeyItem } from "@/components/internal-settings-card";
import {
  getInitialBadgeHidden,
  LOVABLE_BADGE_EVENT,
  LOVABLE_BADGE_STORAGE_KEY,
} from "@/components/LovableBadgeGuard";

// دالة خادم محمية لفحص حالة المفاتيح السرية للمشرف المخوّل فقط دون كشف محتواها الكامل
const getServerSecretsAudit = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: admin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError || !admin) {
      throw new Error("هذه البيانات متاحة للمشرف المخوّل فقط.");
    }

    const mask = (val: string | undefined) => {
      if (!val) return "غير مهيأ";
      if (val.length <= 8) return "••••••••";
      return `••••••••••••${val.slice(-4)}`;
    };

    const secrets: KeyItem[] = [
      {
        label: "مفتاح دور الخدمة (Service Role Key)",
        name: "SUPABASE_SERVICE_ROLE_KEY",
        value: mask(process.env["SUPABASE_SERVICE_ROLE_KEY"]),
        status: process.env["SUPABASE_SERVICE_ROLE_KEY"] ? "configured" : "missing",
        isSecret: true,
      },
      {
        label: "بوابة الذكاء الاصطناعي (Lovable AI Key)",
        name: "LOVABLE_API_KEY",
        value: mask(process.env["LOVABLE_API_KEY"]),
        status: process.env["LOVABLE_API_KEY"] ? "configured" : "missing",
        isSecret: true,
      },
      {
        label: "رابط ترحيل البيانات (DB Migration URL)",
        name: "LOVABLE_DB_MIGRATION_URL",
        value: mask(process.env["LOVABLE_DB_MIGRATION_URL"]),
        status: process.env["LOVABLE_DB_MIGRATION_URL"] ? "configured" : "missing",
        isSecret: true,
      },
      {
        label: "المفتاح السري للمهام الدورية (Cron Secret)",
        name: "LOVABLE_CRON_SECRET",
        value: mask(process.env["LOVABLE_CRON_SECRET"]),
        status: process.env["LOVABLE_CRON_SECRET"] ? "configured" : "missing",
        isSecret: true,
      },
      {
        label: "المفتاح السري التدويري (Cron Secret Prev)",
        name: "LOVABLE_CRON_SECRET_PREVIOUS",
        value: mask(process.env["LOVABLE_CRON_SECRET_PREVIOUS"]),
        status: process.env["LOVABLE_CRON_SECRET_PREVIOUS"] ? "configured" : "missing",
        isSecret: true,
      },
      {
        label: "مفتاح Google Gemini (المحكمة الافتراضية)",
        name: "GEMINI_API_KEY",
        value: mask(process.env["GEMINI_API_KEY"]),
        status: process.env["GEMINI_API_KEY"] ? "configured" : "missing",
        isSecret: true,
      },
      {
        label: "مفتاح OpenAI المباشر (المحكمة الافتراضية)",
        name: "OPENAI_API_KEY",
        value: mask(process.env["OPENAI_API_KEY"]),
        status: process.env["OPENAI_API_KEY"] ? "configured" : "missing",
        isSecret: true,
      },
    ];

    return secrets;
  });

export const Route = createFileRoute("/internal-settings")({
  head: () => ({
    meta: [
      { title: "الإعدادات والتشخيص الداخلي — المُستشار" },
      { name: "description", content: "لوحة الفحص والتشخيص المؤقتة لإعدادات المنصة وبيئة العمل." },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "الإعدادات والتشخيص الداخلي — المُستشار" },
      {
        property: "og:description",
        content: "لوحة الفحص والتشخيص المؤقتة لإعدادات المنصة وبيئة العمل.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: InternalSettingsPage,
});

function InternalSettingsPage() {
  const { user, ready } = useAuth();
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [badgeHidden, setBadgeHidden] = useState<boolean>(getInitialBadgeHidden);
  const [serverKeys, setServerKeys] = useState<KeyItem[]>([]);
  const [loadingServerKeys, setLoadingServerKeys] = useState(false);

  // المفاتيح العامة للعميل
  const publicKeys: KeyItem[] = [
    {
      label: "رابط خادم سوبابيس (Supabase URL)",
      name: "VITE_SUPABASE_URL",
      value: import.meta.env["VITE_SUPABASE_URL"] ?? "",
    },
    {
      label: "المفتاح العام للعميل (Publishable Anon Key)",
      name: "VITE_SUPABASE_PUBLISHABLE_KEY",
      value: import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ?? "",
    },
    {
      label: "معرّف المشروع (Supabase Project ID)",
      name: "VITE_SUPABASE_PROJECT_ID",
      value: import.meta.env["VITE_SUPABASE_PROJECT_ID"] ?? "",
    },
  ];

  const callSecretsAudit = useServerFn(getServerSecretsAudit);

  const fetchServerKeys = useCallback(async () => {
    setLoadingServerKeys(true);
    try {
      const data = await callSecretsAudit();
      setServerKeys(data);
    } catch {
      toast.error("تعذر جلب فحص المفاتيح السحابية للخادم");
    } finally {
      setLoadingServerKeys(false);
    }
  }, [callSecretsAudit]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    void checkUserIsAdmin(supabase, user.id).then((allowed) => {
      if (cancelled) return;
      setIsAdmin(allowed);
      if (allowed) {
        void fetchServerKeys();
      }
    });

    // جلب إعداد إخفاء الشارة من app_settings بمفتاح hide_lovable_badge
    supabase
      .from("app_settings")
      .select("value")
      .eq("key", "hide_lovable_badge")
      .maybeSingle()
      .then(({ data }) => {
        if (data?.value !== undefined && data?.value !== null) {
          let isHidden = true;
          if (typeof data.value === "boolean") {
            isHidden = data.value;
          } else if (typeof data.value === "object") {
            const v = data.value as { hidden?: boolean; enabled?: boolean; hide?: boolean };
            isHidden = v.hidden ?? v.enabled ?? v.hide ?? true;
          }
          setBadgeHidden(isHidden);
          try {
            localStorage.setItem(LOVABLE_BADGE_STORAGE_KEY, String(isHidden));
          } catch (storageErr) {
            void storageErr;
          }
        } else {
          // استرجاع احتياطي من المفتاح القديم badge
          supabase
            .from("app_settings")
            .select("value")
            .eq("key", "badge")
            .maybeSingle()
            .then(({ data: legacyData }) => {
              if (
                legacyData?.value &&
                typeof legacyData.value === "object" &&
                "hidden" in legacyData.value
              ) {
                const isHidden = Boolean((legacyData.value as { hidden: boolean }).hidden);
                setBadgeHidden(isHidden);
                try {
                  localStorage.setItem(LOVABLE_BADGE_STORAGE_KEY, String(isHidden));
                } catch (storageErr) {
                  void storageErr;
                }
              }
            });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [user, fetchServerKeys]);

  const handleToggleBadge = async (hidden: boolean) => {
    setBadgeHidden(hidden);

    // 1. تحديث فوري محلي لتجاوز أي تأخير في الشبكة
    try {
      localStorage.setItem(LOVABLE_BADGE_STORAGE_KEY, String(hidden));
      window.dispatchEvent(new CustomEvent(LOVABLE_BADGE_EVENT, { detail: { hidden } }));
    } catch (eventErr) {
      void eventErr;
    }

    // 2. المزامنة في جدول app_settings
    const now = new Date().toISOString();
    const { error } = await supabase.from("app_settings").upsert([
      {
        key: "hide_lovable_badge",
        value: { hidden },
        updated_at: now,
      },
      {
        key: "badge",
        value: { hidden },
        updated_at: now,
      },
    ]);

    if (error) {
      console.warn("Could not sync hide_lovable_badge to app_settings:", error.message);
    }
    toast.success(
      hidden ? "تم تفعيل حارس إخفاء شارة ورابط المنصة بنجاح" : "تم إلغاء الإخفاء وإظهار الشارة",
    );
  };

  if (!ready) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!user || isAdmin === false) {
    return (
      <div dir="rtl" className="mx-auto max-w-md p-8 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-100 dark:bg-red-950/40 text-red-600">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h2 className="text-base font-bold">وصول مقيّد</h2>
        <p className="text-xs text-muted-foreground">
          هذه الصفحة مخصصة لمديري النظام لأغراض الفحص والتشخيص الداخلي فقط.
        </p>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 rounded-xl bg-secondary px-4 py-2 text-xs font-bold text-foreground hover:bg-secondary/80 transition"
        >
          <ArrowRight className="h-3.5 w-3.5" />
          <span>العودة للرئيسية</span>
        </Link>
      </div>
    );
  }

  return (
    <div dir="rtl" className="mx-auto max-w-3xl space-y-5 p-4 sm:p-6 pb-28">
      {/* شريط الرجوع */}
      <div className="flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-1 text-xs font-bold text-muted-foreground hover:text-foreground transition"
        >
          <ArrowRight className="h-4 w-4" />
          <span>العودة إلى المنصة</span>
        </Link>
        <span className="text-xs text-muted-foreground font-mono">/internal-settings</span>
      </div>

      {/* المكون المستقل الشامل */}
      <InternalSettingsCard
        badgeHidden={badgeHidden}
        onToggleBadge={handleToggleBadge}
        publicKeys={publicKeys}
        serverKeys={serverKeys}
        onRefresh={fetchServerKeys}
        loadingServerKeys={loadingServerKeys}
      />
    </div>
  );
}

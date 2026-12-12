import { AdminAuthMethods } from "./admin-auth-methods";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowUp,
  Bell,
  CheckCircle2,
  ImagePlus,
  Moon,
  Plus,
  RotateCcw,
  Save,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  Type,
  Upload,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AdminContactSettings } from "@/components/admin/admin-contact-settings";
import { BrandEmblem } from "@/components/BrandEmblem";
import { SplashScreen } from "@/components/SplashScreen";
import {
  DEFAULT_BRAND_LOGO_CONFIG,
  DEFAULT_PLATFORM_IDENTITY,
  PLATFORM_LOGO_RULES,
  getBrandIconUrl,
  useBrandLogo,
  usePlatformIdentity,
  useSaveBrandLogo,
  useSavePlatformIdentity,
  useSaveSplashScreenSetting,
  useSplashScreenSetting,
} from "@/lib/brand-logo";
import { uploadBrandLogoBundle } from "@/lib/image-upload";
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
  ADMIN_TEXTAREA_CLS,
  AdminEmptyState,
  AdminInlineConfirm,
  AdminPanel,
  AdminStatusText,
  AdminStickyFormBar,
  scrollWorkspaceIntoView,
  useScrollIntoViewOnChange,
  type AdminFormFeedback,
} from "@/components/admin/admin-ui";

// ============================================================================
// 1. إدارة إشعارات المنصة العامة (AdminNotifications)
// ============================================================================
export function AdminNotifications() {
  const qc = useQueryClient();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [actionUrl, setActionUrl] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [fieldErrs, setFieldErrs] = useState<Record<string, string>>({});
  const [formFeedback, setFormFeedback] = useState<AdminFormFeedback | null>(null);
  const [listFeedback, setListFeedback] = useState<AdminFormFeedback | null>(null);

  const [formNonce, setFormNonce] = useState(0);
  const titleRef = useRef<HTMLInputElement | null>(null);
  const bodyRef = useRef<HTMLTextAreaElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const composerRef = useRef<HTMLElement | null>(null);

  useScrollIntoViewOnChange(isFormOpen ? formNonce : null, composerRef, isFormOpen);

  const {
    data = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["admin-notifications"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .order("sent_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data ?? [];
    },
  });

  const sendNotificationNow = async () => {
    if (isSending) return;
    const errs: Record<string, string> = {};
    if (!title.trim()) errs.title = "يرجى إدخال عنوان الإشعار.";
    if (!body.trim()) errs.body = "يرجى إدخال نص الإشعار التفصيلي.";
    setFieldErrs(errs);
    if (Object.keys(errs).length > 0) {
      setFormFeedback({
        tone: "error",
        message: "يرجى استكمال الحقول المطلوبة المحددة.",
        onDismiss: () => setFormFeedback(null),
      });
      scrollToFirstError(Object.keys(errs), {
        title: titleRef.current,
        body: bodyRef.current,
      });
      return;
    }

    setIsSending(true);
    setFormFeedback(null);
    const now = new Date().toISOString();
    const { error } = await supabase.from("notifications").insert({
      title: title.trim(),
      body: body.trim(),
      action_url: actionUrl.trim() || null,
      audience: "all",
      status: "sent",
      sent_at: now,
      created_at: now,
    });
    setIsSending(false);
    if (error) {
      setFormFeedback({
        tone: "error",
        title: "تعذّر إرسال الإشعار",
        message: error.message || "يرجى المحاولة مجدداً.",
        onRetry: () => void sendNotificationNow(),
        onDismiss: () => setFormFeedback(null),
      });
      toast.error(`تعذّر إرسال الإشعار: ${error.message}`);
    } else {
      const sentTitle = title.trim();
      setTitle("");
      setBody("");
      setActionUrl("");
      setFieldErrs({});
      setIsFormOpen(false);
      setListFeedback({
        tone: "success",
        message: `تم نشر الإشعار «${sentTitle}» لجميع زوار المنصة بنجاح.`,
        onDismiss: () => setListFeedback(null),
      });
      toast.success("تم نشر الإشعار لجميع زوار المنصة بنجاح");
      void qc.invalidateQueries({ queryKey: ["admin-notifications"] });
      void qc.invalidateQueries({ queryKey: ["notifications"] });
      void qc.invalidateQueries({ queryKey: ["unread"] });
      void qc.invalidateQueries({ queryKey: ["admin-executive-overview"] });
    }
  };

  const handleSendNotification = (e: React.FormEvent) => {
    e.preventDefault();
    void sendNotificationNow();
  };

  const handleDelete = async (id: string) => {
    if (deleting) return;
    setDeleting(true);
    setListFeedback(null);
    const { error } = await supabase.from("notifications").delete().eq("id", id);
    setDeleting(false);
    setConfirmDeleteId(null);
    if (error) {
      setListFeedback({
        tone: "error",
        message: "تعذّر حذف الإشعار. يرجى المحاولة مرة أخرى.",
        onRetry: () => void handleDelete(id),
        onDismiss: () => setListFeedback(null),
      });
      toast.error("تعذّر حذف الإشعار");
    } else {
      setListFeedback({
        tone: "success",
        message: "تم حذف الإشعار بنجاح.",
        onDismiss: () => setListFeedback(null),
      });
      toast.success("تم حذف الإشعار");
      void qc.invalidateQueries({ queryKey: ["admin-notifications"] });
      void qc.invalidateQueries({ queryKey: ["notifications"] });
    }
  };

  return (
    <section className="space-y-4">
      {listFeedback ? (
        <InlineFeedbackBanner
          tone={listFeedback.tone}
          title={listFeedback.title}
          message={listFeedback.message}
          onRetry={listFeedback.onRetry}
          onDismiss={listFeedback.onDismiss}
        />
      ) : null}

      <div ref={listRef}>
        <AdminPanel
          title={`سجل الإشعارات والتنبيهات العامة (${data.length})`}
          subtitle="الإشعارات المرسلة هنا تظهر فوراً في صفحة الإشعارات وجرس التنبيهات للمستخدمين."
          noPadding
          actions={
            <button
              type="button"
              onClick={() => {
                setIsFormOpen((v) => {
                  const next = !v;
                  if (next) setFormNonce((n) => n + 1);
                  return next;
                });
              }}
              className={ADMIN_BTN_PRIMARY_CLS}
            >
              {isFormOpen ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              <span>{isFormOpen ? "إغلاق النموذج" : "إرسال إشعار جديد"}</span>
            </button>
          }
        >
          {isLoading ? (
            <div className="p-8 text-center text-xs text-muted-foreground">
              جارٍ تحميل سجل الإشعارات...
            </div>
          ) : isError ? (
            <div className="p-4">
              <InlineFeedbackBanner
                tone="error"
                message="تعذّر تحميل سجل الإشعارات."
                onRetry={() => void refetch()}
              />
            </div>
          ) : data.length === 0 ? (
            <div className="p-4">
              <AdminEmptyState
                icon={<Bell className="h-5 w-5" />}
                title="لم يتم إرسال أي إشعارات بعد"
                description="اضغط على «إرسال إشعار جديد» لبث أول تنبيه لزوار المنصة."
              />
            </div>
          ) : (
            <div className="divide-y divide-border">
              {data.map((n) => (
                <article key={n.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <Bell className="h-4 w-4 text-[#0F2E36] dark:text-[#C9A24A] shrink-0" />
                        <h4 className="text-xs sm:text-sm font-bold text-foreground">{n.title}</h4>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed whitespace-pre-wrap">
                        {n.body}
                      </p>
                      <p className="text-[11px] text-muted-foreground tabular-nums">
                        {n.sent_at ? new Date(n.sent_at).toLocaleString("ar-YE") : "غير مؤرخ"}
                        {n.action_url ? ` · الرابط: ${n.action_url}` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId((cur) => (cur === n.id ? null : n.id))}
                      title="حذف الإشعار"
                      aria-label={`حذف الإشعار ${n.title}`}
                      className="inline-flex min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded-lg border border-border bg-background p-2 text-red-600 dark:text-red-400 hover:bg-red-500/10 shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {confirmDeleteId === n.id ? (
                    <AdminInlineConfirm
                      message={`حذف الإشعار «${n.title}» نهائياً؟`}
                      busy={deleting}
                      onCancel={() => setConfirmDeleteId(null)}
                      onConfirm={() => void handleDelete(n.id)}
                    />
                  ) : null}
                </article>
              ))}
            </div>
          )}
        </AdminPanel>
      </div>

      {isFormOpen ? (
        <section ref={composerRef} data-workspace-panel="open" className="scroll-mt-20">
          <form onSubmit={handleSendNotification} noValidate>
            <AdminPanel
              noPadding
              className="border-[#C9A24A]/50"
              title="إرسال إشعار عام لمستخدمي المنصة"
              subtitle="يصل فوراً لقائمة الإشعارات وجرس التنبيهات في القائمة الجانبية."
              actions={
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => scrollWorkspaceIntoView(listRef.current)}
                    className="inline-flex min-h-[36px] sm:min-h-0 items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] font-bold text-muted-foreground hover:text-foreground"
                  >
                    <ArrowUp className="h-3 w-3" />
                    <span>العودة للقائمة</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsFormOpen(false)}
                    className="inline-flex min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                    aria-label="إغلاق"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              }
            >
              <div className="space-y-3 p-4">
                <div>
                  <label className="mb-1 block text-xs font-bold text-foreground">
                    عنوان الإشعار *
                  </label>
                  <input
                    ref={titleRef}
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      if (fieldErrs.title) setFieldErrs((p) => ({ ...p, title: "" }));
                    }}
                    placeholder="مثال: تحديث جديد في دليل المحاكم والنيابات"
                    className={`${ADMIN_INPUT_CLS} ${fieldErrs.title ? FIELD_ERROR_RING : ""}`}
                  />
                  <FieldErrorText message={fieldErrs.title} />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-foreground">
                    نص الإشعار التفصيلي *
                  </label>
                  <textarea
                    ref={bodyRef}
                    rows={3}
                    value={body}
                    onChange={(e) => {
                      setBody(e.target.value);
                      if (fieldErrs.body) setFieldErrs((p) => ({ ...p, body: "" }));
                    }}
                    placeholder="اكتب تفاصيل التنبيه أو الإعلان القانوني هنا..."
                    className={`${ADMIN_TEXTAREA_CLS} ${fieldErrs.body ? FIELD_ERROR_RING : ""}`}
                  />
                  <FieldErrorText message={fieldErrs.body} />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-foreground">
                    رابط الانتقال الاختياري (مثال: /courts أو /library)
                  </label>
                  <input
                    dir="ltr"
                    value={actionUrl}
                    onChange={(e) => setActionUrl(e.target.value)}
                    placeholder="/courts"
                    className={ADMIN_INPUT_CLS}
                  />
                </div>
              </div>

              <AdminStickyFormBar
                feedback={formFeedback}
                saveType="submit"
                saveLabel="نشر الإشعار الآن"
                savingLabel="جارٍ النشر..."
                isSaving={isSending}
                onCancel={() => setIsFormOpen(false)}
              />
            </AdminPanel>
          </form>
        </section>
      ) : null}
    </section>
  );
}

// ============================================================================
// 2. إعدادات النظام وسجل التدقيق (AdminSystemSettings)
// ============================================================================
type AdminSettingsSubTab = "identity" | "contact_auth" | "security_audit";

const AUDIT_TARGET_LABELS: Record<string, string> = {
  app_settings: "إعدادات المنصة",
  calculators: "الحاسبات القانونية",
  cards: "بطاقات الخدمات",
  sections: "أقسام المنصة",
  database: "قاعدة البيانات",
  consultations: "الاستشارات القانونية",
  requests: "طلبات الخدمات",
  lawyers: "دليل المحامين",
  laws: "القوانين والتشريعات",
  contracts: "نماذج العقود",
  research: "البحوث والدراسات",
  media_videos: "المركز الإعلامي",
  courts_directory: "المحاكم والنيابات",
  payment_methods: "طرق الدفع",
  banners: "البانرات الإعلانية",
  notifications: "الإشعارات",
  ai_providers: "الذكاء الاصطناعي",
  knowledge_sources: "قاعدة المعرفة",
  profiles: "ملفات العملاء",
  feedback: "الشكاوى والتقييمات",
};

function formatAuditTarget(targetType?: string | null, targetId?: string | null): string {
  const arabicType = targetType ? (AUDIT_TARGET_LABELS[targetType] ?? targetType) : "النظام";
  if (!targetId) return arabicType;
  return `${arabicType} (${targetId})`;
}

export function AdminSystemSettings() {
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<AdminSettingsSubTab>("identity");
  const [badgeBusy, setBadgeBusy] = useState(false);
  const [badgeFeedback, setBadgeFeedback] = useState<AdminFormFeedback | null>(null);

  const settingsQuery = useQuery({
    queryKey: ["admin-app-settings"],
    queryFn: async () => {
      const { data } = await supabase.from("app_settings").select("*");
      return data ?? [];
    },
  });

  const auditQuery = useQuery({
    queryKey: ["admin-audit-log"],
    queryFn: async () => {
      const { data } = await supabase
        .from("audit_log")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(25);
      return data ?? [];
    },
  });

  const settings = settingsQuery.data ?? [];
  const badgeRow = settings.find((r) => r.key === "badge");
  const isBadgeHidden = (badgeRow?.value as { hidden?: boolean } | null)?.hidden !== false;

  const toggleBadge = async () => {
    if (badgeBusy) return;
    setBadgeBusy(true);
    setBadgeFeedback(null);
    const { error } = await supabase.from("app_settings").upsert({
      key: "badge",
      value: { hidden: !isBadgeHidden },
      updated_at: new Date().toISOString(),
    });
    setBadgeBusy(false);
    if (error) {
      setBadgeFeedback({
        tone: "error",
        message: "تعذّر تحديث إعداد شارة المنصة.",
        onRetry: () => void toggleBadge(),
        onDismiss: () => setBadgeFeedback(null),
      });
      toast.error("تعذّر تحديث الإعداد");
    } else {
      setBadgeFeedback({
        tone: "success",
        message: "تم حفظ إعداد شارة المنصة بنجاح.",
        onDismiss: () => setBadgeFeedback(null),
      });
      toast.success("تم حفظ إعداد شارة المنصة");
      void qc.invalidateQueries({ queryKey: ["admin-app-settings"] });
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const tabs: Array<{
    id: AdminSettingsSubTab;
    label: string;
    icon: typeof Settings;
  }> = [
    { id: "identity", label: "الهوية والمظهر", icon: Sparkles },
    { id: "contact_auth", label: "التواصل والدخول", icon: Settings },
    { id: "security_audit", label: "الأمان وسجل العمليات", icon: ShieldCheck },
  ];

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label="أقسام إعدادات النظام"
        className="grid w-full grid-cols-1 gap-1.5 rounded-xl border border-border bg-card p-1.5 sm:grid-cols-3 lg:inline-flex lg:w-auto"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex min-h-[44px] sm:min-h-[40px] items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-center text-xs font-bold transition-colors ${
                isActive
                  ? "bg-[#0F2E36] text-[#C9A24A] shadow-xs"
                  : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === "identity" ? (
        <div className="space-y-4">
          <AdminPlatformNameSettings />
          <AdminBrandLogoSettings formatBytes={formatBytes} />
          <AdminSplashScreenSettings />
        </div>
      ) : null}

      {activeTab === "contact_auth" ? (
        <div className="space-y-4">
          <AdminContactSettings />
          <AdminAuthMethods />
        </div>
      ) : null}

      {activeTab === "security_audit" ? (
        <div className="space-y-4">
          <AdminPanel
            title="إعدادات النظام والأمان"
            subtitle="التحكم في الظهور العام وإعدادات الحماية الإدارية."
            actions={<Settings className="h-4 w-4 text-[#0F2E36] dark:text-[#C9A24A]" />}
          >
            <div className="space-y-3.5">
              {badgeFeedback ? (
                <InlineFeedbackBanner
                  tone={badgeFeedback.tone}
                  message={badgeFeedback.message}
                  onRetry={badgeFeedback.onRetry}
                  onDismiss={badgeFeedback.onDismiss}
                />
              ) : null}

              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-3.5 rounded-lg border border-border bg-background p-3.5">
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-foreground">
                    إخفاء شارة المحرر الخارجية
                  </p>
                  <div className="mt-1">
                    <AdminStatusText
                      tone={isBadgeHidden ? "success" : "warning"}
                      label={isBadgeHidden ? "الحالة الحالية: مخفية" : "الحالة الحالية: ظاهرة"}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  disabled={badgeBusy}
                  onClick={() => void toggleBadge()}
                  className={`w-full sm:w-auto ${ADMIN_BTN_PRIMARY_CLS}`}
                >
                  {badgeBusy ? "جارٍ التحديث..." : isBadgeHidden ? "إظهار الشارة" : "إخفاء الشارة"}
                </button>
              </div>

              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>
                  جميع عمليات التعديل والحذف الإدارية محمية بصلاحيات المشرف على مستوى الخادم.
                </span>
              </p>
            </div>
          </AdminPanel>

          <AdminPanel
            title="سجل العمليات الإدارية"
            subtitle={`آخر ${(auditQuery.data ?? []).length} عملية مسجلة في النظام`}
            noPadding
          >
            {(auditQuery.data ?? []).length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                لا توجد سجلات تدقيق مسجلة حتى الآن.
              </p>
            ) : (
              <>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-right text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-border bg-muted/40 text-muted-foreground">
                        <th className="py-2.5 px-4 font-bold">العملية</th>
                        <th className="py-2.5 px-4 font-bold">القسم المتأثر</th>
                        <th className="py-2.5 px-4 font-bold text-left">التوقيت</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {(auditQuery.data ?? []).map((item) => (
                        <tr key={item.id} className="hover:bg-muted/30">
                          <td className="py-2.5 px-4 font-bold text-foreground">
                            {item.action || "تحديث"}
                          </td>
                          <td className="py-2.5 px-4 text-xs font-medium text-[#0F2E36] dark:text-[#C9A24A]">
                            {formatAuditTarget(item.target_type, item.target_id)}
                          </td>
                          <td className="py-2.5 px-4 text-left text-muted-foreground tabular-nums">
                            {item.created_at
                              ? new Date(item.created_at).toLocaleString("ar-YE")
                              : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="divide-y divide-border/70 md:hidden">
                  {(auditQuery.data ?? []).map((item) => (
                    <article key={item.id} className="p-3.5 space-y-1">
                      <p className="text-xs font-bold text-foreground">{item.action || "تحديث"}</p>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {item.created_at ? new Date(item.created_at).toLocaleString("ar-YE") : "—"}
                        {item.target_type
                          ? ` · ${formatAuditTarget(item.target_type, item.target_id)}`
                          : ""}
                      </p>
                    </article>
                  ))}
                </div>
              </>
            )}
          </AdminPanel>
        </div>
      ) : null}
    </div>
  );
}

// ============================================================================
// 2.2 التحكم في شاشة البداية الترحيبية ومعاينتها (AdminSplashScreenSettings)
// ============================================================================
function AdminSplashScreenSettings() {
  const qc = useQueryClient();
  const { data: splashSetting } = useSplashScreenSetting();
  const saveSplash = useSaveSplashScreenSetting();
  const [feedback, setFeedback] = useState<AdminFormFeedback | null>(null);
  const [previewTheme, setPreviewTheme] = useState<"dark" | null>(null);

  const isEnabled = Boolean(splashSetting?.enabled);

  const handleToggle = async () => {
    if (saveSplash.isPending) return;
    const nextEnabled = !isEnabled;
    setFeedback(null);
    try {
      await saveSplash.mutateAsync(nextEnabled);
      await supabase.from("audit_log").insert({
        action: nextEnabled
          ? "تفعيل شاشة البداية الترحيبية للزوار"
          : "تعطيل شاشة البداية الترحيبية للزوار",
        target_type: "app_settings",
        target_id: "splash_screen",
      });
      void qc.invalidateQueries({ queryKey: ["admin-audit-log"] });
      const msg = nextEnabled
        ? "تم تشغيل شاشة البداية بنجاح (تظهر للزوار بالوضع الداكن)."
        : "تم تعطيل شاشة البداية بنجاح؛ يدخل الزوار مباشرة دون شاشة ترحيبية.";
      setFeedback({
        tone: "success",
        message: msg,
        onDismiss: () => setFeedback(null),
      });
      toast.success(msg);
    } catch {
      setFeedback({
        tone: "error",
        message: "تعذّر حفظ حالة شاشة البداية في قاعدة البيانات.",
        onRetry: () => void handleToggle(),
        onDismiss: () => setFeedback(null),
      });
      toast.error("تعذّر تحديث إعداد شاشة البداية");
    }
  };

  return (
    <AdminPanel
      title="شاشة البداية الترحيبية (Splash Screen)"
      subtitle="تظهر تلقائياً عند فتح التطبيق المثبّت (PWA) بالهوية الملكية الكحلية والذهبية، ويمكنك من هنا تفعيلها أو تعطيلها لزوار المتصفح."
      actions={
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0F2E36] dark:text-[#C9A24A]">
          <Sparkles className="h-3.5 w-3.5" />
          <span>الهوية الملكية (كحلي وذهبي)</span>
        </span>
      }
    >
      <div className="space-y-3.5">
        {feedback ? (
          <InlineFeedbackBanner
            tone={feedback.tone}
            message={feedback.message}
            onRetry={feedback.onRetry}
            onDismiss={feedback.onDismiss}
          />
        ) : null}

        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-3.5 rounded-xl border border-border bg-background p-3.5">
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-extrabold text-foreground">
              حالة شاشة البداية عند فتح المنصة
            </p>
            <AdminStatusText
              tone={isEnabled ? "success" : "neutral"}
              label={
                isEnabled ? "الحالة الحالية: مفعّلة للزوار" : "الحالة الحالية: معطّلة (افتراضياً)"
              }
            />
          </div>

          <button
            type="button"
            disabled={saveSplash.isPending}
            onClick={() => void handleToggle()}
            className={`min-h-[44px] w-full sm:w-auto ${isEnabled ? ADMIN_BTN_SECONDARY_CLS : ADMIN_BTN_PRIMARY_CLS}`}
          >
            {saveSplash.isPending
              ? "جارٍ الحفظ..."
              : isEnabled
                ? "تعطيل شاشة البداية"
                : "تشغيل شاشة البداية"}
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
          <button
            type="button"
            onClick={() => setPreviewTheme("dark")}
            className={`min-h-[44px] sm:min-h-[42px] w-full sm:w-auto ${ADMIN_BTN_SECONDARY_CLS}`}
          >
            <Moon className="h-4 w-4 text-[#C9A24A]" />
            <span>معاينة الوضع الداكن</span>
          </button>
        </div>
      </div>

      {previewTheme ? (
        <SplashScreen
          forceShow
          forceTheme={previewTheme}
          onDismissComplete={() => setPreviewTheme(null)}
        />
      ) : null}
    </AdminPanel>
  );
}

// ============================================================================
// 2.5 إدارة اسم المنصة والعنوان الفرعي (AdminPlatformNameSettings)
// ============================================================================
function AdminPlatformNameSettings() {
  const qc = useQueryClient();
  const { data: identity } = usePlatformIdentity();
  const saveIdentity = useSavePlatformIdentity();

  const [name, setName] = useState(identity?.name ?? DEFAULT_PLATFORM_IDENTITY.name);
  const [subtitle, setSubtitle] = useState(
    identity?.subtitle ?? DEFAULT_PLATFORM_IDENTITY.subtitle,
  );
  const [nameError, setNameError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<AdminFormFeedback | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (identity) {
      setName(identity.name);
      setSubtitle(identity.subtitle);
    }
  }, [identity]);

  const handleSave = async () => {
    if (saveIdentity.isPending) return;
    if (!name.trim()) {
      setNameError("يرجى إدخال الاسم الرئيسي للمنصة.");
      setFeedback({
        tone: "error",
        message: "الاسم الرئيسي للمنصة مطلوب قبل الحفظ.",
        onDismiss: () => setFeedback(null),
      });
      nameInputRef.current?.focus();
      return;
    }

    setNameError(null);
    setFeedback(null);
    try {
      await saveIdentity.mutateAsync({
        name: name.trim(),
        subtitle: subtitle.trim() || DEFAULT_PLATFORM_IDENTITY.subtitle,
      });
      await supabase.from("audit_log").insert({
        action: `تحديث اسم المنصة إلى: ${name.trim()}`,
        target_type: "app_settings",
        target_id: "platform_identity",
      });
      void qc.invalidateQueries({ queryKey: ["admin-audit-log"] });
      setFeedback({
        tone: "success",
        message:
          "تم حفظ اسم المنصة والعنوان الفرعي وتعميمهما تلقائياً في الهيدر والقائمة الجانبية وشاشة البداية وعنوان المتصفح.",
        onDismiss: () => setFeedback(null),
      });
      toast.success("تم حفظ اسم المنصة وتعميمه بنجاح");
    } catch {
      setFeedback({
        tone: "error",
        message: "تعذّر حفظ اسم المنصة في قاعدة البيانات.",
        onRetry: () => void handleSave(),
        onDismiss: () => setFeedback(null),
      });
      toast.error("تعذّر حفظ اسم المنصة");
    }
  };

  const handleResetDefault = async () => {
    if (saveIdentity.isPending) return;
    setName(DEFAULT_PLATFORM_IDENTITY.name);
    setSubtitle(DEFAULT_PLATFORM_IDENTITY.subtitle);
    setNameError(null);
    setFeedback(null);
    try {
      await saveIdentity.mutateAsync({
        name: DEFAULT_PLATFORM_IDENTITY.name,
        subtitle: DEFAULT_PLATFORM_IDENTITY.subtitle,
      });
      await supabase.from("audit_log").insert({
        action: "استعادة الاسم الافتراضي للمنصة",
        target_type: "app_settings",
        target_id: "platform_identity",
      });
      void qc.invalidateQueries({ queryKey: ["admin-audit-log"] });
      setFeedback({
        tone: "success",
        message: "تمت استعادة الاسم الرئيسي والعنوان الفرعي الافتراضيين للمنصة.",
        onDismiss: () => setFeedback(null),
      });
      toast.success("تمت استعادة الاسم الافتراضي للمنصة");
    } catch {
      setFeedback({
        tone: "error",
        message: "تعذّر استعادة الاسم الافتراضي للمنصة.",
        onRetry: () => void handleResetDefault(),
        onDismiss: () => setFeedback(null),
      });
      toast.error("تعذّر استعادة الاسم الافتراضي");
    }
  };

  const isCustomIdentity =
    name.trim() !== DEFAULT_PLATFORM_IDENTITY.name ||
    subtitle.trim() !== DEFAULT_PLATFORM_IDENTITY.subtitle;

  return (
    <AdminPanel
      title="اسم المنصة والعنوان الفرعي"
      subtitle="ينعكس تلقائياً في الهيدر، القائمة الجانبية، شاشة البداية، شاشة الدخول والاشتراك، وعنوان تبويب المتصفح."
      actions={
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0F2E36] dark:text-[#C9A24A]">
          <Type className="h-3.5 w-3.5" />
          <span>تعميم فوري في جميع الواجهات</span>
        </span>
      }
    >
      <div className="space-y-3.5">
        {feedback ? (
          <InlineFeedbackBanner
            tone={feedback.tone}
            message={feedback.message}
            onRetry={feedback.onRetry}
            onDismiss={feedback.onDismiss}
          />
        ) : null}

        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label
              htmlFor="admin-platform-name-input"
              className="mb-1 block text-xs font-extrabold text-foreground"
            >
              الاسم الرئيسي للمنصة
            </label>
            <input
              ref={nameInputRef}
              id="admin-platform-name-input"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (nameError) setNameError(null);
              }}
              placeholder="مثال: منصة المستشار القانوني اليمني وشركائه"
              className={`${ADMIN_INPUT_CLS} ${nameError ? FIELD_ERROR_RING : ""}`}
            />
            <FieldErrorText message={nameError ?? undefined} />
          </div>

          <div>
            <label
              htmlFor="admin-platform-subtitle-input"
              className="mb-1 block text-xs font-extrabold text-foreground"
            >
              العنوان الفرعي أسفل الاسم
            </label>
            <input
              id="admin-platform-subtitle-input"
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="مثال: لمكتب المحامي عصام عبدالله مرفق"
              className={ADMIN_INPUT_CLS}
            />
          </div>
        </div>

        {/* معاينة حية لشكل ظهور الاسم في الشريط العلوي */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background p-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full text-[var(--gold-primary)]">
              <BrandEmblem
                className="h-4 w-4"
                imgClassName="h-full w-full object-contain rounded-full"
              />
            </span>
            <div className="flex flex-col text-right min-w-0 leading-tight">
              <span className="font-black text-[var(--gold-primary)] text-sm truncate">
                {name.trim() || DEFAULT_PLATFORM_IDENTITY.name}
              </span>
              <span className="font-bold text-muted-foreground text-[11px] truncate">
                {subtitle.trim() || DEFAULT_PLATFORM_IDENTITY.subtitle}
              </span>
            </div>
          </div>
          <span className="text-[11px] font-bold text-muted-foreground">معاينة الهيدر</span>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
          <button
            type="button"
            disabled={saveIdentity.isPending}
            onClick={() => void handleSave()}
            className={`min-h-[44px] sm:min-h-[42px] w-full sm:w-auto ${ADMIN_BTN_PRIMARY_CLS}`}
          >
            <Save className="h-4 w-4" />
            <span>{saveIdentity.isPending ? "جارٍ الحفظ..." : "حفظ اسم المنصة"}</span>
          </button>

          {isCustomIdentity && (
            <button
              type="button"
              disabled={saveIdentity.isPending}
              onClick={() => void handleResetDefault()}
              className={`min-h-[44px] sm:min-h-[42px] w-full sm:w-auto ${ADMIN_BTN_SECONDARY_CLS}`}
            >
              <RotateCcw className="h-4 w-4" />
              <span>استعادة الاسم الافتراضي</span>
            </button>
          )}
        </div>
      </div>
    </AdminPanel>
  );
}

// ============================================================================
// 3. إدارة شعار المنصة الرسمي وتعميمه (AdminBrandLogoSettings)
// ============================================================================
function AdminBrandLogoSettings({ formatBytes }: { formatBytes: (bytes: number) => string }) {
  const qc = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { data: brandLogo } = useBrandLogo();
  const saveBrandLogo = useSaveBrandLogo();

  const [uploading, setUploading] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [logoFeedback, setLogoFeedback] = useState<AdminFormFeedback | null>(null);
  const [lastStats, setLastStats] = useState<{
    width: number;
    height: number;
    originalBytes: number;
    optimizedBytes: number;
    savingsPercent: number;
  } | null>(null);

  const handleFileChange = async (file: File | undefined | null) => {
    if (!file) return;
    setLogoFeedback(null);
    setUploading(true);
    try {
      const result = await uploadBrandLogoBundle(file);
      await saveBrandLogo.mutateAsync(result.config);

      await supabase.from("audit_log").insert({
        action: "تحديث شعار المنصة الرسمي (PNG -> WebP + PWA)",
        target_type: "app_settings",
        target_id: "brand_logo",
      });
      void qc.invalidateQueries({ queryKey: ["admin-audit-log"] });

      setLastStats({
        width: result.width,
        height: result.height,
        originalBytes: result.originalBytes,
        optimizedBytes: result.optimizedBytes,
        savingsPercent: result.savingsPercent,
      });

      setLogoFeedback({
        tone: "success",
        message: `تم اعتماد الشعار الجديد وتعميمه على الهيدر وPWA (ضغط WebP بنسبة توفير ${result.savingsPercent}%).`,
        onDismiss: () => setLogoFeedback(null),
      });
      toast.success(
        `تم اعتماد الشعار الجديد وتعميمه على الهيدر وPWA (تم ضغطه إلى WebP بنسبة توفير ${result.savingsPercent}%)`,
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : "تعذّر اعتماد ملف الشعار.";
      setLogoFeedback({
        tone: "error",
        message,
        onDismiss: () => setLogoFeedback(null),
      });
      toast.error(message);
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleResetDefault = async () => {
    setLogoFeedback(null);
    setUploading(true);
    try {
      await saveBrandLogo.mutateAsync({ ...DEFAULT_BRAND_LOGO_CONFIG });
      await supabase.from("audit_log").insert({
        action: "استعادة شعار الميزان الافتراضي للمنصة",
        target_type: "app_settings",
        target_id: "brand_logo",
      });
      void qc.invalidateQueries({ queryKey: ["admin-audit-log"] });
      setLastStats(null);
      setConfirmReset(false);
      setLogoFeedback({
        tone: "success",
        message: "تمت استعادة الشعار الافتراضي وتحديث كافة الواجهات.",
        onDismiss: () => setLogoFeedback(null),
      });
      toast.success("تمت استعادة الشعار الافتراضي وتحديث كافة الواجهات.");
    } catch {
      setLogoFeedback({
        tone: "error",
        message: "تعذّر استعادة الشعار الافتراضي.",
        onRetry: () => void handleResetDefault(),
        onDismiss: () => setLogoFeedback(null),
      });
      toast.error("تعذّر استعادة الشعار الافتراضي.");
    } finally {
      setUploading(false);
    }
  };

  const isCustom = Boolean(brandLogo?.isCustom && brandLogo.logoWebpUrl);

  return (
    <AdminPanel
      title="شعار وهوية المنصة الموحدة"
      subtitle="يتحدّث تلقائياً في الهيدر، شاشة البداية، الدخول والاشتراك، لوحة الإدارة، أيقونة التبويب وPWA."
      actions={
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0F2E36] dark:text-[#C9A24A]">
          <Sparkles className="h-3.5 w-3.5" />
          <span>ضغط WebP وتوليد PWA تلقائي من الخادم</span>
        </span>
      }
    >
      <div className="grid gap-4 lg:grid-cols-12">
        {/* معاينة الشعار على خلفيتين (نهاري / ليلي مع رقعة شفافة) */}
        <div className="lg:col-span-5 space-y-2.5">
          <p className="text-xs font-extrabold text-foreground">المعاينة الحية للشعار المعتمد</p>
          <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-border bg-background p-4 text-center">
            <BrandEmblem
              forceTheme="dark"
              className="h-16 w-16"
              imgClassName="h-16 w-16 object-contain"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground pt-1">
            <span>
              الحالة:{" "}
              <strong className="text-foreground">
                {isCustom ? "شعار مخصص مفعل" : "الشعار الافتراضي الموحد (الختم الملكي)"}
              </strong>
            </span>
            {isCustom && brandLogo?.width && brandLogo?.height && (
              <span className="font-mono tabular-nums" dir="ltr">
                {brandLogo.width}×{brandLogo.height} PNG → 512px WebP
              </span>
            )}
          </div>
        </div>

        {/* شروط الرفع الصارمة ومنطقة اختيار الملف */}
        <div className="lg:col-span-7 space-y-3">
          <div className="rounded-xl border border-border bg-background p-3.5 space-y-2 text-xs">
            <p className="font-extrabold text-foreground">الشروط الصارمة لملف الشعار:</p>
            <ul className="space-y-1 text-muted-foreground">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>
                  الصيغة: <strong className="text-foreground">PNG حصراً</strong> (يُرفض JPG وWebP
                  وSVG).
                </span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>
                  الخلفية: <strong className="text-foreground">شفافة بدون خلفية مصمتة</strong> (يُفحص
                  كل بكسل تلقائياً).
                </span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>
                  المقاس والحجم:{" "}
                  <strong className="text-foreground">
                    من {PLATFORM_LOGO_RULES.minSize}×{PLATFORM_LOGO_RULES.minSize} حتى{" "}
                    {PLATFORM_LOGO_RULES.maxSize}×{PLATFORM_LOGO_RULES.maxSize} بكسل (حتى 10
                    ميجابايت)
                  </strong>{" "}
                  — يُوسّط تلقائياً في مربع 1:1 ويُصغّر إلى {PLATFORM_LOGO_RULES.targetSize}×
                  {PLATFORM_LOGO_RULES.targetSize} قبل الضغط إلى WebP.
                </span>
              </li>
            </ul>
          </div>

          {logoFeedback ? (
            <InlineFeedbackBanner
              tone={logoFeedback.tone}
              message={logoFeedback.message}
              onRetry={logoFeedback.onRetry}
              onDismiss={logoFeedback.onDismiss}
            />
          ) : null}

          {lastStats && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-800 dark:text-emerald-300 tabular-nums">
              <span className="font-extrabold">تم التحسين التلقائي على الخادم:</span>
              <span dir="ltr">
                {lastStats.width}×{lastStats.height} PNG ({formatBytes(lastStats.originalBytes)}) →
                WebP ({formatBytes(lastStats.optimizedBytes)})
              </span>
              <span>·</span>
              <span className="font-extrabold">توفير {lastStats.savingsPercent}%</span>
              <span>·</span>
              <a
                href={getBrandIconUrl("pwa512", brandLogo?.updatedAt)}
                target="_blank"
                rel="noreferrer"
                className="underline font-bold"
              >
                معاينة PWA 512px
              </a>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,.png"
              aria-label="اختيار ملف شعار المنصة PNG شفاف"
              disabled={uploading}
              onChange={(e) => void handleFileChange(e.target.files?.[0])}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className={`min-h-[44px] w-full sm:w-auto text-center ${ADMIN_BTN_PRIMARY_CLS}`}
            >
              {uploading ? (
                <Upload className="h-4 w-4 shrink-0 animate-pulse" />
              ) : (
                <ImagePlus className="h-4 w-4 shrink-0" />
              )}
              <span>
                {uploading
                  ? "جارٍ الفحص وضغط WebP وتوليد PWA..."
                  : "رفع وتعيين شعار المنصة (PNG شفاف)"}
              </span>
            </button>

            {isCustom && (
              <button
                type="button"
                disabled={uploading}
                onClick={() => setConfirmReset((v) => !v)}
                className={`min-h-[44px] w-full sm:w-auto text-center ${ADMIN_BTN_SECONDARY_CLS}`}
              >
                <RotateCcw className="h-4 w-4 shrink-0" />
                <span>استعادة الشعار الافتراضي</span>
              </button>
            )}
          </div>

          {confirmReset && (
            <AdminInlineConfirm
              message="استعادة الشعار الافتراضي الموحد وإزالة الشعار المخصص من كافة الواجهات؟"
              busy={uploading}
              onCancel={() => setConfirmReset(false)}
              onConfirm={() => void handleResetDefault()}
            />
          )}
        </div>
      </div>
    </AdminPanel>
  );
}

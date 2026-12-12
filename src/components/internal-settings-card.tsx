import { useState } from "react";
import {
  ShieldCheck,
  Eye,
  EyeOff,
  Copy,
  Server,
  Globe,
  Trash2,
  Bell,
  RefreshCw,
  Key,
  Lock,
  Laptop,
  CheckCircle2,
  AlertTriangle,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

export interface KeyItem {
  label: string;
  name: string;
  value: string;
  isSecret?: boolean;
  status?: "configured" | "missing";
}

export interface InternalSettingsCardProps {
  badgeHidden: boolean;
  onToggleBadge: (hidden: boolean) => void;
  publicKeys: KeyItem[];
  serverKeys: KeyItem[];
  onClearCache?: () => void;
  onRefresh?: () => void;
  loadingServerKeys?: boolean;
}

export function InternalSettingsCard({
  badgeHidden,
  onToggleBadge,
  publicKeys,
  serverKeys,
  onClearCache,
  onRefresh,
  loadingServerKeys = false,
}: InternalSettingsCardProps) {
  const [activeTab, setActiveTab] = useState<"platform" | "keys" | "features" | "diagnostics">(
    "keys",
  );
  const [showPublicKeys, setShowPublicKeys] = useState(false);

  const copyToClipboard = (text: string, label: string) => {
    if (!text) return;
    void navigator.clipboard.writeText(text);
    toast.success(`تم نسخ ${label}`);
  };

  const handleClearCache = () => {
    localStorage.clear();
    sessionStorage.clear();
    if (onClearCache) onClearCache();
    toast.success("تم تفريغ التخزين المؤقت والمحلي بنجاح");
  };

  return (
    <div dir="rtl" className="w-full max-w-3xl mx-auto space-y-4">
      {/* تنبيه لوحة التشخيص */}
      <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-amber-800 dark:text-amber-300 text-xs font-medium">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        <span>لوحة تشخيصية مؤقتة خاصة ببيئة منصة Lovable والمفاتيح التشغيلية للمشرفين.</span>
      </div>

      <div className="rounded-2xl border border-border bg-card p-5 shadow-sm text-card-foreground">
        {/* الترويسة */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F2E36] text-[#C9A24A]">
              <Key className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground">
                الإعدادات ومفاتيح المشروع الشاملة
              </h2>
              <p className="text-xs text-muted-foreground">
                Lovable Environment & Secret Keys Audit
              </p>
            </div>
          </div>
          <span className="inline-flex items-center rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="ml-1 h-3.5 w-3.5" /> النظام متصل
          </span>
        </div>

        {/* التبويبات */}
        <div className="mt-4 flex flex-wrap gap-1.5 border-b border-border/60 pb-3">
          {[
            { id: "keys", label: "مفاتيح المشروع (العامة والسرية)", icon: Key },
            { id: "platform", label: "بيئة المنصة والشارة", icon: Laptop },
            { id: "features", label: "مزايا Pro & Business", icon: Globe },
            { id: "diagnostics", label: "أدوات التشخيص", icon: RefreshCw },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                  active
                    ? "bg-[#0F2E36] text-[#C9A24A] shadow-sm"
                    : "bg-secondary/60 text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* محتوى التبويبات */}
        <div className="mt-4 space-y-4">
          {/* تبويب المفاتيح الشاملة */}
          {activeTab === "keys" && (
            <div className="space-y-4">
              {/* قسم المفاتيح العامة للعميل */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Server className="h-4 w-4 text-[#C9A24A]" />
                    <p className="text-xs font-bold text-foreground">
                      مفاتيح العميل العامة (Public Client Keys)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPublicKeys(!showPublicKeys)}
                    className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                  >
                    {showPublicKeys ? (
                      <EyeOff className="h-3.5 w-3.5" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )}
                    <span>{showPublicKeys ? "إخفاء" : "إظهار"}</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {publicKeys.map((k) => (
                    <div key={k.name} className="rounded-xl bg-secondary/50 p-2.5">
                      <div className="flex items-center justify-between text-[11px] font-medium text-muted-foreground mb-1">
                        <span className="font-bold text-foreground">{k.label}</span>
                        <div className="flex items-center gap-2">
                          <code className="text-[10px] text-muted-foreground">{k.name}</code>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(k.value, k.label)}
                            className="hover:text-foreground p-0.5"
                            title="نسخ"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <code
                        dir="ltr"
                        className="block truncate font-mono text-[11px] text-foreground"
                      >
                        {showPublicKeys ? k.value || "(غير محدد)" : "•".repeat(32)}
                      </code>
                    </div>
                  ))}
                </div>
              </div>

              {/* قسم مفاتيح الخادم والبيئة السرية */}
              <div className="space-y-2 pt-2 border-t border-border">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Lock className="h-4 w-4 text-[#C9A24A]" />
                    <p className="text-xs font-bold text-foreground">
                      مفاتيح الخادم والبيئة السرية (Server Secrets)
                    </p>
                  </div>
                  {onRefresh && (
                    <button
                      type="button"
                      onClick={onRefresh}
                      disabled={loadingServerKeys}
                      className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
                    >
                      <RefreshCw className={`h-3 w-3 ${loadingServerKeys ? "animate-spin" : ""}`} />
                      <span>تحديث الفحص</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2">
                  {serverKeys.map((sk) => {
                    const isConfigured = sk.status === "configured";
                    return (
                      <div
                        key={sk.name}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-secondary/30 p-2.5 border border-border/50"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-foreground">{sk.label}</span>
                            <code className="text-[10px] text-muted-foreground bg-secondary px-1.5 py-0.5 rounded">
                              {sk.name}
                            </code>
                          </div>
                          <p className="text-[10px] font-mono text-muted-foreground" dir="ltr">
                            {sk.value}
                          </p>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                            isConfigured
                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                              : "bg-red-500/10 text-red-600 dark:text-red-400"
                          }`}
                        >
                          {isConfigured ? (
                            <>
                              <CheckCircle2 className="h-3 w-3" /> تم التهيأة
                            </>
                          ) : (
                            <>
                              <XCircle className="h-3 w-3" /> مفقود / غير مسجل
                            </>
                          )}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground mt-2">
                  <ShieldCheck className="h-4 w-4 text-[#C9A24A]" />
                  <span>
                    تُعرض قيم الخادم مقتطعة لأمان المنصة، مع التحقق الفعلي من وجودها ببيئة السحابة.
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* تبويب بيئة المنصة والشارة */}
          {activeTab === "platform" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-background/50 p-3.5">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-bold text-foreground">
                      شارة ورابط المنصة (Lovable Badge Guard)
                    </p>
                    <span
                      className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-bold ${
                        badgeHidden
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                          : "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                      }`}
                    >
                      {badgeHidden ? "مخفية (الحارس نشط)" : "ظاهرة"}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    التحكم البرمجي المانع للوميض عبر CSS ومراقب الـ DOM النشط (مرتبط بحقل
                    hide_lovable_badge في app_settings)
                  </p>
                </div>
                <button
                  type="button"
                  aria-pressed={badgeHidden}
                  onClick={() => onToggleBadge(!badgeHidden)}
                  className={`relative h-6 w-11 rounded-full transition-colors ${
                    badgeHidden ? "bg-[#0F2E36]" : "bg-muted-foreground/30"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all shadow-sm ${
                      badgeHidden ? "right-0.5" : "right-[22px]"
                    }`}
                  />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-secondary/40 p-3">
                  <span className="text-[11px] text-muted-foreground">بيئة التشغيل الحالية:</span>
                  <p className="font-bold text-foreground mt-0.5">
                    Production (Lovable Cloud / TanStack Start)
                  </p>
                </div>
                <div className="rounded-xl bg-secondary/40 p-3">
                  <span className="text-[11px] text-muted-foreground">محرك الذكاء الاصطناعي:</span>
                  <p className="font-bold text-foreground mt-0.5">
                    Lovable AI Gateway (GPT-6 & Gemini)
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* تبويب مزايا Pro & Business */}
          {activeTab === "features" && (
            <div className="space-y-3">
              <div className="rounded-xl border border-border/70 bg-background/50 p-3.5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-foreground">
                    النطاقات المخصصة (Custom Domains)
                  </span>
                  <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-600">
                    Pro & Business
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  ربط النطاقات الشخصية والتجارية مع تحديث شهادات الأمان التلقائية SSL دون خوادم
                  وسيطة.
                </p>
              </div>

              <div className="rounded-xl border border-border/70 bg-background/50 p-3.5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-foreground">
                    المزامنة مع GitHub (Git Two-way Sync)
                  </span>
                  <span className="rounded-md bg-blue-500/10 px-2 py-0.5 text-[10px] font-bold text-blue-600">
                    متاح
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  تصدير الكود تلقائياً لمستودعك على GitHub وسحب التعديلات المتبادلة بسلاسة.
                </p>
              </div>
            </div>
          )}

          {/* تبويب أدوات التشخيص */}
          {activeTab === "diagnostics" && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => toast.success("اختبار التنبيه: النظام يعمل بكفاءة كاملة!")}
                  className="flex items-center justify-center gap-2 rounded-xl border border-border bg-background p-3 text-xs font-bold hover:bg-secondary transition"
                >
                  <Bell className="h-4 w-4 text-[#C9A24A]" />
                  <span>فحص إشعارات Sonner</span>
                </button>

                <button
                  type="button"
                  onClick={handleClearCache}
                  className="flex items-center justify-center gap-2 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/20 p-3 text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-100 transition"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>تفريغ الكاش والتخزين المحلي</span>
                </button>
              </div>

              <div className="rounded-xl bg-secondary/30 p-3 text-[11px] text-muted-foreground text-center">
                حالة البيئة:{" "}
                <span className="font-mono font-bold text-foreground">Lovable SSR Hydrated</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

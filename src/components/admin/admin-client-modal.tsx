import { useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Clock,
  Crown,
  FileCheck2,
  KeyRound,
  Mail,
  MessageCircle,
  MessageSquareText,
  Phone,
  Scale,
  Shield,
  ShieldAlert,
  User,
  Wallet,
} from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import {
  type ClientProfile,
  formatWhatsAppUrl,
  formatYemeniRial,
  sendPasswordResetEmail,
  useClientActivity,
  useUpdateClientStatus,
} from "@/lib/client-crm";
import {
  ADMIN_BTN_PRIMARY_CLS,
  ADMIN_BTN_SECONDARY_CLS,
  AdminStatusText,
  type AdminFormFeedback,
} from "@/components/admin/admin-ui";
import { InlineFeedbackBanner } from "@/components/ui/action-feedback";

interface AdminClientModalProps {
  client: ClientProfile | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AdminClientModal({ client, open, onOpenChange }: AdminClientModalProps) {
  if (!client) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        dir="rtl"
        className="max-h-[92vh] w-[95vw] max-w-2xl overflow-y-auto rounded-2xl border border-border bg-card p-0 shadow-xl transition-all"
      >
        <AdminClientDetailContent key={client.id} client={client} titleAsDialog />
      </DialogContent>
    </Dialog>
  );
}

export function AdminClientDetailPanel({ client }: { client: ClientProfile }) {
  return (
    <div className="overflow-hidden rounded-xl border border-[#C9A24A]/50 bg-card shadow-sm">
      <AdminClientDetailContent key={client.id} client={client} titleAsDialog={false} />
    </div>
  );
}

function AdminClientDetailContent({
  client,
  titleAsDialog,
}: {
  client: ClientProfile;
  titleAsDialog?: boolean;
}) {
  const [activeTab, setActiveTab] = useState<"activity" | "actions">("activity");
  const [isVipLocal, setIsVipLocal] = useState<boolean>(client.isVip);
  const [isSuspendedLocal, setIsSuspendedLocal] = useState<boolean>(client.status === "suspended");
  const [roleLocal, setRoleLocal] = useState<"client" | "lawyer" | "staff" | "admin">(
    client.role === "lawyer"
      ? "lawyer"
      : client.role === "admin"
        ? "admin"
        : client.role === "staff"
          ? "staff"
          : "client",
  );
  const [resettingPw, setResettingPw] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<AdminFormFeedback | null>(null);

  const activityQuery = useClientActivity(client);
  const updateMutation = useUpdateClientStatus();

  const hasChanges =
    isVipLocal !== client.isVip ||
    isSuspendedLocal !== (client.status === "suspended") ||
    roleLocal !== client.role;

  const handleSaveChanges = async () => {
    if (updateMutation.isPending) return;
    setActionFeedback(null);
    try {
      await updateMutation.mutateAsync({
        clientId: client.id,
        isVip: isVipLocal,
        isSuspended: isSuspendedLocal,
        role: roleLocal,
        reason: `تحديث إداري بواسطة المشرف (VIP: ${isVipLocal ? "نعم" : "لا"}, إيقاف: ${
          isSuspendedLocal ? "نعم" : "لا"
        }, الدور: ${roleLocal})`,
      });
      setActionFeedback({
        tone: "success",
        message: "تم حفظ التغييرات الإدارية وتحديث صلاحيات العميل بنجاح.",
        onDismiss: () => setActionFeedback(null),
      });
    } catch (err) {
      setActionFeedback({
        tone: "error",
        title: "تعذّر حفظ التغييرات",
        message: err instanceof Error ? err.message : "حدث خطأ غير متوقع أثناء التحديث.",
        onRetry: () => void handleSaveChanges(),
        onDismiss: () => setActionFeedback(null),
      });
    }
  };

  const handlePasswordReset = async () => {
    if (resettingPw) return;
    setResettingPw(true);
    setActionFeedback(null);
    try {
      const ok = await sendPasswordResetEmail(client.email);
      if (ok) {
        setActionFeedback({
          tone: "success",
          message: `تم إرسال رابط إعادة تعيين كلمة المرور إلى ${client.email}.`,
          onDismiss: () => setActionFeedback(null),
        });
      } else {
        setActionFeedback({
          tone: "error",
          message: "تعذّر إرسال رابط الاستعادة؛ تحقق من صحة البريد الإلكتروني للعميل.",
          onRetry: () => void handlePasswordReset(),
          onDismiss: () => setActionFeedback(null),
        });
      }
    } finally {
      setResettingPw(false);
    }
  };

  const initials = client.fullName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("");

  return (
    <>
      {/* Header البطاقة العلوية للملف */}
      <div className="border-b border-border bg-muted/20 p-5 pb-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="relative grid h-13 w-13 shrink-0 place-items-center rounded-xl border border-[#C9A24A]/40 bg-[#0F2E36] text-[#C9A24A] font-extrabold text-base">
              {client.avatarUrl ? (
                <img
                  src={client.avatarUrl}
                  alt={client.fullName}
                  className="h-full w-full rounded-xl object-cover"
                />
              ) : (
                <span>{initials || <User className="h-5 w-5" />}</span>
              )}
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                {titleAsDialog ? (
                  <DialogTitle className="text-base font-extrabold text-foreground">
                    {client.fullName}
                  </DialogTitle>
                ) : (
                  <h3 className="text-base font-extrabold text-foreground">{client.fullName}</h3>
                )}

                {isVipLocal && (
                  <AdminStatusText
                    label="VIP ملكي"
                    tone="gold"
                    icon={<Crown className="h-3 w-3 text-[#C9A24A]" />}
                  />
                )}

                <AdminStatusText
                  label={
                    roleLocal === "admin"
                      ? "مسؤول نظام"
                      : roleLocal === "lawyer"
                        ? "محامٍ معتمد"
                        : "عميل موكّل"
                  }
                  tone={
                    roleLocal === "admin" ? "danger" : roleLocal === "lawyer" ? "gold" : "neutral"
                  }
                />

                <AdminStatusText
                  label={isSuspendedLocal ? "حساب موقوف" : "نشط"}
                  tone={isSuspendedLocal ? "danger" : "success"}
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <Mail className="h-3 w-3" />
                  <span dir="ltr">{client.email}</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Phone className="h-3 w-3" />
                  <span dir="ltr" className="tabular-nums">
                    {client.phone}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  <span className="tabular-nums">
                    انضم في{" "}
                    {new Date(client.createdAt).toLocaleDateString("ar-YE", {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                </span>
              </div>
            </div>
          </div>

          <a
            href={formatWhatsAppUrl(client.phone, client.fullName)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] sm:min-h-0 items-center gap-1.5 rounded-lg border border-emerald-600/35 bg-emerald-600/10 px-3 py-2 text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-600/20 transition-colors"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>مراسلة واتساب</span>
          </a>
        </div>

        <div className="mt-4 flex items-center gap-4 border-b border-border/70">
          <button
            type="button"
            onClick={() => setActiveTab("activity")}
            className={`min-h-[40px] sm:min-h-0 pb-2.5 text-xs font-extrabold transition-colors border-b-2 ${
              activeTab === "activity"
                ? "text-foreground border-[#C9A24A]"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-[#C9A24A]" />
              <span>السجل والنشاط والمدفوعات</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("actions")}
            className={`min-h-[40px] sm:min-h-0 pb-2.5 text-xs font-extrabold transition-colors border-b-2 ${
              activeTab === "actions"
                ? "text-foreground border-[#C9A24A]"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5 text-[#C9A24A]" />
              <span>الإجراءات الإدارية والصلاحيات</span>
              {hasChanges && <span className="text-[10px] font-bold text-[#C9A24A]">· معدّل</span>}
            </span>
          </button>
        </div>
      </div>

      <div className="p-5 space-y-5">
        {activeTab === "activity" ? (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-px overflow-hidden rounded-xl border border-border bg-border">
              <div className="bg-card p-3.5 space-y-1">
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>إجمالي المدفوعات</span>
                  <Wallet className="h-3.5 w-3.5 text-[#C9A24A]" />
                </div>
                <p className="text-base font-extrabold text-foreground tabular-nums">
                  {formatYemeniRial(client.totalPaymentsYer)}
                </p>
                <p className="text-[10px] text-muted-foreground">استشارات وفحص عقود معتمدة</p>
              </div>

              <div className="bg-card p-3.5 space-y-1">
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>الاستشارات القانونية</span>
                  <MessageSquareText className="h-3.5 w-3.5 text-[#C9A24A]" />
                </div>
                <p className="text-base font-extrabold text-foreground tabular-nums">
                  {client.consultationsCount} استشارة
                </p>
                <p className="text-[10px] text-muted-foreground">مقدمة عبر المنصة</p>
              </div>

              <div className="bg-card p-3.5 space-y-1">
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>طلبات الخدمات والعقود</span>
                  <FileCheck2 className="h-3.5 w-3.5 text-[#C9A24A]" />
                </div>
                <p className="text-base font-extrabold text-foreground tabular-nums">
                  {client.requestsCount} طلب
                </p>
                <p className="text-[10px] text-muted-foreground">فحص بصائر وصيغ قانونية</p>
              </div>
            </div>

            <div className="space-y-2.5">
              <h4 className="text-xs font-extrabold text-foreground flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-[#C9A24A]" />
                <span>سجل الطلبات والاستشارات والعمليات</span>
              </h4>

              {activityQuery.isLoading ? (
                <div className="p-8 text-center text-xs text-muted-foreground">
                  جارٍ جلب سجل النشاط…
                </div>
              ) : activityQuery.data && activityQuery.data.length > 0 ? (
                <div className="divide-y divide-border rounded-xl border border-border bg-background/50">
                  {activityQuery.data.map((item) => (
                    <div key={item.id} className="p-3 text-xs space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-foreground flex items-center gap-1.5">
                          {item.type === "consultation" ? (
                            <MessageSquareText className="h-3.5 w-3.5 text-[#C9A24A]" />
                          ) : item.type === "request" ? (
                            <FileCheck2 className="h-3.5 w-3.5 text-[#C9A24A]" />
                          ) : (
                            <ShieldAlert className="h-3.5 w-3.5 text-muted-foreground" />
                          )}
                          {item.title}
                        </span>

                        <div className="flex items-center gap-2">
                          {item.amountYer !== undefined && (
                            <span className="text-[11px] font-bold text-[#0F2E36] dark:text-[#C9A24A] tabular-nums">
                              {formatYemeniRial(item.amountYer)}
                            </span>
                          )}
                          <span className="text-[10px] text-muted-foreground tabular-nums">
                            {new Date(item.timestamp).toLocaleDateString("ar-YE", {
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                      </div>

                      <p className="text-muted-foreground text-[11px] leading-relaxed line-clamp-2">
                        {item.description}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                  لا توجد عمليات أو طلبات سابقة مسجلة لهذا العميل.
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="divide-y divide-border rounded-xl border border-border bg-background/60">
              <div className="flex items-center justify-between p-4">
                <div className="space-y-0.5 pl-3">
                  <div className="flex items-center gap-1.5 font-extrabold text-xs text-foreground">
                    <Crown className="h-4 w-4 text-[#C9A24A]" />
                    <span>عضوية VIP الملكية</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    تمنح العميل شارة التميز، وأولوية قصوى في الرد على الاستشارات القانونية.
                  </p>
                </div>
                <Switch
                  checked={isVipLocal}
                  onCheckedChange={setIsVipLocal}
                  aria-label="تفعيل عضوية VIP"
                />
              </div>

              <div className="flex items-center justify-between p-4">
                <div className="space-y-0.5 pl-3">
                  <div className="flex items-center gap-1.5 font-extrabold text-xs text-foreground">
                    <Scale className="h-4 w-4 text-[#C9A24A]" />
                    <span>ترقية الحساب لمحامٍ معتمد</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    منح المستخدم رتبة محامٍ معتمد وإظهار شارة المحاماة في سجل الاستشارات.
                  </p>
                </div>
                <Switch
                  checked={roleLocal === "lawyer"}
                  onCheckedChange={(checked) => setRoleLocal(checked ? "lawyer" : "client")}
                  aria-label="ترقية الحساب لمحامٍ معتمد"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 p-4">
                <div className="space-y-0.5 pl-3">
                  <div className="flex items-center gap-1.5 font-extrabold text-xs text-foreground">
                    <Shield className="h-4 w-4 text-[#C9A24A]" />
                    <span>الدور المؤسسي (RBAC)</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    تعيين الدور الحبيبي للحساب بين عميل، طاقم إداري، محامٍ، أو مدير نظام.
                  </p>
                </div>
                <select
                  aria-label="الدور المؤسسي للحساب"
                  value={roleLocal}
                  onChange={(e) =>
                    setRoleLocal(e.target.value as "client" | "lawyer" | "staff" | "admin")
                  }
                  className="min-h-[44px] sm:min-h-[36px] rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-bold text-foreground outline-none focus:border-[#C9A24A]"
                >
                  <option value="client">عميل / مستفيد</option>
                  <option value="staff">طاقم ومساعد إداري</option>
                  <option value="lawyer">محامٍ معتمد</option>
                  <option value="admin">مدير منصة (Admin)</option>
                </select>
              </div>

              <div className="flex items-center justify-between p-4 bg-red-600/5">
                <div className="space-y-0.5 pl-3">
                  <div className="flex items-center gap-1.5 font-extrabold text-xs text-red-700 dark:text-red-400">
                    <ShieldAlert className="h-4 w-4" />
                    <span>إيقاف الحساب مؤقتاً (Soft Suspension)</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    تعطيل وصول العميل لتقديم طلبات جديدة، دون حذف تاريخ معاملاته أو مدفوعاته.
                  </p>
                </div>
                <Switch
                  checked={isSuspendedLocal}
                  onCheckedChange={setIsSuspendedLocal}
                  aria-label="إيقاف الحساب مؤقتاً"
                />
              </div>
            </div>

            <div className="sticky bottom-0 z-10 -mx-5 -mb-5 space-y-2.5 border-t border-border bg-card/95 px-5 py-3.5 backdrop-blur-sm">
              {actionFeedback ? (
                <InlineFeedbackBanner
                  tone={actionFeedback.tone}
                  title={actionFeedback.title}
                  message={actionFeedback.message}
                  onRetry={actionFeedback.onRetry}
                  onDismiss={actionFeedback.onDismiss}
                />
              ) : null}

              <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => void handlePasswordReset()}
                  disabled={resettingPw || updateMutation.isPending}
                  className={`w-full sm:w-auto ${ADMIN_BTN_SECONDARY_CLS}`}
                >
                  <KeyRound className="h-3.5 w-3.5 text-[#C9A24A]" />
                  <span>
                    {resettingPw ? "جارٍ إرسال الرابط..." : "إرسال رابط إعادة تعيين كلمة المرور"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleSaveChanges()}
                  disabled={!hasChanges || updateMutation.isPending || resettingPw}
                  className={`w-full sm:w-auto ${ADMIN_BTN_PRIMARY_CLS}`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>
                    {updateMutation.isPending ? "جارٍ الحفظ..." : "حفظ التغييرات الإدارية"}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

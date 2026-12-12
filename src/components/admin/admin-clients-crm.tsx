import { useRef, useState } from "react";
import {
  ArrowUp,
  Clock,
  Crown,
  MessageCircle,
  RefreshCw,
  Scale,
  Search,
  ShieldAlert,
  User,
  Users,
  Wallet,
  X,
} from "lucide-react";
import {
  formatWhatsAppUrl,
  formatYemeniRial,
  useAdminClients,
  type ClientProfile,
} from "@/lib/client-crm";
import { AdminClientDetailPanel } from "@/components/admin/admin-client-modal";
import {
  ADMIN_BTN_PRIMARY_CLS,
  ADMIN_BTN_SECONDARY_CLS,
  ADMIN_SELECTED_CARD_CLS,
  ADMIN_SELECTED_ROW_CLS,
  AdminKpiStrip,
  AdminPanel,
  AdminSelectedIndicator,
  AdminStatusText,
  scrollWorkspaceIntoView,
  useScrollIntoViewOnChange,
} from "@/components/admin/admin-ui";
import { InlineFeedbackBanner } from "@/components/ui/action-feedback";

export function AdminClientsCrm() {
  const [filter, setFilter] = useState<"all" | "vip" | "lawyers" | "suspended">("all");
  const [search, setSearch] = useState("");
  const [selectedClient, setSelectedClient] = useState<ClientProfile | null>(null);
  const [openNonce, setOpenNonce] = useState(0);

  const listRef = useRef<HTMLDivElement | null>(null);
  const detailRef = useRef<HTMLElement | null>(null);

  useScrollIntoViewOnChange(
    selectedClient ? `${selectedClient.id}:${openNonce}` : null,
    detailRef,
    Boolean(selectedClient),
  );

  const { data, isLoading, isError, refetch, isFetching } = useAdminClients(filter, search);

  const clients = data?.clients ?? [];
  const metrics = data?.metrics ?? {
    totalClients: 0,
    vipClientsCount: 0,
    lawyersCount: 0,
    suspendedClientsCount: 0,
    pendingReviewsCount: 0,
    totalRevenueYer: 0,
  };

  const handleOpenClient = (client: ClientProfile) => {
    setSelectedClient(client);
    setOpenNonce((n) => n + 1);
  };

  return (
    <div dir="rtl" className="space-y-4">
      {/* 1. رأس القسم التنفيذي */}
      <AdminPanel
        title={
          <span className="inline-flex items-center gap-2">
            <Users className="h-4 w-4 text-[#C9A24A]" />
            <span>نظام إدارة العملاء وقاعدة المستخدمين (CRM)</span>
          </span>
        }
        subtitle="متابعة الموكلين، توثيق الصلاحيات، تصنيف مشتركي VIP، ومراقبة إجمالي المدفوعات والنشاط."
        actions={
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className={ADMIN_BTN_SECONDARY_CLS}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-[#C9A24A] ${isFetching ? "animate-spin" : ""}`}
            />
            <span>تحديث السجل</span>
          </button>
        }
      >
        {/* 2. شريط المؤشرات الموحد */}
        <AdminKpiStrip
          columns={4}
          items={[
            {
              id: "total",
              label: "إجمالي قاعدة العملاء",
              value: metrics.totalClients,
              hint: `${metrics.totalClients - metrics.suspendedClientsCount} نشط`,
              icon: <Users className="h-3.5 w-3.5" />,
            },
            {
              id: "vip",
              label: "مشتركو VIP الملكي",
              value: metrics.vipClientsCount,
              tone: "gold",
              hint:
                metrics.totalClients > 0
                  ? `${Math.round((metrics.vipClientsCount / metrics.totalClients) * 100)}% من القاعدة`
                  : "0%",
              icon: <Crown className="h-3.5 w-3.5" />,
            },
            {
              id: "pending",
              label: "طلبات وخدمات معلقة",
              value: metrics.pendingReviewsCount,
              tone: metrics.pendingReviewsCount > 0 ? "warning" : "default",
              hint: "تتطلب تدقيق المشرف",
              icon: <Clock className="h-3.5 w-3.5" />,
            },
            {
              id: "revenue",
              label: "إجمالي المدفوعات المعتمدة",
              value: formatYemeniRial(metrics.totalRevenueYer),
              tone: "success",
              hint: "عبر المحافظ المعتمدة",
              icon: <Wallet className="h-3.5 w-3.5" />,
            },
          ]}
        />
      </AdminPanel>

      {/* 3. شريط البحث والفلترة وجدول العملاء */}
      <div ref={listRef} className="scroll-mt-20">
        <AdminPanel noPadding>
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 border-b border-border p-3.5">
            <div className="relative flex-1 min-w-0">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="بحث بالاسم، رقم الهاتف، أو البريد الإلكتروني…"
                className="w-full min-h-[44px] md:min-h-[38px] rounded-xl md:rounded-lg border border-border bg-background py-2 pr-9 pl-12 text-sm md:text-xs font-medium text-foreground placeholder:text-muted-foreground focus:border-[#C9A24A] focus:ring-2 focus:ring-[#C9A24A]/15 outline-none transition-colors"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground hover:text-foreground"
                >
                  مسح
                </button>
              )}
            </div>

            <div className="flex w-full md:w-auto max-w-full items-center gap-1.5 overflow-x-auto pb-0.5 md:pb-0">
              <button
                type="button"
                onClick={() => setFilter("all")}
                className={`inline-flex min-h-[44px] md:min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl md:rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  filter === "all"
                    ? "bg-[#0F2E36] text-[#C9A24A]"
                    : "border border-border bg-background text-muted-foreground hover:text-foreground"
                }`}
              >
                <span>الكل</span>
                <span className="font-mono text-[10px] tabular-nums">({metrics.totalClients})</span>
              </button>

              <button
                type="button"
                onClick={() => setFilter("vip")}
                className={`inline-flex min-h-[44px] md:min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl md:rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  filter === "vip"
                    ? "bg-[#0F2E36] text-[#C9A24A]"
                    : "border border-border bg-background text-muted-foreground hover:text-foreground"
                }`}
              >
                <Crown className="h-3 w-3" />
                <span>مشتركو VIP</span>
                <span className="font-mono text-[10px] tabular-nums">
                  ({metrics.vipClientsCount})
                </span>
              </button>

              <button
                type="button"
                onClick={() => setFilter("lawyers")}
                className={`inline-flex min-h-[44px] md:min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl md:rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  filter === "lawyers"
                    ? "bg-[#0F2E36] text-[#C9A24A]"
                    : "border border-border bg-background text-muted-foreground hover:text-foreground"
                }`}
              >
                <Scale className="h-3 w-3" />
                <span>محامون معتمدون</span>
                <span className="font-mono text-[10px] tabular-nums">({metrics.lawyersCount})</span>
              </button>

              <button
                type="button"
                onClick={() => setFilter("suspended")}
                className={`inline-flex min-h-[44px] md:min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl md:rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  filter === "suspended"
                    ? "bg-red-600 text-white"
                    : "border border-border bg-background text-muted-foreground hover:text-foreground"
                }`}
              >
                <ShieldAlert className="h-3 w-3" />
                <span>موقوفون</span>
                <span className="font-mono text-[10px] tabular-nums">
                  ({metrics.suspendedClientsCount})
                </span>
              </button>
            </div>
          </div>

          {/* 4. جدول العملاء */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="border-b border-border bg-muted/40 font-bold text-muted-foreground text-[11px]">
                <tr>
                  <th className="py-2.5 px-4">العميل / المستخدم</th>
                  <th className="py-2.5 px-4">بيانات الاتصال والتواصل</th>
                  <th className="py-2.5 px-4">الدور</th>
                  <th className="py-2.5 px-4">عضوية VIP</th>
                  <th className="py-2.5 px-4">إجمالي المدفوعات</th>
                  <th className="py-2.5 px-4">الحالة</th>
                  <th className="py-2.5 px-4 text-center">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-muted-foreground">
                      جارٍ جلب وتحديث قائمة الموكلين…
                    </td>
                  </tr>
                ) : isError ? (
                  <tr>
                    <td colSpan={7} className="p-4">
                      <InlineFeedbackBanner
                        tone="error"
                        message="تعذر تحميل بيانات العملاء."
                        onRetry={() => void refetch()}
                      />
                    </td>
                  </tr>
                ) : clients.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-muted-foreground">
                      لا يوجد عملاء يطابقون خيارات البحث أو التصفية الحالية.
                    </td>
                  </tr>
                ) : (
                  clients.map((client) => {
                    const initials = client.fullName
                      .split(" ")
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((w) => w[0])
                      .join("");
                    const isSelected = selectedClient?.id === client.id;

                    return (
                      <tr
                        key={client.id}
                        aria-current={isSelected ? "true" : undefined}
                        className={`transition-colors cursor-pointer group ${
                          isSelected ? ADMIN_SELECTED_ROW_CLS : "hover:bg-muted/30"
                        }`}
                        onClick={() => handleOpenClient(client)}
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-border bg-muted/40 text-[#0F2E36] dark:text-[#C9A24A] font-extrabold text-xs">
                              {client.avatarUrl ? (
                                <img
                                  src={client.avatarUrl}
                                  alt={client.fullName}
                                  className="h-full w-full rounded-lg object-cover"
                                />
                              ) : (
                                <span>{initials || <User className="h-4 w-4" />}</span>
                              )}
                            </div>
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-extrabold text-foreground group-hover:text-[#C9A24A] transition-colors">
                                  {client.fullName}
                                </p>
                                {isSelected ? (
                                  <AdminSelectedIndicator label="مختار · العرض بالأسفل" />
                                ) : null}
                              </div>
                              <p className="text-[11px] text-muted-foreground" dir="ltr">
                                {client.email}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center gap-2">
                            <span
                              className="font-mono font-medium text-foreground tabular-nums"
                              dir="ltr"
                            >
                              {client.phone}
                            </span>
                            <a
                              href={formatWhatsAppUrl(client.phone, client.fullName)}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="مراسلة عبر واتساب"
                              className="grid h-7 w-7 place-items-center rounded-md border border-emerald-600/30 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-600/20 transition-colors"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                            </a>
                          </div>
                        </td>

                        <td className="py-3 px-4">
                          <AdminStatusText
                            label={
                              client.role === "admin"
                                ? "مسؤول"
                                : client.role === "lawyer"
                                  ? "محامٍ"
                                  : "عميل"
                            }
                            tone={
                              client.role === "admin"
                                ? "danger"
                                : client.role === "lawyer"
                                  ? "gold"
                                  : "neutral"
                            }
                          />
                        </td>

                        <td className="py-3 px-4">
                          {client.isVip ? (
                            <AdminStatusText
                              label="VIP ملكي"
                              tone="gold"
                              icon={<Crown className="h-3 w-3 text-[#C9A24A]" />}
                            />
                          ) : (
                            <span className="text-muted-foreground text-[11px]">—</span>
                          )}
                        </td>

                        <td className="py-3 px-4 font-extrabold text-foreground tabular-nums">
                          {formatYemeniRial(client.totalPaymentsYer)}
                        </td>

                        <td className="py-3 px-4">
                          <AdminStatusText
                            label={client.status === "suspended" ? "موقوف" : "نشط"}
                            tone={client.status === "suspended" ? "danger" : "success"}
                          />
                        </td>

                        <td className="py-3 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => handleOpenClient(client)}
                            className={ADMIN_BTN_SECONDARY_CLS}
                          >
                            عرض وتعديل
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* 5. عرض الجوال */}
          <div className="md:hidden divide-y divide-border">
            {isLoading ? (
              <p className="py-6 text-center text-xs text-muted-foreground">جارٍ تحميل العملاء…</p>
            ) : isError ? (
              <div className="p-3.5">
                <InlineFeedbackBanner
                  tone="error"
                  message="تعذر تحميل بيانات العملاء."
                  onRetry={() => void refetch()}
                />
              </div>
            ) : clients.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                لا يوجد عملاء يطابقون البحث.
              </p>
            ) : (
              clients.map((client) => {
                const initials = client.fullName
                  .split(" ")
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((w) => w[0])
                  .join("");
                const isSelected = selectedClient?.id === client.id;

                return (
                  <article
                    key={client.id}
                    aria-current={isSelected ? "true" : undefined}
                    className={`space-y-3 p-3.5 transition-colors ${
                      isSelected ? ADMIN_SELECTED_CARD_CLS : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-border bg-muted/40 text-[#0F2E36] dark:text-[#C9A24A] font-extrabold text-xs">
                          {client.avatarUrl ? (
                            <img
                              src={client.avatarUrl}
                              alt={client.fullName}
                              className="h-full w-full rounded-lg object-cover"
                            />
                          ) : (
                            <span>{initials || <User className="h-4 w-4" />}</span>
                          )}
                        </div>
                        <div className="space-y-0.5">
                          <p className="font-extrabold text-foreground text-xs">
                            {client.fullName}
                          </p>
                          <p
                            className="text-[11px] font-mono text-muted-foreground tabular-nums"
                            dir="ltr"
                          >
                            {client.phone}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1">
                        {client.isVip && <AdminStatusText label="VIP" tone="gold" />}
                        <AdminStatusText
                          label={client.status === "suspended" ? "موقوف" : "نشط"}
                          tone={client.status === "suspended" ? "danger" : "success"}
                        />
                      </div>
                    </div>

                    {isSelected ? <AdminSelectedIndicator /> : null}

                    <div className="flex items-center justify-between border-t border-border/60 pt-2 text-xs">
                      <div>
                        <span className="text-[10px] text-muted-foreground block">
                          إجمالي المدفوعات
                        </span>
                        <span className="font-extrabold text-foreground tabular-nums">
                          {formatYemeniRial(client.totalPaymentsYer)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <a
                          href={formatWhatsAppUrl(client.phone, client.fullName)}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`مراسلة ${client.fullName} عبر واتساب`}
                          className="grid h-11 w-11 min-h-[44px] min-w-[44px] place-items-center rounded-xl border border-emerald-600/30 bg-emerald-600/10 text-emerald-600 dark:text-emerald-400"
                        >
                          <MessageCircle className="h-4 w-4" />
                        </a>

                        <button
                          type="button"
                          onClick={() => handleOpenClient(client)}
                          className={ADMIN_BTN_PRIMARY_CLS}
                        >
                          {isSelected ? "مفتوح بالأسفل" : "عرض وتعديل"}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </AdminPanel>
      </div>

      {selectedClient ? (
        <section
          ref={detailRef}
          data-workspace-panel="open"
          aria-label={`ملف العميل: ${selectedClient.fullName}`}
          className="scroll-mt-20 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#C9A24A]/40 bg-[#0F2E36]/[0.04] px-3.5 py-2 dark:bg-[#C9A24A]/10">
            <span className="truncate text-xs font-extrabold text-[#0F2E36] dark:text-[#C9A24A]">
              مكان العمل: {selectedClient.fullName}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => scrollWorkspaceIntoView(listRef.current, "start")}
                className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1 text-[11px] font-bold text-foreground hover:bg-muted"
              >
                <ArrowUp className="h-3 w-3 text-[#C9A24A]" />
                <span>العودة للقائمة</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedClient(null)}
                aria-label="إغلاق ملف العميل"
                className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1 text-[11px] font-bold text-muted-foreground hover:text-foreground"
              >
                <X className="h-3 w-3" />
                <span>إغلاق</span>
              </button>
            </div>
          </div>

          <AdminClientDetailPanel client={selectedClient} />
        </section>
      ) : null}
    </div>
  );
}

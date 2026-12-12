import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  Bell,
  ChevronLeft,
  ExternalLink,
  FolderOpen,
  House,
  LayoutGrid,
  LogOut,
  Menu,
  PanelRightClose,
  PanelRightOpen,
  Search,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import { BrandEmblem } from "@/components/BrandEmblem";
import {
  ADMIN_NAV_GROUPS,
  ALL_ADMIN_NAV_ITEMS,
  resolveAdminGroup,
  resolveAdminNavItem,
  type AdminGroupId,
  type AdminTabId,
} from "@/components/admin/admin-navigation-config";

export interface AdminBadgeCounts {
  pendingConsultations: number;
  newRequests: number;
  newFeedback: number;
}

interface AdminShellProps {
  activeTab: AdminTabId;
  onSelectTab: (tab: AdminTabId) => void;
  adminEmail?: string;
  onSignOut: () => void;
  badges: AdminBadgeCounts;
  children: ReactNode;
}

export function AdminShell({
  activeTab,
  onSelectTab,
  adminEmail,
  onSignOut,
  badges,
  children,
}: AdminShellProps) {
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [quickFilter, setQuickFilter] = useState("");
  const [mobileFilter, setMobileFilter] = useState("");

  useEffect(() => {
    if (!alertsOpen && !mobileDrawerOpen) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setAlertsOpen(false);
        setMobileDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [alertsOpen, mobileDrawerOpen]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    if (!mobileDrawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileDrawerOpen]);

  const currentItem = resolveAdminNavItem(activeTab);
  const currentGroup = resolveAdminGroup(activeTab);

  const totalActionableAlerts =
    badges.pendingConsultations + badges.newRequests + badges.newFeedback;

  const getBadgeForItem = (badgeKey?: keyof AdminBadgeCounts): number => {
    if (!badgeKey) return 0;
    return badges[badgeKey] ?? 0;
  };

  const handleSelectAndClose = (tab: AdminTabId) => {
    onSelectTab(tab);
    setMobileDrawerOpen(false);
    setAlertsOpen(false);
  };

  const filteredDesktopNavItems = useMemo(() => {
    const q = quickFilter.trim();
    if (!q) return null;
    return ALL_ADMIN_NAV_ITEMS.filter(
      (item) =>
        item.label.includes(q) || item.description.includes(q) || item.shortLabel.includes(q),
    );
  }, [quickFilter]);

  const filteredMobileNavItems = useMemo(() => {
    const q = mobileFilter.trim();
    if (!q) return null;
    return ALL_ADMIN_NAV_ITEMS.filter(
      (item) =>
        item.label.includes(q) || item.description.includes(q) || item.shortLabel.includes(q),
    );
  }, [mobileFilter]);

  const MOBILE_PRIMARY_STATIONS: {
    id: string;
    label: string;
    groupId: AdminGroupId;
    targetTab: AdminTabId;
    icon: typeof House;
    badge: number;
  }[] = [
    {
      id: "st_overview",
      label: "الرئيسية",
      groupId: "overview_group",
      targetTab: "overview",
      icon: ADMIN_NAV_GROUPS[0]!.icon,
      badge: 0,
    },
    {
      id: "st_operations",
      label: "العمليات",
      groupId: "operations",
      targetTab: currentGroup.id === "operations" ? currentItem.id : "consult",
      icon: ADMIN_NAV_GROUPS[1]!.icon,
      badge: totalActionableAlerts,
    },
    {
      id: "st_content",
      label: "المحتوى",
      groupId: "content",
      targetTab: currentGroup.id === "content" ? currentItem.id : "lawyers",
      icon: ADMIN_NAV_GROUPS[2]!.icon,
      badge: 0,
    },
    {
      id: "st_system",
      label: "النظام",
      groupId: "system",
      targetTab: currentGroup.id === "system" ? currentItem.id : "catalog",
      icon: ADMIN_NAV_GROUPS[3]!.icon,
      badge: 0,
    },
  ];

  return (
    <div
      dir="rtl"
      className="min-h-screen overflow-x-clip bg-background text-foreground flex flex-col lg:flex-row"
    >
      {/* 1. القائمة الجانبية الاحترافية للحاسوب (قابلة للطي لتوسيع مساحة العمل) */}
      <aside
        aria-label="القائمة الجانبية لإدارة المنصة"
        className={`hidden lg:flex shrink-0 flex-col border-l border-border bg-card select-none sticky top-0 h-screen transition-[width] duration-200 ${
          desktopCollapsed ? "lg:w-[76px]" : "lg:w-72"
        }`}
      >
        {/* رأس القائمة الجانبية */}
        <div className="flex items-center justify-between gap-2 border-b border-border bg-[#0F2E36] px-3.5 h-14 shrink-0 text-[#F8F6F0]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-full text-[#C9A24A]">
              <BrandEmblem
                forceTheme="dark"
                className="h-5 w-5"
                imgClassName="h-8 w-8 object-contain"
              />
            </span>
            {!desktopCollapsed && (
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold tracking-tight text-white">
                  إدارة المُستشار
                </p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setDesktopCollapsed((c) => !c)}
            aria-label={desktopCollapsed ? "توسيع القائمة الجانبية" : "طي القائمة الجانبية"}
            title={desktopCollapsed ? "توسيع القائمة" : "طي القائمة"}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white/75 hover:bg-white/10 hover:text-[#C9A24A] transition-colors"
          >
            {desktopCollapsed ? (
              <PanelRightOpen className="h-4 w-4" />
            ) : (
              <PanelRightClose className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* بحث سريع في الأقسام */}
        {!desktopCollapsed && (
          <div className="px-3.5 pt-3 pb-1.5">
            <div className="relative">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={quickFilter}
                onChange={(e) => setQuickFilter(e.target.value)}
                placeholder="انتقال سريع لقسم..."
                aria-label="بحث في أقسام الإدارة"
                className="w-full rounded-lg border border-border bg-background py-2 pr-8 pl-8 text-xs outline-none focus:border-[#C9A24A] focus:ring-2 focus:ring-[#C9A24A]/15 transition-colors"
              />
              {quickFilter && (
                <button
                  type="button"
                  onClick={() => setQuickFilter("")}
                  aria-label="مسح البحث"
                  className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* شجرة الأقسام */}
        <nav
          aria-label="أقسام لوحة التحكم"
          className="flex-1 space-y-4 overflow-y-auto px-2.5 py-3"
        >
          {filteredDesktopNavItems && !desktopCollapsed ? (
            <div className="space-y-1">
              <p className="px-2.5 text-xs font-semibold text-muted-foreground tabular-nums">
                نتائج البحث ({filteredDesktopNavItems.length})
              </p>
              {filteredDesktopNavItems.map((item) => {
                const Icon = item.icon;
                const isActive = currentItem.id === item.id;
                const badgeVal = getBadgeForItem(item.badgeKey);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectAndClose(item.id)}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-right text-[13px] font-semibold transition-colors whitespace-nowrap ${
                      isActive
                        ? "bg-[#0F2E36] text-[#C9A24A] font-bold"
                        : "text-foreground/85 hover:bg-muted/70 hover:text-foreground"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {badgeVal > 0 && (
                      <span
                        className={`text-xs font-extrabold tabular-nums ${
                          isActive ? "text-[#C9A24A]" : "text-amber-600 dark:text-amber-400"
                        }`}
                      >
                        {badgeVal}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            ADMIN_NAV_GROUPS.map((group) => (
              <div key={group.id} className="space-y-1">
                {group.id !== "overview_group" && !desktopCollapsed && (
                  <p className="px-2.5 pt-1 text-[11px] font-bold text-muted-foreground">
                    {group.title}
                  </p>
                )}
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = currentItem.id === item.id;
                    const badgeVal = getBadgeForItem(item.badgeKey);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        title={desktopCollapsed ? item.label : undefined}
                        onClick={() => handleSelectAndClose(item.id)}
                        className={`relative flex w-full items-center ${
                          desktopCollapsed
                            ? "justify-center px-2 py-2.5"
                            : "justify-between px-3 py-2"
                        } gap-2 rounded-lg text-right text-[13px] font-semibold transition-colors whitespace-nowrap ${
                          isActive
                            ? "bg-[#0F2E36] text-[#C9A24A] font-bold"
                            : "text-foreground/85 hover:bg-muted/70 hover:text-foreground"
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon className="h-4 w-4 shrink-0" />
                          {!desktopCollapsed && <span className="truncate">{item.label}</span>}
                        </span>
                        {badgeVal > 0 && (
                          <span
                            className={`text-xs font-extrabold tabular-nums ${
                              desktopCollapsed ? "absolute top-1 left-1 text-[10px]" : ""
                            } ${isActive ? "text-[#C9A24A]" : "text-amber-600 dark:text-amber-400"}`}
                          >
                            {badgeVal}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </nav>

        {/* الروابط السفلية + معلومات المشرف */}
        <div className="border-t border-border p-2.5 space-y-2.5">
          {!desktopCollapsed ? (
            <>
              <div className="grid grid-cols-3 gap-1.5 text-xs font-semibold">
                <Link
                  to="/"
                  className="flex flex-col items-center justify-center gap-1 rounded-lg border border-border bg-background py-2 text-foreground hover:border-secondary hover:text-secondary transition-colors"
                >
                  <House className="h-3.5 w-3.5" />
                  <span>الرئيسية</span>
                </Link>
                <Link
                  to="/my-services"
                  className="flex flex-col items-center justify-center gap-1 rounded-lg border border-border bg-background py-2 text-foreground hover:border-secondary hover:text-secondary transition-colors"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  <span>خدماتي</span>
                </Link>
                <Link
                  to="/account"
                  className="flex flex-col items-center justify-center gap-1 rounded-lg border border-border bg-background py-2 text-foreground hover:border-secondary hover:text-secondary transition-colors"
                >
                  <UserRound className="h-3.5 w-3.5" />
                  <span>حسابي</span>
                </Link>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2">
                <div className="min-w-0 flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-foreground">مشرف النظام</p>
                    {adminEmail && (
                      <p dir="ltr" className="truncate text-[11px] text-muted-foreground">
                        {adminEmail}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onSignOut}
                  title="تسجيل الخروج"
                  className="inline-flex items-center gap-1 rounded-md bg-destructive/10 px-2.5 py-1.5 text-xs font-bold text-destructive hover:bg-destructive/20 transition-colors shrink-0"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>خروج</span>
                </button>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center gap-1.5">
              <Link
                to="/"
                title="الرئيسية"
                className="grid h-10 w-10 place-items-center rounded-lg border border-border bg-background text-foreground hover:border-secondary"
              >
                <House className="h-4 w-4" />
              </Link>
              <button
                type="button"
                onClick={onSignOut}
                title="تسجيل الخروج"
                className="grid h-10 w-10 place-items-center rounded-lg bg-destructive/10 text-destructive hover:bg-destructive/20"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* 2. منطقة العمل الرئيسية + الشريط العلوي المرن */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-10">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 sm:gap-3 border-b border-border bg-card/95 px-3 sm:px-6 lg:px-8 h-14 backdrop-blur-md">
          {/* زر القائمة الجانبية للجوال + مسار الصفحة */}
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="فتح القائمة الجانبية"
              aria-expanded={mobileDrawerOpen}
              className="lg:hidden relative grid h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 place-items-center rounded-xl border border-border bg-background text-foreground hover:border-secondary active:scale-[0.97] transition-all"
            >
              <Menu className="h-5 w-5" />
              {totalActionableAlerts > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-amber-500 ring-2 ring-background"
                />
              )}
            </button>

            <button
              type="button"
              onClick={() => onSelectTab("overview")}
              className="hidden sm:inline font-semibold text-xs text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap shrink-0"
            >
              لوحة التحكم
            </button>
            <ChevronLeft className="hidden sm:inline h-3.5 w-3.5 shrink-0 text-muted-foreground" />

            <div className="min-w-0">
              <p className="lg:hidden truncate text-[10px] font-semibold text-muted-foreground leading-none mb-0.5">
                {currentGroup.shortTitle}
              </p>
              <h1 className="truncate text-sm sm:text-base font-extrabold text-foreground leading-tight">
                {currentItem.label}
              </h1>
            </div>
          </div>

          {/* إجراءات الشريط العلوي: التنبيهات + معاينة المنصة */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="relative">
              <button
                type="button"
                onClick={() => setAlertsOpen((v) => !v)}
                aria-label="التنبيهات الإدارية"
                className="relative grid h-11 w-11 min-h-[44px] min-w-[44px] lg:h-9 lg:w-9 lg:min-h-0 lg:min-w-0 place-items-center rounded-xl lg:rounded-lg border border-border bg-background text-foreground hover:border-secondary transition-colors"
              >
                <Bell className="h-4 w-4" />
                {totalActionableAlerts > 0 && (
                  <span className="absolute -top-1 -right-1 grid h-4 min-w-4 place-items-center rounded-full bg-amber-500 px-1 text-[10px] font-black text-black tabular-nums">
                    {totalActionableAlerts}
                  </span>
                )}
              </button>

              {alertsOpen && (
                <div className="fixed inset-x-4 top-16 mx-auto max-w-sm max-h-[calc(100dvh-5rem)] overflow-y-auto sm:absolute sm:inset-x-auto sm:top-full sm:left-0 sm:right-auto sm:mt-2 sm:w-80 rounded-xl border border-border bg-card p-3.5 shadow-xl z-50 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-border pb-2">
                    <span className="text-xs font-extrabold text-foreground">
                      مهام بانتظار الإجراء
                    </span>
                    <button
                      type="button"
                      onClick={() => setAlertsOpen(false)}
                      aria-label="إغلاق التنبيهات"
                      className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  {totalActionableAlerts === 0 ? (
                    <p className="py-3 text-center text-xs text-muted-foreground">
                      لا توجد مهام معلقة حالياً.
                    </p>
                  ) : (
                    <div className="space-y-1.5 text-xs">
                      {badges.pendingConsultations > 0 && (
                        <button
                          type="button"
                          onClick={() => handleSelectAndClose("consult")}
                          className="flex min-h-[44px] w-full items-center justify-between rounded-lg border border-border/70 bg-background px-3 py-2 text-right hover:border-secondary"
                        >
                          <span className="font-bold">استشارات بانتظار المراجعة</span>
                          <span className="font-extrabold text-secondary tabular-nums">
                            {badges.pendingConsultations}
                          </span>
                        </button>
                      )}
                      {badges.newRequests > 0 && (
                        <button
                          type="button"
                          onClick={() => handleSelectAndClose("req")}
                          className="flex min-h-[44px] w-full items-center justify-between rounded-lg border border-border/70 bg-background px-3 py-2 text-right hover:border-secondary"
                        >
                          <span className="font-bold">طلبات خدمات جديدة</span>
                          <span className="font-extrabold text-secondary tabular-nums">
                            {badges.newRequests}
                          </span>
                        </button>
                      )}
                      {badges.newFeedback > 0 && (
                        <button
                          type="button"
                          onClick={() => handleSelectAndClose("feedback")}
                          className="flex min-h-[44px] w-full items-center justify-between rounded-lg border border-border/70 bg-background px-3 py-2 text-right hover:border-secondary"
                        >
                          <span className="font-bold">شكاوى وتقييمات جديدة</span>
                          <span className="font-extrabold text-secondary tabular-nums">
                            {badges.newFeedback}
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <Link
              to="/"
              className="inline-flex min-h-[44px] lg:min-h-0 items-center gap-1.5 rounded-xl lg:rounded-lg bg-[#0F2E36] px-3 sm:px-3.5 py-2 text-xs font-extrabold text-[#C9A24A] hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
            >
              <span>معاينة المنصة</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
            </Link>
          </div>
        </header>

        {/* محتوى الصفحة الإدارية النشطة */}
        <main className="mx-auto w-full max-w-7xl flex-1 min-w-0 overflow-x-clip px-3 sm:px-6 lg:px-8 py-3.5 sm:py-5 space-y-4">
          {/* شريط تنقل أفقي سريع لأقسام المجموعة النشطة على الجوال (غير ثابت كي لا يستهلك المساحة) */}
          {currentGroup.items.length > 1 && (
            <div className="lg:hidden -mx-1 px-1">
              <div
                role="tablist"
                aria-label={`أقسام ${currentGroup.title}`}
                className="flex items-center gap-1.5 overflow-x-auto pb-1"
              >
                {currentGroup.items.map((subItem) => {
                  const SubIcon = subItem.icon;
                  const isSubActive = currentItem.id === subItem.id;
                  const subBadge = getBadgeForItem(subItem.badgeKey);
                  return (
                    <button
                      key={subItem.id}
                      type="button"
                      role="tab"
                      aria-selected={isSubActive}
                      onClick={() => onSelectTab(subItem.id)}
                      className={`inline-flex min-h-[44px] sm:min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold whitespace-nowrap transition-colors ${
                        isSubActive
                          ? "border-[#0F2E36] bg-[#0F2E36] text-[#C9A24A]"
                          : "border-border bg-card text-foreground/85 hover:border-secondary/50"
                      }`}
                    >
                      <SubIcon className="h-3.5 w-3.5 shrink-0" />
                      <span>{subItem.shortLabel}</span>
                      {subBadge > 0 && (
                        <span
                          className={`text-[11px] font-extrabold tabular-nums ${
                            isSubActive ? "text-[#C9A24A]" : "text-amber-600 dark:text-amber-400"
                          }`}
                        >
                          {subBadge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {currentItem.id !== "overview" && (
            <p className="text-xs leading-relaxed text-muted-foreground">
              {currentItem.description}
            </p>
          )}
          {children}
        </main>
      </div>

      {/* 3. شريط الإدارة السفلي السريع للجوال */}
      <nav
        aria-label="شريط التنقل الإداري"
        className="lg:hidden fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 backdrop-blur-md print:hidden"
      >
        <div className="mx-auto flex max-w-xl items-center justify-around px-1.5 py-1 pb-[calc(0.25rem+env(safe-area-inset-bottom))]">
          {MOBILE_PRIMARY_STATIONS.map((station) => {
            const StIcon = station.icon;
            const isStationActive = !mobileDrawerOpen && currentGroup.id === station.groupId;
            return (
              <button
                key={station.id}
                type="button"
                onClick={() => handleSelectAndClose(station.targetTab)}
                className={`relative flex min-h-[46px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[10px] transition-colors whitespace-nowrap ${
                  isStationActive
                    ? "text-secondary font-extrabold bg-secondary/10"
                    : "text-muted-foreground font-medium hover:text-foreground"
                }`}
              >
                <div className="relative">
                  <StIcon className="h-5 w-5" />
                  {station.badge > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 grid h-4 min-w-4 place-items-center rounded-full bg-amber-500 px-1 text-[10px] font-black text-black tabular-nums">
                      {station.badge}
                    </span>
                  )}
                </div>
                <span>{station.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            aria-expanded={mobileDrawerOpen}
            className={`relative flex min-h-[46px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[10px] transition-colors whitespace-nowrap ${
              mobileDrawerOpen
                ? "text-secondary font-extrabold bg-secondary/10"
                : "text-muted-foreground font-medium hover:text-foreground"
            }`}
          >
            <LayoutGrid className="h-5 w-5" />
            <span>الأقسام والمزيد</span>
          </button>
        </div>
      </nav>

      {/* 4. القائمة الجانبية المنزلقة للجوال والتابلت (Slide-Out Side Drawer من اليمين) */}
      {mobileDrawerOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex justify-start bg-black/60 backdrop-blur-xs"
          onClick={() => setMobileDrawerOpen(false)}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="فهرس أقسام الإدارة والروابط"
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-[86vw] max-w-[330px] flex-col border-l border-border bg-card shadow-2xl animate-in slide-in-from-right duration-200"
          >
            {/* ترويسة القائمة الجانبية */}
            <div className="flex items-center justify-between gap-2 border-b border-border bg-[#0F2E36] px-4 py-3.5 text-[#F8F6F0] shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full text-[#C9A24A]">
                  <BrandEmblem
                    forceTheme="dark"
                    className="h-5 w-5"
                    imgClassName="h-9 w-9 object-contain"
                  />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold text-white">
                    فهرس أقسام الإدارة والروابط
                  </p>
                  <p className="truncate text-[11px] text-white/75">انتقال مباشر لجميع العمليات</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="إغلاق القائمة"
                className="grid h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 place-items-center rounded-xl border border-white/15 bg-white/10 text-white hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* بحث فوري داخل القائمة الجانبية للجوال */}
            <div className="border-b border-border/70 px-3.5 py-2.5 shrink-0 bg-muted/20">
              <div className="relative">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="search"
                  value={mobileFilter}
                  onChange={(e) => setMobileFilter(e.target.value)}
                  placeholder="ابحث للوصول السريع لأي قسم..."
                  aria-label="بحث في قائمة الجوال الجانبية"
                  className="w-full min-h-[44px] rounded-xl border border-border bg-background py-2 pr-9 pl-9 text-sm outline-none focus:border-[#C9A24A] focus:ring-2 focus:ring-[#C9A24A]/15"
                />
                {mobileFilter && (
                  <button
                    type="button"
                    onClick={() => setMobileFilter("")}
                    aria-label="مسح بحث القائمة"
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            {/* قائمة الأقسام المجمعة */}
            <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
              {filteredMobileNavItems ? (
                <div className="space-y-1.5">
                  <p className="px-1.5 text-xs font-bold text-muted-foreground tabular-nums">
                    نتائج البحث ({filteredMobileNavItems.length})
                  </p>
                  {filteredMobileNavItems.length === 0 ? (
                    <p className="py-6 text-center text-xs text-muted-foreground">
                      لا يوجد قسم مطابق لعبارة البحث.
                    </p>
                  ) : (
                    filteredMobileNavItems.map((item) => {
                      const Icon = item.icon;
                      const isActive = currentItem.id === item.id;
                      const badgeVal = getBadgeForItem(item.badgeKey);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectAndClose(item.id)}
                          className={`flex min-h-[46px] w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-right text-xs font-bold transition-colors ${
                            isActive
                              ? "border-[#0F2E36] bg-[#0F2E36] text-[#C9A24A]"
                              : "border-border bg-background text-foreground hover:border-secondary/50"
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon className="h-4 w-4 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {badgeVal > 0 && (
                            <span
                              className={`text-xs font-black tabular-nums ${
                                isActive ? "text-[#C9A24A]" : "text-amber-600 dark:text-amber-400"
                              }`}
                            >
                              {badgeVal}
                            </span>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              ) : (
                ADMIN_NAV_GROUPS.map((group) => (
                  <div key={group.id} className="space-y-1.5">
                    <p className="px-1.5 text-[11px] font-extrabold text-secondary">
                      {group.title}
                    </p>
                    <div className="space-y-1">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const isActive = currentItem.id === item.id;
                        const badgeVal = getBadgeForItem(item.badgeKey);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleSelectAndClose(item.id)}
                            className={`flex min-h-[46px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-right text-xs font-bold transition-colors ${
                              isActive
                                ? "border-[#0F2E36] bg-[#0F2E36] text-[#C9A24A]"
                                : "border-border/80 bg-background text-foreground hover:border-secondary/50"
                            }`}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <Icon className="h-4 w-4 shrink-0" />
                              <span className="truncate">{item.label}</span>
                            </span>
                            {badgeVal > 0 && (
                              <span
                                className={`text-xs font-black tabular-nums ${
                                  isActive ? "text-[#C9A24A]" : "text-amber-600 dark:text-amber-400"
                                }`}
                              >
                                {badgeVal}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* تذييل القائمة الجانبية: روابط سريعة + حساب المشرف */}
            <div className="border-t border-border p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] space-y-2.5 bg-muted/15 shrink-0">
              <div className="grid grid-cols-3 gap-1.5 text-xs font-bold">
                <Link
                  to="/"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-border bg-background text-foreground hover:border-secondary"
                >
                  <House className="h-3.5 w-3.5 text-secondary" />
                  <span>الرئيسية</span>
                </Link>
                <Link
                  to="/my-services"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-border bg-background text-foreground hover:border-secondary"
                >
                  <FolderOpen className="h-3.5 w-3.5 text-secondary" />
                  <span>خدماتي</span>
                </Link>
                <Link
                  to="/account"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-border bg-background text-foreground hover:border-secondary"
                >
                  <UserRound className="h-3.5 w-3.5 text-secondary" />
                  <span>حسابي</span>
                </Link>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background p-2.5">
                <div className="flex items-center gap-2 text-xs min-w-0">
                  <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span className="truncate font-bold">{adminEmail || "حساب المشرف"}</span>
                </div>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-lg bg-destructive px-3 py-1.5 text-xs font-bold text-destructive-foreground shrink-0"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>خروج</span>
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

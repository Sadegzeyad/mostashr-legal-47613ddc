import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  BadgeCheck,
  Bell,
  BookOpen,
  Bot,
  Building2,
  Calculator,
  FileSignature,
  FileText,
  FolderOpen,
  Gavel,
  Home,
  Menu,
  MessageCircle,
  MessageSquareHeart,
  PlayCircle,
  ScrollText,
  Shield,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { BrandEmblem } from "@/components/BrandEmblem";
import { PWAInstallButton } from "@/components/PWAInstallButton";
import { DEFAULT_PLATFORM_IDENTITY, usePlatformIdentity } from "@/lib/brand-logo";
import { Button } from "@/components/ui/button";
import { useUserProfileInfo } from "@/hooks/useUserProfileInfo";

export const SEEN_KEY = "almostashar:notif_seen";
export const WHATSAPP = "967770313875";

export function downloadText(name: string, text: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  a.download = `${name}.txt`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function useUnread() {
  const [seen, setSeen] = useState<string | null>(null);
  useEffect(() => {
    const syncSeen = () => {
      try {
        setSeen(localStorage.getItem(SEEN_KEY) || "1970-01-01");
      } catch {
        setSeen("1970-01-01");
      }
    };
    syncSeen();
    window.addEventListener("almostashar:notifications_read", syncSeen);
    window.addEventListener("storage", syncSeen);
    return () => {
      window.removeEventListener("almostashar:notifications_read", syncSeen);
      window.removeEventListener("storage", syncSeen);
    };
  }, []);
  const { data = 0 } = useQuery({
    queryKey: ["unread", seen],
    enabled: seen !== null,
    queryFn: async () => {
      const latestSeen = localStorage.getItem(SEEN_KEY) || seen || "1970-01-01";
      return (
        (
          await supabase
            .from("notifications")
            .select("id", { count: "exact", head: true })
            .gt("sent_at", latestSeen)
        ).count ?? 0
      );
    },
    staleTime: 60_000,
  });
  return data;
}

export function BellLink({
  className,
  onNavigate,
}: {
  className?: string;
  onNavigate?: () => void;
} = {}) {
  const n = useUnread();
  return (
    <Link
      to="/notifications"
      aria-label="الإشعارات"
      title="الإشعارات"
      onClick={onNavigate}
      className={
        className ??
        "relative grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[var(--gold-border)] bg-[var(--gold-wash)] text-[var(--gold-primary)] hover:border-[var(--gold-primary)] transition-colors"
      }
    >
      <Bell className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
      {n > 0 && (
        <span className="absolute -right-0.5 -top-0.5 grid h-3.5 min-w-3.5 place-items-center rounded-full bg-destructive px-0.5 text-[9px] font-bold text-destructive-foreground tabular-nums">
          {n > 9 ? "9+" : n}
        </span>
      )}
    </Link>
  );
}

type DrawerLink = {
  to: string;
  label: string;
  icon: typeof Home;
};

const NAV_GROUPS: { id: string; title: string; items: DrawerLink[] }[] = [
  {
    id: "primary",
    title: "الخدمات الأساسية",
    items: [
      { to: "/", label: "الرئيسية", icon: Home },
      { to: "/virtual-court", label: "المحكمة الافتراضية", icon: Gavel },
      { to: "/advisor", label: "المستشار الذكي", icon: Bot },
      { to: "/lawsuits", label: "صياغة الدعاوى والطعون", icon: FileText },
    ],
  },
  {
    id: "judicial",
    title: "المحاكم والخدمات القضائية",
    items: [
      { to: "/courts", label: "دليل المحاكم والنيابات", icon: Building2 },
      { to: "/supreme-court", label: "المحكمة العليا", icon: Gavel },
      { to: "/know-rights", label: "اعرف حقك القانوني", icon: ShieldCheck },
      { to: "/lawyers", label: "المحامون المعتمدون", icon: BadgeCheck },
      { to: "/media", label: "المركز الإعلامي", icon: PlayCircle },
    ],
  },
  {
    id: "library",
    title: "المكتبة والحاسبات",
    items: [
      { to: "/calculators", label: "حاسبات قانونية", icon: Calculator },
      { to: "/library", label: "المكتبة القانونية", icon: BookOpen },
      { to: "/contracts", label: "نماذج العقود", icon: FileSignature },
      { to: "/research", label: "البحوث والدراسات", icon: ScrollText },
    ],
  },
  {
    id: "account",
    title: "المتابعة والحساب",
    items: [
      { to: "/my-services", label: "طلباتي", icon: FolderOpen },
      { to: "/notifications", label: "الإشعارات", icon: Bell },
      { to: "/account", label: "حسابي", icon: UserRound },
      { to: "/feedback", label: "الاقتراحات", icon: MessageSquareHeart },
      { to: "/contact", label: "تواصل معنا", icon: MessageCircle },
    ],
  },
];

const adminLink: DrawerLink = { to: "/admin", label: "لوحة الإدارة", icon: Shield };

export function SideDrawer() {
  const [open, setOpen] = useState(false);
  const { user, ready } = useAuth();
  const { fullName, phone } = useUserProfileInfo();
  const { data: identity } = usePlatformIdentity();

  const { data: isAdmin = false } = useQuery({
    queryKey: ["is-admin", user?.id],
    enabled: Boolean(user?.id),
    staleTime: 60_000,
    queryFn: async () => {
      if (!user?.id) return false;
      try {
        const { data, error } = await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", user.id)
          .eq("role", "admin")
          .maybeSingle();
        if (error) return false;
        return data?.role === "admin";
      } catch {
        return false;
      }
    },
  });

  const visibleGroups =
    user && isAdmin
      ? NAV_GROUPS.map((g) => (g.id === "account" ? { ...g, items: [...g.items, adminLink] } : g))
      : NAV_GROUPS;

  // إغلاق القائمة عند الضغط على زر Escape
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  // منع تمرير محتوى الصفحة الخلفية أثناء فتح القائمة
  useEffect(() => {
    if (open) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
    return undefined;
  }, [open]);

  return (
    <>
      <button
        type="button"
        aria-label="فتح القائمة الرئيسية"
        title="القائمة"
        onClick={() => setOpen(true)}
        className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[var(--gold-border)] hover:border-[var(--gold-primary)] text-foreground hover:bg-[var(--gold-wash)] transition-colors cursor-pointer"
      >
        <Menu className="h-4 w-4 sm:h-4.5 sm:w-4.5 text-foreground" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="القائمة الجانبية"
          className="fixed inset-0 z-50 overflow-hidden"
        >
          {/* طبقة التعتيم الخلفية المستقلة */}
          <div
            aria-hidden="true"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs transition-opacity"
          />

          {/* لوحة القائمة الجانبية بحجم أصغر قليلاً وأنيق */}
          <nav
            aria-label="روابط التنقل الرئيسية"
            className="fixed inset-y-0 right-0 z-50 flex w-64 sm:w-68 max-w-[80vw] flex-col border-l border-[var(--gold-border)] shadow-2xl overflow-y-auto"
            style={{ backgroundColor: "var(--bg-sidebar)", color: "var(--text-main)" }}
          >
            {/* ترويسة القائمة الجانبية باسم المنصة بخط أصغر من الهيدر الرئيسي وفي سطر واحد */}
            <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-[var(--gold-border)] px-3.5">
              <div className="flex flex-1 items-center gap-2 min-w-0 overflow-hidden">
                <span className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-full text-[var(--gold-primary)]">
                  <BrandEmblem
                    className="h-4 w-4 stroke-[2.2]"
                    imgClassName="h-full w-full object-contain rounded-full"
                  />
                </span>
                <span
                  className="block flex-1 font-extrabold text-[var(--gold-primary)] whitespace-nowrap overflow-hidden text-ellipsis text-[clamp(0.65rem,2.35vw,0.82rem)]"
                  style={{
                    fontSize: "clamp(0.65rem, 2.35vw, 0.82rem)",
                    whiteSpace: "nowrap",
                  }}
                  title={identity?.name || DEFAULT_PLATFORM_IDENTITY.name}
                >
                  {identity?.name || DEFAULT_PLATFORM_IDENTITY.name}
                </span>
              </div>
              <button
                type="button"
                aria-label="إغلاق القائمة"
                title="إغلاق"
                onClick={() => setOpen(false)}
                className="grid h-10 w-10 min-h-[40px] min-w-[40px] shrink-0 place-items-center rounded-xl border border-[var(--gold-border)] hover:border-[var(--gold-primary)] text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <div className="px-3 pt-1">
              <PWAInstallButton />
            </div>

            {ready && (
              <div className="mx-3 mt-3 space-y-2 rounded-2xl border border-gold-primary/30 bg-gold-primary/5 p-3">
                {user ? (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 break-words text-sm font-bold text-foreground">
                        أهلاً، {fullName || "ضيفنا الكريم"}
                      </p>
                      <span className="shrink-0 rounded-full bg-gold-primary/10 px-2 py-1 text-[10px] font-bold text-gold-primary">
                        {isAdmin ? "مشرف" : "مستخدم"}
                      </span>
                    </div>
                    <p dir="ltr" className="break-all text-right text-xs text-muted-foreground">
                      {phone || user.phone || user.email}
                    </p>
                    <Button asChild variant="outline" className="w-full text-xs">
                      <Link to="/account" onClick={() => setOpen(false)}>
                        <UserRound /> الملف الشخصي
                      </Link>
                    </Button>
                  </>
                ) : (
                  <>
                    <p className="text-xs font-bold leading-relaxed text-foreground">
                      سجل دخولك للاستفادة الكاملة من الخدمات وحفظ سجل المعاملات
                    </p>
                    <Button asChild variant="secondary" className="w-full text-xs">
                      <Link to="/auth" onClick={() => setOpen(false)}>
                        <UserRound /> تسجيل الدخول
                      </Link>
                    </Button>
                  </>
                )}
              </div>
            )}

            {/* قائمة الروابط المصنفة */}
            <div className="flex-1 space-y-4 p-3">
              {visibleGroups.map((group) => (
                <div key={group.id} className="space-y-1">
                  <p className="px-3 text-[11px] font-extrabold text-[var(--gold-primary)]/90">
                    {group.title}
                  </p>
                  <div className="space-y-0.5">
                    {group.items.map(({ to, label, icon: Icon }) => (
                      <Link
                        key={to}
                        to={to}
                        onClick={() => setOpen(false)}
                        className="flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-semibold text-foreground hover:bg-[var(--gold-wash)] hover:text-[var(--gold-primary)] transition-colors"
                        activeProps={{
                          className:
                            "bg-[var(--gold-wash)] font-bold text-[var(--gold-primary)] border border-[var(--gold-border)]",
                        }}
                        activeOptions={{ exact: to === "/" }}
                      >
                        <Icon className="h-5 w-5 text-[var(--gold-primary)] shrink-0" />
                        <span>{label}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* ذيل القائمة بمعلومات الدعم */}
            <div className="border-t border-[var(--gold-border)] p-3 text-xs text-muted-foreground">
              <p className="font-bold text-[var(--text-main)]">
                {identity?.name || DEFAULT_PLATFORM_IDENTITY.name}
              </p>
              <p className="mt-0.5 text-[11px]">
                {identity?.subtitle || "خدمات واستشارات قانونية معتمدة — صنعاء"}
              </p>
            </div>
          </nav>
        </div>
      )}
    </>
  );
}

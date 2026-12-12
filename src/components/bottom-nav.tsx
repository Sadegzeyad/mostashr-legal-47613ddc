import { Link } from "@tanstack/react-router";
import { Bot, House, Scale, UserRound } from "lucide-react";
import { useConsultationModal } from "@/hooks/useConsultationModal";
import { useAuth } from "@/hooks/useAuth";

const itemCls =
  "flex flex-1 flex-col items-center gap-1 py-2 text-[11px] text-[var(--text-main)] opacity-60 hover:opacity-100 transition-all";
const activeProps = { className: "!text-[var(--gold-primary)] !opacity-100 font-bold" };

export function BottomNav() {
  const { openModal } = useConsultationModal();
  const { user } = useAuth();

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 print:hidden rounded-t-3xl border-t border-[var(--gold-border)] shadow-[0_-4px_20px_rgba(0,0,0,0.06)] transition-colors duration-300"
      style={{ backgroundColor: "var(--bg-header)" }}
    >
      <div className="mx-auto flex max-w-xl items-end px-2 pb-[env(safe-area-inset-bottom)]">
        {/* الرئيسية */}
        <Link to="/" activeOptions={{ exact: true }} activeProps={activeProps} className={itemCls}>
          <House className="h-6 w-6" />
          <span>الرئيسية</span>
        </Link>

        {/* الزر الأوسط الذهبي البارز: استشارة مجانية */}
        <button
          type="button"
          onClick={() => openModal()}
          title="طلب استشارة قانونية مجانية"
          aria-label="طلب استشارة قانونية مجانية"
          className="relative flex flex-1 flex-col items-center text-[11px] text-[var(--text-main)] font-bold group cursor-pointer"
        >
          {/* الدائرة الذهبية المصمتة البارزة للأعلى */}
          <span
            className="relative -mt-7 grid h-16 w-16 place-items-center rounded-full border-4 shadow-2xl active:scale-95 transition-transform"
            style={{
              borderColor: "var(--bg-header)",
              backgroundColor: "#d4af37",
              color: "#050a15",
            }}
          >
            {/* الشارة الحمراء "مجاناً" أعلى الدائرة بخط أبيض عريض */}
            <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-black text-white shadow-md border border-white/20 whitespace-nowrap">
              مجاناً
            </span>

            {/* أيقونة ميزان العدالة باللون الكحلي الغامق */}
            <Scale className="h-8 w-8 stroke-[2.3] text-[#050a15]" />
          </span>
          <span className="mt-0.5 font-bold text-[var(--gold-primary)]">استشارة</span>
        </button>

        {/* المساعد الذكي — ملفت بدائرة خضراء ونقطة متصل نابضة */}
        <Link
          to="/advisor"
          activeProps={activeProps}
          className="flex flex-1 flex-col items-center gap-0.5 py-1.5 text-[11px] font-semibold text-[var(--text-main)] opacity-95 hover:opacity-100 transition-all"
        >
          <span
            data-testid="assistant-green-circle"
            className="relative grid h-7 w-7 place-items-center rounded-full border border-emerald-500/50 bg-emerald-500/15 text-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.22)]"
          >
            <Bot className="h-4.5 w-4.5" />
            <span
              data-testid="assistant-green-pulse"
              aria-hidden="true"
              className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5"
            >
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-80" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500 ring-1 ring-[var(--bg-header)]" />
            </span>
          </span>
          <span className="whitespace-nowrap">المساعد الآلي</span>
        </Link>

        {/* حسابي */}
        <Link to={user ? "/account" : "/auth"} activeProps={activeProps} className={itemCls}>
          <UserRound className="h-6 w-6" />
          <span>{user ? "حسابي" : "دخول"}</span>
        </Link>
      </div>
    </nav>
  );
}

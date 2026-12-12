import { useEffect, useState } from "react";
import { Bell, BookOpen, FileSignature, GraduationCap, Megaphone } from "lucide-react";
import { AdminLaws } from "@/components/admin-laws";
import { AdminContracts } from "@/components/admin-contracts";
import { AdminResearch } from "@/components/admin-research";
import { AdminBanners } from "@/components/admin-banners";
import { AdminNotifications } from "@/components/admin/admin-notifications-and-settings";
import type { LibrarySubTab, PromotionsSubTab } from "@/components/admin/admin-navigation-config";

const LIBRARY_TABS: Array<{ id: LibrarySubTab; label: string; icon: typeof BookOpen }> = [
  { id: "laws", label: "القوانين والتشريعات", icon: BookOpen },
  { id: "contracts", label: "نماذج العقود", icon: FileSignature },
  { id: "research", label: "البحوث والدراسات", icon: GraduationCap },
];

export function AdminLibraryHub({ initialSubTab = "laws" }: { initialSubTab?: LibrarySubTab }) {
  const [subTab, setSubTab] = useState<LibrarySubTab>(initialSubTab);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label="أقسام المكتبة القانونية"
        className="flex w-full items-center gap-1.5 overflow-x-auto rounded-2xl border border-border bg-muted/40 p-1.5 sm:inline-flex sm:w-auto"
      >
        {LIBRARY_TABS.map((item) => {
          const Icon = item.icon;
          const active = subTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(item.id)}
              className={`inline-flex min-h-[44px] sm:min-h-[38px] shrink-0 items-center justify-center gap-2 rounded-xl sm:rounded-lg px-3.5 py-2 text-center text-xs font-bold transition-colors whitespace-nowrap ${
                active
                  ? "bg-card text-foreground shadow-xs ring-1 ring-border"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${active ? "text-secondary" : ""}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {subTab === "laws" ? (
        <AdminLaws />
      ) : subTab === "contracts" ? (
        <AdminContracts />
      ) : (
        <AdminResearch />
      )}
    </div>
  );
}

const PROMOTIONS_TABS: Array<{ id: PromotionsSubTab; label: string; icon: typeof Megaphone }> = [
  { id: "ads", label: "البانرات الإعلانية", icon: Megaphone },
  { id: "notifications", label: "إشعارات المنصة", icon: Bell },
];

export function AdminPromotionsHub({
  initialSubTab = "ads",
}: {
  initialSubTab?: PromotionsSubTab;
}) {
  const [subTab, setSubTab] = useState<PromotionsSubTab>(initialSubTab);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label="أقسام البانرات والإشعارات"
        className="grid w-full grid-cols-2 gap-1.5 rounded-2xl border border-border bg-muted/40 p-1.5 sm:inline-flex sm:w-auto"
      >
        {PROMOTIONS_TABS.map((item) => {
          const Icon = item.icon;
          const active = subTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(item.id)}
              className={`inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-2 rounded-xl sm:rounded-lg px-3.5 py-2 text-center text-xs font-bold transition-colors whitespace-nowrap ${
                active
                  ? "bg-card text-foreground shadow-xs ring-1 ring-border"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${active ? "text-secondary" : ""}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {subTab === "ads" ? <AdminBanners /> : <AdminNotifications />}
    </div>
  );
}

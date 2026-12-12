import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowUp,
  Calculator,
  Edit3,
  Eye,
  EyeOff,
  LayoutGrid,
  RefreshCw,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getIcon } from "@/lib/icons";
import {
  ACTIVE_CATALOG_CARD_IDS,
  ACTIVE_SECTION_IDS,
  STATIC_CARDS,
  STATIC_SECTIONS,
} from "@/lib/static-catalog";
import {
  ADMIN_BTN_PRIMARY_CLS,
  ADMIN_BTN_SECONDARY_CLS,
  ADMIN_INPUT_CLS,
  ADMIN_SELECTED_CARD_CLS,
  ADMIN_SELECT_CLS,
  AdminEmptyState,
  AdminPanel,
  AdminSelectedIndicator,
  AdminSplitWorkspace,
  AdminStatusText,
  AdminStickyFormBar,
  AdminToolbar,
  type AdminFormFeedback,
} from "@/components/admin/admin-ui";
import {
  FIELD_ERROR_RING,
  FieldErrorText,
  InlineFeedbackBanner,
} from "@/components/ui/action-feedback";
import { scrollToFirstError } from "@/lib/form-feedback";

const POPULAR_ICONS = [
  "Scale",
  "Gavel",
  "FileSignature",
  "ShieldCheck",
  "Building2",
  "BookOpen",
  "Calculator",
  "MessageSquare",
  "MessageSquareHeart",
  "BriefcaseBusiness",
  "Users",
  "Coins",
  "Phone",
  "PlayCircle",
  "Sparkles",
  "BadgeCheck",
  "GraduationCap",
  "FileText",
  "FileSearch",
  "Siren",
  "CalendarCheck",
  "CalendarClock",
  "Receipt",
  "Baby",
  "House",
  "Headphones",
  "UserRound",
];

type CardRow = {
  id: string;
  section_id: "legal_services" | "calculators";
  title: string;
  short_title?: string | null;
  description?: string | null;
  icon?: string | null;
  action?: string | null;
  badge?: string | null;
  priority: number;
  visible: boolean;
  hidden?: boolean | null;
};

export function AdminCatalog({
  initialSubTab = "home",
}: {
  initialSubTab?: "home" | "calculators" | "cards" | "sections";
}) {
  const qc = useQueryClient();
  const [subTab, setSubTab] = useState<"home" | "calculators">(
    initialSubTab === "calculators" ? "calculators" : "home",
  );
  const [search, setSearch] = useState("");
  const [visFilter, setVisFilter] = useState<"all" | "visible" | "hidden">("all");
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editingCard, setEditingCard] = useState<CardRow | null>(null);
  const [openNonce, setOpenNonce] = useState(0);
  const [fieldErrs, setFieldErrs] = useState<{ short_title?: string; title?: string }>({});
  const [formFeedback, setFormFeedback] = useState<AdminFormFeedback | null>(null);
  const [toolbarFeedback, setToolbarFeedback] = useState<AdminFormFeedback | null>(null);
  const shortTitleRef = useRef<HTMLInputElement | null>(null);
  const titleRef = useRef<HTMLInputElement | null>(null);
  const hasAutoCleanedRef = useRef(false);

  const openCardEditor = (card: CardRow) => {
    setEditingCard(card);
    setFieldErrs({});
    setFormFeedback(null);
    setOpenNonce((n) => n + 1);
  };

  const cardsQuery = useQuery({
    queryKey: ["admin", "cards"],
    queryFn: async () => {
      const { data, error } = await supabase.from("cards").select("*").order("priority");
      if (error) return [] as Record<string, unknown>[];
      return (data ?? []) as Record<string, unknown>[];
    },
  });

  // دمج التعديلات من قاعدة البيانات فوق البطاقات الفعلية فقط (15 للرئيسية + 6 للحاسبات القانونية)
  const mergedCards: CardRow[] = useMemo(() => {
    const dbMap = new Map<string, Record<string, unknown>>();
    for (const row of cardsQuery.data ?? []) {
      const id = String(row["id"] ?? "");
      if (ACTIVE_CATALOG_CARD_IDS.has(id)) {
        dbMap.set(id, row);
      }
    }

    return STATIC_CARDS.map((sc) => {
      const db = dbMap.get(sc.id);
      return {
        id: sc.id,
        section_id: sc.section_id === "calculators" ? "calculators" : "legal_services",
        title: typeof db?.["title"] === "string" && db["title"].trim() ? db["title"] : sc.title,
        short_title:
          typeof db?.["short_title"] === "string"
            ? db["short_title"]
            : (sc.short_title ?? sc.title),
        description:
          typeof db?.["description"] === "string" ? db["description"] : (sc.description ?? ""),
        icon:
          typeof db?.["icon"] === "string" && db["icon"].trim() ? db["icon"] : (sc.icon ?? "Scale"),
        action: sc.action ?? `/service/${sc.id}`,
        badge: typeof db?.["badge"] === "string" ? db["badge"] : (sc.badge ?? null),
        priority:
          typeof db?.["priority"] === "number" && Number.isFinite(db["priority"])
            ? db["priority"]
            : (sc.priority ?? 1),
        visible: db?.["visible"] !== false && db?.["hidden"] !== true,
        hidden: false,
      };
    });
  }, [cardsQuery.data]);

  const homeCards = useMemo(
    () =>
      mergedCards
        .filter((c) => c.section_id === "legal_services")
        .sort((a, b) => a.priority - b.priority || a.title.localeCompare(b.title)),
    [mergedCards],
  );

  const calcCards = useMemo(
    () =>
      mergedCards
        .filter((c) => c.section_id === "calculators")
        .sort((a, b) => a.priority - b.priority || a.title.localeCompare(b.title)),
    [mergedCards],
  );

  const refreshAll = () => {
    void qc.invalidateQueries({ queryKey: ["admin", "cards"] });
    void qc.invalidateQueries({ queryKey: ["cards"] });
    void qc.invalidateQueries({ queryKey: ["sections"] });
    void qc.invalidateQueries({ queryKey: ["admin-executive-overview"] });
  };

  const buildStaticSectionsPayload = () =>
    STATIC_SECTIONS.map((s) => ({
      id: s.id,
      title: s.title,
      short_title: s.short_title ?? null,
      description: s.description ?? null,
      icon: s.icon ?? "Scale",
      order_num: s.order_num ?? 1,
      visible: true,
    }));

  const formatCatalogWriteError = (
    error: { message?: string; code?: string } | null | undefined,
    stage: "sections" | "cards",
  ): string => {
    const raw = error?.message ?? "";
    const code = error?.code ?? "";
    if (/row-level security|permission denied/i.test(raw) || code === "42501") {
      return stage === "sections"
        ? "لا توجد صلاحية كتابة (RLS) على جدول الأقسام (sections) في قاعدة البيانات؛ يرجى تهيئة القسمين في Supabase أو منح المشرف صلاحية الكتابة."
        : "لا توجد صلاحية كتابة (RLS) على جدول البطاقات (cards) في قاعدة البيانات.";
    }
    if (/cards_section_id_fkey/i.test(raw) || code === "23503") {
      return "القسم المرتبط بالبطاقة غير موجود في جدول الأقسام (sections)؛ يرجى تنفيذ أمر تهيئة الأقسام أو المزامنة أولاً.";
    }
    return raw || "خطأ غير متوقع في قاعدة البيانات.";
  };

  const ensureCatalogSections = async (): Promise<
    { ok: true } | { ok: false; message: string }
  > => {
    const { error } = await supabase
      .from("sections")
      .upsert(buildStaticSectionsPayload() as never, { onConflict: "id" });
    if (error) {
      return { ok: false, message: formatCatalogWriteError(error, "sections") };
    }
    return { ok: true };
  };

  const upsertCardsSafely = async (
    payload: unknown,
  ): Promise<{ error: { message?: string; code?: string } | null; friendlyMessage?: string }> => {
    let { error } = await supabase.from("cards").upsert(payload as never, { onConflict: "id" });
    if (error && (/cards_section_id_fkey/i.test(error.message ?? "") || error.code === "23503")) {
      const ensured = await ensureCatalogSections();
      if (!ensured.ok) {
        return { error: { message: ensured.message }, friendlyMessage: ensured.message };
      }
      const retryRes = await supabase.from("cards").upsert(payload as never, { onConflict: "id" });
      error = retryRes.error;
    }

    if (error) {
      return { error, friendlyMessage: formatCatalogWriteError(error, "cards") };
    }
    return { error: null };
  };

  // تنظيف قاعدة البيانات تلقائياً ويدوياً من أي بطاقات أو أقسام قديمة
  const handleCleanAndSyncDatabase = async (silent = false) => {
    if (isSyncing) return;
    setIsSyncing(true);
    if (!silent) setToolbarFeedback(null);
    try {
      const [dbCardsRes, dbSecsRes] = await Promise.all([
        supabase.from("cards").select("id"),
        supabase.from("sections").select("id"),
      ]);

      const obsoleteCardIds = (dbCardsRes.data ?? [])
        .map((r) => r.id)
        .filter((id) => !ACTIVE_CATALOG_CARD_IDS.has(id));

      const obsoleteSecIds = (dbSecsRes.data ?? [])
        .map((r) => r.id)
        .filter((id) => !ACTIVE_SECTION_IDS.has(id));

      if (obsoleteCardIds.length > 0) {
        await supabase.from("cards").delete().in("id", obsoleteCardIds);
      }

      const secEnsure = await ensureCatalogSections();
      if (!secEnsure.ok) {
        if (!silent) {
          setToolbarFeedback({
            tone: "error",
            message: `تعذّرت مزامنة الأقسام: ${secEnsure.message}`,
            onRetry: () => void handleCleanAndSyncDatabase(false),
          });
        }
        return;
      }

      const nowIso = new Date().toISOString();
      const cardPayload = [
        ...homeCards.map((c, idx) => ({
          id: c.id,
          section_id: c.section_id,
          title: c.title,
          short_title: c.short_title || null,
          description: c.description || null,
          icon: c.icon || "Scale",
          action: c.action || null,
          badge: c.badge || null,
          priority: idx + 1,
          visible: c.visible,
          hidden: !c.visible,
          updated_at: nowIso,
        })),
        ...calcCards.map((c, idx) => ({
          id: c.id,
          section_id: c.section_id,
          title: c.title,
          short_title: c.short_title || null,
          description: c.description || null,
          icon: c.icon || "Scale",
          action: c.action || null,
          badge: c.badge || null,
          priority: idx + 1,
          visible: c.visible,
          hidden: !c.visible,
          updated_at: nowIso,
        })),
      ];
      const { error } = await supabase
        .from("cards")
        .upsert(cardPayload as never, { onConflict: "id" });

      if (obsoleteSecIds.length > 0) {
        await supabase.from("sections").delete().in("id", obsoleteSecIds);
      }

      if (!silent) {
        if (error) {
          setToolbarFeedback({
            tone: "error",
            message: `تعذّرت المزامنة: ${formatCatalogWriteError(error, "cards")}`,
            onRetry: () => void handleCleanAndSyncDatabase(false),
          });
        } else {
          setToolbarFeedback({
            tone: "success",
            message:
              "تم تنظيف قاعدة البيانات ومزامنة بطاقات الصفحة الرئيسية والحاسبات القانونية بنجاح.",
          });
        }
      }
      refreshAll();
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    if (hasAutoCleanedRef.current || !cardsQuery.data) return;
    const hasObsolete = cardsQuery.data.some(
      (r) => !ACTIVE_CATALOG_CARD_IDS.has(String(r["id"] ?? "")),
    );
    if (hasObsolete) {
      hasAutoCleanedRef.current = true;
      void handleCleanAndSyncDatabase(true);
    }
  }, [cardsQuery.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const saveCard = async () => {
    if (!editingCard || isSaving) return;
    const errs: { short_title?: string; title?: string } = {};
    if (!(editingCard.short_title ?? "").trim()) {
      errs.short_title = "الاسم المختصر للبطاقة مطلوب.";
    }
    if (!editingCard.title.trim()) {
      errs.title = "العنوان الكامل للخدمة مطلوب.";
    }
    setFieldErrs(errs);
    if (Object.keys(errs).length > 0) {
      setFormFeedback({
        tone: "error",
        message: "يرجى تصحيح الحقول المظللة قبل الحفظ.",
      });
      scrollToFirstError(["short_title", "title"], {
        short_title: shortTitleRef.current,
        title: titleRef.current,
      });
      return;
    }

    setFormFeedback(null);
    setIsSaving(true);
    const payload = {
      id: editingCard.id,
      section_id: editingCard.section_id,
      title: editingCard.title.trim(),
      short_title: editingCard.short_title?.trim() || editingCard.title.trim(),
      description: editingCard.description?.trim() || null,
      icon: editingCard.icon?.trim() || "Scale",
      action: editingCard.action || null,
      badge: editingCard.badge?.trim() || null,
      priority: Number(editingCard.priority) || 1,
      visible: editingCard.visible,
      hidden: !editingCard.visible,
      updated_at: new Date().toISOString(),
    };

    const { error, friendlyMessage } = await upsertCardsSafely(payload);
    setIsSaving(false);
    if (error) {
      setFormFeedback({
        tone: "error",
        message: `تعذّر حفظ التعديلات: ${friendlyMessage ?? error.message}`,
        onRetry: () => void saveCard(),
      });
      return;
    }

    toast.success("تم تحديث بيانات البطاقة بنجاح");
    setFormFeedback({
      tone: "success",
      message: "تم حفظ تعديلات البطاقة وتحديث العرض في المنصة.",
    });
    refreshAll();
  };

  const toggleCardVisibility = async (card: CardRow) => {
    const nextVis = !card.visible;
    const { error, friendlyMessage } = await upsertCardsSafely({
      id: card.id,
      section_id: card.section_id,
      title: card.title,
      short_title: card.short_title ?? card.title,
      description: card.description ?? null,
      icon: card.icon ?? "Scale",
      action: card.action ?? null,
      badge: card.badge ?? null,
      priority: card.priority,
      visible: nextVis,
      hidden: !nextVis,
      updated_at: new Date().toISOString(),
    });

    if (error) {
      toast.error(friendlyMessage || "تعذّر تحديث حالة الظهور");
    } else {
      toast.success(nextVis ? "تم إظهار البطاقة في الواجهة" : "تم إخفاء البطاقة من الواجهة");
      if (editingCard?.id === card.id) {
        setEditingCard({ ...editingCard, visible: nextVis });
      }
      refreshAll();
    }
  };

  const moveCardPriority = async (card: CardRow, direction: "up" | "down") => {
    const list = card.section_id === "calculators" ? calcCards : homeCards;
    const idx = list.findIndex((c) => c.id === card.id);
    const swapIdx = direction === "up" ? idx - 1 : idx + 1;
    if (idx < 0 || swapIdx < 0 || swapIdx >= list.length) return;

    const reordered = [...list];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(swapIdx, 0, moved!);

    const nowIso = new Date().toISOString();
    const batchPayload = reordered.map((item, position) => ({
      id: item.id,
      section_id: item.section_id,
      title: item.title,
      short_title: item.short_title ?? item.title,
      description: item.description ?? null,
      icon: item.icon ?? "Scale",
      action: item.action ?? null,
      badge: item.badge ?? null,
      priority: position + 1,
      visible: item.visible,
      hidden: !item.visible,
      updated_at: nowIso,
    }));

    const { error, friendlyMessage } = await upsertCardsSafely(batchPayload);

    if (error) {
      toast.error(friendlyMessage || "تعذّر تحديث ترتيب الظهور");
      return;
    }

    toast.success("تم تحديث ترتيب الظهور وإعادة تسلسل الأولويات بنجاح");
    refreshAll();
  };

  const activeList = subTab === "calculators" ? calcCards : homeCards;

  const stats = useMemo(() => {
    const visibleInTab = activeList.filter((c) => c.visible).length;
    const hiddenInTab = activeList.length - visibleInTab;
    const totalVisibleAll = mergedCards.filter((c) => c.visible).length;
    return {
      inTab: activeList.length,
      visibleInTab,
      hiddenInTab,
      totalVisibleAll,
    };
  }, [activeList, mergedCards]);

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeList.filter((c) => {
      if (visFilter === "visible" && !c.visible) return false;
      if (visFilter === "hidden" && c.visible) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        (c.short_title ?? "").toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        (c.description ?? "").toLowerCase().includes(q)
      );
    });
  }, [activeList, visFilter, search]);

  return (
    <div className="space-y-4">
      {/* شريط الأقسام + البحث والمزامنة */}
      <AdminToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="ابحث في البطاقات بالاسم أو المعرّف..."
        actions={
          <div className="flex w-full sm:w-auto flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2">
            <div className="grid w-full grid-cols-1 sm:inline-flex sm:w-auto items-center gap-1 rounded-lg border border-border bg-background p-1">
              <button
                type="button"
                onClick={() => {
                  setSubTab("home");
                  setEditingCard(null);
                }}
                className={`inline-flex min-h-[44px] sm:min-h-0 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-center text-xs font-bold transition-colors whitespace-normal sm:whitespace-nowrap ${
                  subTab === "home"
                    ? "bg-[#0F2E36] text-[#C9A24A]"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5 shrink-0" />
                <span>بطاقات الصفحة الرئيسية ({homeCards.length})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSubTab("calculators");
                  setEditingCard(null);
                }}
                className={`inline-flex min-h-[44px] sm:min-h-0 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-center text-xs font-bold transition-colors whitespace-normal sm:whitespace-nowrap ${
                  subTab === "calculators"
                    ? "bg-[#0F2E36] text-[#C9A24A]"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Calculator className="h-3.5 w-3.5 shrink-0" />
                <span>بطاقات الحاسبات القانونية ({calcCards.length})</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => void handleCleanAndSyncDatabase(false)}
              disabled={isSyncing}
              className={`w-full sm:w-auto ${ADMIN_BTN_PRIMARY_CLS}`}
            >
              <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${isSyncing ? "animate-spin" : ""}`} />
              <span>تنظيف ومزامنة قاعدة البيانات</span>
            </button>
          </div>
        }
        filters={
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2 w-full">
            <div className="grid w-full grid-cols-3 sm:inline-flex sm:w-auto items-center gap-1 rounded-lg border border-border bg-background p-1">
              {(
                [
                  ["all", "الكل"],
                  ["visible", "الظاهرة"],
                  ["hidden", "المخفية"],
                ] as const
              ).map(([k, l]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setVisFilter(k)}
                  className={`min-h-[44px] sm:min-h-0 rounded-md px-2.5 py-1 text-xs font-bold transition-colors ${
                    visFilter === k
                      ? "bg-[#0F2E36] text-[#C9A24A]"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>

            <span className="text-[11px] font-semibold text-muted-foreground tabular-nums">
              {stats.visibleInTab} ظاهرة · {stats.hiddenInTab} مخفية · الإجمالي{" "}
              {stats.totalVisibleAll}/{mergedCards.length}
            </span>
          </div>
        }
      />

      {toolbarFeedback ? (
        <InlineFeedbackBanner
          tone={toolbarFeedback.tone}
          message={toolbarFeedback.message}
          onRetry={toolbarFeedback.onRetry}
          onDismiss={() => setToolbarFeedback(null)}
        />
      ) : null}

      <AdminSplitWorkspace
        hasDetail={Boolean(editingCard)}
        detailTriggerKey={editingCard ? `${editingCard.id}:${openNonce}` : null}
        selectedTitle={editingCard ? editingCard.short_title || editingCard.title : undefined}
        master={
          <AdminPanel
            title={
              subTab === "home"
                ? `بطاقات الصفحة الرئيسية (${filteredCards.length})`
                : `بطاقات الحاسبات القانونية (${filteredCards.length})`
            }
            subtitle="اضغط على تعديل لفتح محرر البطاقة بالأسفل مباشرة."
            noPadding
          >
            {filteredCards.length === 0 ? (
              <div className="p-4">
                <AdminEmptyState
                  icon={<LayoutGrid className="h-5 w-5" />}
                  title="لا توجد بطاقات مطابقة"
                  description="جرّب مسح نص البحث أو تغيير فلتر الظهور."
                />
              </div>
            ) : (
              <div className="divide-y divide-border">
                {filteredCards.map((c, idx) => {
                  const Icon = getIcon(c.icon);
                  const isSelected = editingCard?.id === c.id;
                  return (
                    <article
                      key={c.id}
                      aria-current={isSelected ? "true" : undefined}
                      className={`p-3.5 md:px-4 md:py-3 transition-colors ${
                        isSelected
                          ? ADMIN_SELECTED_CARD_CLS
                          : !c.visible
                            ? "opacity-75 hover:bg-muted/20"
                            : "hover:bg-muted/20"
                      }`}
                    >
                      <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between">
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          <span className="mt-0.5 font-mono text-[11px] font-bold text-[#0F2E36] dark:text-[#C9A24A] tabular-nums shrink-0">
                            #{c.priority}
                          </span>
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-border bg-muted/30 text-[#0F2E36] dark:text-[#C9A24A]">
                            <Icon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="truncate text-xs font-extrabold text-foreground">
                                {c.short_title || c.title}
                              </p>
                              <AdminStatusText
                                tone={c.visible ? "success" : "warning"}
                                label={c.visible ? "ظاهرة" : "مخفية"}
                              />
                            </div>
                            <p className="truncate text-[11px] text-muted-foreground">
                              <span>{c.title}</span>
                              <span aria-hidden="true"> · </span>
                              <span dir="ltr" className="font-mono">
                                {c.action}
                              </span>
                            </p>
                            {isSelected ? <AdminSelectedIndicator className="pt-0.5" /> : null}
                          </div>
                        </div>

                        <div className="grid w-full grid-cols-[40px_40px_1fr_1fr] items-center gap-1.5 sm:flex sm:w-auto sm:flex-wrap shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => void moveCardPriority(c, "up")}
                            aria-label="تحريك للأعلى"
                            title="تحريك للأعلى"
                            className="inline-flex min-h-[44px] min-w-[44px] md:min-h-[34px] md:min-w-[34px] items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:text-foreground disabled:opacity-30"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === filteredCards.length - 1}
                            onClick={() => void moveCardPriority(c, "down")}
                            aria-label="تحريك للأسفل"
                            title="تحريك للأسفل"
                            className="inline-flex min-h-[44px] min-w-[44px] md:min-h-[34px] md:min-w-[34px] items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:text-foreground disabled:opacity-30"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void toggleCardVisibility(c)}
                            title={c.visible ? "إخفاء من الواجهة" : "إظهار في الواجهة"}
                            className={`w-full sm:w-auto ${ADMIN_BTN_SECONDARY_CLS}`}
                          >
                            {c.visible ? (
                              <EyeOff className="h-3.5 w-3.5" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" />
                            )}
                            <span>{c.visible ? "إخفاء" : "إظهار"}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openCardEditor(c)}
                            className={`w-full sm:w-auto ${
                              isSelected ? ADMIN_BTN_PRIMARY_CLS : ADMIN_BTN_SECONDARY_CLS
                            }`}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            <span>{isSelected ? "قيد التعديل" : "تعديل"}</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </AdminPanel>
        }
        detail={
          editingCard ? (
            <AdminPanel
              noPadding
              title={`تعديل بطاقة: ${editingCard.title}`}
              subtitle={
                editingCard.section_id === "calculators"
                  ? "بطاقة حاسبة قانونية"
                  : "بطاقة الصفحة الرئيسية"
              }
              actions={
                <button
                  type="button"
                  onClick={() => setEditingCard(null)}
                  className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label="إغلاق لوحة التعديل"
                >
                  <X className="h-4 w-4" />
                </button>
              }
            >
              <div className="space-y-3.5 p-4">
                <div>
                  <label className="mb-1 block text-xs font-bold text-foreground">
                    الاسم الظاهر في الشبكة (المختصر) *
                  </label>
                  <input
                    ref={shortTitleRef}
                    value={editingCard.short_title ?? ""}
                    onChange={(e) => {
                      setEditingCard({ ...editingCard, short_title: e.target.value });
                      if (fieldErrs.short_title)
                        setFieldErrs((f) => ({ ...f, short_title: undefined }));
                    }}
                    aria-invalid={Boolean(fieldErrs.short_title)}
                    className={`${ADMIN_INPUT_CLS} ${fieldErrs.short_title ? FIELD_ERROR_RING : ""}`}
                  />
                  <FieldErrorText message={fieldErrs.short_title} />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-foreground">
                    العنوان الكامل للخدمة *
                  </label>
                  <input
                    ref={titleRef}
                    value={editingCard.title}
                    onChange={(e) => {
                      setEditingCard({ ...editingCard, title: e.target.value });
                      if (fieldErrs.title) setFieldErrs((f) => ({ ...f, title: undefined }));
                    }}
                    aria-invalid={Boolean(fieldErrs.title)}
                    className={`${ADMIN_INPUT_CLS} ${fieldErrs.title ? FIELD_ERROR_RING : ""}`}
                  />
                  <FieldErrorText message={fieldErrs.title} />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-foreground">
                      ترتيب الظهور
                    </label>
                    <input
                      type="number"
                      dir="ltr"
                      min={1}
                      value={editingCard.priority}
                      onChange={(e) =>
                        setEditingCard({
                          ...editingCard,
                          priority: Number(e.target.value) || 1,
                        })
                      }
                      className={`${ADMIN_INPUT_CLS} tabular-nums`}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-foreground">
                      حالة الظهور
                    </label>
                    <select
                      value={editingCard.visible ? "visible" : "hidden"}
                      onChange={(e) =>
                        setEditingCard({
                          ...editingCard,
                          visible: e.target.value === "visible",
                        })
                      }
                      className={ADMIN_SELECT_CLS}
                    >
                      <option value="visible">ظاهرة في المنصة</option>
                      <option value="hidden">مخفية مؤقتاً</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-foreground">
                    الوصف المختصر للبطاقة
                  </label>
                  <input
                    value={editingCard.description ?? ""}
                    onChange={(e) =>
                      setEditingCard({ ...editingCard, description: e.target.value })
                    }
                    className={ADMIN_INPUT_CLS}
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-bold text-foreground">
                    الأيقونة ({editingCard.icon || "Scale"})
                  </label>
                  <div className="flex flex-wrap gap-1.5 rounded-lg border border-border bg-background p-2.5 max-h-44 overflow-y-auto">
                    {POPULAR_ICONS.map((iconName) => {
                      const Ic = getIcon(iconName);
                      const isSel = (editingCard.icon || "Scale") === iconName;
                      return (
                        <button
                          key={iconName}
                          type="button"
                          onClick={() => setEditingCard({ ...editingCard, icon: iconName })}
                          title={iconName}
                          className={`flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-bold transition-colors ${
                            isSel
                              ? "border-[#C9A24A] bg-[#0F2E36] text-[#C9A24A]"
                              : "border-border bg-card text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          <Ic className="h-3.5 w-3.5" />
                          <span dir="ltr">{iconName}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <AdminStickyFormBar
                feedback={
                  formFeedback ? { ...formFeedback, onDismiss: () => setFormFeedback(null) } : null
                }
                saveLabel="حفظ التعديلات"
                isSaving={isSaving}
                onSave={() => void saveCard()}
                onCancel={() => {
                  setEditingCard(null);
                  setFormFeedback(null);
                }}
              />
            </AdminPanel>
          ) : null
        }
      />
    </div>
  );
}

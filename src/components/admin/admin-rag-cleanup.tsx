import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertCircle,
  CheckCircle2,
  CopyCheck,
  DatabaseZap,
  FileWarning,
  Loader2,
  Pencil,
  Tags,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { KNOWLEDGE_CATEGORIES } from "@/lib/ai-config";
import { reindexLibraryBatchFn, reindexSingleSourceFn } from "@/lib/admin-ai-tools.functions";
import {
  findDuplicateSourceGroups,
  getMissingLawsPriorityList,
  suggestCategoryFromList,
} from "@/lib/knowledge-cleanup";
import type { KnowledgeSourceRecord } from "@/lib/rag-engine";
import { InlineFeedbackBanner } from "@/components/ui/action-feedback";
import {
  ADMIN_BTN_PRIMARY_CLS,
  ADMIN_BTN_SECONDARY_CLS,
  ADMIN_SELECT_CLS,
  AdminInlineConfirm,
  AdminPanel,
} from "@/components/admin/admin-ui";

interface AdminRagCleanupPanelProps {
  sources: KnowledgeSourceRecord[];
  onEditSource: (src: KnowledgeSourceRecord) => void;
}

export function AdminRagCleanupPanel({ sources, onEditSource }: AdminRagCleanupPanelProps) {
  const qc = useQueryClient();
  const callReindexBatch = useServerFn(reindexLibraryBatchFn);
  const callReindexSingle = useServerFn(reindexSingleSourceFn);

  // 1. إعادة فهرسة المكتبة بالمتجهات الدلالية وتقسيم المواد
  const [reindexing, setReindexing] = useState(false);
  const [forceReindex, setForceReindex] = useState(false);
  const [reindexProgress, setReindexProgress] = useState<{
    processed: number;
    total: number;
    indexed: number;
    skipped: number;
    embeddedChunks: number;
  } | null>(null);
  const [reindexFeedback, setReindexFeedback] = useState<{
    tone: "success" | "error" | "info" | "warning";
    message: string;
  } | null>(null);

  // 2. دمج التكرارات بتأكيد يدوي
  const [selectedPrimaryByGroup, setSelectedPrimaryByGroup] = useState<Record<string, string>>({});
  const [confirmMergeGroupId, setConfirmMergeGroupId] = useState<string | null>(null);
  const [mergingGroup, setMergingGroup] = useState(false);
  const [cleanupFeedback, setCleanupFeedback] = useState<{
    tone: "success" | "error" | "info";
    message: string;
  } | null>(null);

  // 3. التصنيف الآلي المقترح
  const [categoryOverrides, setCategoryOverrides] = useState<Record<string, string>>({});
  const [savingCatId, setSavingCatId] = useState<string | null>(null);

  // قراءة إحصاءات استفسارات القوانين الناقصة من app_settings إن وُجدت
  const missingHitsQuery = useQuery({
    queryKey: ["admin-missing-law-hits"],
    queryFn: async (): Promise<Record<string, number>> => {
      try {
        const { data } = await supabase
          .from("app_settings")
          .select("value")
          .eq("key", "missing_law_query_hits")
          .maybeSingle();
        if (data?.value && typeof data.value === "object" && !Array.isArray(data.value)) {
          return data.value as Record<string, number>;
        }
        return {};
      } catch {
        return {};
      }
    },
  });

  const duplicateGroups = useMemo(() => findDuplicateSourceGroups(sources), [sources]);

  const missingLaws = useMemo(
    () => getMissingLawsPriorityList(sources, missingHitsQuery.data ?? {}),
    [sources, missingHitsQuery.data],
  );

  const uncategorizedWithSuggestions = useMemo(
    () =>
      sources
        .filter((s) => !s.category || !s.category.trim())
        .map((src) => ({
          src,
          suggestion: suggestCategoryFromList(src.title || "", src.content || ""),
        })),
    [sources],
  );

  async function handleRunFullReindex() {
    if (reindexing) return;
    setReindexing(true);
    setReindexFeedback(null);

    let offset = 0;
    let total = sources.length;
    let accIndexed = 0;
    let accSkipped = 0;
    let accEmbedded = 0;
    let accFailed = 0;

    try {
      for (;;) {
        const res = await callReindexBatch({
          data: {
            offset,
            batchSize: 8,
            force: forceReindex,
          },
        });
        total = res.totalSources || total;
        accIndexed += res.indexed;
        accSkipped += res.skipped;
        accEmbedded += res.embeddedChunks;
        accFailed += res.failed;
        setReindexProgress({
          processed: res.nextOffset,
          total,
          indexed: accIndexed,
          skipped: accSkipped,
          embeddedChunks: accEmbedded,
        });
        if (res.done) break;
        offset = res.nextOffset;
      }

      await qc.invalidateQueries({ queryKey: ["admin-knowledge-sources"] });
      setReindexFeedback({
        tone: accFailed > 0 ? "warning" : "success",
        message: `اكتملت إعادة الفهرسة: فُهرس ${accIndexed} مصدراً (${accEmbedded} مقطعاً بمتجه دلالي)، وتخطّي ${accSkipped} لعدم تغيّر النص${accFailed > 0 ? `، وتعذّر ${accFailed}` : ""}.`,
      });
    } catch (err) {
      setReindexFeedback({
        tone: "error",
        message: err instanceof Error ? err.message : "تعذّرت إعادة فهرسة المكتبة الآن.",
      });
    } finally {
      setReindexing(false);
    }
  }

  async function handleConfirmMergeDuplicates(groupId: string) {
    const group = duplicateGroups.find((g) => g.groupId === groupId);
    if (!group || mergingGroup) return;

    setMergingGroup(true);
    setCleanupFeedback(null);
    const primaryId = selectedPrimaryByGroup[groupId] || group.recommendedPrimaryId;
    const toDeleteIds = group.sources.filter((s) => s.id !== primaryId).map((s) => s.id);

    try {
      for (const dupId of toDeleteIds) {
        await supabase.from("knowledge_chunks").delete().eq("source_id", dupId);
        const { error } = await supabase.from("knowledge_sources").delete().eq("id", dupId);
        if (error) throw error;
      }

      void callReindexSingle({ data: { sourceId: primaryId } }).catch(() => undefined);
      await qc.invalidateQueries({ queryKey: ["admin-knowledge-sources"] });
      setConfirmMergeGroupId(null);
      setCleanupFeedback({
        tone: "success",
        message: `تم دمج المجموعة وحذف ${toDeleteIds.length} نسخة مكررة مع الإبقاء على النسخة الأساسية المختارة.`,
      });
    } catch (err) {
      setCleanupFeedback({
        tone: "error",
        message: err instanceof Error ? err.message : "تعذّر حذف النسخ المكررة.",
      });
    } finally {
      setMergingGroup(false);
    }
  }

  async function handleApproveCategory(sourceId: string, suggestedCategory: string) {
    if (savingCatId) return;
    const chosen = (categoryOverrides[sourceId] || suggestedCategory).trim();
    if (!chosen) return;
    setSavingCatId(sourceId);
    setCleanupFeedback(null);
    try {
      const { error } = await supabase
        .from("knowledge_sources")
        .update({ category: chosen })
        .eq("id", sourceId);
      if (error) throw error;
      await qc.invalidateQueries({ queryKey: ["admin-knowledge-sources"] });
      setCleanupFeedback({
        tone: "success",
        message: `تم اعتماد التصنيف «${chosen}» وحفظه في قاعدة المعرفة.`,
      });
    } catch (err) {
      setCleanupFeedback({
        tone: "error",
        message: err instanceof Error ? err.message : "تعذّر حفظ التصنيف المقترح.",
      });
    } finally {
      setSavingCatId(null);
    }
  }

  return (
    <div className="space-y-4">
      {/* 1. إعادة الفهرسة الدلالية وتقسيم المواد */}
      <AdminPanel
        title="فهرسة المكتبة وتضمين المتجهات الدلالية (Hybrid RAG)"
        subtitle="يعيد تقسيم القوانين على حدود المواد وتوليد المتجهات الدلالية مع تخطي المصادر التي لم يتغير نصها."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-muted-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={forceReindex}
                onChange={(e) => setForceReindex(e.target.checked)}
                disabled={reindexing}
                className="h-3.5 w-3.5 accent-[#C9A24A]"
              />
              <span>فرض إعادة الفهرسة للكل</span>
            </label>
            <button
              type="button"
              onClick={() => void handleRunFullReindex()}
              disabled={reindexing || sources.length === 0}
              className={ADMIN_BTN_PRIMARY_CLS}
            >
              {reindexing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <DatabaseZap className="h-3.5 w-3.5" />
              )}
              <span>{reindexing ? "جارٍ الفهرسة..." : "إعادة فهرسة المكتبة"}</span>
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          {reindexProgress ? (
            <div className="space-y-1.5 rounded-lg border border-border bg-muted/20 p-3 text-xs">
              <div className="flex items-center justify-between font-bold">
                <span>
                  فهرسة المكتبة: {reindexProgress.processed} من {reindexProgress.total}
                </span>
                <span className="font-mono text-muted-foreground tabular-nums">
                  فُهرس: {reindexProgress.indexed} · تخطّي: {reindexProgress.skipped}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full bg-[#C9A24A] transition-all"
                  style={{
                    width: `${
                      reindexProgress.total > 0
                        ? Math.round((reindexProgress.processed / reindexProgress.total) * 100)
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>
          ) : null}

          {reindexFeedback ? (
            <InlineFeedbackBanner
              tone={reindexFeedback.tone}
              message={reindexFeedback.message}
              onDismiss={() => setReindexFeedback(null)}
            />
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="rounded-lg border border-border bg-background p-3">
              <p className="text-[11px] font-bold text-muted-foreground">تكرارات مرشحة للدمج</p>
              <p className="mt-1 text-lg font-black text-foreground tabular-nums">
                {duplicateGroups.length}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-background p-3">
              <p className="text-[11px] font-bold text-muted-foreground">
                مصادر «عنوان فقط» أو ناقصة
              </p>
              <p className="mt-1 text-lg font-black text-foreground tabular-nums">
                {missingLaws.length}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-background p-3">
              <p className="text-[11px] font-bold text-muted-foreground">مصادر بلا تصنيف</p>
              <p className="mt-1 text-lg font-black text-foreground tabular-nums">
                {uncategorizedWithSuggestions.length}
              </p>
            </div>
          </div>

          {cleanupFeedback ? (
            <InlineFeedbackBanner
              tone={cleanupFeedback.tone}
              message={cleanupFeedback.message}
              onDismiss={() => setCleanupFeedback(null)}
            />
          ) : null}
        </div>
      </AdminPanel>

      {/* 2. كاشف التكرارات مع دمج يدوي مؤكد */}
      {duplicateGroups.length > 0 ? (
        <AdminPanel
          title={`تنظيف التكرارات (${duplicateGroups.length} مجموعة متطابقة أو متشابهة)`}
          subtitle="يقترح النظام الإبقاء على النسخة الأشمل والأحدث، ولا يتم حذف أي سجل إلا بعد تأكيدك الصريح."
        >
          <div className="space-y-3">
            {duplicateGroups.map((group) => {
              const chosenPrimary =
                selectedPrimaryByGroup[group.groupId] || group.recommendedPrimaryId;
              return (
                <div
                  key={group.groupId}
                  className="rounded-xl border border-border bg-background p-3.5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-extrabold text-foreground">
                      <CopyCheck className="h-4 w-4 text-[#C9A24A]" />
                      <span>
                        {group.reason} · تشابه {group.similarityScore}%
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmMergeGroupId((cur) =>
                          cur === group.groupId ? null : group.groupId,
                        )
                      }
                      className={ADMIN_BTN_SECONDARY_CLS}
                    >
                      <span>دمج المجموعة وحذف المكرر</span>
                    </button>
                  </div>

                  <div className="divide-y divide-border/60 rounded-lg border border-border">
                    {group.sources.map((src) => {
                      const isPrimary = chosenPrimary === src.id;
                      return (
                        <label
                          key={src.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs cursor-pointer hover:bg-muted/20"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <input
                              type="radio"
                              name={`primary-${group.groupId}`}
                              checked={isPrimary}
                              onChange={() =>
                                setSelectedPrimaryByGroup((prev) => ({
                                  ...prev,
                                  [group.groupId]: src.id,
                                }))
                              }
                              className="accent-[#C9A24A]"
                            />
                            <span className="font-bold text-foreground truncate">{src.title}</span>
                            {src.id === group.recommendedPrimaryId ? (
                              <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                                (موصى بالإبقاء)
                              </span>
                            ) : null}
                          </div>
                          <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                            {(src.content || "").trim().length.toLocaleString("en-US")} حرف
                          </span>
                        </label>
                      );
                    })}
                  </div>

                  {confirmMergeGroupId === group.groupId ? (
                    <AdminInlineConfirm
                      message={`سيتم الإبقاء على النسخة المحددة وحذف ${group.sources.length - 1} نسخة مكررة مع مقاطعها نهائياً.`}
                      busy={mergingGroup}
                      onCancel={() => setConfirmMergeGroupId(null)}
                      onConfirm={() => void handleConfirmMergeDuplicates(group.groupId)}
                    />
                  ) : null}
                </div>
              );
            })}
          </div>
        </AdminPanel>
      ) : null}

      {/* 3. قوانين تحتاج نصاً (مرتبة حسب تكرار الأسئلة ثم القوانين الأساسية) */}
      {missingLaws.length > 0 ? (
        <AdminPanel
          title={`قوانين تحتاج نصاً (${missingLaws.length})`}
          subtitle="المصادر المصنفة «عنوان فقط» مستبعدة تلقائياً من الاسترجاع الدلالي وتظهر مرتبة حسب تكرار الأسئلة عنها ثم أولوية القوانين الأساسية."
        >
          <div className="max-h-80 overflow-y-auto divide-y divide-border/70 rounded-xl border border-border bg-background">
            {missingLaws.slice(0, 40).map((item) => (
              <div
                key={item.source.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="font-bold text-foreground truncate">{item.source.title}</p>
                  <p className="text-[11px] text-muted-foreground tabular-nums">
                    {item.status === "title_only" ? (
                      <span className="inline-flex items-center gap-1 font-bold text-amber-700 dark:text-amber-300">
                        <FileWarning className="h-3 w-3" />
                        <span>عنوان فقط – يحتاج نصاً</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-bold text-muted-foreground">
                        <AlertCircle className="h-3 w-3" />
                        <span>ناقص</span>
                      </span>
                    )}
                    {" · "}
                    {item.contentLength} حرف
                    {item.queryHits > 0 ? ` · طُلب في ${item.queryHits} استفساراً` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onEditSource(item.source)}
                  className={ADMIN_BTN_SECONDARY_CLS}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>إضافة النص</span>
                </button>
              </div>
            ))}
          </div>
        </AdminPanel>
      ) : null}

      {/* 4. اقتراح تصنيف آلي للمصادر غير المصنفة (يتطلب موافقة المشرف) */}
      {uncategorizedWithSuggestions.length > 0 ? (
        <AdminPanel
          title={`تصنيف آلي مقترح للمصادر غير المصنفة (${uncategorizedWithSuggestions.length})`}
          subtitle="يقترح النظام التصنيف الأنسب من القائمة المعتمدة؛ راجع الاقتراح ثم اضغط «اعتماد» لحفظه."
        >
          <div className="divide-y divide-border/70 rounded-xl border border-border bg-background">
            {uncategorizedWithSuggestions.slice(0, 25).map(({ src, suggestion }) => {
              const chosen = categoryOverrides[src.id] || suggestion.category;
              return (
                <div
                  key={src.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="font-bold text-foreground truncate">{src.title}</p>
                    <p className="text-[11px] text-muted-foreground">
                      <Tags className="inline h-3 w-3 ml-1 text-[#C9A24A]" />
                      اقتراح: <strong className="text-foreground">{suggestion.category}</strong>
                      {suggestion.matchedKeywords.length > 0
                        ? ` (${suggestion.matchedKeywords.join("، ")})`
                        : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={chosen}
                      onChange={(e) =>
                        setCategoryOverrides((prev) => ({ ...prev, [src.id]: e.target.value }))
                      }
                      aria-label={`تصنيف ${src.title}`}
                      className={`${ADMIN_SELECT_CLS} w-40 py-1 text-xs`}
                    >
                      {KNOWLEDGE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={savingCatId === src.id}
                      onClick={() => void handleApproveCategory(src.id, suggestion.category)}
                      className={ADMIN_BTN_PRIMARY_CLS}
                    >
                      {savingCatId === src.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      <span>اعتماد</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </AdminPanel>
      ) : null}
    </div>
  );
}

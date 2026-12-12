import { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Edit3, Eye, RefreshCw, EyeOff, FileSignature, Plus, Trash2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { EmptyState } from "@/components/app-ui";
import { filterContracts, missingAuditedContracts } from "@/lib/contracts-data";
import {
  ADMIN_BTN_PRIMARY_CLS,
  ADMIN_BTN_SECONDARY_CLS,
  ADMIN_INPUT_CLS,
  ADMIN_SELECTED_CARD_CLS,
  ADMIN_SELECT_CLS,
  ADMIN_TEXTAREA_CLS,
  AdminEmptyState,
  AdminInlineConfirm,
  AdminPanel,
  AdminSelectedIndicator,
  AdminSplitWorkspace,
  AdminStatusText,
  AdminStickyFormBar,
  AdminToolbar,
  type AdminFormFeedback,
} from "@/components/admin/admin-ui";
import { FIELD_ERROR_RING, FieldErrorText } from "@/components/ui/action-feedback";
import { scrollToFirstError } from "@/lib/form-feedback";

const CONTRACT_CATEGORIES = [
  "بيع وتمليك",
  "إيجار وعقارات",
  "عمل وشركات",
  "وكالات وإقرارات",
  "أحوال شخصية",
  "صلح وتحكيم",
  "عام",
];

type ContractDraft = {
  id?: string;
  title: string;
  category: string;
  description: string;
  visible: boolean;
};

const EMPTY_DRAFT: ContractDraft = {
  title: "",
  category: "بيع وتمليك",
  description: "",
  visible: true,
};

export function AdminContracts() {
  const qc = useQueryClient();
  const [term, setTerm] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [edit, setEdit] = useState<ContractDraft | null>(null);
  const [openNonce, setOpenNonce] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [fieldErrs, setFieldErrs] = useState<{ title?: string; description?: string }>({});
  const [formFeedback, setFormFeedback] = useState<AdminFormFeedback | null>(null);
  const titleRef = useRef<HTMLInputElement | null>(null);
  const descriptionRef = useRef<HTMLTextAreaElement | null>(null);

  const q = useQuery({
    queryKey: ["admin-contracts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("content")
        .select("*")
        .eq("type", "contract_template")
        .order("title");
      if (error) throw error;
      return data ?? [];
    },
  });

  const allContracts = useMemo(() => q.data ?? [], [q.data]);
  const visibleCount = useMemo(
    () => allContracts.filter((c) => c.visible !== false).length,
    [allContracts],
  );
  const rows = filterContracts(allContracts, term, catFilter);

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["admin-contracts"] });
    void qc.invalidateQueries({ queryKey: ["contracts"] });
    void qc.invalidateQueries({ queryKey: ["app-data"] });
    void qc.invalidateQueries({ queryKey: ["admin-executive-overview"] });
  };

  const [syncing, setSyncing] = useState(false);
  async function syncAuditedContracts() {
    if (syncing) return;
    setSyncing(true);
    try {
      const { data, error } = await supabase
        .from("content")
        .select("title")
        .eq("type", "contract_template");
      if (error) throw error;
      const missing = missingAuditedContracts(data ?? []);
      if (!missing.length) {
        toast.info("كل النماذج المعتمدة موجودة مسبقاً");
        return;
      }
      const { error: insertError } = await supabase.from("content").insert(missing);
      if (insertError) throw insertError;
      toast.success(`تم استيراد ${missing.length.toLocaleString("ar-YE")} نموذجاً معتمداً`);
      refresh();
    } catch {
      toast.error("تعذّر استيراد النماذج، حاول مجدداً");
    } finally {
      setSyncing(false);
    }
  }

  async function saveDraftAction() {
    if (!edit || isSaving) return;
    const errs: { title?: string; description?: string } = {};
    if (!edit.title.trim()) errs.title = "عنوان العقد مطلوب.";
    if (!edit.description.trim()) errs.description = "النص الكامل لنموذج العقد مطلوب.";
    setFieldErrs(errs);
    if (Object.keys(errs).length > 0) {
      setFormFeedback({
        tone: "error",
        message: "يرجى تصحيح الحقول المظللة قبل الحفظ.",
      });
      scrollToFirstError(["title", "description"], {
        title: titleRef.current,
        description: descriptionRef.current,
      });
      return;
    }

    setFormFeedback(null);
    setIsSaving(true);
    const payload = {
      title: edit.title.trim(),
      category: edit.category.trim() || "عام",
      description: edit.description,
      visible: edit.visible,
      type: "contract_template",
    };

    if (edit.id) {
      const { error } = await supabase.from("content").update(payload).eq("id", edit.id);
      setIsSaving(false);
      if (error) {
        setFormFeedback({
          tone: "error",
          message: `تعذّر حفظ نموذج العقد: ${error.message}`,
          onRetry: () => void saveDraftAction(),
        });
        return;
      }
      toast.success("تم تحديث نموذج العقد");
      setFormFeedback({
        tone: "success",
        message: "تم تحديث وحفظ نموذج العقد بنجاح.",
      });
    } else {
      const { data: inserted, error } = await supabase
        .from("content")
        .insert(payload)
        .select("id")
        .maybeSingle();
      setIsSaving(false);
      if (error) {
        setFormFeedback({
          tone: "error",
          message: `تعذّر حفظ نموذج العقد: ${error.message}`,
          onRetry: () => void saveDraftAction(),
        });
        return;
      }
      if (inserted?.id) {
        setEdit((prev) => (prev ? { ...prev, id: inserted.id } : prev));
      }
      toast.success("تمت إضافة نموذج العقد الجديد");
      setFormFeedback({
        tone: "success",
        message: "تمت إضافة نموذج العقد وحفظه بنجاح.",
      });
    }
    refresh();
  }

  function handleSaveDraft(e: React.FormEvent) {
    e.preventDefault();
    void saveDraftAction();
  }

  async function toggleVisible(id: string, currentVisible: boolean | null) {
    const { error } = await supabase
      .from("content")
      .update({ visible: !currentVisible })
      .eq("id", id);
    if (error) {
      toast.error("تعذّر تحديث الظهور");
      return;
    }
    toast.success(!currentVisible ? "تم إظهار النموذج" : "تم إخفاء النموذج");
    refresh();
  }

  async function handleDelete(id: string) {
    setConfirmDeleteId(null);
    const { error } = await supabase.from("content").delete().eq("id", id);
    if (error) {
      toast.error("تعذّر الحذف");
      return;
    }
    toast.success("تم حذف النموذج");
    if (edit?.id === id) setEdit(null);
    refresh();
  }

  const openContractEditor = (draft: ContractDraft) => {
    setFieldErrs({});
    setFormFeedback(null);
    setEdit(draft);
    setOpenNonce((n) => n + 1);
  };

  return (
    <section className="space-y-4">
      <AdminToolbar
        searchValue={term}
        onSearchChange={setTerm}
        searchPlaceholder="ابحث في نماذج العقود بالعنوان أو التصنيف أو النص..."
        actions={
          <>
            <select
              aria-label="تصفية نماذج العقود حسب التصنيف"
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className={`${ADMIN_SELECT_CLS} w-auto`}
            >
              <option value="all">جميع التصنيفات</option>
              {CONTRACT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => void syncAuditedContracts()}
              disabled={syncing}
              className={`${ADMIN_SELECT_CLS} inline-flex w-auto items-center gap-2`}
            >
              <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
              <span>{syncing ? "جارٍ الاستيراد…" : "مزامنة النماذج المعتمدة"}</span>
            </button>
            <button
              type="button"
              onClick={() => openContractEditor({ ...EMPTY_DRAFT })}
              className={ADMIN_BTN_PRIMARY_CLS}
            >
              <Plus className="h-4 w-4" />
              <span>إضافة نموذج عقد جديد</span>
            </button>
          </>
        }
      />

      <AdminSplitWorkspace
        hasDetail={Boolean(edit)}
        detailTriggerKey={edit ? `${edit.id ?? "new"}:${openNonce}` : null}
        selectedTitle={
          edit ? (edit.id ? edit.title || "تعديل نموذج العقد" : "إضافة نموذج عقد جديد") : undefined
        }
        master={
          q.isLoading ? (
            <div className="rounded-xl border border-border bg-card py-10 text-center text-xs text-muted-foreground">
              جارٍ التحميل…
            </div>
          ) : q.isError ? (
            <EmptyState title="تعذّر تحميل النماذج" onRetry={() => q.refetch()} />
          ) : !rows.length ? (
            <AdminEmptyState
              icon={<FileSignature className="h-5 w-5" />}
              title="لا توجد نماذج عقود مطابقة حالياً"
            />
          ) : (
            <AdminPanel
              noPadding
              title={
                <span className="inline-flex items-center gap-2">
                  <span>مكتبة نماذج العقود</span>
                  <span className="font-mono text-xs text-[#C9A24A] tabular-nums">
                    ({rows.length.toLocaleString("ar-YE")})
                  </span>
                </span>
              }
              subtitle={`${visibleCount} منشورة · ${allContracts.length - visibleCount} مخفية`}
            >
              <div className="space-y-2 p-3">
                {rows.map((r) => {
                  const isSelected = Boolean(edit?.id && edit.id === r.id);
                  return (
                    <div
                      key={r.id}
                      aria-current={isSelected ? "true" : undefined}
                      className={`rounded-xl border p-3.5 transition-colors ${
                        isSelected
                          ? ADMIN_SELECTED_CARD_CLS
                          : r.visible === false
                            ? "border-border bg-background/40 opacity-75"
                            : "border-border bg-background/60"
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-border bg-muted/40 text-[#0F2E36] dark:text-[#C9A24A]">
                            <FileSignature className="h-4 w-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs sm:text-sm font-extrabold text-foreground">
                              {r.title}
                            </p>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                              <span>{r.category ?? "عام"}</span>
                              <span aria-hidden="true">·</span>
                              <AdminStatusText
                                label={r.visible !== false ? "ظاهر للزوار" : "مخفي"}
                                tone={r.visible !== false ? "success" : "neutral"}
                              />
                            </div>
                            {isSelected ? <AdminSelectedIndicator className="mt-1.5" /> : null}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => void toggleVisible(r.id, r.visible)}
                            title={r.visible !== false ? "إخفاء" : "إظهار"}
                            className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded-md border border-border bg-background p-1.5 text-muted-foreground hover:text-foreground"
                          >
                            {r.visible !== false ? (
                              <Eye className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <EyeOff className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              openContractEditor({
                                id: r.id,
                                title: r.title ?? "",
                                category: r.category ?? "عام",
                                description: r.description ?? "",
                                visible: r.visible !== false,
                              })
                            }
                            className={isSelected ? ADMIN_BTN_PRIMARY_CLS : ADMIN_BTN_SECONDARY_CLS}
                          >
                            <Edit3 className="h-3 w-3" />
                            <span>{isSelected ? "قيد التعديل" : "تعديل"}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDeleteId((cur) => (cur === r.id ? null : r.id))
                            }
                            className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded-md border border-red-600/25 bg-red-600/5 p-1.5 text-red-600 hover:bg-red-600/15 dark:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {confirmDeleteId === r.id && (
                        <div className="mt-2.5">
                          <AdminInlineConfirm
                            message={`هل أنت متأكد من حذف نموذج «${r.title ?? ""}»؟`}
                            onConfirm={() => void handleDelete(r.id)}
                            onCancel={() => setConfirmDeleteId(null)}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </AdminPanel>
          )
        }
        detail={
          edit ? (
            <AdminPanel
              noPadding
              title={
                <span className="inline-flex items-center gap-2">
                  <FileSignature className="h-4 w-4 text-[#C9A24A]" />
                  <span>{edit.id ? "تعديل نموذج العقد" : "إضافة نموذج عقد جديد"}</span>
                </span>
              }
              actions={
                <button
                  type="button"
                  onClick={() => setEdit(null)}
                  className="rounded-lg border border-border bg-background p-1 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              }
            >
              <form onSubmit={handleSaveDraft} noValidate className="text-xs">
                <div className="space-y-3.5 p-4">
                  <div>
                    <label className="mb-1 block font-bold text-foreground">عنوان العقد *</label>
                    <input
                      ref={titleRef}
                      value={edit.title}
                      onChange={(e) => {
                        setEdit({ ...edit, title: e.target.value });
                        if (fieldErrs.title) setFieldErrs((f) => ({ ...f, title: undefined }));
                      }}
                      placeholder="مثال: عقد بيع عقار قطعي"
                      aria-invalid={Boolean(fieldErrs.title)}
                      className={`${ADMIN_INPUT_CLS} ${fieldErrs.title ? FIELD_ERROR_RING : ""}`}
                    />
                    <FieldErrorText message={fieldErrs.title} />
                  </div>

                  <div>
                    <label className="mb-1 block font-bold text-foreground">التصنيف</label>
                    <select
                      value={edit.category}
                      onChange={(e) => setEdit({ ...edit, category: e.target.value })}
                      className={ADMIN_SELECT_CLS}
                    >
                      {CONTRACT_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block font-bold text-foreground">
                      النص الكامل لنموذج العقد (المعد للطباعة والنسخ) *
                    </label>
                    <textarea
                      ref={descriptionRef}
                      rows={11}
                      value={edit.description}
                      onChange={(e) => {
                        setEdit({ ...edit, description: e.target.value });
                        if (fieldErrs.description)
                          setFieldErrs((f) => ({ ...f, description: undefined }));
                      }}
                      placeholder="اكتب بنود وصيغة العقد هنا..."
                      aria-invalid={Boolean(fieldErrs.description)}
                      className={`${ADMIN_TEXTAREA_CLS} leading-relaxed ${fieldErrs.description ? FIELD_ERROR_RING : ""}`}
                    />
                    <FieldErrorText message={fieldErrs.description} />
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 font-bold">
                    <input
                      type="checkbox"
                      checked={edit.visible}
                      onChange={(e) => setEdit({ ...edit, visible: e.target.checked })}
                      className="h-4 w-4 accent-[#0F2E36]"
                    />
                    <span>متاح وظاهر للزوار في مكتبة العقود</span>
                  </label>
                </div>

                <AdminStickyFormBar
                  saveType="submit"
                  feedback={
                    formFeedback
                      ? { ...formFeedback, onDismiss: () => setFormFeedback(null) }
                      : null
                  }
                  saveLabel="حفظ النموذج"
                  isSaving={isSaving}
                  onCancel={() => {
                    setEdit(null);
                    setFormFeedback(null);
                  }}
                />
              </form>
            </AdminPanel>
          ) : null
        }
      />
    </section>
  );
}

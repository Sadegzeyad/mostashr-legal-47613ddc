import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowLeft,
  Check,
  Edit3,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { compressBannerImageClient } from "@/lib/image-upload";
import {
  resolveBannerImage,
  fetchBannerRatio,
  saveBannerRatio,
  BANNER_RATIO_CONFIG,
  type BannerRatio,
} from "@/lib/banner-image";
import {
  ADMIN_BTN_PRIMARY_CLS,
  ADMIN_INPUT_CLS,
  ADMIN_SELECTED_CARD_CLS,
  AdminEmptyState,
  AdminInlineConfirm,
  AdminPanel,
  AdminSelectedIndicator,
  AdminSplitWorkspace,
  AdminStatusText,
  AdminStickyFormBar,
  type AdminFormFeedback,
} from "@/components/admin/admin-ui";
import {
  FIELD_ERROR_RING,
  FieldErrorText,
  InlineFeedbackBanner,
} from "@/components/ui/action-feedback";
import { scrollToFirstError } from "@/lib/form-feedback";

type Row = {
  id: string;
  title: string;
  subtitle: string | null;
  image_url: string | null;
  button_label: string | null;
  button_link: string | null;
  visible: boolean | null;
  order_num: number | null;
  image_display?: string | null;
};

const empty: Partial<Row> = {
  title: "",
  subtitle: "",
  image_url: "",
  button_label: "المزيد",
  button_link: "",
  visible: true,
  order_num: 0,
};

export function AdminBanners() {
  const qc = useQueryClient();
  const [edit, setEdit] = useState<Partial<Row> | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [openNonce, setOpenNonce] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [fieldErrs, setFieldErrs] = useState<{ title?: string }>({});
  const [formFeedback, setFormFeedback] = useState<AdminFormFeedback | null>(null);
  const [ratioFeedback, setRatioFeedback] = useState<AdminFormFeedback | null>(null);
  const titleRef = useRef<HTMLInputElement | null>(null);

  const { data = [] } = useQuery({
    queryKey: ["admin-banners"],
    queryFn: async () => {
      const rows = ((await supabase.from("banners").select("*").order("order_num")).data ??
        []) as Row[];
      return Promise.all(
        rows.map(async (r) => ({ ...r, image_display: await resolveBannerImage(r.image_url) })),
      );
    },
  });

  const { data: ratio = "wide" } = useQuery<BannerRatio>({
    queryKey: ["banner-aspect-ratio"],
    queryFn: fetchBannerRatio,
  });
  const [updatingRatio, setUpdatingRatio] = useState(false);

  const handleRatioChange = async (newRatio: BannerRatio) => {
    if (newRatio === ratio || updatingRatio) return;
    setRatioFeedback(null);
    setUpdatingRatio(true);
    const ok = await saveBannerRatio(newRatio);
    setUpdatingRatio(false);
    if (ok) {
      toast.success(`تم تحديث مقاس البانر إلى: ${BANNER_RATIO_CONFIG[newRatio].label}`);
      setRatioFeedback({
        tone: "success",
        message: `تم اعتماد مقاس البانر: ${BANNER_RATIO_CONFIG[newRatio].label}.`,
      });
      void qc.invalidateQueries({ queryKey: ["banner-aspect-ratio"] });
    } else {
      setRatioFeedback({
        tone: "error",
        message: "تعذر حفظ إعداد مقاس البانر.",
        onRetry: () => void handleRatioChange(newRatio),
      });
    }
  };

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["admin-banners"] });
    void qc.invalidateQueries({ queryKey: ["banners"] });
  };

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const openEdit = (r: Partial<Row> | null, fresh: boolean) => {
    setIsNew(fresh);
    setFile(null);
    setConfirmDeleteId(null);
    setFieldErrs({});
    setFormFeedback(null);
    setEdit(r);
    setOpenNonce((n) => n + 1);
  };

  const save = async () => {
    if (!edit || saving) return;
    if (!edit.title?.trim()) {
      setFieldErrs({ title: "عنوان الإعلان مطلوب." });
      setFormFeedback({
        tone: "error",
        message: "يرجى إدخال عنوان الإعلان قبل الحفظ.",
      });
      scrollToFirstError(["title"], { title: titleRef.current });
      return;
    }
    setFieldErrs({});
    setFormFeedback(null);
    setSaving(true);
    let imageUrl = edit.image_url || null;
    if (file) {
      try {
        let uploadFile: File = file;
        try {
          uploadFile = await compressBannerImageClient(file);
        } catch {
          uploadFile = file;
        }
        const safeName = uploadFile.name.replace(/[^\w.-]/g, "_") || "banner";
        const path = `${Date.now()}-${safeName}`;
        const { error } = await supabase.storage
          .from("banners")
          .upload(path, uploadFile, { contentType: uploadFile.type || "image/jpeg", upsert: false });
        if (error) {
          setSaving(false);
          setFormFeedback({
            tone: "error",
            message: "تعذّر رفع صورة البانر. تحقق من الاتصال وحاول مجدداً.",
            onRetry: () => void save(),
          });
          return;
        }
        imageUrl = `storage:${path}`;
        setFile(null);
        setEdit((prev) => (prev ? { ...prev, image_url: imageUrl } : prev));
        if (uploadFile !== file) {
          const saved = Math.max(0, Math.round((1 - uploadFile.size / file.size) * 100));
          toast.info(`تم ضغط البانر إلى WebP بتوفير ${saved}%`);
        }
      } catch (err) {
        setSaving(false);
        setFormFeedback({
          tone: "error",
          message: err instanceof Error ? err.message : "تعذّر رفع صورة البانر.",
          onRetry: () => void save(),
        });
        return;
      }
    }
    const row = {
      title: edit.title.trim(),
      subtitle: edit.subtitle || null,
      image_url: imageUrl,
      button_label: edit.button_label || null,
      button_link: edit.button_link || null,
      visible: edit.visible ?? true,
      order_num: Number(edit.order_num) || 0,
    };

    if (isNew) {
      const { data: inserted, error } = await supabase
        .from("banners")
        .insert(row as never)
        .select("id")
        .maybeSingle();
      setSaving(false);
      if (error) {
        setFormFeedback({
          tone: "error",
          message: `تعذّر الحفظ: ${error.message}`,
          onRetry: () => void save(),
        });
        return;
      }
      setIsNew(false);
      if (inserted?.id) {
        setEdit((prev) => (prev ? { ...prev, id: inserted.id, image_url: imageUrl } : prev));
      }
    } else {
      const { error } = await supabase
        .from("banners")
        .update({ ...row, updated_at: new Date().toISOString() } as never)
        .eq("id", String(edit.id));
      setSaving(false);
      if (error) {
        setFormFeedback({
          tone: "error",
          message: `تعذّر الحفظ: ${error.message}`,
          onRetry: () => void save(),
        });
        return;
      }
    }

    toast.success("تم حفظ الإعلان بنجاح");
    setFormFeedback({
      tone: "success",
      message: "تم حفظ بيانات الإعلان وتحديث العرض في الواجهة بنجاح.",
    });
    refresh();
  };

  const handleConfirmDelete = async (id: string) => {
    setDeleting(true);
    const { error } = await supabase.from("banners").delete().eq("id", id);
    setDeleting(false);
    setConfirmDeleteId(null);
    if (error) {
      toast.error("تعذّر الحذف");
    } else {
      toast.success("تم حذف الإعلان");
      if (edit?.id === id) {
        setEdit(null);
        setFile(null);
      }
      refresh();
    }
  };

  const toggle = async (r: Row) => {
    await supabase
      .from("banners")
      .update({ visible: !r.visible } as never)
      .eq("id", r.id);
    refresh();
  };

  const stats = useMemo(
    () => ({
      total: data.length,
      active: data.filter((b) => b.visible).length,
      paused: data.filter((b) => !b.visible).length,
    }),
    [data],
  );

  return (
    <div className="space-y-4">
      {/* نمط وأبعاد البانر الإعلاني */}
      <AdminPanel
        title="البانرات الإعلانية ومقاس العرض"
        subtitle={`${stats.total} بانرات (${stats.active} مفعّلة · ${stats.paused} موقّفة) · المقاس: ${BANNER_RATIO_CONFIG[ratio].badgeText}`}
        actions={
          <button
            type="button"
            onClick={() => openEdit({ ...empty }, true)}
            className={ADMIN_BTN_PRIMARY_CLS}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>إضافة إعلان</span>
          </button>
        }
      >
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {(Object.keys(BANNER_RATIO_CONFIG) as BannerRatio[]).map((key) => {
              const cfg = BANNER_RATIO_CONFIG[key];
              const isSelected = ratio === key;
              return (
                <button
                  key={key}
                  type="button"
                  disabled={updatingRatio}
                  onClick={() => void handleRatioChange(key)}
                  className={`flex flex-col text-right p-3 rounded-lg border text-xs transition-colors ${
                    isSelected
                      ? "border-[#C9A24A] bg-[#0F2E36]/5 dark:bg-[#C9A24A]/10 font-bold text-foreground ring-1 ring-[#C9A24A]/60"
                      : "border-border bg-background hover:border-[#C9A24A]/50 text-muted-foreground"
                  }`}
                >
                  <div className="flex items-center justify-between w-full mb-1">
                    <span className="font-extrabold text-xs text-foreground">{cfg.label}</span>
                    {isSelected ? <Check className="h-3.5 w-3.5 text-[#C9A24A]" /> : null}
                  </div>
                  <span className="text-[11px] opacity-85 leading-relaxed">{cfg.subLabel}</span>
                </button>
              );
            })}
          </div>

          {ratioFeedback ? (
            <InlineFeedbackBanner
              tone={ratioFeedback.tone}
              message={ratioFeedback.message}
              onRetry={ratioFeedback.onRetry}
              onDismiss={() => setRatioFeedback(null)}
            />
          ) : null}
        </div>
      </AdminPanel>

      <AdminSplitWorkspace
        hasDetail={Boolean(edit)}
        detailTriggerKey={edit ? `${isNew ? "new" : edit.id}:${openNonce}` : null}
        selectedTitle={edit ? (isNew ? "إعلان جديد" : edit.title || "تعديل الإعلان") : undefined}
        master={
          <AdminPanel
            title={`قائمة البانرات الإعلانية (${data.length})`}
            subtitle="اضغط على تعديل لفتح محرر البانر بالأسفل مباشرة."
            noPadding
          >
            {data.length === 0 ? (
              <div className="p-4">
                <AdminEmptyState
                  icon={<ImageIcon className="h-5 w-5" />}
                  title="لا توجد إعلانات بعد"
                  description="أضف أول إعلان لعرضه في الواجهة الرئيسية."
                  action={
                    <button
                      type="button"
                      onClick={() => openEdit({ ...empty }, true)}
                      className={ADMIN_BTN_PRIMARY_CLS}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>إضافة إعلان</span>
                    </button>
                  }
                />
              </div>
            ) : (
              <div className="space-y-2 p-3">
                {data.map((r) => {
                  const isSelected = !isNew && edit?.id === r.id;
                  return (
                    <div
                      key={r.id}
                      aria-current={isSelected ? "true" : undefined}
                      className={`space-y-2.5 rounded-xl border p-3.5 transition-colors ${
                        isSelected ? ADMIN_SELECTED_CARD_CLS : "border-border bg-background/60"
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-3">
                        {r.image_display ? (
                          <img
                            src={r.image_display}
                            alt={r.title}
                            className="h-12 w-16 shrink-0 rounded-lg border border-border object-cover"
                          />
                        ) : (
                          <div className="grid h-12 w-16 shrink-0 place-items-center rounded-lg border border-dashed border-border bg-muted/30 text-muted-foreground">
                            <ImageIcon className="h-4 w-4" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[11px] font-bold text-[#0F2E36] dark:text-[#C9A24A] tabular-nums">
                              #{r.order_num ?? 0}
                            </span>
                            <p className="truncate text-xs font-bold text-foreground">{r.title}</p>
                          </div>
                          <p className="truncate text-[11px] text-muted-foreground" dir="ltr">
                            {r.button_link || "بدون رابط"}
                          </p>
                          {isSelected ? <AdminSelectedIndicator className="mt-1" /> : null}
                        </div>
                        <button
                          type="button"
                          onClick={() => void toggle(r)}
                          className="min-h-[44px] sm:min-h-0 rounded-md px-2 py-1 hover:bg-muted transition-colors"
                        >
                          <AdminStatusText
                            tone={r.visible ? "success" : "warning"}
                            label={r.visible ? "مفعّل" : "موقّف"}
                          />
                        </button>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => void toggle(r)}
                            title={r.visible ? "إيقاف" : "تفعيل"}
                            className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded-lg border border-border bg-background p-1.5 text-muted-foreground hover:text-foreground"
                          >
                            {r.visible ? (
                              <Eye className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <EyeOff className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(r, false)}
                            title="تعديل"
                            className={`inline-flex min-h-[44px] sm:min-h-0 items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold ${
                              isSelected
                                ? "border-[#C9A24A] bg-[#0F2E36] text-[#C9A24A]"
                                : "border-border bg-background text-[#0F2E36] dark:text-[#C9A24A] hover:border-[#C9A24A]"
                            }`}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            <span>{isSelected ? "قيد التعديل" : "تعديل"}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDeleteId((cur) => (cur === r.id ? null : r.id))
                            }
                            title="حذف"
                            className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded-lg border border-border bg-background p-1.5 text-red-600 dark:text-red-400 hover:bg-red-500/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {confirmDeleteId === r.id ? (
                        <AdminInlineConfirm
                          message={`حذف الإعلان «${r.title}» نهائياً؟`}
                          busy={deleting}
                          onCancel={() => setConfirmDeleteId(null)}
                          onConfirm={() => void handleConfirmDelete(r.id)}
                        />
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </AdminPanel>
        }
        detail={
          edit ? (
            <AdminPanel
              noPadding
              title={isNew ? "إعلان جديد" : "تعديل الإعلان"}
              subtitle="معاينة حية حسب مقاس البانر المعتمد في المنصة."
              actions={
                <button
                  type="button"
                  onClick={() => {
                    setEdit(null);
                    setFile(null);
                    setFormFeedback(null);
                  }}
                  className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label="إغلاق المحرر"
                >
                  <X className="h-4 w-4" />
                </button>
              }
            >
              <div className="space-y-3 p-4">
                <label className="block space-y-1 text-xs font-bold text-foreground">
                  <span>العنوان *</span>
                  <input
                    ref={titleRef}
                    className={`${ADMIN_INPUT_CLS} ${fieldErrs.title ? FIELD_ERROR_RING : ""}`}
                    value={edit.title ?? ""}
                    aria-invalid={Boolean(fieldErrs.title)}
                    onChange={(e) => {
                      setEdit({ ...edit, title: e.target.value });
                      if (fieldErrs.title) setFieldErrs({});
                    }}
                  />
                  <FieldErrorText message={fieldErrs.title} />
                </label>

                <label className="block space-y-1 text-xs font-bold text-foreground">
                  <span>النص الفرعي</span>
                  <input
                    className={ADMIN_INPUT_CLS}
                    value={edit.subtitle ?? ""}
                    onChange={(e) => setEdit({ ...edit, subtitle: e.target.value })}
                  />
                </label>

                <label className="block space-y-1 text-xs font-bold text-foreground">
                  <span>صورة الإعلان</span>
                  <input
                    type="file"
                    accept="image/*"
                    className={ADMIN_INPUT_CLS}
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  />
                </label>

                <div className="space-y-1.5">
                  <span className="block text-[11px] font-bold text-muted-foreground">
                    معاينة حية ({BANNER_RATIO_CONFIG[ratio].badgeText}):
                  </span>
                  <div
                    className={`relative overflow-hidden rounded-xl border border-border bg-card ${BANNER_RATIO_CONFIG[ratio].ratioClass} w-full`}
                  >
                    {preview || edit.image_display ? (
                      <img
                        src={preview || edit.image_display || ""}
                        alt="معاينة"
                        className="absolute inset-0 h-full w-full object-cover"
                      />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center bg-muted/40 p-3 text-center">
                        <span className="text-xs font-semibold text-muted-foreground">
                          اختر صورة أو أدخل رابطاً لمعاينتها هنا
                        </span>
                      </div>
                    )}
                    {edit.button_link ? (
                      <div className="absolute bottom-2.5 left-2.5 z-10">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-[#0F2E36] px-3 py-1 text-xs font-bold text-[#C9A24A] border border-[#C9A24A]/40">
                          <span>{edit.button_label || "المزيد"}</span>
                          <ArrowLeft className="h-3 w-3" />
                        </span>
                      </div>
                    ) : null}
                  </div>
                </div>

                <label className="block space-y-1 text-xs font-bold text-foreground">
                  <span>أو رابط صورة خارجي</span>
                  <input
                    className={ADMIN_INPUT_CLS}
                    dir="ltr"
                    placeholder="https://..."
                    value={edit.image_url?.startsWith("storage:") ? "" : (edit.image_url ?? "")}
                    onChange={(e) => {
                      setFile(null);
                      setEdit({
                        ...edit,
                        image_url: e.target.value,
                        image_display: e.target.value || null,
                      });
                    }}
                  />
                </label>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block space-y-1 text-xs font-bold text-foreground">
                    <span>نص الزر</span>
                    <input
                      className={ADMIN_INPUT_CLS}
                      value={edit.button_label ?? ""}
                      onChange={(e) => setEdit({ ...edit, button_label: e.target.value })}
                    />
                  </label>
                  <label className="block space-y-1 text-xs font-bold text-foreground">
                    <span>الترتيب</span>
                    <input
                      className={`${ADMIN_INPUT_CLS} tabular-nums`}
                      dir="ltr"
                      type="number"
                      value={String(edit.order_num ?? 0)}
                      onChange={(e) => setEdit({ ...edit, order_num: Number(e.target.value) })}
                    />
                  </label>
                </div>

                <label className="block space-y-1 text-xs font-bold text-foreground">
                  <span>رابط الزر — مسار داخلي مثل /calculators أو رابط خارجي</span>
                  <input
                    className={ADMIN_INPUT_CLS}
                    dir="ltr"
                    value={edit.button_link ?? ""}
                    onChange={(e) => setEdit({ ...edit, button_link: e.target.value })}
                  />
                </label>
              </div>

              <AdminStickyFormBar
                feedback={
                  formFeedback ? { ...formFeedback, onDismiss: () => setFormFeedback(null) } : null
                }
                saveLabel="حفظ"
                isSaving={saving}
                onSave={() => void save()}
                onCancel={() => {
                  setEdit(null);
                  setFile(null);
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

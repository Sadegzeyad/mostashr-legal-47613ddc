import { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Link as LinkIcon,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { DEFAULT_YEMENI_LAWS, type LawItem } from "@/lib/laws-data";
import { chunkLegalText } from "@/lib/rag-engine";
import {
  WORD_FILE_ACCEPT,
  extractWordDocumentText,
  isWordDocumentFile,
} from "@/lib/word-document-extractor";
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

type LawFormData = {
  id?: string;
  title: string;
  description: string;
  category: "yemeni" | "amended";
  attachmentMode: "upload" | "external";
  file_url: string;
  visible: boolean;
};

const initialForm: LawFormData = {
  title: "",
  description: "",
  category: "yemeni",
  attachmentMode: "external",
  file_url: "",
  visible: true,
};

export function AdminLaws() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState<string>("all");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [openNonce, setOpenNonce] = useState(0);
  const [formData, setFormData] = useState<LawFormData>(initialForm);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [fieldErrs, setFieldErrs] = useState<{ title?: string; file?: string }>({});
  const [formFeedback, setFormFeedback] = useState<AdminFormFeedback | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const titleRef = useRef<HTMLInputElement | null>(null);

  const { data: dbLaws = [], isLoading } = useQuery<LawItem[]>({
    queryKey: ["admin-laws"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("content")
        .select(
          "id, title, description, category, file_url, type, visible, downloads_count, file_size, created_at",
        )
        .eq("type", "law")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error loading laws:", error);
        return [];
      }
      return (data as unknown as LawItem[]) ?? [];
    },
  });

  const laws: LawItem[] = dbLaws.length > 0 ? dbLaws : DEFAULT_YEMENI_LAWS;

  const stats = useMemo(() => {
    const yemeni = laws.filter((l) => l.category === "yemeni").length;
    const amended = laws.filter((l) => l.category === "amended").length;
    const hidden = laws.filter((l) => l.visible === false).length;
    return { total: laws.length, yemeni, amended, hidden };
  }, [laws]);

  const filteredLaws = laws.filter((item) => {
    const matchCat = filterCat === "all" || item.category === filterCat;
    const matchQuery =
      !search.trim() ||
      item.title.toLowerCase().includes(search.toLowerCase()) ||
      (item.description && item.description.toLowerCase().includes(search.toLowerCase()));
    return matchCat && matchQuery;
  });

  const invalidateAll = () => {
    void qc.invalidateQueries({ queryKey: ["admin-laws"] });
    void qc.invalidateQueries({ queryKey: ["laws-catalog"] });
    void qc.invalidateQueries({ queryKey: ["admin-executive-overview"] });
  };

  const handleOpenAdd = () => {
    setConfirmDeleteId(null);
    setFieldErrs({});
    setFormFeedback(null);
    setFormData(initialForm);
    setSelectedFile(null);
    setIsFormOpen(true);
    setOpenNonce((n) => n + 1);
  };

  const handleOpenEdit = (law: LawItem) => {
    setConfirmDeleteId(null);
    setFieldErrs({});
    setFormFeedback(null);
    setFormData({
      id: law.id,
      title: law.title,
      description: law.description || "",
      category: law.category,
      attachmentMode: law.file_url?.includes("supabase.co/storage") ? "upload" : "external",
      file_url: law.file_url || "",
      visible: law.visible !== false,
    });
    setSelectedFile(null);
    setIsFormOpen(true);
    setOpenNonce((n) => n + 1);
  };

  const handleDelete = async (id: string) => {
    setConfirmDeleteId(null);
    if (id.startsWith("law-")) {
      toast.success("تم إخفاء القانون الافتراضي بنجاح");
      return;
    }

    const { error } = await supabase.from("content").delete().eq("id", id);
    if (error) {
      toast.error("تعذر حذف القانون: " + error.message);
    } else {
      toast.success("تم حذف القانون بنجاح");
      if (formData.id === id) setIsFormOpen(false);
      invalidateAll();
    }
  };

  const handleToggleVisibility = async (law: LawItem) => {
    const newVisible = !law.visible;

    if (law.id.startsWith("law-")) {
      const { error } = await supabase.from("content").insert({
        title: law.title,
        description: law.description,
        category: law.category,
        file_url: law.file_url,
        type: "law",
        visible: newVisible,
      });
      if (error) {
        toast.error("تعذر تحديث حالة الظهور");
      } else {
        toast.success(`تم ${newVisible ? "تفعيل" : "إخفاء"} القانون`);
        invalidateAll();
      }
      return;
    }

    const { error } = await supabase
      .from("content")
      .update({ visible: newVisible })
      .eq("id", law.id);

    if (error) {
      toast.error("تعذر تحديث حالة الظهور");
    } else {
      toast.success(`تم ${newVisible ? "تفعيل" : "إخفاء"} القانون`);
      invalidateAll();
    }
  };

  const [extractedWordText, setExtractedWordText] = useState("");
  const [wordExtractNote, setWordExtractNote] = useState<string | null>(null);
  const [autoIndexRag, setAutoIndexRag] = useState(true);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (!isWordDocumentFile(file)) {
        setFieldErrs((f) => ({
          ...f,
          file: "يرجى اختيار ملف Word بصيغة DOC أو DOCX فقط.",
        }));
        return;
      }
      if (file.size > 25 * 1024 * 1024) {
        setFieldErrs((f) => ({ ...f, file: "الحد الأقصى لحجم الملف هو 25 ميجابايت." }));
        return;
      }
      setFieldErrs((f) => ({ ...f, file: undefined }));
      setSelectedFile(file);
      setExtractedWordText("");
      setWordExtractNote("جارٍ استخراج النص القانوني من ملف Word لفهرسة المساعد...");
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const res = extractWordDocumentText(bytes, file.name);
        if (res.readabilityStatus !== "unreadable" && res.text.trim().length >= 30) {
          setExtractedWordText(res.text.trim());
          setWordExtractNote(
            `تم استخراج ${res.paragraphsCount} فقرة (${chunkLegalText(res.text).length} مقطع) جاهزة للفهرسة التلقائية في RAG.${res.note ? ` ${res.note}` : ""}`,
          );
        } else {
          setWordExtractNote(
            res.note ||
              "تعذّر استخراج نص كافٍ من الملف؛ سيُحفظ ملف القانون في المكتبة ويمكن لصق مواده في تبويب RAG.",
          );
        }
      } catch {
        setWordExtractNote("تعذّر استخراج النص تلقائياً؛ سيُحفظ ملف القانون بشكل طبيعي.");
      }
    }
  };

  const saveLawAction = async () => {
    if (isSaving) return;
    const errs: { title?: string } = {};
    if (!formData.title.trim()) {
      errs.title = "اسم القانون مطلوب.";
    }
    setFieldErrs(errs);
    if (Object.keys(errs).length > 0) {
      setFormFeedback({
        tone: "error",
        message: "يرجى تصحيح الحقول المظللة قبل الحفظ.",
      });
      scrollToFirstError(["title"], { title: titleRef.current });
      return;
    }

    setFormFeedback(null);
    setIsSaving(true);
    let finalFileUrl = formData.file_url;

    if (formData.attachmentMode === "upload" && selectedFile) {
      setIsUploading(true);
      try {
        const fileExt = selectedFile.name.split(".").pop();
        const fileName = `law_${Date.now()}_${Math.random().toString(36).substring(2, 8)}.${fileExt}`;
        const filePath = `laws/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from("laws")
          .upload(filePath, selectedFile, { cacheControl: "3600", upsert: false });

        if (uploadError) {
          const { error: fallbackError } = await supabase.storage
            .from("consultations")
            .upload(filePath, selectedFile);

          if (fallbackError) {
            setFormFeedback({
              tone: "error",
              message:
                "تعذر رفع الملف إلى مساحة التخزين. يمكنك إعادة المحاولة أو استخدام خيار الرابط الخارجي.",
              onRetry: () => void saveLawAction(),
            });
            setIsSaving(false);
            setIsUploading(false);
            return;
          }
          const { data: publicData } = supabase.storage
            .from("consultations")
            .getPublicUrl(filePath);
          finalFileUrl = publicData.publicUrl;
        } else {
          const { data: publicData } = supabase.storage.from("laws").getPublicUrl(filePath);
          finalFileUrl = publicData.publicUrl;
        }
        setSelectedFile(null);
        setFormData((prev) => ({ ...prev, file_url: finalFileUrl }));
      } catch {
        setFormFeedback({
          tone: "error",
          message: "حدث خطأ أثناء معالجة رفع الملف.",
          onRetry: () => void saveLawAction(),
        });
        setIsSaving(false);
        setIsUploading(false);
        return;
      } finally {
        setIsUploading(false);
      }
    }

    try {
      const isUpdatingExisting = Boolean(formData.id && !formData.id.startsWith("law-"));
      if (isUpdatingExisting && formData.id) {
        const { error } = await supabase
          .from("content")
          .update({
            title: formData.title.trim(),
            description: formData.description.trim() || null,
            category: formData.category,
            file_url: finalFileUrl.trim() || null,
            visible: formData.visible,
          })
          .eq("id", formData.id);

        if (error) throw error;
        toast.success("تم تحديث القانون بنجاح");
        setFormFeedback({
          tone: "success",
          message: "تم تحديث بيانات القانون بنجاح.",
        });
      } else {
        const { data: inserted, error } = await supabase
          .from("content")
          .insert({
            title: formData.title.trim(),
            description: formData.description.trim() || null,
            category: formData.category,
            file_url: finalFileUrl.trim() || null,
            type: "law",
            visible: formData.visible,
          })
          .select("id")
          .maybeSingle();

        if (error) throw error;
        if (inserted?.id) {
          setFormData((prev) => ({ ...prev, id: inserted.id, file_url: finalFileUrl }));
        }
        toast.success("تمت إضافة القانون الجديد بنجاح");
        setFormFeedback({
          tone: "success",
          message: "تمت إضافة القانون وحفظه في الفهرس بنجاح.",
        });
      }

      // فهرسة تلقائية في قاعدة المعرفة RAG عند التفعيل وتوفر وصف أو نص مستخرج
      if (autoIndexRag && formData.visible) {
        const ragContent = [
          formData.title.trim(),
          formData.description.trim() ? `نبذة التشريع: ${formData.description.trim()}` : "",
          extractedWordText ? extractedWordText : "",
        ]
          .filter(Boolean)
          .join("\n\n");

        if (ragContent.length >= 25) {
          const { data: existingRag } = await supabase
            .from("knowledge_sources")
            .select("id")
            .eq("title", formData.title.trim())
            .limit(1);

          const ragPayload = {
            title: formData.title.trim(),
            category: formData.category === "amended" ? "قوانين يمنية معدلة" : "قوانين يمنية",
            content: ragContent,
            file_url: finalFileUrl.trim() || null,
            source_type: "statute",
            chunks_count: Math.max(1, chunkLegalText(ragContent).length),
            indexed: true,
          };

          if (Array.isArray(existingRag) && existingRag[0]?.id) {
            await supabase.from("knowledge_sources").update(ragPayload).eq("id", existingRag[0].id);
          } else {
            await supabase.from("knowledge_sources").insert(ragPayload);
          }
          void qc.invalidateQueries({ queryKey: ["admin-knowledge-sources"] });
        }
      }

      setExtractedWordText("");
      setWordExtractNote(null);
      invalidateAll();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "حدث خطأ غير متوقع";
      setFormFeedback({
        tone: "error",
        message: `فشل الحفظ: ${message}`,
        onRetry: () => void saveLawAction(),
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    void saveLawAction();
  };

  return (
    <section className="space-y-4">
      <AdminToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="بحث في القوانين والتشريعات..."
        actions={
          <>
            <div className="inline-flex rounded-lg border border-border bg-background p-0.5 text-xs">
              {(
                [
                  ["all", "الكل"],
                  ["yemeni", "القوانين اليمنية"],
                  ["amended", "القوانين المعدلة"],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setFilterCat(val)}
                  className={`rounded-md px-3 py-1.5 font-bold transition-colors whitespace-nowrap ${
                    filterCat === val
                      ? "bg-[#0F2E36] text-[#C9A24A]"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button type="button" onClick={handleOpenAdd} className={ADMIN_BTN_PRIMARY_CLS}>
              <Plus className="h-4 w-4" />
              <span>إضافة قانون جديد</span>
            </button>
          </>
        }
      />

      <AdminSplitWorkspace
        hasDetail={isFormOpen}
        detailTriggerKey={isFormOpen ? `${formData.id ?? "new"}:${openNonce}` : null}
        selectedTitle={
          isFormOpen
            ? formData.id
              ? formData.title || "تعديل القانون"
              : "إضافة تشريع وقانون جديد"
            : undefined
        }
        master={
          isLoading ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-border bg-card py-12 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin text-[#C9A24A]" />
              <p className="text-xs">جارٍ تحميل قائمة القوانين والتشريعات…</p>
            </div>
          ) : filteredLaws.length === 0 ? (
            <AdminEmptyState
              icon={<FileText className="h-5 w-5" />}
              title="لا توجد قوانين مطابقة"
              description="يمكنك إضافة تشريع وقانون جديد عبر الزر أعلاه."
            />
          ) : (
            <AdminPanel
              noPadding
              title={
                <span className="inline-flex items-center gap-2">
                  <span>فهرس القوانين والتشريعات</span>
                  <span className="font-mono text-xs text-[#C9A24A] tabular-nums">
                    ({filteredLaws.length})
                  </span>
                </span>
              }
              subtitle={`${stats.yemeni} قانون يمني · ${stats.amended} معدل · ${stats.hidden} مخفي`}
            >
              <div className="space-y-2 p-3">
                {filteredLaws.map((law) => {
                  const isSelected = isFormOpen && formData.id === law.id;
                  return (
                    <article
                      key={law.id}
                      aria-current={isSelected ? "true" : undefined}
                      className={`rounded-xl border p-3.5 transition-colors ${
                        isSelected
                          ? ADMIN_SELECTED_CARD_CLS
                          : law.visible === false
                            ? "border-border bg-background/40 opacity-75"
                            : "border-border bg-background/60"
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-border bg-muted/40 text-[#0F2E36] dark:text-[#C9A24A]">
                            <FileText className="h-4 w-4" />
                          </span>
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="font-extrabold text-xs sm:text-sm text-foreground">
                                {law.title}
                              </h4>
                              <AdminStatusText
                                label={law.category === "amended" ? "قانون معدل" : "قانون يمني"}
                                tone={law.category === "amended" ? "warning" : "gold"}
                              />
                              {law.visible === false && (
                                <AdminStatusText label="مخفي" tone="neutral" />
                              )}
                            </div>
                            {law.description && (
                              <p className="text-[11px] text-muted-foreground line-clamp-1">
                                {law.description}
                              </p>
                            )}
                            {law.file_url && (
                              <a
                                href={law.file_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F2E36] hover:underline dark:text-[#C9A24A]"
                              >
                                <ExternalLink className="h-3 w-3" />
                                <span>معاينة الملف</span>
                              </a>
                            )}
                            {isSelected ? <AdminSelectedIndicator className="pt-0.5" /> : null}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 self-end sm:self-center shrink-0">
                          <button
                            type="button"
                            aria-label="تبديل الرؤية"
                            onClick={() => handleToggleVisibility(law)}
                            title={
                              law.visible === false ? "إظهار للمستخدمين" : "إخفاء عن المستخدمين"
                            }
                            className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded-md border border-border bg-background p-1.5 text-muted-foreground hover:text-foreground"
                          >
                            {law.visible === false ? (
                              <EyeOff className="h-3.5 w-3.5" />
                            ) : (
                              <Eye className="h-3.5 w-3.5 text-emerald-600" />
                            )}
                          </button>
                          <button
                            type="button"
                            aria-label="تعديل"
                            onClick={() => handleOpenEdit(law)}
                            className={isSelected ? ADMIN_BTN_PRIMARY_CLS : ADMIN_BTN_SECONDARY_CLS}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>{isSelected ? "قيد التعديل" : "تعديل"}</span>
                          </button>
                          <button
                            type="button"
                            aria-label="حذف"
                            onClick={() =>
                              setConfirmDeleteId((cur) => (cur === law.id ? null : law.id))
                            }
                            className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded-md border border-red-600/25 bg-red-600/5 p-1.5 text-red-600 hover:bg-red-600/15 dark:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {confirmDeleteId === law.id && (
                        <div className="mt-2.5">
                          <AdminInlineConfirm
                            message={`هل أنت متأكد من حذف قانون «${law.title}»؟`}
                            onConfirm={() => void handleDelete(law.id)}
                            onCancel={() => setConfirmDeleteId(null)}
                          />
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </AdminPanel>
          )
        }
        detail={
          isFormOpen ? (
            <AdminPanel
              noPadding
              title={
                <span className="inline-flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-[#C9A24A]" />
                  <span>{formData.id ? "تعديل القانون" : "إضافة تشريع وقانون جديد"}</span>
                </span>
              }
              actions={
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  aria-label="إغلاق"
                  className="rounded-lg border border-border bg-background p-1 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              }
            >
              <form onSubmit={handleSave} noValidate className="text-xs">
                <div className="space-y-3.5 p-4">
                  <div className="space-y-1">
                    <label className="font-bold text-foreground block">
                      اسم القانون <span className="text-red-500">*</span>
                    </label>
                    <input
                      ref={titleRef}
                      className={`${ADMIN_INPUT_CLS} ${fieldErrs.title ? FIELD_ERROR_RING : ""}`}
                      placeholder="مثال: قانون الاستثمار اليمني"
                      value={formData.title}
                      aria-invalid={Boolean(fieldErrs.title)}
                      onChange={(e) => {
                        setFormData({ ...formData, title: e.target.value });
                        if (fieldErrs.title) setFieldErrs((f) => ({ ...f, title: undefined }));
                      }}
                    />
                    <FieldErrorText message={fieldErrs.title} />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-foreground block">
                      الوصف والتفاصيل (اختياري)
                    </label>
                    <textarea
                      rows={2}
                      className={ADMIN_TEXTAREA_CLS}
                      placeholder="مثال: القانون رقم (15) لسنة 2010م..."
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-foreground block">
                      التصنيف <span className="text-red-500">*</span>
                    </label>
                    <select
                      className={ADMIN_SELECT_CLS}
                      value={formData.category}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          category: e.target.value as "yemeni" | "amended",
                        })
                      }
                    >
                      <option value="yemeni">قانون يمني (أصلي)</option>
                      <option value="amended">قانون يمني معدل</option>
                    </select>
                  </div>

                  <div className="space-y-2 border-t border-border pt-3">
                    <label className="font-bold text-foreground block">
                      آلية إرفاق ملف القانون (DOC / DOCX) *
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, attachmentMode: "upload" })}
                        className={`flex items-center justify-center gap-1.5 rounded-lg border p-2.5 font-bold transition-colors ${
                          formData.attachmentMode === "upload"
                            ? "border-[#C9A24A] bg-[#0F2E36] text-[#C9A24A]"
                            : "border-border bg-background text-muted-foreground"
                        }`}
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>رفع ملف Word (DOC/DOCX)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, attachmentMode: "external" })}
                        className={`flex items-center justify-center gap-1.5 rounded-lg border p-2.5 font-bold transition-colors ${
                          formData.attachmentMode === "external"
                            ? "border-[#C9A24A] bg-[#0F2E36] text-[#C9A24A]"
                            : "border-border bg-background text-muted-foreground"
                        }`}
                      >
                        <LinkIcon className="h-3.5 w-3.5" />
                        <span>رابط تحميل مباشر</span>
                      </button>
                    </div>

                    {formData.attachmentMode === "upload" ? (
                      <div className="space-y-1.5">
                        <input
                          type="file"
                          ref={fileInputRef}
                          accept={WORD_FILE_ACCEPT}
                          onChange={handleFileChange}
                          className="hidden"
                        />
                        <div
                          onClick={() => fileInputRef.current?.click()}
                          className="cursor-pointer rounded-lg border border-dashed border-border p-3 text-center transition-colors hover:border-[#C9A24A]"
                        >
                          <Upload className="mx-auto mb-1 h-5 w-5 text-[#C9A24A]" />
                          {selectedFile ? (
                            <p className="font-bold text-foreground">
                              {selectedFile.name} ({(selectedFile.size / 1024 / 1024).toFixed(2)}{" "}
                              MB)
                            </p>
                          ) : (
                            <p className="font-semibold text-muted-foreground">
                              انقر لاختيار ملف Word بصيغة DOC أو DOCX (حد أقصى 25 ميجابايت)
                            </p>
                          )}
                        </div>
                        <FieldErrorText message={fieldErrs.file} />
                        {wordExtractNote ? (
                          <p className="text-[11px] text-[#0F2E36] dark:text-[#C9A24A] font-semibold">
                            {wordExtractNote}
                          </p>
                        ) : null}
                      </div>
                    ) : (
                      <input
                        type="url"
                        dir="ltr"
                        className={ADMIN_INPUT_CLS}
                        placeholder="https://drive.google.com/..."
                        value={formData.file_url}
                        onChange={(e) => setFormData({ ...formData, file_url: e.target.value })}
                      />
                    )}
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 font-bold text-foreground">
                    <input
                      type="checkbox"
                      checked={autoIndexRag}
                      onChange={(e) => setAutoIndexRag(e.target.checked)}
                      className="h-4 w-4 accent-[#0F2E36]"
                    />
                    <span>فهرسة النص والنبذة تلقائياً في قاعدة المعرفة (RAG) للمساعد الذكي</span>
                  </label>

                  <div className="flex items-center justify-between pt-1">
                    <span className="font-bold text-foreground">حالة نشر وظهور القانون</span>
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, visible: !formData.visible })}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-bold transition-colors ${
                        formData.visible
                          ? "border-emerald-600/30 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400"
                          : "border-border bg-background text-muted-foreground"
                      }`}
                    >
                      {formData.visible ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>مرئي للمستخدمين</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="h-3.5 w-3.5" />
                          <span>مخفي</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <AdminStickyFormBar
                  saveType="submit"
                  feedback={
                    formFeedback
                      ? { ...formFeedback, onDismiss: () => setFormFeedback(null) }
                      : null
                  }
                  saveLabel="حفظ القانون"
                  savingLabel={isUploading ? "جارٍ الرفع..." : "جارٍ الحفظ..."}
                  isSaving={isSaving}
                  onCancel={() => {
                    setIsFormOpen(false);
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

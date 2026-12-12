import { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { DEFAULT_YEMENI_LAWS } from "@/lib/laws-data";
import { chunkLegalText } from "@/lib/rag-engine";
import { DEFAULT_YEMENI_RESEARCH, type ResearchItem } from "@/lib/research-data";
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

type ResearchFormData = {
  id?: string;
  title: string;
  description: string;
  category: "studies" | "reports" | "articles";
  attachmentMode: "upload" | "external";
  file_url: string;
  visible: boolean;
};

const initialForm: ResearchFormData = {
  title: "",
  description: "",
  category: "studies",
  attachmentMode: "external",
  file_url: "",
  visible: true,
};

export function AdminResearch() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState<string>("all");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [openNonce, setOpenNonce] = useState(0);
  const [formData, setFormData] = useState<ResearchFormData>(initialForm);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [extractedWordText, setExtractedWordText] = useState("");
  const [wordExtractNote, setWordExtractNote] = useState<string | null>(null);
  const [autoIndexRag, setAutoIndexRag] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [fieldErrs, setFieldErrs] = useState<{ title?: string; file?: string }>({});
  const [formFeedback, setFormFeedback] = useState<AdminFormFeedback | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const titleRef = useRef<HTMLInputElement | null>(null);

  const { data: dbResearch = [], isLoading } = useQuery<ResearchItem[]>({
    queryKey: ["admin-research"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("content")
        .select(
          "id, title, description, category, file_url, type, visible, downloads_count, file_size, created_at",
        )
        .eq("type", "research")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error loading research:", error);
        return [];
      }
      return (data as unknown as ResearchItem[]) ?? [];
    },
  });

  const researchList: ResearchItem[] = dbResearch.length > 0 ? dbResearch : DEFAULT_YEMENI_RESEARCH;

  const stats = useMemo(() => {
    const studies = researchList.filter((i) => i.category === "studies").length;
    const reports = researchList.filter((i) => i.category === "reports").length;
    const articles = researchList.filter((i) => i.category === "articles").length;
    return { total: researchList.length, studies, reports, articles };
  }, [researchList]);

  const filteredResearch = researchList.filter((item) => {
    const matchCat = filterCat === "all" || item.category === filterCat;
    const matchQuery =
      !search.trim() ||
      item.title.toLowerCase().includes(search.toLowerCase()) ||
      (item.description && item.description.toLowerCase().includes(search.toLowerCase()));
    return matchCat && matchQuery;
  });

  const invalidateAll = () => {
    void qc.invalidateQueries({ queryKey: ["admin-research"] });
    void qc.invalidateQueries({ queryKey: ["research-catalog"] });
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

  const handleOpenEdit = (item: ResearchItem) => {
    setConfirmDeleteId(null);
    setFieldErrs({});
    setFormFeedback(null);
    setFormData({
      id: item.id,
      title: item.title,
      description: item.description || "",
      category: item.category,
      attachmentMode: item.file_url?.includes("supabase.co/storage") ? "upload" : "external",
      file_url: item.file_url || "",
      visible: item.visible !== false,
    });
    setSelectedFile(null);
    setIsFormOpen(true);
    setOpenNonce((n) => n + 1);
  };

  const handleDelete = async (id: string) => {
    setConfirmDeleteId(null);
    if (id.startsWith("res-")) {
      toast.success("تم إخفاء البحث الافتراضي بنجاح");
      return;
    }

    const { error } = await supabase.from("content").delete().eq("id", id);
    if (error) {
      toast.error("فشل في حذف البحث");
    } else {
      toast.success("تم حذف البحث بنجاح");
      if (formData.id === id) setIsFormOpen(false);
      invalidateAll();
    }
  };

  const handleToggleVisibility = async (id: string, currentVisible: boolean) => {
    if (id.startsWith("res-")) {
      toast.info("البحوث الافتراضية دائمة الظهور");
      return;
    }

    const { error } = await supabase
      .from("content")
      .update({ visible: !currentVisible })
      .eq("id", id);

    if (error) {
      toast.error("فشل تحديث الحالة");
    } else {
      toast.success("تم تحديث حالة الظهور");
      invalidateAll();
    }
  };

  const saveResearchAction = async () => {
    if (isSaving) return;
    if (!formData.title.trim()) {
      setFieldErrs({ title: "عنوان البحث أو الدراسة مطلوب." });
      setFormFeedback({
        tone: "error",
        message: "يرجى إدخال عنوان البحث قبل الحفظ.",
      });
      scrollToFirstError(["title"], { title: titleRef.current });
      return;
    }
    setFieldErrs({});
    setFormFeedback(null);

    setIsSaving(true);
    let finalFileUrl = formData.file_url;

    try {
      if (formData.attachmentMode === "upload" && selectedFile) {
        setIsUploading(true);
        const fileExt = selectedFile.name.split(".").pop();
        const fileName = `${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;
        const filePath = `research-files/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from("content-files")
          .upload(filePath, selectedFile);

        if (uploadError) {
          throw new Error("فشل رفع الملف إلى التخزين: " + uploadError.message);
        }

        const {
          data: { publicUrl },
        } = supabase.storage.from("content-files").getPublicUrl(filePath);

        finalFileUrl = publicUrl;
        setSelectedFile(null);
        setFormData((prev) => ({ ...prev, file_url: finalFileUrl }));
        setIsUploading(false);
      }

      const payload = {
        title: formData.title.trim(),
        description: formData.description.trim() || null,
        category: formData.category,
        file_url: finalFileUrl.trim() || null,
        type: "research",
        visible: formData.visible,
        file_size: selectedFile ? selectedFile.size : 1500000,
      };

      if (formData.id && !formData.id.startsWith("res-")) {
        const { error } = await supabase.from("content").update(payload).eq("id", formData.id);
        if (error) throw error;
        toast.success("تم تحديث البحث بنجاح");
        setFormFeedback({
          tone: "success",
          message: "تم تحديث بيانات البحث وحفظها بنجاح.",
        });
      } else {
        const { data: inserted, error } = await supabase
          .from("content")
          .insert([payload])
          .select("id")
          .maybeSingle();
        if (error) throw error;
        if (inserted?.id) {
          setFormData((prev) => ({ ...prev, id: inserted.id, file_url: finalFileUrl }));
        }
        toast.success("تم إضافة البحث الجديد بنجاح");
        setFormFeedback({
          tone: "success",
          message: "تمت إضافة البحث وحفظه في المكتبة بنجاح.",
        });
      }

      if (autoIndexRag && formData.visible) {
        const ragContent = [
          formData.title.trim(),
          formData.description.trim() ? `ملخص البحث: ${formData.description.trim()}` : "",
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
            category: "أبحاث ودراسات قانونية",
            content: ragContent,
            file_url: finalFileUrl.trim() || null,
            source_type: "legal_text",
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
      const msg = (err as Error).message || "حدث خطأ أثناء الحفظ";
      setFormFeedback({
        tone: "error",
        message: msg,
        onRetry: () => void saveResearchAction(),
      });
    } finally {
      setIsSaving(false);
      setIsUploading(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    void saveResearchAction();
  };

  void DEFAULT_YEMENI_LAWS;

  return (
    <section className="space-y-4">
      <AdminToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="بحث في العنوان أو الوصف..."
        actions={
          <>
            <div className="inline-flex rounded-lg border border-border bg-background p-0.5 text-xs">
              {(
                [
                  ["all", "الكل"],
                  ["studies", "الدراسات"],
                  ["reports", "التقارير"],
                  ["articles", "المقالات"],
                ] as const
              ).map(([k, l]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFilterCat(k)}
                  className={`rounded-md px-3 py-1.5 font-bold transition-colors ${
                    filterCat === k
                      ? "bg-[#0F2E36] text-[#C9A24A]"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>

            <button type="button" onClick={handleOpenAdd} className={ADMIN_BTN_PRIMARY_CLS}>
              <Plus className="h-4 w-4" />
              <span>إضافة بحث جديد</span>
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
              ? formData.title || "تعديل البحث أو الدراسة"
              : "إضافة بحث أو دراسة جديدة"
            : undefined
        }
        master={
          isLoading ? (
            <div className="flex justify-center rounded-xl border border-border bg-card p-12">
              <Loader2 className="h-6 w-6 animate-spin text-[#C9A24A]" />
            </div>
          ) : filteredResearch.length === 0 ? (
            <AdminEmptyState
              icon={<BookOpen className="h-5 w-5" />}
              title="لا توجد بحوث أو دراسات مطابقة"
            />
          ) : (
            <AdminPanel
              noPadding
              title={
                <span className="inline-flex items-center gap-2">
                  <span>مكتبة البحوث والدراسات</span>
                  <span className="font-mono text-xs text-[#C9A24A] tabular-nums">
                    ({filteredResearch.length})
                  </span>
                </span>
              }
              subtitle={`${stats.studies} دراسة · ${stats.reports} تقرير · ${stats.articles} مقالة`}
            >
              <div className="space-y-2 p-3">
                {filteredResearch.map((item) => {
                  const isSelected = isFormOpen && formData.id === item.id;
                  return (
                    <div
                      key={item.id}
                      aria-current={isSelected ? "true" : undefined}
                      className={`rounded-xl border p-3.5 transition-colors ${
                        isSelected ? ADMIN_SELECTED_CARD_CLS : "border-border bg-background/60"
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <AdminStatusText
                              label={
                                item.category === "studies"
                                  ? "دراسة قانونية"
                                  : item.category === "reports"
                                    ? "تقرير دوري"
                                    : "مقالة محكمة"
                              }
                              tone="gold"
                            />
                            {!item.visible && <AdminStatusText label="مخفي" tone="danger" />}
                          </div>
                          <h3 className="text-xs sm:text-sm font-extrabold text-foreground">
                            {item.title}
                          </h3>
                          {item.description && (
                            <p className="text-[11px] text-muted-foreground line-clamp-2">
                              {item.description}
                            </p>
                          )}
                          {isSelected ? <AdminSelectedIndicator className="pt-0.5" /> : null}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {item.file_url && (
                            <a
                              href={item.file_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded-md border border-border bg-background p-1.5 text-muted-foreground hover:text-foreground"
                              title="معاينة الملف"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => handleToggleVisibility(item.id, item.visible !== false)}
                            className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded-md border border-border bg-background p-1.5 text-muted-foreground hover:text-foreground"
                            title={item.visible !== false ? "إخفاء" : "إظهار"}
                          >
                            {item.visible !== false ? (
                              <Eye className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <EyeOff className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(item)}
                            className={isSelected ? ADMIN_BTN_PRIMARY_CLS : ADMIN_BTN_SECONDARY_CLS}
                            title="تعديل"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>{isSelected ? "قيد التعديل" : "تعديل"}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDeleteId((cur) => (cur === item.id ? null : item.id))
                            }
                            className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded-md border border-red-600/25 bg-red-600/5 p-1.5 text-red-600 hover:bg-red-600/15 dark:text-red-400"
                            title="حذف"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {confirmDeleteId === item.id && (
                        <div className="mt-2.5">
                          <AdminInlineConfirm
                            message={`هل أنت متأكد من حذف البحث «${item.title}»؟`}
                            onConfirm={() => void handleDelete(item.id)}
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
          isFormOpen ? (
            <AdminPanel
              noPadding
              title={formData.id ? "تعديل البحث أو الدراسة" : "إضافة بحث أو دراسة جديدة"}
              actions={
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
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
                      عنوان البحث / الدراسة *
                    </label>
                    <input
                      ref={titleRef}
                      type="text"
                      className={`${ADMIN_INPUT_CLS} ${fieldErrs.title ? FIELD_ERROR_RING : ""}`}
                      placeholder="مثال: دراسة تحليلية لقانون الاستثمار..."
                      value={formData.title}
                      aria-invalid={Boolean(fieldErrs.title)}
                      onChange={(e) => {
                        setFormData({ ...formData, title: e.target.value });
                        if (fieldErrs.title) setFieldErrs({});
                      }}
                    />
                    <FieldErrorText message={fieldErrs.title} />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-foreground block">التصنيف</label>
                    <select
                      className={ADMIN_SELECT_CLS}
                      value={formData.category}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          category: e.target.value as "studies" | "reports" | "articles",
                        })
                      }
                    >
                      <option value="studies">دراسة قانونية</option>
                      <option value="reports">تقرير دوري</option>
                      <option value="articles">مقالة محكمة</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-foreground block">الوصف المختصر</label>
                    <textarea
                      rows={3}
                      className={ADMIN_TEXTAREA_CLS}
                      placeholder="وصف تفصيلي مختصر لمحتوى البحث..."
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    />
                  </div>

                  <div className="space-y-2 border-t border-border pt-3">
                    <label className="font-bold text-foreground block">
                      طريقة إرفاق الملف (Word: DOC / DOCX)
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, attachmentMode: "external" })}
                        className={`rounded-lg border py-2 font-bold ${
                          formData.attachmentMode === "external"
                            ? "border-[#C9A24A] bg-[#0F2E36] text-[#C9A24A]"
                            : "border-border bg-background text-muted-foreground"
                        }`}
                      >
                        رابط خارجي
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, attachmentMode: "upload" })}
                        className={`rounded-lg border py-2 font-bold ${
                          formData.attachmentMode === "upload"
                            ? "border-[#C9A24A] bg-[#0F2E36] text-[#C9A24A]"
                            : "border-border bg-background text-muted-foreground"
                        }`}
                      >
                        رفع ملف Word (DOC/DOCX)
                      </button>
                    </div>

                    {formData.attachmentMode === "external" ? (
                      <input
                        type="url"
                        dir="ltr"
                        className={ADMIN_INPUT_CLS}
                        placeholder="https://..."
                        value={formData.file_url}
                        onChange={(e) => setFormData({ ...formData, file_url: e.target.value })}
                      />
                    ) : (
                      <div className="space-y-1">
                        <input
                          type="file"
                          accept={WORD_FILE_ACCEPT}
                          ref={fileInputRef}
                          onChange={async (e) => {
                            const file = e.target.files?.[0] || null;
                            setExtractedWordText("");
                            setWordExtractNote(null);
                            if (!file) {
                              setSelectedFile(null);
                              return;
                            }
                            if (!isWordDocumentFile(file)) {
                              setSelectedFile(null);
                              setFieldErrs((f) => ({
                                ...f,
                                file: "يرجى اختيار ملف Word بصيغة DOC أو DOCX فقط.",
                              }));
                              return;
                            }
                            if (file.size > 25 * 1024 * 1024) {
                              setSelectedFile(null);
                              setFieldErrs((f) => ({
                                ...f,
                                file: "الحد الأقصى لحجم الملف هو 25 ميجابايت.",
                              }));
                              return;
                            }
                            setFieldErrs((f) => ({ ...f, file: undefined }));
                            setSelectedFile(file);
                            setWordExtractNote("جارٍ استخراج النص من ملف Word لفهرسة المساعد...");
                            try {
                              const bytes = new Uint8Array(await file.arrayBuffer());
                              const res = extractWordDocumentText(bytes, file.name);
                              if (
                                res.readabilityStatus !== "unreadable" &&
                                res.text.trim().length >= 30
                              ) {
                                setExtractedWordText(res.text.trim());
                                setWordExtractNote(
                                  `تم استخراج ${res.paragraphsCount} فقرة (${chunkLegalText(res.text).length} مقطع) جاهزة للفهرسة في RAG.${res.note ? ` ${res.note}` : ""}`,
                                );
                              } else {
                                setWordExtractNote(
                                  res.note || "تعذّر استخراج نص كافٍ — سيُفهرس العنوان والملخص فقط.",
                                );
                              }
                            } catch {
                              setWordExtractNote("تعذّر استخراج النص تلقائياً من ملف Word.");
                            }
                          }}
                          className="w-full text-[11px] text-muted-foreground file:ml-2 file:rounded-md file:border-0 file:bg-[#0F2E36] file:px-3 file:py-1.5 file:text-[11px] file:font-bold file:text-[#C9A24A] cursor-pointer"
                        />
                        <FieldErrorText message={fieldErrs.file} />
                        {selectedFile && (
                          <p className="font-semibold text-[#C9A24A]">
                            تم اختيار: {selectedFile.name}
                          </p>
                        )}
                        {wordExtractNote && (
                          <p className="text-[11px] font-semibold text-[#0F2E36] dark:text-[#C9A24A]">
                            {wordExtractNote}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 font-bold">
                    <input
                      type="checkbox"
                      checked={autoIndexRag}
                      onChange={(e) => setAutoIndexRag(e.target.checked)}
                      className="h-4 w-4 accent-[#0F2E36]"
                    />
                    <span>فهرسة البحث تلقائياً في قاعدة المعرفة (RAG) للمساعد الذكي</span>
                  </label>

                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 font-bold">
                    <input
                      type="checkbox"
                      id="visible-check"
                      checked={formData.visible}
                      onChange={(e) => setFormData({ ...formData, visible: e.target.checked })}
                      className="h-4 w-4 accent-[#0F2E36]"
                    />
                    <span>ظهور عام للزوار</span>
                  </label>
                </div>

                <AdminStickyFormBar
                  saveType="submit"
                  feedback={
                    formFeedback
                      ? { ...formFeedback, onDismiss: () => setFormFeedback(null) }
                      : null
                  }
                  saveLabel="حفظ"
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

import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Edit3,
  Image as ImageIcon,
  Plus,
  RefreshCw,
  Scale,
  Trash2,
  Upload,
  UserCheck,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  DEFAULT_LAWYERS_CATALOG,
  mapDbRowToLawyer,
  resolveLawyerImageUrl,
  uploadLawyerImage,
  type Lawyer,
  type LawyerDbRow,
} from "@/lib/lawyers-data";
import {
  ADMIN_BTN_DANGER_CLS,
  ADMIN_BTN_PRIMARY_CLS,
  ADMIN_BTN_SECONDARY_CLS,
  ADMIN_INPUT_CLS,
  ADMIN_SELECT_CLS,
  ADMIN_SELECTED_CARD_CLS,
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

interface LawyerFormState {
  id: string;
  userId: string;
  name: string;
  bio: string;
  avatarUrl: string;
  coverUrl: string;
  isActive: boolean;
  orderNum: number;
}

const EMPTY_FORM: LawyerFormState = {
  id: "",
  userId: "",
  name: "",
  bio: "",
  avatarUrl: "",
  coverUrl: "",
  isActive: true,
  orderNum: 1,
};

function lawyerToFormState(lawyer: Lawyer): LawyerFormState {
  return {
    id: lawyer.id,
    userId: lawyer.userId ?? "",
    name: lawyer.name,
    bio: lawyer.bio,
    avatarUrl: lawyer.avatarUrl ?? "",
    coverUrl: lawyer.coverUrl ?? "",
    isActive: lawyer.isActive,
    orderNum: lawyer.orderNum,
  };
}

export function AdminLawyers() {
  const qc = useQueryClient();

  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [openNonce, setOpenNonce] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<LawyerFormState>(EMPTY_FORM);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [nameError, setNameError] = useState<string | undefined>();
  const [formFeedback, setFormFeedback] = useState<AdminFormFeedback | null>(null);
  const nameRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!avatarFile) {
      setAvatarPreview(null);
      return;
    }
    const url = URL.createObjectURL(avatarFile);
    setAvatarPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [avatarFile]);

  useEffect(() => {
    if (!coverFile) {
      setCoverPreview(null);
      return;
    }
    const url = URL.createObjectURL(coverFile);
    setCoverPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [coverFile]);

  const query = useQuery({
    queryKey: ["admin-lawyers"],
    queryFn: async (): Promise<{
      lawyers: (Lawyer & { resolvedAvatar?: string | null; resolvedCover?: string | null })[];
      fromDatabase: boolean;
      errorMessage?: string;
    }> => {
      const { data, error } = await supabase
        .from("lawyers")
        .select("*")
        .order("order_num", { ascending: true })
        .order("created_at", { ascending: true });

      if (error) {
        return {
          lawyers: DEFAULT_LAWYERS_CATALOG,
          fromDatabase: false,
          errorMessage: error.message,
        };
      }

      if (!data || data.length === 0) {
        return { lawyers: [], fromDatabase: true };
      }

      const mapped = await Promise.all(
        (data as LawyerDbRow[]).map(async (row) => {
          const lawyer = mapDbRowToLawyer(row);
          const [resolvedAvatar, resolvedCover] = await Promise.all([
            resolveLawyerImageUrl(lawyer.avatarUrl),
            resolveLawyerImageUrl(lawyer.coverUrl),
          ]);
          return { ...lawyer, resolvedAvatar, resolvedCover };
        }),
      );

      return { lawyers: mapped, fromDatabase: true };
    },
  });

  const lawyers = useMemo(() => query.data?.lawyers ?? [], [query.data?.lawyers]);
  const fromDatabase = query.data?.fromDatabase ?? false;

  const profilesQuery = useQuery({
    queryKey: ["admin-lawyers-profiles"],
    queryFn: async () => {
      try {
        const { data, error } = await supabase
          .from("profiles")
          .select("id, full_name, email, phone")
          .order("created_at", { ascending: false })
          .limit(200);
        if (error || !Array.isArray(data)) return [];
        return data as Array<{
          id: string;
          full_name: string | null;
          email: string | null;
          phone: string | null;
        }>;
      } catch {
        return [];
      }
    },
  });

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ["admin-lawyers"] });
    qc.invalidateQueries({ queryKey: ["lawyers-public"] });
    qc.invalidateQueries({ queryKey: ["admin-executive-overview"] });
  };

  const handleSeedInitialLawyers = async () => {
    if (isSeeding) return;
    setIsSeeding(true);
    try {
      const payload = DEFAULT_LAWYERS_CATALOG.map((l) => ({
        id: l.id,
        name: l.name,
        title: l.title,
        headline: null,
        bio: l.bio,
        specialties: [],
        avatar_url: l.avatarUrl,
        cover_url: l.coverUrl,
        phone: null,
        whatsapp: null,
        is_featured: false,
        is_active: l.isActive,
        order_num: l.orderNum,
        updated_at: new Date().toISOString(),
      }));

      const { error } = await supabase
        .from("lawyers")
        .upsert(payload, { onConflict: "id", ignoreDuplicates: true });

      if (error) {
        toast.error(`تعذّرت مزامنة قائمة المحامين: ${error.message}`);
      } else {
        toast.success("تمت مزامنة نخبة المحامين الافتراضية بنجاح");
        invalidateAll();
      }
    } finally {
      setIsSeeding(false);
    }
  };

  const openCreateEditor = () => {
    setConfirmDeleteId(null);
    setNameError(undefined);
    setFormFeedback(null);
    setEditingId(null);
    setAvatarFile(null);
    setCoverFile(null);
    setForm({
      ...EMPTY_FORM,
      orderNum: lawyers.length + 1,
    });
    setIsEditorOpen(true);
    setOpenNonce((n) => n + 1);
  };

  const openEditEditor = (lawyer: Lawyer) => {
    setConfirmDeleteId(null);
    setNameError(undefined);
    setFormFeedback(null);
    setEditingId(lawyer.id);
    setAvatarFile(null);
    setCoverFile(null);
    setForm(lawyerToFormState(lawyer));
    setIsEditorOpen(true);
    setOpenNonce((n) => n + 1);
  };

  const closeEditor = () => {
    if (isSaving) return;
    setIsEditorOpen(false);
    setEditingId(null);
    setAvatarFile(null);
    setCoverFile(null);
    setNameError(undefined);
    setFormFeedback(null);
  };

  const handleSave = async () => {
    if (isSaving) return;
    if (!form.name.trim()) {
      setNameError("اسم المحامي مطلوب.");
      setFormFeedback({
        tone: "error",
        message: "يرجى إدخال اسم المحامي قبل الحفظ.",
      });
      scrollToFirstError(["name"], { name: nameRef.current });
      return;
    }

    setNameError(undefined);
    setFormFeedback(null);
    setIsSaving(true);
    try {
      let finalAvatarUrl = form.avatarUrl.trim() || null;
      let finalCoverUrl = form.coverUrl.trim() || null;

      if (avatarFile) {
        const up = await uploadLawyerImage(avatarFile, "avatar");
        if (!up.url) {
          setFormFeedback({
            tone: "error",
            message: up.error || "تعذّر رفع الصورة الشخصية.",
            onRetry: () => void handleSave(),
          });
          return;
        }
        finalAvatarUrl = up.url;
        setAvatarFile(null);
        setForm((prev) => ({ ...prev, avatarUrl: up.url ?? prev.avatarUrl }));
      }

      if (coverFile) {
        const up = await uploadLawyerImage(coverFile, "cover");
        if (!up.url) {
          setFormFeedback({
            tone: "error",
            message: up.error || "تعذّر رفع صورة الغلاف.",
            onRetry: () => void handleSave(),
          });
          return;
        }
        finalCoverUrl = up.url;
        setCoverFile(null);
        setForm((prev) => ({ ...prev, coverUrl: up.url ?? prev.coverUrl }));
      }

      const payload = {
        user_id: form.userId.trim() || null,
        name: form.name.trim(),
        title: "محامٍ ومستشار قانوني",
        headline: null,
        bio: form.bio.trim() || null,
        specialties: [],
        avatar_url: finalAvatarUrl,
        cover_url: finalCoverUrl,
        phone: null,
        whatsapp: null,
        is_featured: false,
        is_active: form.isActive,
        order_num: Number(form.orderNum) || 0,
        updated_at: new Date().toISOString(),
      };

      if (editingId) {
        const { error } = await supabase
          .from("lawyers")
          .upsert({ id: editingId, ...payload }, { onConflict: "id" });
        if (error) {
          setFormFeedback({
            tone: "error",
            message: `تعذّر حفظ بيانات المحامي: ${error.message}`,
            onRetry: () => void handleSave(),
          });
          return;
        }
      } else {
        const { data: inserted, error } = await supabase
          .from("lawyers")
          .insert(payload)
          .select("id")
          .maybeSingle();
        if (error) {
          setFormFeedback({
            tone: "error",
            message: `تعذّر حفظ بيانات المحامي: ${error.message}`,
            onRetry: () => void handleSave(),
          });
          return;
        }
        if (inserted?.id) setEditingId(inserted.id);
      }

      toast.success(
        editingId ? "تم تحديث بيانات المحامي بنجاح" : "تمت إضافة المحامي إلى قائمة النخبة بنجاح",
      );
      setFormFeedback({
        tone: "success",
        message: editingId ? "تم حفظ وتحديث بيانات المحامي بنجاح." : "تمت إضافة المحامي بنجاح.",
      });
      invalidateAll();
    } finally {
      setIsSaving(false);
    }
  };

  const toggleActive = async (lawyer: Lawyer) => {
    const nextState = !lawyer.isActive;
    const { error } = await supabase
      .from("lawyers")
      .update({ is_active: nextState, updated_at: new Date().toISOString() })
      .eq("id", lawyer.id);

    if (error) {
      toast.error(`تعذّر تحديث الحالة: ${error.message}`);
      return;
    }
    toast.success(
      nextState ? `تم إظهار «${lawyer.name}» في الدليل` : `تم إخفاء «${lawyer.name}» من الدليل`,
    );
    invalidateAll();
  };

  const changeOrder = async (lawyer: Lawyer, delta: number) => {
    const nextOrder = Math.max(1, (lawyer.orderNum || 1) + delta);
    const { error } = await supabase
      .from("lawyers")
      .update({ order_num: nextOrder, updated_at: new Date().toISOString() })
      .eq("id", lawyer.id);

    if (error) {
      toast.error(`تعذّر تحديث الترتيب: ${error.message}`);
      return;
    }
    toast.success(`تم تحديث ترتيب «${lawyer.name}» إلى (${nextOrder})`);
    invalidateAll();
  };

  const handleConfirmDelete = async (lawyer: Lawyer) => {
    if (isDeleting) return;
    setIsDeleting(true);
    try {
      // فك ارتباط المحامي من أي طلبات فحص بصائر مسندة إليه أولاً لتفادي قيد deed_audits_assigned_lawyer_id_fkey
      await supabase
        .from("deed_audits")
        .update({ assigned_lawyer_id: null })
        .eq("assigned_lawyer_id", lawyer.id);

      const { error } = await supabase.from("lawyers").delete().eq("id", lawyer.id);
      if (error) {
        const isFkErr =
          /deed_audits_assigned_lawyer_id_fkey/i.test(error.message ?? "") ||
          error.code === "23503";
        toast.error(
          isFkErr
            ? "تعذّر حذف المحامي لارتباطه بطلبات فحص بصائر قائمة؛ يمكنك إخفاؤه من الدليل بدلاً من الحذف."
            : `تعذّر حذف المحامي: ${error.message}`,
        );
        return;
      }
      toast.success(`تم حذف «${lawyer.name}» بنجاح`);
      setConfirmDeleteId(null);
      if (editingId === lawyer.id) closeEditor();
      invalidateAll();
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {!fromDatabase && query.data?.errorMessage && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div className="leading-relaxed">
            <span className="font-bold">تنبيه قاعدة البيانات: </span>
            يتم حالياً عرض القائمة الافتراضية المحلية لأن جدول{" "}
            <code className="rounded bg-black/10 px-1 py-0.5 font-mono text-[10px]">
              lawyers
            </code>{" "}
            غير مفعّل في الخادم ({query.data.errorMessage}).
          </div>
        </div>
      )}

      <AdminToolbar
        actions={
          <>
            {(lawyers.length === 0 || !fromDatabase) && (
              <button
                type="button"
                onClick={handleSeedInitialLawyers}
                disabled={isSeeding}
                className={ADMIN_BTN_SECONDARY_CLS}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSeeding ? "animate-spin" : ""}`} />
                <span>
                  {isSeeding
                    ? "جارٍ المزامنة..."
                    : `مزامنة القائمة الافتراضية (${DEFAULT_LAWYERS_CATALOG.length})`}
                </span>
              </button>
            )}

            <button type="button" onClick={openCreateEditor} className={ADMIN_BTN_PRIMARY_CLS}>
              <Plus className="h-4 w-4" />
              <span>إضافة محامٍ جديد</span>
            </button>
          </>
        }
      />

      <AdminSplitWorkspace
        hasDetail={isEditorOpen}
        detailTriggerKey={isEditorOpen ? `${editingId ?? "new"}:${openNonce}` : null}
        selectedTitle={
          isEditorOpen
            ? editingId
              ? form.name || "تعديل بيانات المحامي"
              : "إضافة محامٍ جديد"
            : undefined
        }
        master={
          query.isLoading ? (
            <div className="rounded-xl border border-border bg-card p-10 text-center text-xs text-muted-foreground">
              جارٍ تحميل قائمة المحامين...
            </div>
          ) : lawyers.length === 0 ? (
            <AdminEmptyState
              icon={<Scale className="h-5 w-5" />}
              title="لا يوجد محامون مسجلون حالياً"
              description="أضف محامياً جديداً أو زامن القائمة الافتراضية لنخبة المحامين."
            />
          ) : (
            <AdminPanel
              noPadding
              title={
                <span className="inline-flex items-center gap-2">
                  <span>إدارة المحامين</span>
                  <span className="font-mono text-xs text-[#C9A24A] tabular-nums">
                    ({lawyers.length})
                  </span>
                </span>
              }
              subtitle="صورة الغلاف، الصورة الشخصية، الاسم، والنبذة — مع التفعيل والترتيب والحذف"
            >
              <div className="divide-y divide-border">
                {lawyers.map((lawyer) => {
                  const displayAvatar = lawyer.resolvedAvatar || lawyer.avatarUrl;
                  const isSelected = isEditorOpen && editingId === lawyer.id;
                  const isConfirming = confirmDeleteId === lawyer.id;

                  return (
                    <article
                      key={lawyer.id}
                      aria-current={isSelected ? "true" : undefined}
                      className={`p-3.5 md:px-4 md:py-3 transition-colors ${
                        isSelected ? ADMIN_SELECTED_CARD_CLS : "hover:bg-muted/20"
                      }`}
                    >
                      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          <span className="mt-0.5 font-mono text-[11px] font-bold text-muted-foreground tabular-nums shrink-0">
                            #{lawyer.orderNum}
                          </span>
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-[#0F2E36] text-[#C9A24A]">
                            {displayAvatar ? (
                              <img
                                src={displayAvatar}
                                alt={lawyer.name}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <Scale className="h-4 w-4" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openEditEditor(lawyer)}
                                className="text-right text-xs font-extrabold text-foreground hover:text-[#C9A24A] transition-colors truncate"
                              >
                                {lawyer.name}
                              </button>
                              <AdminStatusText
                                label={lawyer.isActive ? "نشط وظاهر" : "مخفي"}
                                tone={lawyer.isActive ? "success" : "neutral"}
                              />
                            </div>
                            {lawyer.bio && (
                              <p className="line-clamp-2 md:line-clamp-1 text-[11px] text-muted-foreground">
                                {lawyer.bio}
                              </p>
                            )}
                            {isSelected ? <AdminSelectedIndicator /> : null}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => void changeOrder(lawyer, -1)}
                            title="تقديم في الترتيب"
                            aria-label={`تقديم ${lawyer.name}`}
                            className="inline-flex min-h-[40px] min-w-[40px] md:min-h-[34px] md:min-w-[34px] items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:text-foreground"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void changeOrder(lawyer, 1)}
                            title="تأخير في الترتيب"
                            aria-label={`تأخير ${lawyer.name}`}
                            className="inline-flex min-h-[40px] min-w-[40px] md:min-h-[34px] md:min-w-[34px] items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:text-foreground"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void toggleActive(lawyer)}
                            className={`inline-flex min-h-[40px] md:min-h-[34px] items-center justify-center rounded-lg border px-2.5 text-[11px] font-bold ${
                              lawyer.isActive
                                ? "border-emerald-600/30 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400"
                                : "border-border bg-background text-muted-foreground"
                            }`}
                          >
                            {lawyer.isActive ? "إخفاء" : "تفعيل"}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditEditor(lawyer)}
                            aria-label={`تعديل ${lawyer.name}`}
                            className={`flex-1 md:flex-none ${
                              isSelected ? ADMIN_BTN_PRIMARY_CLS : ADMIN_BTN_SECONDARY_CLS
                            }`}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            <span>{isSelected ? "قيد التعديل" : "تعديل"}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDeleteId((cur) => (cur === lawyer.id ? null : lawyer.id))
                            }
                            className={ADMIN_BTN_DANGER_CLS}
                            title="حذف"
                            aria-label={`حذف ${lawyer.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {isConfirming && (
                        <div className="pt-2.5">
                          <AdminInlineConfirm
                            message={`تأكيد حذف سجل «${lawyer.name}» نهائياً؟`}
                            confirmLabel={isDeleting ? "جارٍ الحذف..." : "نعم، احذف"}
                            busy={isDeleting}
                            onConfirm={() => void handleConfirmDelete(lawyer)}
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
          isEditorOpen ? (
            <AdminPanel
              noPadding
              title={
                <span className="inline-flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-[#C9A24A]" />
                  <span>{editingId ? "تعديل بيانات المحامي" : "إضافة محامٍ جديد"}</span>
                </span>
              }
              actions={
                <button
                  type="button"
                  onClick={closeEditor}
                  aria-label="إغلاق المحرر"
                  className="rounded-lg border border-border bg-background p-1.5 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              }
            >
              <div className="max-h-[calc(100vh-14rem)] space-y-4 overflow-y-auto p-4 text-xs">
                {/* معاينة مصغرة للبطاقة البسيطة (غلاف + صورة + اسم + نبذة) */}
                <div className="overflow-hidden rounded-xl border border-[#C9A24A]/50 bg-[#050A15] text-white">
                  <div className="relative h-24 w-full bg-[#0F2E36]">
                    {coverPreview || form.coverUrl ? (
                      <img
                        src={coverPreview || form.coverUrl}
                        alt="معاينة الغلاف"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover opacity-80"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-[11px] text-slate-300/70">
                        صورة الغلاف
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#050A15] via-transparent to-transparent" />
                  </div>

                  <div className="px-4 pb-3.5 text-right">
                    <div className="-mt-8 mb-2 flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl border-2 border-[#C9A24A] bg-[#0F2E36]">
                      {avatarPreview || form.avatarUrl ? (
                        <img
                          src={avatarPreview || form.avatarUrl}
                          alt="معاينة الصورة الشخصية"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Scale className="h-6 w-6 text-[#C9A24A]" />
                      )}
                    </div>
                    <p className="text-sm font-extrabold text-[#C9A24A]">
                      {form.name || "اسم المحامي"}
                    </p>
                    {form.bio && (
                      <p className="mt-1 line-clamp-2 text-[11px] text-slate-300">{form.bio}</p>
                    )}
                  </div>
                </div>

                {/* الحقول الأربعة فقط: الصورة الشخصية، صورة الغلاف، الاسم، النبذة */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="space-y-1.5 rounded-lg border border-border bg-muted/20 p-2.5">
                    <label className="flex items-center gap-1.5 font-bold text-[#0F2E36] dark:text-[#C9A24A]">
                      <Upload className="h-3.5 w-3.5" />
                      <span>صورة المحامي</span>
                    </label>
                    <input
                      type="file"
                      accept="image/*"
                      className="w-full text-[11px] file:ml-2 file:rounded-md file:border-0 file:bg-[#0F2E36] file:px-2.5 file:py-1 file:text-[11px] file:font-bold file:text-[#C9A24A]"
                      onChange={(e) => setAvatarFile(e.target.files?.[0] ?? null)}
                    />
                    <input
                      className={ADMIN_INPUT_CLS}
                      dir="ltr"
                      placeholder="https://... رابط صورة المحامي"
                      value={form.avatarUrl}
                      onChange={(e) => setForm({ ...form, avatarUrl: e.target.value })}
                    />
                  </div>

                  <div className="space-y-1.5 rounded-lg border border-border bg-muted/20 p-2.5">
                    <label className="flex items-center gap-1.5 font-bold text-[#0F2E36] dark:text-[#C9A24A]">
                      <ImageIcon className="h-3.5 w-3.5" />
                      <span>صورة الغلاف</span>
                    </label>
                    <input
                      type="file"
                      accept="image/*"
                      className="w-full text-[11px] file:ml-2 file:rounded-md file:border-0 file:bg-[#0F2E36] file:px-2.5 file:py-1 file:text-[11px] file:font-bold file:text-[#C9A24A]"
                      onChange={(e) => setCoverFile(e.target.files?.[0] ?? null)}
                    />
                    <input
                      className={ADMIN_INPUT_CLS}
                      dir="ltr"
                      placeholder="https://... رابط صورة الغلاف"
                      value={form.coverUrl}
                      onChange={(e) => setForm({ ...form, coverUrl: e.target.value })}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="lawyer-name" className="mb-1 block font-bold text-foreground">
                    اسم المحامي *
                  </label>
                  <input
                    id="lawyer-name"
                    ref={nameRef}
                    className={`${ADMIN_INPUT_CLS} ${nameError ? FIELD_ERROR_RING : ""}`}
                    placeholder="المحامي عصام عبدالله"
                    value={form.name}
                    aria-invalid={Boolean(nameError)}
                    onChange={(e) => {
                      setForm({ ...form, name: e.target.value });
                      if (nameError) setNameError(undefined);
                    }}
                  />
                  <FieldErrorText message={nameError} />
                </div>

                <div>
                  <label htmlFor="lawyer-bio" className="mb-1 block font-bold text-foreground">
                    نبذة عن المحامي
                  </label>
                  <textarea
                    id="lawyer-bio"
                    rows={4}
                    className={ADMIN_TEXTAREA_CLS}
                    placeholder="اكتب نبذة مختصرة عن المحامي..."
                    value={form.bio}
                    onChange={(e) => setForm({ ...form, bio: e.target.value })}
                  />
                </div>

                <div>
                  <label htmlFor="lawyer-user-id" className="mb-1 block font-bold text-foreground">
                    حساب المستخدم المرتبط (لربط القضايا والصلاحيات)
                  </label>
                  <select
                    id="lawyer-user-id"
                    value={form.userId}
                    onChange={(e) => setForm({ ...form, userId: e.target.value })}
                    className={ADMIN_SELECT_CLS}
                  >
                    <option value="">بدون ربط بحساب مستخدم</option>
                    {(profilesQuery.data ?? []).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.full_name || p.email || p.phone || p.id}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <AdminStickyFormBar
                feedback={
                  formFeedback ? { ...formFeedback, onDismiss: () => setFormFeedback(null) } : null
                }
                saveLabel={editingId ? "حفظ التعديلات" : "إضافة المحامي"}
                isSaving={isSaving}
                onSave={() => void handleSave()}
                onCancel={closeEditor}
              />
            </AdminPanel>
          ) : null
        }
      />
    </div>
  );
}

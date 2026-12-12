import { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  Building2,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  FileCheck2,
  MapPin,
  Plus,
  RefreshCw,
  RotateCcw,
  Scale,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  ENTITY_TYPE_META,
  SANA_JUDICIAL_ENTITIES,
  VERIFICATION_STATUS_META,
  WORKING_HOURS_STATUS_META,
  getMissingEntityFields,
  hasVerifiedMapCoordinates,
  mapDbRowToJudicialEntity,
  validateJudicialEntityInput,
  type JudicialEntity,
  type JudicialEntityDbRow,
  type JudicialEntityType,
  type VerificationStatus,
  type WorkingHoursStatus,
} from "@/lib/courts-and-rights-data";
import { AdminLocationPickerMap } from "@/components/courts-map";
import {
  ADMIN_BTN_PRIMARY_CLS,
  ADMIN_BTN_SECONDARY_CLS,
  ADMIN_INPUT_CLS,
  ADMIN_SELECT_CLS,
  ADMIN_SELECTED_CARD_CLS,
  ADMIN_TEXTAREA_CLS,
  AdminEmptyState,
  AdminInlineConfirm,
  AdminKpiStrip,
  AdminPanel,
  AdminSelectedIndicator,
  AdminSplitWorkspace,
  AdminStatusText,
  AdminToolbar,
} from "@/components/admin/admin-ui";
import { scrollToFirstError } from "@/lib/form-feedback";
import {
  FIELD_ERROR_RING,
  FieldErrorText,
  InlineFeedbackBanner,
} from "@/components/ui/action-feedback";

interface FormState {
  id: string;
  name: string;
  previousName: string;
  type: JudicialEntityType;
  typeLabel: string;
  governorate: string;
  district: string;
  address: string;
  latitudeInput: string;
  longitudeInput: string;
  spatialJurisdiction: string;
  specializations: string[];
  specializationDraft: string;
  temporalJurisdiction: string;
  workingHoursStatus: WorkingHoursStatus;
  sourceReference: string;
  verificationStatus: VerificationStatus;
  lastReviewedAt: string;
  reviewedBy: string;
  isPublished: boolean;
  isArchived: boolean;
  orderNum: number;
  notes: string;
  mapsQuery: string;
}

const DEFAULT_FORM: FormState = {
  id: "",
  name: "",
  previousName: "",
  type: "first_instance",
  typeLabel: ENTITY_TYPE_META.first_instance.label,
  governorate: "أمانة العاصمة",
  district: "",
  address: "",
  latitudeInput: "",
  longitudeInput: "",
  spatialJurisdiction: "",
  specializations: [],
  specializationDraft: "",
  temporalJurisdiction: "السبت إلى الأربعاء (8:30 ص – 1:30 م)",
  workingHoursStatus: "needs_review",
  sourceReference: "",
  verificationStatus: "needs_review",
  lastReviewedAt: "",
  reviewedBy: "",
  isPublished: true,
  isArchived: false,
  orderNum: 20,
  notes: "",
  mapsQuery: "",
};

function entityToFormState(entity: JudicialEntity): FormState {
  return {
    id: entity.id,
    name: entity.name,
    previousName: entity.previousName ?? "",
    type: entity.type,
    typeLabel: entity.typeLabel,
    governorate: entity.governorate,
    district: entity.district,
    address: entity.address,
    latitudeInput: entity.latitude !== null ? String(entity.latitude) : "",
    longitudeInput: entity.longitude !== null ? String(entity.longitude) : "",
    spatialJurisdiction: entity.spatialJurisdiction,
    specializations: [...entity.specializations],
    specializationDraft: "",
    temporalJurisdiction: entity.temporalJurisdiction,
    workingHoursStatus: entity.workingHoursStatus,
    sourceReference: entity.sourceReference ?? "",
    verificationStatus: entity.verificationStatus,
    lastReviewedAt: entity.lastReviewedAt ? entity.lastReviewedAt.slice(0, 10) : "",
    reviewedBy: entity.reviewedBy ?? "",
    isPublished: entity.isPublished,
    isArchived: entity.isArchived,
    orderNum: entity.orderNum,
    notes: entity.notes ?? "",
    mapsQuery: entity.mapsQuery ?? "",
  };
}

export function AdminCourts({ adminEmail }: { adminEmail?: string }) {
  const qc = useQueryClient();

  // الفلاتر الإدارية
  const [searchQuery, setSearchQuery] = useState("");
  const [govFilter, setGovFilter] = useState("all");
  const [distFilter, setDistFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState<"all" | JudicialEntityType>("all");
  const [pubFilter, setPubFilter] = useState<"all" | "published" | "hidden">("all");
  const [verFilter, setVerFilter] = useState<"all" | VerificationStatus>("all");
  const [coordsOnlyFilter, setCoordsOnlyFilter] = useState(false);
  const [missingOnlyFilter, setMissingOnlyFilter] = useState(false);
  const [archiveTab, setArchiveTab] = useState<"active" | "archived">("active");

  // حالة المحرر السفلي والحذف الموضعي
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [openNonce, setOpenNonce] = useState(0);
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [isSaving, setIsSaving] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [busyRowId, setBusyRowId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [fieldErrs, setFieldErrs] = useState<Record<string, string>>({});
  const [formFeedback, setFormFeedback] = useState<{
    tone: "success" | "error";
    title?: string;
    message: string;
  } | null>(null);

  // مراجع التمرير السريع داخل اللوحة الجانبية وحقول التحقق
  const secBasicRef = useRef<HTMLDivElement | null>(null);
  const secMapRef = useRef<HTMLDivElement | null>(null);
  const secJurisRef = useRef<HTMLDivElement | null>(null);
  const secVerifyRef = useRef<HTMLDivElement | null>(null);
  const fieldRefs = useRef<Record<string, HTMLElement | null>>({});

  const query = useQuery({
    queryKey: ["admin-judicial-entities"],
    queryFn: async (): Promise<{
      entities: JudicialEntity[];
      fromDatabase: boolean;
      errorMessage?: string;
    }> => {
      const { data, error } = await supabase
        .from("judicial_entities")
        .select("*")
        .order("order_num", { ascending: true })
        .order("name", { ascending: true });

      if (error) {
        return {
          entities: SANA_JUDICIAL_ENTITIES,
          fromDatabase: false,
          errorMessage: error.message,
        };
      }

      if (!data || data.length === 0) {
        return {
          entities: [],
          fromDatabase: true,
        };
      }

      return {
        entities: (data as JudicialEntityDbRow[]).map(mapDbRowToJudicialEntity),
        fromDatabase: true,
      };
    },
  });

  const entities = useMemo(() => query.data?.entities ?? [], [query.data?.entities]);
  const fromDatabase = query.data?.fromDatabase ?? false;

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ["admin-judicial-entities"] });
    qc.invalidateQueries({ queryKey: ["judicial-entities-public"] });
    qc.invalidateQueries({ queryKey: ["admin-nav-badges"] });
    qc.invalidateQueries({ queryKey: ["admin-executive-overview"] });
  };

  const handleSeedInitialEntities = async () => {
    if (isSeeding) return;
    setIsSeeding(true);
    try {
      const payload = SANA_JUDICIAL_ENTITIES.map((e) => ({
        id: e.id,
        name: e.name,
        previous_name: e.previousName ?? null,
        entity_type: e.type,
        type_label: e.typeLabel,
        governorate: e.governorate,
        district: e.district,
        address: e.address,
        latitude: e.latitude,
        longitude: e.longitude,
        spatial_jurisdiction: e.spatialJurisdiction,
        specializations: e.specializations,
        working_hours: e.temporalJurisdiction,
        working_hours_status: e.workingHoursStatus,
        source_reference: e.sourceReference ?? null,
        verification_status: e.verificationStatus,
        public_notes: e.notes ?? null,
        maps_query: e.mapsQuery,
        is_published: e.isPublished,
        is_archived: e.isArchived,
        order_num: e.orderNum,
        updated_at: new Date().toISOString(),
      }));

      const { error } = await supabase
        .from("judicial_entities")
        .upsert(payload, { onConflict: "id", ignoreDuplicates: true });

      if (error) {
        toast.error(`تعذّرت مزامنة السجلات الأولية: ${error.message}`);
      } else {
        toast.success("تمت مزامنة السجلات الأولية (صنعاء وأمانة العاصمة) بنجاح دون تكرار");
        invalidateAll();
      }
    } finally {
      setIsSeeding(false);
    }
  };

  const governorates = useMemo(() => {
    const set = new Set<string>();
    entities.forEach((e) => {
      if (e.governorate.trim()) set.add(e.governorate.trim());
    });
    return Array.from(set);
  }, [entities]);

  const districts = useMemo(() => {
    const set = new Set<string>();
    entities.forEach((e) => {
      if (govFilter !== "all" && e.governorate !== govFilter) return;
      if (e.district.trim()) set.add(e.district.trim());
    });
    return Array.from(set);
  }, [entities, govFilter]);

  const stats = useMemo(() => {
    const active = entities.filter((e) => !e.isArchived);
    const archived = entities.filter((e) => e.isArchived);
    const published = active.filter((e) => e.isPublished);
    const verified = active.filter((e) => e.verificationStatus === "verified");
    const withCoords = active.filter((e) => hasVerifiedMapCoordinates(e));
    const incomplete = active.filter((e) => getMissingEntityFields(e).length > 0);
    return {
      activeCount: active.length,
      archivedCount: archived.length,
      publishedCount: published.length,
      verifiedCount: verified.length,
      withCoordsCount: withCoords.length,
      incompleteCount: incomplete.length,
    };
  }, [entities]);

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    govFilter !== "all" ||
    distFilter !== "all" ||
    typeFilter !== "all" ||
    pubFilter !== "all" ||
    verFilter !== "all" ||
    coordsOnlyFilter ||
    missingOnlyFilter;

  const resetFilters = () => {
    setSearchQuery("");
    setGovFilter("all");
    setDistFilter("all");
    setTypeFilter("all");
    setPubFilter("all");
    setVerFilter("all");
    setCoordsOnlyFilter(false);
    setMissingOnlyFilter(false);
  };

  const filteredEntities = useMemo(() => {
    return entities.filter((item) => {
      if (archiveTab === "active" && item.isArchived) return false;
      if (archiveTab === "archived" && !item.isArchived) return false;

      if (govFilter !== "all" && item.governorate !== govFilter) return false;
      if (distFilter !== "all" && item.district !== distFilter) return false;
      if (typeFilter !== "all" && item.type !== typeFilter) return false;
      if (pubFilter === "published" && !item.isPublished) return false;
      if (pubFilter === "hidden" && item.isPublished) return false;
      if (verFilter !== "all" && item.verificationStatus !== verFilter) return false;
      if (coordsOnlyFilter && !hasVerifiedMapCoordinates(item)) return false;
      if (missingOnlyFilter && getMissingEntityFields(item).length === 0) return false;

      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        Boolean(item.previousName && item.previousName.toLowerCase().includes(q)) ||
        item.governorate.toLowerCase().includes(q) ||
        item.district.toLowerCase().includes(q) ||
        item.address.toLowerCase().includes(q) ||
        item.spatialJurisdiction.toLowerCase().includes(q) ||
        item.specializations.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [
    entities,
    archiveTab,
    govFilter,
    distFilter,
    typeFilter,
    pubFilter,
    verFilter,
    coordsOnlyFilter,
    missingOnlyFilter,
    searchQuery,
  ]);

  const openCreateForm = () => {
    setConfirmDeleteId(null);
    setEditingId(null);
    setFieldErrs({});
    setFormFeedback(null);
    setForm({
      ...DEFAULT_FORM,
      orderNum: entities.length + 1,
      reviewedBy: adminEmail ?? "",
      lastReviewedAt: new Date().toISOString().slice(0, 10),
    });
    setOpenNonce((n) => n + 1);
    setIsFormOpen(true);
  };

  const openEditForm = (entity: JudicialEntity) => {
    setConfirmDeleteId(null);
    setEditingId(entity.id);
    setFieldErrs({});
    setFormFeedback(null);
    setForm(entityToFormState(entity));
    setOpenNonce((n) => n + 1);
    setIsFormOpen(true);
  };

  const closeForm = () => {
    if (isSaving) return;
    setIsFormOpen(false);
    setEditingId(null);
    setFieldErrs({});
    setFormFeedback(null);
  };

  const addSpecializationTag = () => {
    const raw = form.specializationDraft.trim();
    if (!raw) return;
    const parts = raw
      .split(/[،,]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const merged = Array.from(new Set([...form.specializations, ...parts]));
    setForm((prev) => ({
      ...prev,
      specializations: merged,
      specializationDraft: "",
    }));
  };

  const removeSpecializationTag = (tag: string) => {
    setForm((prev) => ({
      ...prev,
      specializations: prev.specializations.filter((item) => item !== tag),
    }));
  };

  const handleSave = async () => {
    if (isSaving) return;
    setFormFeedback(null);

    const nextErrs: Record<string, string> = {};
    if (!form.name.trim()) nextErrs.name = "أدخل الاسم الرسمي للجهة القضائية.";
    if (!form.governorate.trim()) nextErrs.governorate = "أدخل اسم المحافظة.";
    if (!form.district.trim()) nextErrs.district = "أدخل اسم المديرية أو النطاق الإداري.";
    if (!form.address.trim()) nextErrs.address = "أدخل العنوان النصي للموقع.";
    if (!form.spatialJurisdiction.trim()) {
      nextErrs.spatialJurisdiction = "أدخل نطاق الاختصاص المكاني للجهة.";
    }

    const validation = validateJudicialEntityInput({
      name: form.name,
      governorate: form.governorate,
      district: form.district,
      address: form.address,
      spatialJurisdiction: form.spatialJurisdiction,
      latitudeInput: form.latitudeInput,
      longitudeInput: form.longitudeInput,
    });

    if (Object.keys(nextErrs).length > 0 || !validation.valid) {
      setFieldErrs(nextErrs);
      setFormFeedback({
        tone: "error",
        title: "تعذّر الحفظ — بيانات ناقصة أو غير صالحة",
        message: validation.error ?? "يرجى تصحيح الحقول المحددة باللون الأحمر.",
      });
      scrollToFirstError(
        ["name", "governorate", "district", "address", "spatialJurisdiction", "sourceReference"],
        fieldRefs.current,
      );
      return;
    }

    setFieldErrs({});
    setIsSaving(true);
    try {
      const targetId =
        editingId ||
        form.id.trim() ||
        `court_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

      const pendingSpecs = form.specializationDraft
        .split(/[،,]/)
        .map((s) => s.trim())
        .filter(Boolean);
      const finalSpecializations = Array.from(new Set([...form.specializations, ...pendingSpecs]));

      const dbPayload = {
        id: targetId,
        name: form.name.trim(),
        previous_name: form.previousName.trim() || null,
        entity_type: form.type,
        type_label: form.typeLabel.trim() || ENTITY_TYPE_META[form.type].label,
        governorate: form.governorate.trim(),
        district: form.district.trim(),
        address: form.address.trim(),
        latitude: validation.latitude,
        longitude: validation.longitude,
        spatial_jurisdiction: form.spatialJurisdiction.trim(),
        specializations: finalSpecializations,
        working_hours: form.temporalJurisdiction.trim() || "غير محدد",
        working_hours_status: form.workingHoursStatus,
        source_reference: form.sourceReference.trim() || null,
        verification_status: form.verificationStatus,
        last_reviewed_at: form.lastReviewedAt
          ? new Date(form.lastReviewedAt).toISOString()
          : form.verificationStatus === "verified"
            ? new Date().toISOString()
            : null,
        reviewed_by: form.reviewedBy.trim() || adminEmail || null,
        public_notes: form.notes.trim() || null,
        maps_query: form.mapsQuery.trim() || `${form.name.trim()} ${form.governorate.trim()}`,
        is_published: form.isPublished,
        is_archived: form.isArchived,
        order_num: Number(form.orderNum) || 0,
        updated_at: new Date().toISOString(),
      };

      const { error } = await supabase
        .from("judicial_entities")
        .upsert(dbPayload, { onConflict: "id" });

      if (error) {
        setFormFeedback({
          tone: "error",
          title: "تعذّر حفظ بيانات الجهة",
          message: error.message,
        });
        toast.error(`تعذّر حفظ بيانات الجهة: ${error.message}`);
        return;
      }

      const savedMsg = editingId
        ? "تم حفظ تعديلات الجهة القضائية بنجاح."
        : "تمت إضافة الجهة القضائية الجديدة وحفظها بنجاح.";
      toast.success(savedMsg);
      setEditingId(targetId);
      setForm((prev) => ({
        ...prev,
        id: targetId,
        specializations: finalSpecializations,
        specializationDraft: "",
      }));
      setFormFeedback({
        tone: "success",
        title: "تم الحفظ بنجاح",
        message: `${savedMsg} ما زلت في نفس السجل لمتابعة المراجعة أو النشر.`,
      });
      invalidateAll();
    } finally {
      setIsSaving(false);
    }
  };

  const togglePublish = async (entity: JudicialEntity) => {
    if (busyRowId) return;
    setBusyRowId(entity.id);
    try {
      const nextState = !entity.isPublished;
      const { error } = await supabase
        .from("judicial_entities")
        .update({
          is_published: nextState,
          updated_at: new Date().toISOString(),
        })
        .eq("id", entity.id);

      if (error) {
        toast.error(`تعذّر تحديث حالة النشر: ${error.message}`);
        return;
      }
      toast.success(
        nextState ? `تم نشر «${entity.name}» للزوار` : `تم إخفاء «${entity.name}» عن الزوار`,
      );
      invalidateAll();
    } finally {
      setBusyRowId(null);
    }
  };

  const toggleArchive = async (entity: JudicialEntity) => {
    if (busyRowId) return;
    setBusyRowId(entity.id);
    try {
      const nextArchive = !entity.isArchived;
      const { error } = await supabase
        .from("judicial_entities")
        .update({
          is_archived: nextArchive,
          is_published: nextArchive ? false : entity.isPublished,
          updated_at: new Date().toISOString(),
        })
        .eq("id", entity.id);

      if (error) {
        toast.error(`تعذّر تحديث حالة الأرشفة: ${error.message}`);
        return;
      }
      toast.success(
        nextArchive
          ? `تمت أرشفة «${entity.name}» وإخفاؤها من الدليل العام`
          : `تمت استعادة «${entity.name}» من الأرشيف`,
      );
      invalidateAll();
    } finally {
      setBusyRowId(null);
    }
  };

  const handleConfirmDelete = async (entity: JudicialEntity) => {
    if (isDeleting) return;
    setIsDeleting(true);
    try {
      const { error } = await supabase.from("judicial_entities").delete().eq("id", entity.id);

      if (error) {
        toast.error(`تعذّر الحذف النهائي: ${error.message}`);
        return;
      }
      toast.success(`تم حذف «${entity.name}» نهائياً`);
      setConfirmDeleteId(null);
      if (editingId === entity.id) {
        setIsFormOpen(false);
        setEditingId(null);
      }
      invalidateAll();
    } finally {
      setIsDeleting(false);
    }
  };

  const formLatNum =
    form.latitudeInput.trim() !== "" && Number.isFinite(Number(form.latitudeInput))
      ? Number(form.latitudeInput)
      : null;
  const formLngNum =
    form.longitudeInput.trim() !== "" && Number.isFinite(Number(form.longitudeInput))
      ? Number(form.longitudeInput)
      : null;

  // عدد الحقول الناقصة في المحرر الحي
  const formPreviewMissing = useMemo(() => {
    const missing: string[] = [];
    if (!form.name.trim()) missing.push("الاسم الرسمي");
    if (!form.district.trim()) missing.push("المديرية");
    if (!form.address.trim()) missing.push("العنوان");
    if (!form.spatialJurisdiction.trim()) missing.push("الاختصاص المكاني");
    if (formLatNum === null || formLngNum === null) missing.push("إحداثيات الخريطة");
    if (!form.sourceReference.trim()) missing.push("مصدر التوثيق");
    return missing;
  }, [form, formLatNum, formLngNum]);

  return (
    <div className="space-y-4">
      {/* شريط المؤشرات التشغيلية الموحد */}
      <AdminKpiStrip
        columns={5}
        items={[
          {
            id: "active",
            label: "إجمالي السجلات النشطة",
            value: stats.activeCount,
            tone: "default",
            icon: <Scale className="h-3.5 w-3.5" />,
            active:
              archiveTab === "active" &&
              pubFilter === "all" &&
              verFilter === "all" &&
              !coordsOnlyFilter &&
              !missingOnlyFilter,
            onClick: () => {
              setArchiveTab("active");
              setPubFilter("all");
              setVerFilter("all");
              setCoordsOnlyFilter(false);
              setMissingOnlyFilter(false);
            },
          },
          {
            id: "coords",
            label: "لها موقع على الخريطة",
            value: stats.withCoordsCount,
            tone: "gold",
            icon: <MapPin className="h-3.5 w-3.5" />,
            active: coordsOnlyFilter,
            onClick: () => {
              setArchiveTab("active");
              setCoordsOnlyFilter((v) => !v);
            },
          },
        ]}
      />

      {/* تنبيه اتصال قاعدة البيانات عند اللزوم */}
      {!fromDatabase && query.data?.errorMessage && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div className="leading-relaxed">
            <span className="font-bold">تنبيه قاعدة البيانات: </span>
            يتم حالياً عرض البيانات الأولية المحلية مؤقتاً حتى استعادة الاتصال بالخادم (
            {query.data.errorMessage}).
          </div>
        </div>
      )}

      {/* شريط الأدوات والبحث والفلاتر المؤسسية */}
      <AdminToolbar
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="ابحث بالاسم الرسمي، الاسم السابق، المحافظة، المديرية، العنوان، أو التخصص..."
        actions={
          <>
            <div className="inline-flex rounded-lg border border-border bg-background p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setArchiveTab("active")}
                className={`rounded-md px-3 py-1.5 font-bold transition-colors tabular-nums ${
                  archiveTab === "active"
                    ? "bg-[#0F2E36] text-[#C9A24A]"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                النشطة ({stats.activeCount})
              </button>
              <button
                type="button"
                onClick={() => setArchiveTab("archived")}
                className={`rounded-md px-3 py-1.5 font-bold transition-colors tabular-nums ${
                  archiveTab === "archived"
                    ? "bg-[#0F2E36] text-[#C9A24A]"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                الأرشيف ({stats.archivedCount})
              </button>
            </div>

            {(entities.length === 0 || !fromDatabase) && (
              <button
                type="button"
                onClick={handleSeedInitialEntities}
                disabled={isSeeding}
                className={ADMIN_BTN_SECONDARY_CLS}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSeeding ? "animate-spin" : ""}`} />
                <span>
                  {isSeeding
                    ? "جارٍ المزامنة..."
                    : `مزامنة السجلات الأولية (${SANA_JUDICIAL_ENTITIES.length})`}
                </span>
              </button>
            )}

            <button type="button" onClick={openCreateForm} className={ADMIN_BTN_PRIMARY_CLS}>
              <Plus className="h-4 w-4" />
              <span>إضافة محكمة أو نيابة</span>
            </button>
          </>
        }
        filters={
          <div className="grid w-full grid-cols-2 gap-2 sm:grid-cols-6">
            <select
              aria-label="فلتر المحافظة"
              className={ADMIN_SELECT_CLS}
              value={govFilter}
              onChange={(e) => {
                setGovFilter(e.target.value);
                setDistFilter("all");
              }}
            >
              <option value="all">كل المحافظات</option>
              {governorates.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>

            <select
              aria-label="فلتر المديرية"
              className={ADMIN_SELECT_CLS}
              value={distFilter}
              onChange={(e) => setDistFilter(e.target.value)}
            >
              <option value="all">كل المديريات</option>
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <select
              aria-label="فلتر نوع الجهة"
              className={ADMIN_SELECT_CLS}
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as "all" | JudicialEntityType)}
            >
              <option value="all">كل الأنواع</option>
              {(Object.keys(ENTITY_TYPE_META) as JudicialEntityType[]).map((k) => (
                <option key={k} value={k}>
                  {ENTITY_TYPE_META[k].label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={resetFilters}
              disabled={!hasActiveFilters}
              className={ADMIN_BTN_SECONDARY_CLS}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>إعادة ضبط</span>
            </button>
          </div>
        }
      />

      {/* مساحة العمل المؤسسية: القائمة بالأعلى ومكان التحرير مباشرة بالأسفل */}
      <AdminSplitWorkspace
        variant="inline"
        hasDetail={isFormOpen}
        detailTriggerKey={isFormOpen ? `${editingId ?? "new"}:${openNonce}` : null}
        selectedTitle={
          editingId ? form.name || "تحرير المحكمة / النيابة" : "إضافة محكمة أو نيابة جديدة"
        }
        master={
          query.isLoading ? (
            <div className="rounded-xl border border-border bg-card p-10 text-center text-xs text-muted-foreground">
              جارٍ تحميل سجلات المحاكم والنيابات...
            </div>
          ) : filteredEntities.length === 0 ? (
            <AdminEmptyState
              icon={<Scale className="h-5 w-5" />}
              title="لا توجد سجلات مطابقة لمعايير البحث"
              description="يمكنك مسح الفلاتر الحالية أو إضافة جهة قضائية جديدة أو مزامنة السجلات الأولية."
              action={
                hasActiveFilters ? (
                  <button type="button" onClick={resetFilters} className={ADMIN_BTN_SECONDARY_CLS}>
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>عرض كافة السجلات</span>
                  </button>
                ) : null
              }
            />
          ) : (
            <AdminPanel
              noPadding
              title={
                <span className="inline-flex items-center gap-2">
                  <span>سجل المحاكم والنيابات</span>
                  <span className="font-mono text-xs text-[#C9A24A] tabular-nums">
                    ({filteredEntities.length})
                  </span>
                </span>
              }
              subtitle="اختر أي جهة قضائية لفتح محررها مباشرة أسفل القائمة"
            >
              <div className="divide-y divide-border">
                {filteredEntities.map((entity) => {
                  const missingFields = getMissingEntityFields(entity);
                  const hasCoords = hasVerifiedMapCoordinates(entity);
                  const verMeta = VERIFICATION_STATUS_META[entity.verificationStatus];
                  const isSelected = isFormOpen && editingId === entity.id;
                  const isConfirmingDelete = confirmDeleteId === entity.id;
                  const isRowBusy = busyRowId === entity.id;

                  return (
                    <article
                      key={entity.id}
                      aria-current={isSelected ? "true" : undefined}
                      className={`p-3.5 sm:px-4 sm:py-3.5 transition-colors ${
                        isSelected ? ADMIN_SELECTED_CARD_CLS : "hover:bg-muted/25"
                      }`}
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[11px] font-bold text-muted-foreground tabular-nums">
                              #{entity.orderNum}
                            </span>
                            <button
                              type="button"
                              onClick={() => openEditForm(entity)}
                              className="text-right text-xs sm:text-sm font-extrabold text-foreground hover:text-[#C9A24A] transition-colors"
                            >
                              {entity.name}
                            </button>
                            {isSelected ? (
                              <AdminSelectedIndicator label="مختارة · التحرير بالأسفل" />
                            ) : null}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-muted-foreground">
                            <span className="font-semibold text-foreground/85">
                              {entity.typeLabel}
                            </span>
                            {entity.previousName ? (
                              <>
                                <span>·</span>
                                <span>سابقاً: {entity.previousName}</span>
                              </>
                            ) : null}
                            <span>·</span>
                            <span>
                              {entity.governorate}
                              {entity.district ? ` · ${entity.district}` : ""}
                            </span>
                            <span>·</span>
                            <AdminStatusText
                              label={
                                hasCoords
                                  ? `${Number(entity.latitude).toFixed(4)}, ${Number(entity.longitude).toFixed(4)}`
                                  : "بدون إحداثيات خريطة"
                              }
                              tone={hasCoords ? "gold" : "warning"}
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditForm(entity)}
                            title="تعديل في مكان العمل بالأسفل"
                            className={`inline-flex min-h-[40px] sm:min-h-0 items-center gap-1 rounded-lg border px-3 py-1.5 text-[11px] font-bold transition-colors ${
                              isSelected
                                ? "border-[#C9A24A] bg-[#0F2E36] text-[#C9A24A]"
                                : "border-border bg-background text-foreground hover:border-[#C9A24A]"
                            }`}
                          >
                            <Edit3 className="h-3 w-3" />
                            <span>تعديل</span>
                          </button>

                          <button
                            type="button"
                            disabled={isRowBusy}
                            onClick={() => toggleArchive(entity)}
                            title={entity.isArchived ? "استعادة من الأرشيف" : "أرشفة السجل"}
                            aria-label={entity.isArchived ? "استعادة" : "أرشفة"}
                            className="inline-flex min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded-lg border border-border bg-background p-2 text-muted-foreground transition-colors hover:border-[#C9A24A] hover:text-foreground disabled:opacity-50"
                          >
                            {entity.isArchived ? (
                              <ArchiveRestore className="h-3.5 w-3.5 text-blue-600" />
                            ) : (
                              <Archive className="h-3.5 w-3.5" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDeleteId((cur) => (cur === entity.id ? null : entity.id))
                            }
                            title="حذف نهائي"
                            aria-label={`حذف ${entity.name}`}
                            className="inline-flex min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded-lg border border-red-600/25 bg-red-600/5 p-2 text-red-600 transition-colors hover:bg-red-600/15 dark:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {isConfirmingDelete && (
                        <div className="pt-3">
                          <AdminInlineConfirm
                            message={`تأكيد حذف «${entity.name}» نهائياً؟`}
                            confirmLabel={isDeleting ? "جارٍ الحذف..." : "نعم، احذف"}
                            busy={isDeleting}
                            onConfirm={() => handleConfirmDelete(entity)}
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
          <AdminPanel
            noPadding
            title={editingId ? "تحرير المحكمة / النيابة" : "إضافة محكمة أو نيابة جديدة"}
            subtitle={"بيانات إرشادية مباشرة للزوار"}
            actions={
              <button
                type="button"
                onClick={closeForm}
                disabled={isSaving}
                aria-label="إغلاق لوحة التحرير"
                className="rounded-lg border border-border bg-background p-1.5 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            }
          >
            {/* أزرار القفز السريع لأقسام المحرر الجانبي */}
            <div className="flex flex-wrap items-center gap-1.5 border-b border-border bg-muted/20 px-4 py-2 text-[11px] font-bold">
              <button
                type="button"
                onClick={() =>
                  secBasicRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" })
                }
                className="rounded-md border border-border bg-background px-2.5 py-1 text-foreground hover:border-[#C9A24A]"
              >
                أ-ب التعريف والموقع
              </button>
              <button
                type="button"
                onClick={() =>
                  secMapRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" })
                }
                className="rounded-md border border-border bg-background px-2.5 py-1 text-foreground hover:border-[#C9A24A]"
              >
                الخريطة
              </button>
              <button
                type="button"
                onClick={() =>
                  secJurisRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" })
                }
                className="rounded-md border border-border bg-background px-2.5 py-1 text-foreground hover:border-[#C9A24A]"
              >
                ج-د الاختصاص والدوام
              </button>
            </div>

            <div className="space-y-5 p-4">
              {/* أ. التعريف */}
              <div ref={secBasicRef} className="space-y-3 border-b border-border pb-4">
                <h4 className="flex items-center gap-1.5 text-xs font-extrabold text-[#0F2E36] dark:text-[#C9A24A]">
                  <Building2 className="h-3.5 w-3.5" />
                  <span>أ. التعريف بالجهة القضائية</span>
                </h4>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-bold text-foreground">
                      الاسم الرسمي للجهة *
                    </label>
                    <input
                      ref={(el) => {
                        fieldRefs.current.name = el;
                      }}
                      className={`${ADMIN_INPUT_CLS} ${fieldErrs.name ? FIELD_ERROR_RING : ""}`}
                      placeholder="مثال: محكمة جنوب غرب الأمانة الابتدائية"
                      value={form.name}
                      onChange={(e) => {
                        setForm({ ...form, name: e.target.value });
                        if (fieldErrs.name) setFieldErrs({ ...fieldErrs, name: "" });
                      }}
                    />
                    <FieldErrorText message={fieldErrs.name} />
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-foreground">
                      نوع الجهة *
                    </label>
                    <select
                      className={ADMIN_SELECT_CLS}
                      value={form.type}
                      onChange={(e) => {
                        const nextType = e.target.value as JudicialEntityType;
                        setForm({
                          ...form,
                          type: nextType,
                          typeLabel: ENTITY_TYPE_META[nextType]?.label ?? form.typeLabel,
                        });
                      }}
                    >
                      {(Object.keys(ENTITY_TYPE_META) as JudicialEntityType[]).map((k) => (
                        <option key={k} value={k}>
                          {ENTITY_TYPE_META[k].label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-foreground">
                      المسمى الظاهر للنوع
                    </label>
                    <input
                      className={ADMIN_INPUT_CLS}
                      placeholder="مثال: محكمة ابتدائية"
                      value={form.typeLabel}
                      onChange={(e) => setForm({ ...form, typeLabel: e.target.value })}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-bold text-foreground">
                      الاسم السابق أو المتداول (اختياري)
                    </label>
                    <input
                      className={ADMIN_INPUT_CLS}
                      placeholder="مثال: محكمة جنوب الأمانة الابتدائية سابقاً"
                      value={form.previousName}
                      onChange={(e) => setForm({ ...form, previousName: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              {/* ب. الموقع الجغرافي والخريطة */}
              <div ref={secMapRef} className="space-y-3 border-b border-border pb-4">
                <h4 className="flex items-center gap-1.5 text-xs font-extrabold text-[#0F2E36] dark:text-[#C9A24A]">
                  <MapPin className="h-3.5 w-3.5" />
                  <span>ب. الموقع الجغرافي والإحداثيات</span>
                </h4>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-foreground">
                      المحافظة *
                    </label>
                    <input
                      ref={(el) => {
                        fieldRefs.current.governorate = el;
                      }}
                      className={`${ADMIN_INPUT_CLS} ${fieldErrs.governorate ? FIELD_ERROR_RING : ""}`}
                      placeholder="أمانة العاصمة / صنعاء..."
                      value={form.governorate}
                      onChange={(e) => {
                        setForm({ ...form, governorate: e.target.value });
                        if (fieldErrs.governorate) setFieldErrs({ ...fieldErrs, governorate: "" });
                      }}
                    />
                    <FieldErrorText message={fieldErrs.governorate} />
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-foreground">
                      المديرية *
                    </label>
                    <input
                      ref={(el) => {
                        fieldRefs.current.district = el;
                      }}
                      className={`${ADMIN_INPUT_CLS} ${fieldErrs.district ? FIELD_ERROR_RING : ""}`}
                      placeholder="السبعين والوحدة..."
                      value={form.district}
                      onChange={(e) => {
                        setForm({ ...form, district: e.target.value });
                        if (fieldErrs.district) setFieldErrs({ ...fieldErrs, district: "" });
                      }}
                    />
                    <FieldErrorText message={fieldErrs.district} />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-bold text-foreground">
                      العنوان النصي والوصف الإرشادي للموقع *
                    </label>
                    <input
                      ref={(el) => {
                        fieldRefs.current.address = el;
                      }}
                      className={`${ADMIN_INPUT_CLS} ${fieldErrs.address ? FIELD_ERROR_RING : ""}`}
                      placeholder="صنعاء — شارع العدل، جوار وزارة العدل"
                      value={form.address}
                      onChange={(e) => {
                        setForm({ ...form, address: e.target.value });
                        if (fieldErrs.address) setFieldErrs({ ...fieldErrs, address: "" });
                      }}
                    />
                    <FieldErrorText message={fieldErrs.address} />
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-foreground">
                      خط العرض (Latitude)
                    </label>
                    <input
                      className={`${ADMIN_INPUT_CLS} font-mono tabular-nums`}
                      dir="ltr"
                      placeholder="15.354700"
                      value={form.latitudeInput}
                      onChange={(e) => setForm({ ...form, latitudeInput: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-foreground">
                      خط الطول (Longitude)
                    </label>
                    <input
                      className={`${ADMIN_INPUT_CLS} font-mono tabular-nums`}
                      dir="ltr"
                      placeholder="44.206600"
                      value={form.longitudeInput}
                      onChange={(e) => setForm({ ...form, longitudeInput: e.target.value })}
                    />
                  </div>
                </div>

                <AdminLocationPickerMap
                  latitude={formLatNum}
                  longitude={formLngNum}
                  onConfirmCoordinates={(lat, lng) => {
                    setForm((prev) => ({
                      ...prev,
                      latitudeInput: lat !== null ? String(lat) : "",
                      longitudeInput: lng !== null ? String(lng) : "",
                    }));
                    if (lat !== null && lng !== null) {
                      toast.success(`تم اعتماد الإحداثيات (${lat}, ${lng}) في النموذج`);
                    } else {
                      toast.info("تم مسح الإحداثيات من النموذج");
                    }
                  }}
                />
              </div>

              {/* ج + د. الاختصاص والدوام */}
              <div ref={secJurisRef} className="space-y-3 border-b border-border pb-4">
                <h4 className="flex items-center gap-1.5 text-xs font-extrabold text-[#0F2E36] dark:text-[#C9A24A]">
                  <Scale className="h-3.5 w-3.5" />
                  <span>ج - د. الاختصاص المكاني والنوعي وساعات الدوام</span>
                </h4>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-foreground">
                    الاختصاص المكاني (النطاق الجغرافي المشمول) *
                  </label>
                  <textarea
                    ref={(el) => {
                      fieldRefs.current.spatialJurisdiction = el;
                    }}
                    rows={2}
                    className={`${ADMIN_TEXTAREA_CLS} ${fieldErrs.spatialJurisdiction ? FIELD_ERROR_RING : ""}`}
                    placeholder="مثال: مديريات السبعين والوحدة والأحياء التابعة لهما"
                    value={form.spatialJurisdiction}
                    onChange={(e) => {
                      setForm({ ...form, spatialJurisdiction: e.target.value });
                      if (fieldErrs.spatialJurisdiction) {
                        setFieldErrs({ ...fieldErrs, spatialJurisdiction: "" });
                      }
                    }}
                  />
                  <FieldErrorText message={fieldErrs.spatialJurisdiction} />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold text-foreground">
                    التخصصات النوعية (مدني، أحوال شخصية، تجاري، جزائي، توثيق...)
                  </label>
                  <div className="flex gap-2">
                    <input
                      className={ADMIN_INPUT_CLS}
                      placeholder="تخصص أو أكثر مفصولاً بفاصلة..."
                      value={form.specializationDraft}
                      onChange={(e) => setForm({ ...form, specializationDraft: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addSpecializationTag();
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={addSpecializationTag}
                      className={ADMIN_BTN_SECONDARY_CLS}
                    >
                      إضافة
                    </button>
                  </div>
                  {form.specializations.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {form.specializations.map((spec) => (
                        <span
                          key={spec}
                          className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/50 px-2 py-0.5 text-[11px] font-semibold text-foreground"
                        >
                          {spec}
                          <button
                            type="button"
                            onClick={() => removeSpecializationTag(spec)}
                            className="text-muted-foreground hover:text-destructive"
                            aria-label={`حذف تخصص ${spec}`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-foreground">
                      <Clock className="inline h-3 w-3 ml-1 text-[#C9A24A]" />
                      مواعيد وساعات العمل
                    </label>
                    <input
                      className={ADMIN_INPUT_CLS}
                      placeholder="السبت إلى الأربعاء (8:30 ص – 1:30 م)"
                      value={form.temporalJurisdiction}
                      onChange={(e) => setForm({ ...form, temporalJurisdiction: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-foreground">
                      حالة التأكد من الدوام
                    </label>
                    <select
                      className={ADMIN_SELECT_CLS}
                      value={form.workingHoursStatus}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          workingHoursStatus: e.target.value as WorkingHoursStatus,
                        })
                      }
                    >
                      {(Object.keys(WORKING_HOURS_STATUS_META) as WorkingHoursStatus[]).map((k) => (
                        <option key={k} value={k}>
                          {WORKING_HOURS_STATUS_META[k].label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* شريط التنبيهات والحفظ المثبت أسفل لوحة التحرير */}
            <div className="sticky bottom-0 z-10 space-y-2.5 border-t border-border bg-card/95 px-4 py-3 backdrop-blur-sm">
              {formFeedback && (
                <InlineFeedbackBanner
                  tone={formFeedback.tone}
                  title={formFeedback.title}
                  message={formFeedback.message}
                  onRetry={formFeedback.tone === "error" ? handleSave : undefined}
                  onDismiss={() => setFormFeedback(null)}
                />
              )}
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={isSaving}
                  className={ADMIN_BTN_SECONDARY_CLS}
                >
                  إغلاق / إلغاء
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={isSaving}
                  className={ADMIN_BTN_PRIMARY_CLS}
                >
                  {isSaving ? "جارٍ الحفظ..." : editingId ? "حفظ التعديلات" : "إضافة الجهة القضائية"}
                </button>
              </div>
            </div>
          </AdminPanel>
        }
      />
    </div>
  );
}

import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  DatabaseBackup,
  Download,
  FileJson,
  Loader2,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  BACKUP_TABLE_DEFINITIONS,
  RESET_CONFIRMATION_PHRASE,
  RESET_GROUP_DEFINITIONS,
  executeAdminDatabaseReset,
  exportTablesFromSupabase,
  fetchResetCountsFromSupabase,
  fetchTableCountsFromSupabase,
  importBackupToSupabase,
  parseAndValidateBackup,
  triggerBackupJsonDownload,
  type BackupTableGroup,
  type BackupTableName,
  type DatabaseResetResponse,
  type ImportConflictMode,
  type ParsedBackupValidation,
  type ResetGroupId,
  type TableImportResult,
} from "@/lib/database-backup";
import {
  ADMIN_BTN_DANGER_CLS,
  ADMIN_BTN_PRIMARY_CLS,
  ADMIN_BTN_SECONDARY_CLS,
  ADMIN_INPUT_CLS,
  AdminInlineConfirm,
  AdminPanel,
  AdminStatusText,
  type AdminFormFeedback,
} from "@/components/admin/admin-ui";
import { InlineFeedbackBanner } from "@/components/ui/action-feedback";

const GROUP_LABELS: Record<BackupTableGroup, string> = {
  catalog: "الكتالوج والحاسبات",
  content_knowledge: "المكتبة والدليل وRAG",
  settings_ai: "الإعدادات والذكاء والإعلانات",
  operations: "الاستشارات والطلبات والفواتير",
};

const DEFAULT_RESET_GROUPS: ResetGroupId[] = RESET_GROUP_DEFINITIONS.filter(
  (g) => g.defaultSelected,
).map((g) => g.id);

export function AdminDatabaseBackup({ adminEmail }: { adminEmail?: string }) {
  const qc = useQueryClient();
  const [selectedExportTables, setSelectedExportTables] = useState<BackupTableName[]>(() =>
    BACKUP_TABLE_DEFINITIONS.map((t) => t.name),
  );
  const [exporting, setExporting] = useState(false);

  // استيراد النسخة الاحتياطية
  const [uploadedFileName, setUploadedFileName] = useState("");
  const [validation, setValidation] = useState<ParsedBackupValidation | null>(null);
  const [selectedImportTables, setSelectedImportTables] = useState<BackupTableName[]>([]);
  const [conflictMode, setConflictMode] = useState<ImportConflictMode>("upsert");
  const [confirmImport, setConfirmImport] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<{
    table: string;
    current: number;
    total: number;
  } | null>(null);
  const [importResults, setImportResults] = useState<TableImportResult[] | null>(null);
  const [exportFeedback, setExportFeedback] = useState<AdminFormFeedback | null>(null);
  const [importFeedback, setImportFeedback] = useState<AdminFormFeedback | null>(null);

  // تهيئة قاعدة البيانات (عدا بيانات الأدمن)
  const [selectedResetGroups, setSelectedResetGroups] =
    useState<ResetGroupId[]>(DEFAULT_RESET_GROUPS);
  const [reseedCatalog, setReseedCatalog] = useState(true);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [preparingSafetyBackup, setPreparingSafetyBackup] = useState(false);
  const [safetyBackupFileName, setSafetyBackupFileName] = useState<string | null>(null);
  const [safetyBackupError, setSafetyBackupError] = useState<string | null>(null);
  const [resetConfirmPhrase, setResetConfirmPhrase] = useState("");
  const [resetting, setResetting] = useState(false);
  const [resetFeedback, setResetFeedback] = useState<AdminFormFeedback | null>(null);
  const [resetResult, setResetResult] = useState<DatabaseResetResponse | null>(null);

  const countsQuery = useQuery({
    queryKey: ["admin-database-table-counts"],
    queryFn: fetchTableCountsFromSupabase,
  });

  const resetCountsQuery = useQuery({
    queryKey: ["admin-database-reset-counts"],
    queryFn: fetchResetCountsFromSupabase,
  });

  const tableCounts = useMemo(() => countsQuery.data ?? {}, [countsQuery.data]);
  const totalBackupRows = useMemo(
    () => Object.values(tableCounts).reduce((sum, count) => sum + count, 0),
    [tableCounts],
  );

  const handleRefreshAllCounts = () => {
    void countsQuery.refetch();
    void resetCountsQuery.refetch();
  };

  const toggleExportTable = (name: BackupTableName) => {
    setSelectedExportTables((prev) =>
      prev.includes(name) ? prev.filter((t) => t !== name) : [...prev, name],
    );
  };

  const selectExportGroup = (group: BackupTableGroup | "all" | "none") => {
    if (group === "all") {
      setSelectedExportTables(BACKUP_TABLE_DEFINITIONS.map((t) => t.name));
      return;
    }
    if (group === "none") {
      setSelectedExportTables([]);
      return;
    }
    setSelectedExportTables(
      BACKUP_TABLE_DEFINITIONS.filter((t) => t.group === group).map((t) => t.name),
    );
  };

  const runExportDownload = async (tablesToExport: BackupTableName[]) => {
    if (exporting) return;
    if (tablesToExport.length === 0) {
      setExportFeedback({
        tone: "error",
        message: "يرجى اختيار جدول واحد على الأقل للتصدير.",
        onDismiss: () => setExportFeedback(null),
      });
      toast.error("يرجى اختيار جدول واحد على الأقل للتصدير.");
      return;
    }
    setExporting(true);
    setExportFeedback(null);
    try {
      const { bundle, errors } = await exportTablesFromSupabase(tablesToExport, adminEmail);
      triggerBackupJsonDownload(bundle, "almostashar-backup");

      const totalExported = Object.values(bundle.tableCounts).reduce((s, n) => s + n, 0);
      if (errors.length > 0) {
        const msg = `تم تصدير ${totalExported} سجل مع تعذّر بعض الجداول: ${errors.join(" | ")}`;
        setExportFeedback({
          tone: "warning",
          message: msg,
          onRetry: () => void runExportDownload(tablesToExport),
          onDismiss: () => setExportFeedback(null),
        });
        toast.warning(msg);
      } else {
        const msg = `تم تصدير ${totalExported} سجل من ${tablesToExport.length} جدول بنجاح.`;
        setExportFeedback({
          tone: "success",
          message: msg,
          onDismiss: () => setExportFeedback(null),
        });
        toast.success(msg);
      }
    } catch {
      setExportFeedback({
        tone: "error",
        message: "حدث خطأ أثناء إنشاء ملف النسخة الاحتياطية.",
        onRetry: () => void runExportDownload(tablesToExport),
        onDismiss: () => setExportFeedback(null),
      });
      toast.error("حدث خطأ أثناء إنشاء ملف النسخة الاحتياطية.");
    } finally {
      setExporting(false);
    }
  };

  const handleExportDownload = () => runExportDownload(selectedExportTables);

  const handleQuickFullBackup = () => {
    const allTables = BACKUP_TABLE_DEFINITIONS.map((t) => t.name);
    setSelectedExportTables(allTables);
    return runExportDownload(allTables);
  };

  const handleClearUploadedFile = () => {
    setUploadedFileName("");
    setValidation(null);
    setSelectedImportTables([]);
    setConfirmImport(false);
    setImportResults(null);
    setImportFeedback(null);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportResults(null);
    setImportFeedback(null);
    setConfirmImport(false);
    setUploadedFileName(file.name);
    try {
      const text = await file.text();
      const parsed = parseAndValidateBackup(text);
      setValidation(parsed);
      if (parsed.valid) {
        setSelectedImportTables(parsed.detectedTables.map((t) => t.name));
        toast.success(`تم فحص الملف (${file.name}) بنجاح. راجع الجداول أدناه قبل الاستيراد.`);
      } else {
        setSelectedImportTables([]);
        toast.error(parsed.error || "صيغة الملف غير صالحة");
      }
    } catch {
      setValidation({
        valid: false,
        error: "تعذر قراءة الملف المحدد.",
        detectedTables: [],
        ignoredTables: [],
      });
    } finally {
      e.target.value = "";
    }
  };

  const toggleImportTable = (name: BackupTableName) => {
    setSelectedImportTables((prev) =>
      prev.includes(name) ? prev.filter((t) => t !== name) : [...prev, name],
    );
  };

  const handleExecuteImport = async () => {
    if (importing || !validation?.valid || !validation.bundle) return;
    if (selectedImportTables.length === 0) {
      setImportFeedback({
        tone: "error",
        message: "يرجى تحديد جدول واحد على الأقل للاستيراد.",
        onDismiss: () => setImportFeedback(null),
      });
      toast.error("يرجى تحديد جدول واحد على الأقل للاستيراد.");
      return;
    }

    setConfirmImport(false);
    setImporting(true);
    setImportResults(null);
    setImportFeedback(null);
    try {
      const results = await importBackupToSupabase(
        validation.bundle,
        selectedImportTables,
        conflictMode,
        (table, current, total) => setImportProgress({ table, current, total }),
      );
      setImportResults(results);
      const failedCount = results.filter((r) => Boolean(r.error)).length;
      const importedRows = results.reduce((acc, r) => acc + r.imported, 0);

      if (failedCount === 0) {
        const msg = `تم استيراد ${importedRows} سجل بنجاح عبر ${results.length} جداول.`;
        setImportFeedback({
          tone: "success",
          message: msg,
          onDismiss: () => setImportFeedback(null),
        });
        toast.success(msg);
      } else {
        const msg = `تم استيراد ${importedRows} سجل مع ملاحظات في ${failedCount} جدول. راجع التقرير أدناه.`;
        setImportFeedback({
          tone: "warning",
          message: msg,
          onDismiss: () => setImportFeedback(null),
        });
        toast.warning(msg);
      }

      void qc.invalidateQueries();
      handleRefreshAllCounts();
    } catch {
      setImportFeedback({
        tone: "error",
        message: "تعذر إتمام عملية استيراد قاعدة البيانات.",
        onRetry: () => void handleExecuteImport(),
        onDismiss: () => setImportFeedback(null),
      });
      toast.error("تعذر إتمام عملية استيراد قاعدة البيانات.");
    } finally {
      setImporting(false);
      setImportProgress(null);
    }
  };

  // =========================================================================
  // دوال تهيئة قاعدة البيانات (عدا بيانات الأدمن)
  // =========================================================================
  const toggleResetGroup = (id: ResetGroupId) => {
    setSelectedResetGroups((prev) =>
      prev.includes(id) ? prev.filter((g) => g !== id) : [...prev, id],
    );
  };

  const runPreResetSafetyBackup = async () => {
    setPreparingSafetyBackup(true);
    setSafetyBackupError(null);
    try {
      const allTables = BACKUP_TABLE_DEFINITIONS.map((t) => t.name);
      const { bundle } = await exportTablesFromSupabase(allTables, adminEmail);
      const fileName = triggerBackupJsonDownload(bundle, "almostashar-pre-reset");
      setSafetyBackupFileName(fileName);
      toast.success(`تم تنزيل نسخة الأمان التلقائية (${fileName}) قبل التهيئة.`);
    } catch {
      setSafetyBackupError("تعذّر تصدير نسخة الأمان التلقائية؛ يرجى إعادة المحاولة قبل المتابعة.");
      toast.error("تعذّر تصدير نسخة الأمان التلقائية.");
    } finally {
      setPreparingSafetyBackup(false);
    }
  };

  const handleOpenResetConfirmation = async () => {
    if (selectedResetGroups.length === 0) {
      setResetFeedback({
        tone: "error",
        message: "يرجى اختيار مجموعة بيانات واحدة على الأقل قبل تهيئة قاعدة البيانات.",
        onDismiss: () => setResetFeedback(null),
      });
      toast.error("يرجى اختيار مجموعة بيانات واحدة على الأقل.");
      return;
    }

    setResetFeedback(null);
    setResetResult(null);
    setResetConfirmPhrase("");
    setSafetyBackupFileName(null);
    setSafetyBackupError(null);
    setResetDialogOpen(true);

    // تصدير وتنزيل نسخة الأمان التلقائية فور فتح تأكيد التهيئة
    await runPreResetSafetyBackup();
  };

  const handleCancelReset = () => {
    if (resetting) return;
    setResetDialogOpen(false);
    setResetConfirmPhrase("");
    setSafetyBackupError(null);
  };

  const canConfirmReset =
    Boolean(safetyBackupFileName) &&
    !preparingSafetyBackup &&
    !resetting &&
    selectedResetGroups.length > 0 &&
    resetConfirmPhrase.trim() === RESET_CONFIRMATION_PHRASE;

  const handleExecuteDatabaseReset = async () => {
    if (!canConfirmReset) return;
    setResetting(true);
    setResetFeedback(null);
    try {
      const res = await executeAdminDatabaseReset({
        groups: selectedResetGroups,
        confirmationPhrase: resetConfirmPhrase.trim(),
        reseedCatalog,
      });

      if (!res.ok) {
        const msg = res.error || "تعذّر تنفيذ تهيئة قاعدة البيانات.";
        setResetFeedback({
          tone: "error",
          message: msg,
          onDismiss: () => setResetFeedback(null),
        });
        toast.error(msg);
        return;
      }

      setResetResult(res);
      setResetDialogOpen(false);
      setResetConfirmPhrase("");

      const failedTables = res.results.filter((r) => Boolean(r.error)).length;
      const summaryMsg =
        failedTables > 0
          ? `تمت التهيئة الجزئية: حذف ${res.totalDeletedRows} سجل مع ملاحظات في ${failedTables} جدول، مع حماية ${res.preservedAdminCount} حساب أدمن.`
          : `تمت تهيئة قاعدة البيانات بنجاح: حذف ${res.totalDeletedRows} سجل${res.deletedAuthUsers > 0 ? ` و${res.deletedAuthUsers} حساب مستخدم عادي` : ""}، مع الحفاظ الكامل على ${res.preservedAdminCount} حساب أدمن.`;

      setResetFeedback({
        tone: failedTables > 0 || res.warnings.length > 0 ? "warning" : "success",
        message: summaryMsg,
        onDismiss: () => setResetFeedback(null),
      });
      if (failedTables > 0 || res.warnings.length > 0) {
        toast.warning(summaryMsg);
      } else {
        toast.success(summaryMsg);
      }

      void qc.invalidateQueries();
      handleRefreshAllCounts();
    } catch {
      const msg = "حدث خطأ غير متوقع أثناء الاتصال بالخادم لتنفيذ التهيئة.";
      setResetFeedback({
        tone: "error",
        message: msg,
        onDismiss: () => setResetFeedback(null),
      });
      toast.error(msg);
    } finally {
      setResetting(false);
    }
  };

  const resetGroupCounts = resetCountsQuery.data?.groupCounts;
  const protectedAdminCount = resetCountsQuery.data?.adminCount ?? 1;

  return (
    <div className="space-y-4">
      {/* ================================================================= */}
      {/* شريط الإجراءات السريعة لقاعدة البيانات                              */}
      {/* ================================================================= */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-3 rounded-xl border border-border bg-card px-3.5 sm:px-4 py-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0F2E36] text-[#C9A24A]">
            <DatabaseBackup className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-foreground break-words">
              مركز النسخ الاحتياطي والتهيئة الآمنة ({BACKUP_TABLE_DEFINITIONS.length} جدولاً)
            </p>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              إجمالي السجلات القابلة للنسخ:{" "}
              <strong className="text-foreground">{totalBackupRows}</strong> · حسابات الأدمن
              المحمية:{" "}
              <strong className="text-emerald-700 dark:text-emerald-400">
                {protectedAdminCount}
              </strong>
            </p>
          </div>
        </div>

        <div className="grid w-full grid-cols-1 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
          <button
            type="button"
            onClick={() => void handleQuickFullBackup()}
            disabled={exporting}
            className={`w-full sm:w-auto ${ADMIN_BTN_PRIMARY_CLS}`}
          >
            {exporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            <span>{exporting ? "جارٍ التصدير..." : "نسخة احتياطية كاملة الآن"}</span>
          </button>
          <button
            type="button"
            onClick={handleRefreshAllCounts}
            aria-label="تحديث كافة الإحصاءات"
            className={`w-full sm:w-auto ${ADMIN_BTN_SECONDARY_CLS}`}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${countsQuery.isFetching || resetCountsQuery.isFetching ? "animate-spin" : ""}`}
            />
            <span>تحديث الأعداد</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
        {/* ================================================================= */}
        {/* القسم الأول: تصدير قاعدة البيانات (Export JSON)                   */}
        {/* ================================================================= */}
        <AdminPanel
          title="تصدير قاعدة البيانات (Export)"
          subtitle="تنزيل نسخة احتياطية كاملة أو انتقائية بصيغة JSON القياسية (مع دعم تجاوز حد 1000 سجل)."
          noPadding
          actions={
            <button
              type="button"
              onClick={() => void countsQuery.refetch()}
              aria-label="تحديث أعداد السجلات"
              className={ADMIN_BTN_SECONDARY_CLS}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${countsQuery.isFetching ? "animate-spin" : ""}`}
              />
            </button>
          }
        >
          <div className="p-3.5 border-b border-border flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => selectExportGroup("all")}
              className="rounded-md border border-border px-2.5 py-1 text-[11px] font-bold hover:border-[#C9A24A]"
            >
              تحديد الكل ({BACKUP_TABLE_DEFINITIONS.length})
            </button>
            <button
              type="button"
              onClick={() => selectExportGroup("none")}
              className="rounded-md border border-border px-2.5 py-1 text-[11px] font-bold hover:border-[#C9A24A]"
            >
              إلغاء التحديد
            </button>
            {(Object.keys(GROUP_LABELS) as BackupTableGroup[]).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => selectExportGroup(g)}
                className="rounded-md border border-border px-2.5 py-1 text-[11px] font-bold text-muted-foreground hover:text-foreground hover:border-[#C9A24A]"
              >
                {GROUP_LABELS[g]}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
            <table className="w-full text-right text-xs border-collapse">
              <thead className="sticky top-0 bg-muted/95 backdrop-blur-xs">
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2 px-2.5 sm:px-4 w-10">تضمين</th>
                  <th className="py-2 px-2 sm:px-3 font-bold">الجدول</th>
                  <th className="hidden sm:table-cell py-2 px-3 font-bold">الاسم البرمجي</th>
                  <th className="py-2 px-2.5 sm:px-4 font-bold text-left">السجلات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {BACKUP_TABLE_DEFINITIONS.map((def) => {
                  const checked = selectedExportTables.includes(def.name);
                  return (
                    <tr
                      key={def.name}
                      onClick={() => toggleExportTable(def.name)}
                      className="cursor-pointer hover:bg-muted/30"
                    >
                      <td className="py-2.5 px-2.5 sm:px-4">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleExportTable(def.name)}
                          onClick={(e) => e.stopPropagation()}
                          aria-label={`تصدير ${def.label}`}
                          className="h-4 w-4 accent-[#C9A24A]"
                        />
                      </td>
                      <td className="py-2.5 px-2 sm:px-3">
                        <p className="font-bold text-foreground">{def.label}</p>
                        <p className="text-[10px] text-muted-foreground">{def.description}</p>
                      </td>
                      <td
                        className="hidden sm:table-cell py-2.5 px-3 font-mono text-[11px] text-muted-foreground"
                        dir="ltr"
                      >
                        {def.name}
                      </td>
                      <td className="py-2.5 px-2.5 sm:px-4 text-left font-mono font-bold tabular-nums">
                        {tableCounts[def.name] ?? 0}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="border-t border-border p-3.5 sm:p-4 space-y-3 bg-muted/20">
            {exportFeedback ? (
              <InlineFeedbackBanner
                tone={exportFeedback.tone}
                message={exportFeedback.message}
                onRetry={exportFeedback.onRetry}
                onDismiss={exportFeedback.onDismiss}
              />
            ) : null}

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <span className="text-xs text-muted-foreground tabular-nums">
                الجداول المختارة:{" "}
                <strong className="text-foreground">{selectedExportTables.length}</strong> من{" "}
                {BACKUP_TABLE_DEFINITIONS.length}
              </span>
              <button
                type="button"
                onClick={() => void handleExportDownload()}
                disabled={exporting || selectedExportTables.length === 0}
                className={`w-full sm:w-auto ${ADMIN_BTN_PRIMARY_CLS}`}
              >
                <Download className="h-3.5 w-3.5" />
                <span>{exporting ? "جارٍ تجهيز النسخة..." : "تصدير وتنزيل JSON"}</span>
              </button>
            </div>
          </div>
        </AdminPanel>

        {/* ================================================================= */}
        {/* القسم الثاني: استيراد قاعدة البيانات (Import & Merge JSON)        */}
        {/* ================================================================= */}
        <AdminPanel
          title="استيراد واستعادة البيانات (Import)"
          subtitle="ارفع ملف JSON مُصدَّر سابقاً لمعاينة السجلات والتحقق منها قبل الكتابة في القاعدة."
          actions={
            uploadedFileName ? (
              <button
                type="button"
                onClick={handleClearUploadedFile}
                disabled={importing}
                className={ADMIN_BTN_SECONDARY_CLS}
              >
                <X className="h-3.5 w-3.5" />
                <span>إزالة الملف</span>
              </button>
            ) : null
          }
        >
          <div className="space-y-4">
            <label className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border p-6 text-center cursor-pointer hover:border-[#C9A24A] transition-colors">
              <FileJson className="h-7 w-7 text-[#0F2E36] dark:text-[#C9A24A]" />
              <div>
                <p className="text-xs font-extrabold text-foreground">
                  {uploadedFileName
                    ? `الملف المحدد: ${uploadedFileName}`
                    : "اضغط لاختيار ملف النسخة الاحتياطية (.json)"}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  يُفحص الملف محلياً وتُعرض تفاصيل كل جدول قبل تنفيذ الاستيراد
                </p>
              </div>
              <input
                type="file"
                accept=".json,application/json"
                onChange={(e) => void handleFileUpload(e)}
                className="hidden"
              />
            </label>

            {validation && !validation.valid ? (
              <div className="flex items-start gap-2 rounded-lg border border-red-500/35 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-400 font-bold">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{validation.error}</span>
              </div>
            ) : null}

            {validation?.valid && validation.bundle ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground border-b border-border pb-2">
                  <span>
                    الإصدار:{" "}
                    <strong className="text-foreground">{validation.bundle.schemaVersion}</strong>
                  </span>
                  <span className="tabular-nums">
                    تاريخ النسخة:{" "}
                    <strong className="text-foreground">
                      {new Date(validation.bundle.exportedAt).toLocaleString("ar-YE")}
                    </strong>
                  </span>
                </div>

                {validation.ignoredTables.length > 0 ? (
                  <div className="flex items-start gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 p-2.5 text-[11px] text-amber-800 dark:text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    <span>
                      تم تجاهل جداول غير مدعومة أو محمية في الملف:{" "}
                      <strong className="font-mono" dir="ltr">
                        {validation.ignoredTables.join(", ")}
                      </strong>
                    </span>
                  </div>
                ) : null}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setConflictMode("upsert")}
                    className={`rounded-lg border p-2.5 text-right text-xs transition-colors ${
                      conflictMode === "upsert"
                        ? "border-[#C9A24A] bg-[#0F2E36]/5 dark:bg-[#C9A24A]/10 font-extrabold text-foreground"
                        : "border-border text-muted-foreground"
                    }`}
                  >
                    <p>دمج وتحديث السجلات (Upsert)</p>
                    <p className="text-[10px] font-normal mt-0.5">
                      يحدّث السجلات المطابقة ويضيف السجلات الجديدة
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setConflictMode("insert_ignore")}
                    className={`rounded-lg border p-2.5 text-right text-xs transition-colors ${
                      conflictMode === "insert_ignore"
                        ? "border-[#C9A24A] bg-[#0F2E36]/5 dark:bg-[#C9A24A]/10 font-extrabold text-foreground"
                        : "border-border text-muted-foreground"
                    }`}
                  >
                    <p>إضافة الجديد فقط (Skip Existing)</p>
                    <p className="text-[10px] font-normal mt-0.5">
                      يتجاهل السجلات الموجودة مسبقاً دون تعديلها
                    </p>
                  </button>
                </div>

                <div className="overflow-x-auto max-h-56 overflow-y-auto rounded-lg border border-border">
                  <table className="w-full text-right text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-border bg-muted/40 text-muted-foreground">
                        <th className="py-2 px-3 w-8">اختيار</th>
                        <th className="py-2 px-3 font-bold">الجدول</th>
                        <th className="py-2 px-3 font-bold text-left">السجلات بالملف</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {validation.detectedTables.map((t) => {
                        const checked = selectedImportTables.includes(t.name);
                        return (
                          <tr key={t.name} className="hover:bg-muted/30">
                            <td className="py-2 px-3">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleImportTable(t.name)}
                                className="h-4 w-4 accent-[#C9A24A]"
                              />
                            </td>
                            <td className="py-2 px-3 font-bold text-foreground">
                              {t.label}{" "}
                              <span
                                className="font-mono text-[10px] text-muted-foreground"
                                dir="ltr"
                              >
                                ({t.name})
                              </span>
                            </td>
                            <td className="py-2 px-3 text-left font-mono font-bold tabular-nums">
                              {t.rowCount}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {importProgress ? (
                  <p className="text-xs font-bold text-[#0F2E36] dark:text-[#C9A24A] tabular-nums">
                    جارٍ استيراد جدول ({importProgress.table}) — {importProgress.current} من{" "}
                    {importProgress.total}...
                  </p>
                ) : null}

                {confirmImport ? (
                  <AdminInlineConfirm
                    tone="warning"
                    message={`تأكيد استيراد ${selectedImportTables.length} جدول بوضع (${conflictMode === "upsert" ? "دمج وتحديث" : "إضافة الجديد فقط"})؟`}
                    confirmLabel="نعم، نفّذ الاستيراد"
                    busy={importing}
                    onCancel={() => setConfirmImport(false)}
                    onConfirm={() => void handleExecuteImport()}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmImport(true)}
                    disabled={importing || selectedImportTables.length === 0}
                    className={`${ADMIN_BTN_PRIMARY_CLS} w-full py-2.5`}
                  >
                    <Upload className="h-4 w-4" />
                    <span>
                      {importing
                        ? "جارٍ الاستيراد إلى قاعدة البيانات..."
                        : `تنفيذ استيراد (${selectedImportTables.length}) جداول`}
                    </span>
                  </button>
                )}
                {importFeedback ? (
                  <InlineFeedbackBanner
                    tone={importFeedback.tone}
                    message={importFeedback.message}
                    onRetry={importFeedback.onRetry}
                    onDismiss={importFeedback.onDismiss}
                  />
                ) : null}
              </div>
            ) : null}

            {importResults ? (
              <div className="rounded-lg border border-border bg-background p-3.5 space-y-2">
                <p className="text-xs font-extrabold text-foreground">تقرير الاستيراد النهائي:</p>
                <div className="divide-y divide-border/60 text-xs">
                  {importResults.map((res) => (
                    <div key={res.table} className="flex items-center justify-between gap-2 py-1.5">
                      <span className="font-bold text-foreground">{res.label}</span>
                      {res.error ? (
                        <span className="text-[11px] text-red-600 dark:text-red-400 font-bold">
                          {res.error}
                        </span>
                      ) : (
                        <AdminStatusText
                          tone="success"
                          label={`${res.imported} / ${res.attempted}`}
                          icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </AdminPanel>
      </div>

      {/* ================================================================= */}
      {/* القسم الثالث: تهيئة قاعدة البيانات (عدا بيانات الأدمن)              */}
      {/* ================================================================= */}
      <AdminPanel
        title="تهيئة قاعدة البيانات (عدا بيانات الأدمن)"
        subtitle="تفريغ مجموعات البيانات المختارة وإعادة تصفير البيئة التشغيلية مع حماية قطعية لحسابات وصلاحيات الإدارة."
        className="border-red-500/35"
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedResetGroups(DEFAULT_RESET_GROUPS)}
              disabled={resetting}
              className="rounded-md border border-border bg-background px-2.5 py-1 text-[11px] font-bold hover:border-[#C9A24A]"
            >
              الاختيار الموصى به
            </button>
            <button
              type="button"
              onClick={() => setSelectedResetGroups(RESET_GROUP_DEFINITIONS.map((g) => g.id))}
              disabled={resetting}
              className="rounded-md border border-border bg-background px-2.5 py-1 text-[11px] font-bold hover:border-red-500/60"
            >
              تحديد الكل
            </button>
            <button
              type="button"
              onClick={() => setSelectedResetGroups([])}
              disabled={resetting}
              className="rounded-md border border-border bg-background px-2.5 py-1 text-[11px] font-bold text-muted-foreground hover:text-foreground"
            >
              إلغاء التحديد
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          {/* شارة الحماية الدائمة للأدمن */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-600/30 bg-emerald-500/10 px-3.5 py-2.5">
            <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-800 dark:text-emerald-300">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>
                حسابات وصلاحيات الأدمن محمية دائماً ولن تُحذف (جدول user_roles وملفات وحسابات الأدمن
                مستثناة نهائياً)
              </span>
            </div>
            <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 tabular-nums">
              الحسابات الإدارية المحفوظة: {protectedAdminCount}
            </span>
          </div>

          {/* شبكة اختيار مجموعات التهيئة يدوياً */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
            {RESET_GROUP_DEFINITIONS.map((group) => {
              const checked = selectedResetGroups.includes(group.id);
              const count = resetGroupCounts?.[group.id];
              return (
                <label
                  key={group.id}
                  className={`flex items-start gap-2.5 rounded-xl border p-3 cursor-pointer transition-colors ${
                    checked
                      ? "border-red-500/50 bg-red-500/[0.06] dark:bg-red-500/10"
                      : "border-border bg-background hover:border-[#C9A24A]/60"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={resetting}
                    onChange={() => toggleResetGroup(group.id)}
                    aria-label={`تهيئة مجموعة ${group.label}`}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-red-600"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-foreground">{group.label}</span>
                      <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-bold text-foreground tabular-nums">
                        {typeof count === "number" ? `${count} سجل` : "..."}
                      </span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-muted-foreground">
                      {group.description}
                    </p>
                  </div>
                </label>
              );
            })}
          </div>

          {/* خيار إعادة تهيئة الكتالوج الافتراضي عند تحديد مجموعة الكتالوج والإعدادات */}
          {selectedResetGroups.includes("catalog_settings") ? (
            <label className="flex items-center gap-2.5 rounded-lg border border-[#C9A24A]/40 bg-[#0F2E36]/[0.04] dark:bg-[#C9A24A]/10 px-3.5 py-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={reseedCatalog}
                disabled={resetting}
                onChange={(e) => setReseedCatalog(e.target.checked)}
                className="h-4 w-4 accent-[#C9A24A]"
              />
              <span className="text-xs font-bold text-foreground">
                إعادة تهيئة الأقسام والبطاقات الافتراضية تلقائياً بعد المسح (يمنع بقاء الصفحة
                الرئيسية فارغة)
              </span>
            </label>
          ) : null}

          {resetFeedback ? (
            <InlineFeedbackBanner
              tone={resetFeedback.tone}
              message={resetFeedback.message}
              onDismiss={resetFeedback.onDismiss}
            />
          ) : null}

          {/* زر فتح تأكيد التهيئة أو لوحة التأكيد ذات الخطوتين */}
          {!resetDialogOpen ? (
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-3 rounded-xl border border-red-500/25 bg-red-500/[0.04] px-3.5 sm:px-4 py-3">
              <div className="min-w-0 space-y-0.5">
                <p className="text-xs font-extrabold text-red-700 dark:text-red-400">
                  المجموعات المحددة للتهيئة: {selectedResetGroups.length} من{" "}
                  {RESET_GROUP_DEFINITIONS.length}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  عند الضغط سيتم تلقائياً تصدير نسخة أمان كاملة (JSON) ثم مطالبتك بكتابة كلمة «
                  {RESET_CONFIRMATION_PHRASE}» قبل التنفيذ.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleOpenResetConfirmation()}
                disabled={resetting || selectedResetGroups.length === 0}
                className={`w-full sm:w-auto ${ADMIN_BTN_DANGER_CLS} min-h-[44px] px-4 font-extrabold`}
              >
                <Trash2 className="h-4 w-4 shrink-0" />
                <span>تهيئة قاعدة البيانات (عدا الأدمن)</span>
              </button>
            </div>
          ) : (
            <div
              role="region"
              aria-label="تأكيد تهيئة قاعدة البيانات"
              className="space-y-3.5 rounded-xl border-2 border-red-500/45 bg-red-500/[0.06] p-3.5 sm:p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2 min-w-0">
                  <AlertTriangle className="h-5 w-5 shrink-0 text-red-600 dark:text-red-400 mt-0.5" />
                  <div className="min-w-0">
                    <h4 className="text-xs font-extrabold text-red-700 dark:text-red-400">
                      تأكيد أمني ثنائي قبل تهيئة قاعدة البيانات
                    </h4>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      سيتم مسح بيانات {selectedResetGroups.length} مجموعات محددة بشكل نهائي مع
                      استثناء جميع بيانات وحسابات الأدمن.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCancelReset}
                  disabled={resetting}
                  aria-label="إغلاق لوحة التأكيد"
                  className="shrink-0 rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* الخطوة 1: حالة نسخة الأمان التلقائية */}
              <div className="rounded-lg border border-border bg-background p-3 space-y-2">
                <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2">
                  <span className="text-xs font-bold text-foreground">
                    1. نسخة الأمان التلقائية قبل المسح (إلزامية)
                  </span>
                  <div className="min-w-0 break-all">
                    {preparingSafetyBackup ? (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0F2E36] dark:text-[#C9A24A]">
                        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                        <span>جارٍ تصدير وتنزيل نسخة الأمان...</span>
                      </span>
                    ) : safetyBackupFileName ? (
                      <AdminStatusText
                        tone="success"
                        label={`تم التنزيل: ${safetyBackupFileName}`}
                        icon={<CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
                      />
                    ) : (
                      <AdminStatusText tone="danger" label="لم يكتمل التنزيل" />
                    )}
                  </div>
                </div>

                {safetyBackupError ? (
                  <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2 text-[11px] text-red-700 dark:text-red-400">
                    <span>{safetyBackupError}</span>
                    <button
                      type="button"
                      onClick={() => void runPreResetSafetyBackup()}
                      disabled={preparingSafetyBackup}
                      className={`w-full sm:w-auto ${ADMIN_BTN_SECONDARY_CLS}`}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>إعادة تصدير نسخة الأمان</span>
                    </button>
                  </div>
                ) : null}
              </div>

              {/* الخطوة 2: كتابة كلمة التأكيد "تهيئة" */}
              <div className="rounded-lg border border-border bg-background p-3 space-y-2">
                <label
                  htmlFor="database-reset-confirm-input"
                  className="block text-xs font-bold text-foreground"
                >
                  2. اكتب كلمة{" "}
                  <span className="rounded bg-red-500/15 px-1.5 py-0.5 font-extrabold text-red-700 dark:text-red-400">
                    {RESET_CONFIRMATION_PHRASE}
                  </span>{" "}
                  لتفعيل زر التنفيذ النهائي:
                </label>
                <input
                  id="database-reset-confirm-input"
                  type="text"
                  value={resetConfirmPhrase}
                  disabled={resetting || preparingSafetyBackup}
                  onChange={(e) => setResetConfirmPhrase(e.target.value)}
                  placeholder={`اكتب كلمة: ${RESET_CONFIRMATION_PHRASE}`}
                  autoComplete="off"
                  className={ADMIN_INPUT_CLS}
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCancelReset}
                  disabled={resetting}
                  className={`w-full sm:w-auto ${ADMIN_BTN_SECONDARY_CLS}`}
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={() => void handleExecuteDatabaseReset()}
                  disabled={!canConfirmReset}
                  className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-red-700 disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  {resetting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Trash2 className="h-4 w-4" />
                  )}
                  <span>
                    {resetting ? "جارٍ تهيئة قاعدة البيانات..." : "تأكيد تنفيذ التهيئة الآن"}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* تقرير نتائج التهيئة بعد التنفيذ */}
          {resetResult ? (
            <div className="rounded-xl border border-border bg-background p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
                <p className="text-xs font-extrabold text-foreground">
                  تقرير تهيئة قاعدة البيانات النهائي
                </p>
                <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold tabular-nums">
                  <span className="text-red-700 dark:text-red-400">
                    السجلات المحذوفة: {resetResult.totalDeletedRows}
                  </span>
                  <span className="text-amber-700 dark:text-amber-400">
                    حسابات المستخدمين المحذوفة: {resetResult.deletedAuthUsers}
                  </span>
                  <span className="text-emerald-700 dark:text-emerald-400">
                    حسابات الأدمن المحفوظة: {resetResult.preservedAdminCount}
                  </span>
                </div>
              </div>

              {resetResult.reseededCatalog ? (
                <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                  تمت إعادة تهيئة الأقسام وبطاقات الخدمات الافتراضية تلقائياً لضمان استمرار عمل
                  الواجهة الرئيسية.
                </p>
              ) : null}

              {resetResult.warnings.length > 0 ? (
                <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-2.5 space-y-1 text-[11px] text-amber-800 dark:text-amber-300">
                  {resetResult.warnings.map((w, idx) => (
                    <p key={idx} className="font-semibold">
                      • {w}
                    </p>
                  ))}
                </div>
              ) : null}

              <div className="divide-y divide-border/60 text-xs max-h-60 overflow-y-auto">
                {resetResult.results.map((item) => (
                  <div key={item.table} className="flex items-center justify-between gap-2 py-1.5">
                    <span className="font-bold text-foreground">
                      {item.label}{" "}
                      <span className="font-mono text-[10px] text-muted-foreground" dir="ltr">
                        ({item.table})
                      </span>
                    </span>
                    {item.error ? (
                      <span className="text-[11px] font-bold text-red-600 dark:text-red-400">
                        {item.error}
                      </span>
                    ) : (
                      <AdminStatusText
                        tone="success"
                        label={`تم حذف ${item.deleted}`}
                        icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </AdminPanel>
    </div>
  );
}

import { supabase } from "@/integrations/supabase/client";

export type BackupTableGroup = "catalog" | "content_knowledge" | "settings_ai" | "operations";

export interface BackupTableDefinition {
  name: BackupTableName;
  label: string;
  group: BackupTableGroup;
  conflictKey: "id" | "key" | "request_id";
  description: string;
}

export type BackupTableName =
  | "sections"
  | "cards"
  | "content"
  | "banners"
  | "calculators"
  | "calculator_versions"
  | "judicial_entities"
  | "lawyers"
  | "knowledge_sources"
  | "app_settings"
  | "notifications"
  | "notification_deliveries"
  | "user_sessions"
  | "consultations"
  | "deed_audits"
  | "requests"
  | "lawsuit_drafts"
  | "feedback"
  | "platform_reviews"
  | "videos"
  | "posts"
  | "clients"
  | "legal_cases"
  | "hearings"
  | "case_events"
  | "documents"
  | "document_versions"
  | "invoices"
  | "invoice_items"
  | "payments";

export const BACKUP_TABLE_DEFINITIONS: BackupTableDefinition[] = [
  {
    name: "sections",
    label: "الأقسام الرئيسية",
    group: "catalog",
    conflictKey: "id",
    description: "هيكل الأقسام في الصفحة الرئيسية والتصفح",
  },
  {
    name: "cards",
    label: "بطاقات الخدمات",
    group: "catalog",
    conflictKey: "id",
    description: "بطاقات الخدمات القانونية والترتيب والأيقونات",
  },
  {
    name: "calculators",
    label: "الحاسبات القانونية",
    group: "catalog",
    conflictKey: "id",
    description: "تعريفات ومعادلات الحاسبات القانونية",
  },
  {
    name: "calculator_versions",
    label: "إصدارات الحاسبات",
    group: "catalog",
    conflictKey: "id",
    description: "سجل الإصدارات والاختبارات القبلية للحاسبات",
  },
  {
    name: "content",
    label: "القوانين والعقود والبحوث",
    group: "content_knowledge",
    conflictKey: "id",
    description: "المكتبة القانونية ونماذج العقود والدراسات",
  },
  {
    name: "knowledge_sources",
    label: "قاعدة المعرفة (RAG)",
    group: "content_knowledge",
    conflictKey: "id",
    description: "مصادر ومقاطع المعرفة لمحرك الذكاء الاصطناعي",
  },
  {
    name: "judicial_entities",
    label: "دليل المحاكم والنيابات",
    group: "content_knowledge",
    conflictKey: "id",
    description: "المحاكم والنيابات وإحداثياتها الجغرافية",
  },
  {
    name: "lawyers",
    label: "دليل المحامين المعتمدين",
    group: "content_knowledge",
    conflictKey: "id",
    description: "ملفات المحامين والمستشارين القانونيين",
  },
  {
    name: "videos",
    label: "فيديوهات المركز الإعلامي",
    group: "content_knowledge",
    conflictKey: "id",
    description: "مقاطع الفيديو والشورتات التوعوية القانونية",
  },
  {
    name: "posts",
    label: "منشورات المركز الإعلامي",
    group: "content_knowledge",
    conflictKey: "id",
    description: "المقالات والمنشورات القانونية التوعوية",
  },
  {
    name: "banners",
    label: "البانرات الإعلانية",
    group: "settings_ai",
    conflictKey: "id",
    description: "شرائح الإعلان في أعلى الصفحة الرئيسية",
  },
  {
    name: "app_settings",
    label: "إعدادات المنصة والذكاء",
    group: "settings_ai",
    conflictKey: "key",
    description: "البرومبتات، إعدادات AI، طرق الدفع، وبيانات التواصل",
  },
  {
    name: "notifications",
    label: "الإشعارات العامة",
    group: "settings_ai",
    conflictKey: "id",
    description: "التنبيهات العامة المرسلة لمستخدمي المنصة",
  },
  {
    name: "notification_deliveries",
    label: "سجلات استلام وقراءة الإشعارات",
    group: "settings_ai",
    conflictKey: "id",
    description: "حالة تسليم وقراءة الإشعارات لكل مستخدم",
  },
  {
    name: "user_sessions",
    label: "جلسات المستخدمين النشطة",
    group: "settings_ai",
    conflictKey: "id",
    description: "سجل الجلسات والأجهزة النشطة وإلغائها",
  },
  {
    name: "consultations",
    label: "الاستشارات القانونية",
    group: "operations",
    conflictKey: "id",
    description: "طلبات الاستشارات وحالات الدفع والآراء القانونية",
  },
  {
    name: "deed_audits",
    label: "فحص البصائر والعقود",
    group: "operations",
    conflictKey: "id",
    description: "طلبات فحص وتدقيق البصائر والعقود العقارية",
  },
  {
    name: "requests",
    label: "طلبات الخدمات",
    group: "operations",
    conflictKey: "id",
    description: "طلبات الخدمات القانونية المقدمة من المستخدمين",
  },
  {
    name: "lawsuit_drafts",
    label: "مسودات الدعاوى",
    group: "operations",
    conflictKey: "request_id",
    description: "مسودات صحائف الدعاوى المعتمدة والمرتبطة بطلبات الخدمات",
  },
  {
    name: "feedback",
    label: "الشكاوى والمقترحات",
    group: "operations",
    conflictKey: "id",
    description: "مقترحات وشكاوى الجمهور وردود الإدارة عليها",
  },
  {
    name: "platform_reviews",
    label: "تقييمات المنصة",
    group: "operations",
    conflictKey: "id",
    description: "تقييمات وآراء المستفيدين حول خدمات المنصة",
  },
  {
    name: "clients",
    label: "سجل الموكلين المؤسسي",
    group: "operations",
    conflictKey: "id",
    description: "بيانات الموكلين وتعارض المصالح وربط المحامي",
  },
  {
    name: "legal_cases",
    label: "ملفات القضايا القانونية",
    group: "operations",
    conflictKey: "id",
    description: "القضايا المرفوعة وأرقام المكتب والمحاكم والخصوم",
  },
  {
    name: "hearings",
    label: "جدول الجلسات القضائية",
    group: "operations",
    conflictKey: "id",
    description: "مواعيد الجلسات وملخصات المحاضر والإجراءات",
  },
  {
    name: "case_events",
    label: "سجل أحداث القضايا",
    group: "operations",
    conflictKey: "id",
    description: "التسلسل الزمني لتحديثات القضايا والوقائع",
  },
  {
    name: "documents",
    label: "أرشيف المستندات والوكالات",
    group: "operations",
    conflictKey: "id",
    description: "سجل المستندات المرتبطة بالموكلين والقضايا",
  },
  {
    name: "document_versions",
    label: "إصدارات المستندات",
    group: "operations",
    conflictKey: "id",
    description: "النسخ الموقعة والتحقق الرقمي SHA-256 للمستندات",
  },
  {
    name: "invoices",
    label: "الفواتير المالية",
    group: "operations",
    conflictKey: "id",
    description: "فواتير الأتعاب والخدمات وحالات السداد",
  },
  {
    name: "invoice_items",
    label: "بنود الفواتير",
    group: "operations",
    conflictKey: "id",
    description: "تفاصيل بنود الأتعاب والرسوم داخل كل فاتورة",
  },
  {
    name: "payments",
    label: "المدفوعات والحوالات",
    group: "operations",
    conflictKey: "id",
    description: "سجل المدفوعات وتوثيق الحوالات والإيصالات",
  },
];

export const BACKUP_TABLE_MAP = new Map<string, BackupTableDefinition>(
  BACKUP_TABLE_DEFINITIONS.map((t) => [t.name, t]),
);

// ============================================================================
// تهيئة قاعدة البيانات (عدا بيانات الأدمن)
// ============================================================================

export const RESET_CONFIRMATION_PHRASE = "تهيئة";

export const PROTECTED_ADMIN_TABLES = ["user_roles"] as const;

export type ResetGroupId =
  | "operations"
  | "court_chat"
  | "non_admin_users"
  | "content_knowledge"
  | "catalog_settings"
  | "audit_history";

export interface ResetGroupDefinition {
  id: ResetGroupId;
  label: string;
  description: string;
  defaultSelected: boolean;
  /** مرتّبة بترتيب الحذف الآمن من الجداول التابعة إلى الأصلية */
  tables: string[];
  includesAuthUsers?: boolean;
  supportsReseedCatalog?: boolean;
}

export const RESET_GROUP_DEFINITIONS: ResetGroupDefinition[] = [
  {
    id: "operations",
    label: "العمليات والطلبات والاستشارات",
    description:
      "تفريغ الاستشارات، فحص البصائر، طلبات الخدمات، الشكاوى والمقترحات، التقييمات، والإشعارات.",
    defaultSelected: true,
    tables: [
      "consultations",
      "deed_audits",
      "lawsuit_drafts",
      "requests",
      "feedback",
      "platform_reviews",
      "notifications",
    ],
  },
  {
    id: "court_chat",
    label: "المحكمة الافتراضية والمحادثات والمفضلة",
    description:
      "تفريغ قضايا المحكمة الافتراضية وجلساتها ومرافعاتها وأدلتها وأحكامها، محادثات المساعد، نتائج الحاسبات، والمفضلات.",
    defaultSelected: true,
    tables: [
      "court_verdicts",
      "court_evidences",
      "court_pleadings",
      "court_hearings",
      "court_cases",
      "messages",
      "conversations",
      "calculator_results",
      "user_favorites",
    ],
  },
  {
    id: "non_admin_users",
    label: "حسابات المستخدمين غير الأدمن",
    description:
      "حذف ملفات وحسابات المستخدمين العاديين فقط مع الحفاظ التام على جميع حسابات وصلاحيات الأدمن.",
    defaultSelected: true,
    tables: ["profiles"],
    includesAuthUsers: true,
  },
  {
    id: "content_knowledge",
    label: "المكتبة والأدلة والمركز الإعلامي والبانرات",
    description:
      "تفريغ القوانين والعقود والبحوث، مصادر RAG، دليل المحاكم والنيابات، دليل المحامين، الفيديوهات والمنشورات، والبانرات.",
    defaultSelected: false,
    tables: [
      "content",
      "knowledge_sources",
      "judicial_entities",
      "lawyers",
      "videos",
      "posts",
      "banners",
    ],
  },
  {
    id: "catalog_settings",
    label: "الكتالوج والحاسبات وإعدادات المنصة",
    description:
      "تفريغ الأقسام، بطاقات الخدمات، الحاسبات وإصداراتها، وإعدادات المنصة (مع خيار إعادة تهيئة الكتالوج الافتراضي).",
    defaultSelected: false,
    tables: ["calculator_versions", "calculators", "cards", "sections", "app_settings"],
    supportsReseedCatalog: true,
  },
  {
    id: "audit_history",
    label: "سجل التدقيق السابق (Audit Log)",
    description: "تفريغ سجل العمليات السابق ثم تسجيل قيد جديد يوثّق عملية التهيئة الحالية.",
    defaultSelected: false,
    tables: ["audit_log"],
  },
];

export const RESET_GROUP_MAP = new Map<ResetGroupId, ResetGroupDefinition>(
  RESET_GROUP_DEFINITIONS.map((g) => [g.id, g]),
);

export const RESET_TABLE_LABELS: Record<string, string> = {
  ...Object.fromEntries(BACKUP_TABLE_DEFINITIONS.map((t) => [t.name, t.label])),
  court_verdicts: "أحكام المحكمة الافتراضية",
  court_evidences: "أدلة المحكمة الافتراضية",
  court_pleadings: "مرافعات المحكمة الافتراضية",
  court_hearings: "جلسات المحكمة الافتراضية",
  court_cases: "قضايا المحكمة الافتراضية",
  messages: "رسائل المحادثات",
  conversations: "المحادثات",
  calculator_results: "نتائج الحاسبات المحفوظة",
  user_favorites: "مفضلات المستخدمين",
  profiles: "ملفات المستخدمين غير الأدمن",
  audit_log: "سجل التدقيق",
};

export interface DatabaseBackupBundle {
  schemaVersion: string;
  appName: string;
  exportedAt: string;
  exportedBy?: string;
  tableCounts: Record<string, number>;
  tables: Record<string, Record<string, unknown>[]>;
}

export interface ParsedBackupValidation {
  valid: boolean;
  error?: string;
  bundle?: DatabaseBackupBundle;
  detectedTables: {
    name: BackupTableName;
    label: string;
    rowCount: number;
    conflictKey: "id" | "key" | "request_id";
  }[];
  ignoredTables: string[];
}

export interface TableImportResult {
  table: BackupTableName;
  label: string;
  attempted: number;
  imported: number;
  error?: string;
}

export type ImportConflictMode = "upsert" | "insert_ignore";

export interface ResetTableResult {
  table: string;
  label: string;
  deleted: number;
  error?: string;
}

export interface DatabaseResetResponse {
  ok: boolean;
  error?: string;
  results: ResetTableResult[];
  totalDeletedRows: number;
  deletedAuthUsers: number;
  preservedAdminCount: number;
  reseededCatalog: boolean;
  warnings: string[];
}

export interface ValidatedResetRequest {
  groups: ResetGroupId[];
  confirmationPhrase: string;
  reseedCatalog: boolean;
}

export function validateResetRequestPayload(
  raw: unknown,
): { ok: true; data: ValidatedResetRequest } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "بيانات طلب التهيئة غير صالحة." };
  }
  const obj = raw as Record<string, unknown>;
  const phrase =
    typeof obj["confirmationPhrase"] === "string" ? obj["confirmationPhrase"].trim() : "";
  if (phrase !== RESET_CONFIRMATION_PHRASE) {
    return {
      ok: false,
      error: `يجب كتابة كلمة التأكيد "${RESET_CONFIRMATION_PHRASE}" بدقة لتنفيذ تهيئة قاعدة البيانات.`,
    };
  }

  const rawGroups = obj["groups"];
  if (!Array.isArray(rawGroups) || rawGroups.length === 0) {
    return { ok: false, error: "يرجى اختيار مجموعة بيانات واحدة على الأقل للتهيئة." };
  }

  const validGroups: ResetGroupId[] = [];
  for (const item of rawGroups) {
    if (typeof item !== "string" || !RESET_GROUP_MAP.has(item as ResetGroupId)) {
      return { ok: false, error: `مجموعة تهيئة غير معروفة أو غير مسموح بها (${String(item)}).` };
    }
    const gid = item as ResetGroupId;
    if (!validGroups.includes(gid)) {
      validGroups.push(gid);
    }
  }

  const reseedCatalog = obj["reseedCatalog"] !== false;

  return {
    ok: true,
    data: {
      groups: validGroups,
      confirmationPhrase: phrase,
      reseedCatalog,
    },
  };
}

export function buildDatabaseBackupPayload(
  tablesData: Record<string, Record<string, unknown>[]>,
  exportedBy?: string,
): DatabaseBackupBundle {
  const sanitizedTables: Record<string, Record<string, unknown>[]> = {};
  const tableCounts: Record<string, number> = {};

  for (const def of BACKUP_TABLE_DEFINITIONS) {
    const rows = tablesData[def.name];
    if (Array.isArray(rows)) {
      sanitizedTables[def.name] = rows;
      tableCounts[def.name] = rows.length;
    }
  }

  return {
    schemaVersion: "1.0",
    appName: "المُستشار",
    exportedAt: new Date().toISOString(),
    exportedBy: exportedBy || undefined,
    tableCounts,
    tables: sanitizedTables,
  };
}

export function triggerBackupJsonDownload(
  bundle: DatabaseBackupBundle,
  filePrefix = "almostashar-backup",
): string {
  const jsonString = JSON.stringify(bundle, null, 2);
  const blob = new Blob([jsonString], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const dateStamp = new Date().toISOString().slice(0, 10);
  const fileName = `${filePrefix}-${dateStamp}.json`;
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return fileName;
}

export function parseAndValidateBackup(rawText: string): ParsedBackupValidation {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      valid: false,
      error: "تعذر قراءة الملف: تأكد أن الملف بصيغة JSON صالحة وغير تالفة.",
      detectedTables: [],
      ignoredTables: [],
    };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {
      valid: false,
      error: "صيغة ملف النسخة الاحتياطية غير صحيحة (يجب أن يكون كائن JSON).",
      detectedTables: [],
      ignoredTables: [],
    };
  }

  const record = parsed as Record<string, unknown>;
  const rawTables = record["tables"];
  if (!rawTables || typeof rawTables !== "object" || Array.isArray(rawTables)) {
    return {
      valid: false,
      error: "ملف النسخة الاحتياطية لا يحتوي على قسم الجداول (tables).",
      detectedTables: [],
      ignoredTables: [],
    };
  }

  const tablesObj = rawTables as Record<string, unknown>;
  const detectedTables: ParsedBackupValidation["detectedTables"] = [];
  const ignoredTables: string[] = [];
  const normalizedTables: Record<string, Record<string, unknown>[]> = {};
  const tableCounts: Record<string, number> = {};

  // ترتيب مطابق للترتيب الآمن للتبعيات
  for (const def of BACKUP_TABLE_DEFINITIONS) {
    const val = tablesObj[def.name];
    if (val === undefined) continue;
    if (!Array.isArray(val)) {
      return {
        valid: false,
        error: `بيانات الجدول (${def.name}) يجب أن تكون مصفوفة سجلات.`,
        detectedTables: [],
        ignoredTables: [],
      };
    }
    const cleanRows = val.filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === "object" && !Array.isArray(item),
    );
    normalizedTables[def.name] = cleanRows;
    tableCounts[def.name] = cleanRows.length;
    detectedTables.push({
      name: def.name,
      label: def.label,
      rowCount: cleanRows.length,
      conflictKey: def.conflictKey,
    });
  }

  for (const key of Object.keys(tablesObj)) {
    if (!BACKUP_TABLE_MAP.has(key)) {
      ignoredTables.push(key);
    }
  }

  if (detectedTables.length === 0) {
    return {
      valid: false,
      error: "لم يتم العثور على أي جداول مدعومة للاستيراد داخل الملف.",
      detectedTables: [],
      ignoredTables,
    };
  }

  return {
    valid: true,
    bundle: {
      schemaVersion: typeof record["schemaVersion"] === "string" ? record["schemaVersion"] : "1.0",
      appName: typeof record["appName"] === "string" ? record["appName"] : "المُستشار",
      exportedAt:
        typeof record["exportedAt"] === "string" ? record["exportedAt"] : new Date().toISOString(),
      exportedBy: typeof record["exportedBy"] === "string" ? record["exportedBy"] : undefined,
      tableCounts,
      tables: normalizedTables,
    },
    detectedTables,
    ignoredTables,
  };
}

async function getAccessToken(): Promise<string | null> {
  try {
    const authObj = supabase.auth;
    if (!authObj || typeof authObj.getSession !== "function") return null;
    const { data } = await authObj.getSession();
    return data.session?.access_token ?? null;
  } catch {
    return null;
  }
}

export async function fetchTableCountsFromSupabase(): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  await Promise.all(
    BACKUP_TABLE_DEFINITIONS.map(async (def) => {
      try {
        const { count, error } = await supabase
          .from(def.name as never)
          .select("*", { count: "exact", head: true });
        counts[def.name] = !error && typeof count === "number" ? count : 0;
      } catch {
        counts[def.name] = 0;
      }
    }),
  );
  return counts;
}

export interface ResetCountsSummary {
  groupCounts: Record<ResetGroupId, number>;
  adminCount: number;
  nonAdminProfilesCount: number;
}

export async function fetchResetCountsFromSupabase(): Promise<ResetCountsSummary> {
  const uniqueTables = Array.from(new Set(RESET_GROUP_DEFINITIONS.flatMap((g) => g.tables)));
  const rawCounts: Record<string, number> = {};

  await Promise.all(
    uniqueTables.map(async (tableName) => {
      try {
        const { count, error } = await supabase
          .from(tableName as never)
          .select("*", { count: "exact", head: true });
        rawCounts[tableName] = !error && typeof count === "number" ? count : 0;
      } catch {
        rawCounts[tableName] = 0;
      }
    }),
  );

  let adminCount = 1;
  try {
    const { count, error } = await supabase
      .from("user_roles")
      .select("*", { count: "exact", head: true })
      .eq("role", "admin");
    if (!error && typeof count === "number" && count > 0) {
      adminCount = count;
    }
  } catch {
    adminCount = 1;
  }

  const totalProfiles = rawCounts["profiles"] ?? 0;
  const nonAdminProfilesCount = Math.max(0, totalProfiles - adminCount);

  const groupCounts = {} as Record<ResetGroupId, number>;
  for (const group of RESET_GROUP_DEFINITIONS) {
    if (group.id === "non_admin_users") {
      groupCounts[group.id] = nonAdminProfilesCount;
    } else {
      groupCounts[group.id] = group.tables.reduce((sum, tbl) => sum + (rawCounts[tbl] ?? 0), 0);
    }
  }

  return {
    groupCounts,
    adminCount,
    nonAdminProfilesCount,
  };
}

const EXPORT_PAGE_SIZE = 1000;
const EXPORT_MAX_PAGES = 100;

async function fetchAllRowsPaginated(
  tableName: BackupTableName,
): Promise<{ rows: Record<string, unknown>[]; error?: string }> {
  const allRows: Record<string, unknown>[] = [];
  for (let page = 0; page < EXPORT_MAX_PAGES; page++) {
    const from = page * EXPORT_PAGE_SIZE;
    const to = from + EXPORT_PAGE_SIZE - 1;
    const baseQuery = supabase.from(tableName as never).select("*");
    const supportsRange =
      baseQuery && typeof (baseQuery as { range?: unknown }).range === "function";

    const res = supportsRange
      ? await (
          baseQuery as unknown as {
            range: (
              a: number,
              b: number,
            ) => Promise<{
              data: Record<string, unknown>[] | null;
              error: { message: string } | null;
            }>;
          }
        ).range(from, to)
      : await (baseQuery as unknown as Promise<{
          data: Record<string, unknown>[] | null;
          error: { message: string } | null;
        }>);

    if (res.error) {
      return { rows: allRows, error: res.error.message };
    }
    const batch = res.data ?? [];
    allRows.push(...batch);
    if (!supportsRange || batch.length < EXPORT_PAGE_SIZE) {
      break;
    }
  }
  return { rows: allRows };
}

export async function exportTablesFromSupabase(
  selectedTables: BackupTableName[],
  exportedBy?: string,
): Promise<{ bundle: DatabaseBackupBundle; errors: string[] }> {
  const token = await getAccessToken();
  if (token && typeof fetch === "function") {
    try {
      const response = await fetch("/api/admin-database", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: "export",
          tables: selectedTables,
        }),
      });
      if (response.ok) {
        const json = (await response.json()) as {
          ok?: boolean;
          tablesData?: Record<string, Record<string, unknown>[]>;
          errors?: string[];
        };
        if (json.ok && json.tablesData) {
          return {
            bundle: buildDatabaseBackupPayload(json.tablesData, exportedBy),
            errors: Array.isArray(json.errors) ? json.errors : [],
          };
        }
      }
    } catch {
      // استكمال التصدير المتدرج عبر عميل المتصفح عند تعذر الوصول لنقطة الخادم
    }
  }

  const tablesData: Record<string, Record<string, unknown>[]> = {};
  const errors: string[] = [];

  for (const tableName of selectedTables) {
    try {
      const { rows, error } = await fetchAllRowsPaginated(tableName);
      if (error) {
        errors.push(`${tableName}: ${error}`);
      }
      tablesData[tableName] = rows;
    } catch (err) {
      errors.push(`${tableName}: ${err instanceof Error ? err.message : "خطأ غير متوقع"}`);
      tablesData[tableName] = [];
    }
  }

  return {
    bundle: buildDatabaseBackupPayload(tablesData, exportedBy),
    errors,
  };
}

export async function importBackupToSupabase(
  bundle: DatabaseBackupBundle,
  selectedTables: BackupTableName[],
  mode: ImportConflictMode,
  onProgress?: (table: BackupTableName, index: number, total: number) => void,
): Promise<TableImportResult[]> {
  const orderedSelected = BACKUP_TABLE_DEFINITIONS.filter((d) => selectedTables.includes(d.name));
  const results: TableImportResult[] = [];
  const BATCH_SIZE = 100;
  const token = await getAccessToken();

  for (let i = 0; i < orderedSelected.length; i++) {
    const def = orderedSelected[i]!;
    onProgress?.(def.name, i + 1, orderedSelected.length);
    const rows = bundle.tables[def.name] ?? [];

    if (rows.length === 0) {
      results.push({
        table: def.name,
        label: def.label,
        attempted: 0,
        imported: 0,
      });
      continue;
    }

    // محاولة الاستيراد عبر نقطة الخادم الإدارية الموثّقة أولاً (لضمان صلاحية الكتابة وتجاوز قيود RLS على الجداول التشغيلية)
    if (token && typeof fetch === "function") {
      try {
        const response = await fetch("/api/admin-database", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            action: "import",
            table: def.name,
            rows,
            mode,
          }),
        });
        const json = (await response.json()) as {
          ok?: boolean;
          attempted?: number;
          imported?: number;
          error?: string;
        };
        if (response.status === 401 || response.status === 403) {
          results.push({
            table: def.name,
            label: def.label,
            attempted: rows.length,
            imported: 0,
            error: json.error || "غير مصرح لك بتنفيذ الاستيراد.",
          });
          continue;
        }
        if (response.ok && json.ok) {
          results.push({
            table: def.name,
            label: def.label,
            attempted: json.attempted ?? rows.length,
            imported: json.imported ?? rows.length,
            error: json.error,
          });
          continue;
        }
      } catch {
        // السقوط الآمن للاستيراد المباشر بالدفعات عند عدم توفر نقطة الخادم
      }
    }

    let importedCount = 0;
    let tableError: string | undefined;

    for (let offset = 0; offset < rows.length; offset += BATCH_SIZE) {
      const chunk = rows.slice(offset, offset + BATCH_SIZE);
      try {
        const { error } = await supabase.from(def.name as never).upsert(chunk as never, {
          onConflict: def.conflictKey,
          ignoreDuplicates: mode === "insert_ignore",
        });

        if (error) {
          tableError = error.message;
          break;
        }
        importedCount += chunk.length;
      } catch (err) {
        tableError = err instanceof Error ? err.message : "تعذر كتابة البيانات";
        break;
      }
    }

    results.push({
      table: def.name,
      label: def.label,
      attempted: rows.length,
      imported: importedCount,
      error: tableError,
    });
  }

  return results;
}

export async function executeAdminDatabaseReset(params: {
  groups: ResetGroupId[];
  confirmationPhrase: string;
  reseedCatalog?: boolean;
}): Promise<DatabaseResetResponse> {
  const validation = validateResetRequestPayload({
    groups: params.groups,
    confirmationPhrase: params.confirmationPhrase,
    reseedCatalog: params.reseedCatalog ?? true,
  });
  if (!validation.ok) {
    return {
      ok: false,
      error: validation.error,
      results: [],
      totalDeletedRows: 0,
      deletedAuthUsers: 0,
      preservedAdminCount: 0,
      reseededCatalog: false,
      warnings: [],
    };
  }

  const token = await getAccessToken();
  if (!token) {
    return {
      ok: false,
      error: "يجب تسجيل الدخول بحساب أدمن صالح قبل تنفيذ تهيئة قاعدة البيانات.",
      results: [],
      totalDeletedRows: 0,
      deletedAuthUsers: 0,
      preservedAdminCount: 0,
      reseededCatalog: false,
      warnings: [],
    };
  }

  const response = await fetch("/api/admin-database", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      action: "reset",
      groups: validation.data.groups,
      confirmationPhrase: validation.data.confirmationPhrase,
      reseedCatalog: validation.data.reseedCatalog,
    }),
  });

  const payload = (await response.json().catch(() => null)) as DatabaseResetResponse | null;
  if (!response.ok || !payload?.ok) {
    return {
      ok: false,
      error: payload?.error || "تعذّر تنفيذ تهيئة قاعدة البيانات على الخادم.",
      results: payload?.results ?? [],
      totalDeletedRows: payload?.totalDeletedRows ?? 0,
      deletedAuthUsers: payload?.deletedAuthUsers ?? 0,
      preservedAdminCount: payload?.preservedAdminCount ?? 0,
      reseededCatalog: Boolean(payload?.reseededCatalog),
      warnings: payload?.warnings ?? [],
    };
  }

  return payload;
}

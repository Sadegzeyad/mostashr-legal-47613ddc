import type { LucideIcon } from "lucide-react";
import {
  BookOpen,
  Bot,
  Building2,
  Briefcase,
  Calculator,
  CreditCard,
  Crown,
  DatabaseBackup,
  FolderKanban,
  Inbox,
  LayoutDashboard,
  Megaphone,
  MessageSquareHeart,
  MessageSquareText,
  PlayCircle,
  Settings,
  Users,
} from "lucide-react";

export type AdminTabId =
  | "overview"
  | "consult"
  | "req"
  | "feedback"
  | "payment_methods"
  | "clients_crm"
  | "enterprise_ops"
  | "courts"
  | "lawyers"
  | "library"
  | "laws"
  | "contracts"
  | "research"
  | "media"
  | "catalog"
  | "calc"
  | "promotions"
  | "ads"
  | "notifications"
  | "ai_rag"
  | "database"
  | "settings";

export type AdminGroupId = "overview_group" | "operations" | "content" | "system";

export interface AdminNavItem {
  id: AdminTabId;
  groupId: AdminGroupId;
  label: string;
  shortLabel: string;
  description: string;
  icon: LucideIcon;
  dbTables: string[];
  frontendRoutes: string[];
  badgeKey?: "pendingConsultations" | "newRequests" | "newFeedback";
}

export interface AdminNavGroup {
  id: AdminGroupId;
  title: string;
  shortTitle: string;
  icon: LucideIcon;
  defaultTab: AdminTabId;
  items: AdminNavItem[];
}

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    id: "overview_group",
    title: "الرئيسية",
    shortTitle: "الرئيسية",
    icon: LayoutDashboard,
    defaultTab: "overview",
    items: [
      {
        id: "overview",
        groupId: "overview_group",
        label: "لوحة المتابعة اليومية",
        shortLabel: "الرئيسية",
        description: "المهام العاجلة وأحدث الاستشارات والطلبات والرسائل.",
        icon: LayoutDashboard,
        dbTables: ["consultations", "requests", "feedback", "platform_reviews"],
        frontendRoutes: ["/"],
      },
    ],
  },
  {
    id: "operations",
    title: "العمليات والعملاء",
    shortTitle: "العمليات",
    icon: Inbox,
    defaultTab: "consult",
    items: [
      {
        id: "consult",
        groupId: "operations",
        label: "الاستشارات القانونية",
        shortLabel: "الاستشارات",
        description: "مراجعة أسئلة الموكلين واعتماد الرأي القانوني وإيصالات السداد.",
        icon: MessageSquareText,
        dbTables: ["consultations", "storage.consultations"],
        frontendRoutes: ["/my-services", "/service/consultation"],
        badgeKey: "pendingConsultations",
      },
      {
        id: "req",
        groupId: "operations",
        label: "طلبات الخدمات",
        shortLabel: "الطلبات",
        description: "متابعة طلبات الخدمات القانونية وتحديث حالة الإنجاز.",
        icon: Inbox,
        dbTables: ["requests"],
        frontendRoutes: ["/my-services", "/service/$id", "/lawsuits"],
        badgeKey: "newRequests",
      },
      {
        id: "feedback",
        groupId: "operations",
        label: "الشكاوى والتقييمات",
        shortLabel: "الشكاوى",
        description: "مراجعة شكاوى ومقترحات الجمهور وتقييمات المنصة.",
        icon: MessageSquareHeart,
        dbTables: ["feedback", "platform_reviews"],
        frontendRoutes: ["/", "/feedback"],
        badgeKey: "newFeedback",
      },
      {
        id: "clients_crm",
        groupId: "operations",
        label: "العملاء والمستخدمون",
        shortLabel: "العملاء",
        description: "سجل الموكلين والمستخدمين وصلاحيات الحسابات.",
        icon: Users,
        dbTables: [
          "clients",
          "profiles",
          "consultations",
          "requests",
          "user_roles",
          "user_role_assignments",
        ],
        frontendRoutes: ["/account"],
      },
      {
        id: "enterprise_ops",
        groupId: "operations",
        label: "القضايا والفواتير والمستندات",
        shortLabel: "القضايا والفواتير",
        description:
          "إدارة ملفات القضايا وجدول الجلسات والأرشيف والفواتير والمدفوعات وحجوزات المواعيد.",
        icon: Briefcase,
        dbTables: [
          "legal_cases",
          "hearings",
          "case_events",
          "documents",
          "document_versions",
          "invoices",
          "invoice_items",
          "payments",
        ],
        frontendRoutes: ["/account", "/appointments"],
      },
      {
        id: "payment_methods",
        groupId: "operations",
        label: "طرق الدفع والمحافظ",
        shortLabel: "طرق الدفع",
        description: "إدارة حسابات ومحافظ السداد الإلكتروني والتحكم بظهورها.",
        icon: CreditCard,
        dbTables: ["app_settings (payment_methods)"],
        frontendRoutes: ["/service/consultation", "/lawsuits"],
      },
    ],
  },
  {
    id: "content",
    title: "المحتوى والدليل",
    shortTitle: "المحتوى",
    icon: BookOpen,
    defaultTab: "lawyers",
    items: [
      {
        id: "lawyers",
        groupId: "content",
        label: "المحامون المعتمدون",
        shortLabel: "المحامون",
        description: "إدارة بيانات المحامين وتعيين المحامي البارز.",
        icon: Crown,
        dbTables: ["lawyers", "storage.lawyers"],
        frontendRoutes: ["/lawyers"],
      },
      {
        id: "library",
        groupId: "content",
        label: "المكتبة القانونية",
        shortLabel: "المكتبة",
        description: "إدارة القوانين والتشريعات ونماذج العقود والبحوث القانونية.",
        icon: BookOpen,
        dbTables: ["content"],
        frontendRoutes: ["/library", "/contracts", "/research"],
      },
      {
        id: "media",
        groupId: "content",
        label: "المركز الإعلامي",
        shortLabel: "الإعلام",
        description: "إدارة الفيديوهات الحقوقية والمنشورات التوعوية.",
        icon: PlayCircle,
        dbTables: ["videos", "posts"],
        frontendRoutes: ["/media"],
      },
      {
        id: "courts",
        groupId: "content",
        label: "المحاكم والنيابات",
        shortLabel: "المحاكم",
        description: "إدارة وتوثيق المحاكم والنيابات ومواقعها على الخريطة.",
        icon: Building2,
        dbTables: ["judicial_entities"],
        frontendRoutes: ["/courts"],
      },
    ],
  },
  {
    id: "system",
    title: "المنصة والنظام",
    shortTitle: "النظام",
    icon: Settings,
    defaultTab: "catalog",
    items: [
      {
        id: "catalog",
        groupId: "system",
        label: "الأقسام والبطاقات",
        shortLabel: "الأقسام",
        description: "تنظيم بطاقات الصفحة الرئيسية وبطاقات الحاسبات القانونية.",
        icon: FolderKanban,
        dbTables: ["sections", "cards"],
        frontendRoutes: ["/", "/calculators"],
      },
      {
        id: "calc",
        groupId: "system",
        label: "الحاسبات القانونية",
        shortLabel: "الحاسبات",
        description: "تهيئة معاملات الحاسبات القانونية ومراجعة إصداراتها.",
        icon: Calculator,
        dbTables: ["calculators", "calculator_versions", "audit_log"],
        frontendRoutes: ["/calculators", "/calculator/$id"],
      },
      {
        id: "promotions",
        groupId: "system",
        label: "البانرات والإشعارات",
        shortLabel: "الإعلانات",
        description: "إدارة البانرات الإعلانية وبث إشعارات المنصة العامة.",
        icon: Megaphone,
        dbTables: ["banners", "notifications", "app_settings"],
        frontendRoutes: ["/", "/notifications"],
      },
      {
        id: "ai_rag",
        groupId: "system",
        label: "الذكاء الاصطناعي وRAG",
        shortLabel: "الذكاء",
        description: "ضبط نماذج الذكاء الاصطناعي والبرومبتات وقاعدة المعرفة.",
        icon: Bot,
        dbTables: ["app_settings", "knowledge_sources"],
        frontendRoutes: ["/advisor", "/virtual-court"],
      },
      {
        id: "database",
        groupId: "system",
        label: "النسخ الاحتياطي والبيانات",
        shortLabel: "البيانات",
        description: "تصدير واستيراد النسخ الاحتياطية وتهيئة قاعدة البيانات بأمان.",
        icon: DatabaseBackup,
        dbTables: ["all_backup_tables"],
        frontendRoutes: ["/admin?tab=database"],
      },
      {
        id: "settings",
        groupId: "system",
        label: "إعدادات النظام",
        shortLabel: "الإعدادات",
        description: "الهوية والمظهر، بيانات التواصل والدخول، والأمان وسجل العمليات.",
        icon: Settings,
        dbTables: ["app_settings", "audit_log", "user_roles"],
        frontendRoutes: ["/contact"],
      },
    ],
  },
];

export const ALL_ADMIN_NAV_ITEMS: AdminNavItem[] = ADMIN_NAV_GROUPS.flatMap((g) => g.items);

export type LibrarySubTab = "laws" | "contracts" | "research";
export type PromotionsSubTab = "ads" | "notifications";

export function resolveLegacyTabTarget(tab: string): {
  tab: AdminTabId;
  librarySubTab?: LibrarySubTab;
  promotionsSubTab?: PromotionsSubTab;
} {
  if (tab === "sec" || tab === "card") {
    return { tab: "catalog" };
  }
  if (tab === "laws" || tab === "contracts" || tab === "research") {
    return { tab: "library", librarySubTab: tab };
  }
  if (tab === "ads" || tab === "notifications") {
    return { tab: "promotions", promotionsSubTab: tab };
  }
  const found = ALL_ADMIN_NAV_ITEMS.find((i) => i.id === tab);
  return { tab: found ? found.id : "overview" };
}

export function resolveAdminNavItem(tab: string): AdminNavItem {
  const { tab: normalized } = resolveLegacyTabTarget(tab);
  return ALL_ADMIN_NAV_ITEMS.find((i) => i.id === normalized) ?? ALL_ADMIN_NAV_ITEMS[0]!;
}

export function resolveAdminGroup(tab: AdminTabId): AdminNavGroup {
  const item = resolveAdminNavItem(tab);
  return ADMIN_NAV_GROUPS.find((g) => g.id === item.groupId) ?? ADMIN_NAV_GROUPS[0]!;
}

export interface ArchitectureMapEntry {
  frontendElement: string;
  route: string;
  managementType: "direct_crud" | "data_update" | "static_no_admin" | "merged_db";
  managementLabel: string;
  adminSection: string;
  adminTab?: AdminTabId;
  dbTable: string;
  notes: string;
}

export const FRONTEND_ADMIN_DB_MATRIX: ArchitectureMapEntry[] = [
  {
    frontendElement: "البانر الإعلاني الرئيسي وإشعارات المنصة",
    route: "/ , /notifications",
    managementType: "direct_crud",
    managementLabel: "إدارة مدمجة (الإعلانات والإشعارات)",
    adminSection: "البانرات والإشعارات",
    adminTab: "promotions",
    dbTable: "banners + notifications + app_settings",
    notes: "إدارة شرائح البانر الإعلاني وبث التنبيهات العامة من شاشة واحدة.",
  },
  {
    frontendElement: "شبكة الأقسام وبطاقات الخدمات الرئيسية",
    route: "/ , /calculators",
    managementType: "merged_db",
    managementLabel: "إدارة مدمجة (الأقسام والبطاقات)",
    adminSection: "الأقسام والبطاقات",
    adminTab: "catalog",
    dbTable: "sections + cards",
    notes: "تنظيم بطاقات الصفحة الرئيسية وبطاقات الحاسبات مع تهيئة تلقائية آمنة.",
  },
  {
    frontendElement: "المستشار الذكي والمحكمة الافتراضية ومحرك RAG",
    route: "/advisor , /virtual-court",
    managementType: "direct_crud",
    managementLabel: "إدارة برومبتات ومصادر RAG",
    adminSection: "الذكاء الاصطناعي وRAG",
    adminTab: "ai_rag",
    dbTable: "app_settings + knowledge_sources",
    notes: "فحص مفاتيح الخادم، تخصيص النماذج والبرومبتات، وإدارة قاعدة المعرفة.",
  },
  {
    frontendElement: "النسخ الاحتياطي واستيراد وتصدير قاعدة البيانات",
    route: "/admin?tab=database",
    managementType: "direct_crud",
    managementLabel: "تصدير واستيراد JSON",
    adminSection: "النسخ الاحتياطي والبيانات",
    adminTab: "database",
    dbTable: "جميع الجداول النشطة (30 جدولاً)",
    notes: "تصدير فوري بصيغة JSON واستيراد آمن وتهيئة انتقائية مع حماية حسابات الأدمن.",
  },
  {
    frontendElement: "إدارة القضايا والجلسات والفواتير والمستندات والمواعيد",
    route: "/account , /appointments",
    managementType: "direct_crud",
    managementLabel: "إدارة مؤسسية شاملة",
    adminSection: "القضايا والجلسات والفواتير",
    adminTab: "enterprise_ops",
    dbTable: "legal_cases + hearings + invoices + documents + payments",
    notes: "فتح ملفات القضايا، جدولة الجلسات، إصدار الفواتير وتوثيق المدفوعات والمستندات.",
  },
  {
    frontendElement: "الاستشارات القانونية وإيصالات السداد",
    route: "/my-services , /service/consultation",
    managementType: "direct_crud",
    managementLabel: "إدارة تشغيلية ومالية",
    adminSection: "الاستشارات القانونية",
    adminTab: "consult",
    dbTable: "consultations + storage",
    notes: "مراجعة الأسئلة واعتماد الرأي القانوني والتحقق من إيصالات الدفع.",
  },
  {
    frontendElement: "طلبات الخدمات القانونية",
    route: "/service/$id , /my-services",
    managementType: "direct_crud",
    managementLabel: "إدارة تشغيلية مباشرة",
    adminSection: "طلبات الخدمات",
    adminTab: "req",
    dbTable: "requests + lawsuit_drafts",
    notes: "متابعة طلبات الموكلين وتحديث حالة الإنجاز والملاحظات.",
  },
  {
    frontendElement: "الشكاوى والمقترحات وتقييم المنصة",
    route: "/ , /feedback",
    managementType: "direct_crud",
    managementLabel: "إدارة تفاعلية",
    adminSection: "الشكاوى والتقييمات",
    adminTab: "feedback",
    dbTable: "feedback + platform_reviews",
    notes: "مراجعة رسائل الجمهور واعتماد تقييمات النجوم.",
  },
  {
    frontendElement: "طرق الدفع والمحافظ الإلكترونية",
    route: "/service/consultation , /lawsuits",
    managementType: "direct_crud",
    managementLabel: "إدارة محافظ وإعدادات",
    adminSection: "طرق الدفع والمحافظ",
    adminTab: "payment_methods",
    dbTable: "app_settings (payment_methods)",
    notes: "إدارة حسابات السداد والتحكم بظهورها للمستخدم.",
  },
  {
    frontendElement: "نظام إدارة العملاء والمستخدمين (CRM)",
    route: "/account",
    managementType: "direct_crud",
    managementLabel: "إدارة مستخدمين وصلاحيات",
    adminSection: "العملاء والمستخدمون",
    adminTab: "clients_crm",
    dbTable: "profiles + user_roles",
    notes: "إدارة قاعدة الموكلين، تصنيف VIP، وصلاحيات المشرفين.",
  },
  {
    frontendElement: "نخبة المحامين المعتمدين",
    route: "/lawyers",
    managementType: "direct_crud",
    managementLabel: "إدارة مباشرة",
    adminSection: "المحامون المعتمدون",
    adminTab: "lawyers",
    dbTable: "lawyers + storage",
    notes: "إدارة بطاقات المحامين وتعيين المحامي البارز.",
  },
  {
    frontendElement: "المكتبة القانونية (القوانين، العقود، والبحوث)",
    route: "/library , /contracts , /research",
    managementType: "direct_crud",
    managementLabel: "إدارة محتوى موحدة",
    adminSection: "المكتبة القانونية",
    adminTab: "library",
    dbTable: "content",
    notes: "إدارة القوانين اليمنية ونماذج العقود والبحوث القانونية من شاشة واحدة.",
  },
  {
    frontendElement: "المركز الإعلامي (الفيديوهات والمنشورات)",
    route: "/media",
    managementType: "direct_crud",
    managementLabel: "إدارة محتوى إعلامي",
    adminSection: "المركز الإعلامي",
    adminTab: "media",
    dbTable: "videos + posts",
    notes: "إدارة المقاطع الحقوقية والمنشورات التوعوية.",
  },
  {
    frontendElement: "دليل المحاكم والنيابات والخريطة التفاعلية",
    route: "/courts",
    managementType: "direct_crud",
    managementLabel: "إدارة وتوثيق جغرافي",
    adminSection: "المحاكم والنيابات",
    adminTab: "courts",
    dbTable: "judicial_entities",
    notes: "إدارة المحاكم والنيابات وإحداثياتها الجغرافية.",
  },
  {
    frontendElement: "الحاسبات القانونية القابلة للتهيئة",
    route: "/calculators , /calculator/$id",
    managementType: "data_update",
    managementLabel: "تحديث معاملات وإصدارات",
    adminSection: "الحاسبات القانونية",
    adminTab: "calc",
    dbTable: "calculators + calculator_versions",
    notes: "تهيئة معاملات الحاسبات القانونية ومراجعة سجل الإصدارات.",
  },
  {
    frontendElement: "حاسبات المواريث والدية ومستحقات العامل ومواعيد الطعن",
    route: "/calculator/inheritance , diya , end_service , deadlines",
    managementType: "static_no_admin",
    managementLabel: "ثابتة برمجياً (نصوص شرعية وقانونية)",
    adminSection: "لا تحتاج إدارة CRUD",
    dbTable: "محركات حسابية ثابتة بالكود",
    notes: "قواعد شرعية ومواعيد نظامية ثابتة وفق القانون اليمني.",
  },
];

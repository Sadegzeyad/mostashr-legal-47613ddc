import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import {
  BACKUP_TABLE_DEFINITIONS,
  RESET_CONFIRMATION_PHRASE,
  RESET_GROUP_DEFINITIONS,
  exportTablesFromSupabase,
  validateResetRequestPayload,
} from "@/lib/database-backup";
import {
  handleAdminDatabaseReset,
  handleAdminTableExport,
  handleAdminTableImport,
} from "@/routes/api/admin-database";
import { AdminDatabaseBackup } from "@/components/admin/admin-database-backup";

const mockGetSession = vi.fn();
const mockFrom = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: (...args: unknown[]) => mockGetSession(...args),
    },
    from: (...args: unknown[]) => mockFrom(...args),
  },
}));

describe("ترقية الاستيراد/التصدير وتهيئة قاعدة البيانات (عدا بيانات الأدمن)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSession.mockResolvedValue({
      data: { session: { access_token: "admin-jwt-token" } },
    });
    mockFrom.mockImplementation(() => ({
      select: vi.fn(() =>
        Object.assign(Promise.resolve({ count: 3, data: [] as unknown[], error: null }), {
          eq: vi.fn().mockResolvedValue({ count: 2, data: [], error: null }),
          range: vi.fn().mockResolvedValue({ data: [], error: null }),
        }),
      ),
    }));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("1. يشمل النسخ الاحتياطي جميع الجداول النشطة (30 جدولاً) بما فيها الجداول المؤسسية ومع ترتيب المفاتيح الأجنبية", () => {
    const names = BACKUP_TABLE_DEFINITIONS.map((t) => t.name);
    expect(names).toHaveLength(30);
    expect(names).toEqual(
      expect.arrayContaining([
        "deed_audits",
        "feedback",
        "platform_reviews",
        "videos",
        "posts",
        "lawsuit_drafts",
        "clients",
        "legal_cases",
        "hearings",
        "case_events",
        "documents",
        "document_versions",
        "invoices",
        "invoice_items",
        "payments",
        "notification_deliveries",
        "user_sessions",
      ]),
    );
    // التحقق من ترتيب المفاتيح الأجنبية
    expect(names.indexOf("lawyers")).toBeLessThan(names.indexOf("deed_audits"));
    expect(names.indexOf("sections")).toBeLessThan(names.indexOf("cards"));
    expect(names.indexOf("requests")).toBeLessThan(names.indexOf("lawsuit_drafts"));
    expect(names.indexOf("clients")).toBeLessThan(names.indexOf("legal_cases"));
    expect(names.indexOf("legal_cases")).toBeLessThan(names.indexOf("hearings"));
    expect(names.indexOf("documents")).toBeLessThan(names.indexOf("document_versions"));
    expect(names.indexOf("invoices")).toBeLessThan(names.indexOf("invoice_items"));
    expect(names.indexOf("invoices")).toBeLessThan(names.indexOf("payments"));
    // user_roles و invoices ليسا ضمن مجموعات التهيئة مطلقاً
    const allResetTables = RESET_GROUP_DEFINITIONS.flatMap((g) => g.tables);
    expect(allResetTables).not.toContain("user_roles");
    expect(allResetTables).not.toContain("invoices");
    expect(allResetTables).toEqual(expect.arrayContaining(["videos", "posts", "lawsuit_drafts"]));
    expect(allResetTables.indexOf("lawsuit_drafts")).toBeLessThan(
      allResetTables.indexOf("requests"),
    );
  });

  it("2. التصدير المتدرج (Pagination) يقرأ أكثر من 1000 صف دون اقتطاع صامت", async () => {
    const page1 = Array.from({ length: 1000 }, (_, i) => ({ id: `row-${i}` }));
    const page2 = Array.from({ length: 250 }, (_, i) => ({ id: `row-${1000 + i}` }));

    const rangeMock = vi
      .fn()
      .mockResolvedValueOnce({ data: page1, error: null })
      .mockResolvedValueOnce({ data: page2, error: null });

    const fakeWriteClient = {
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          range: rangeMock,
        })),
      })),
    } as unknown as SupabaseClient<Database>;

    const res = await handleAdminTableExport({
      caller: { userId: "admin-1", isAdmin: true },
      writeClient: fakeWriteClient,
      tables: ["consultations"],
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.tablesData["consultations"]).toHaveLength(1250);
      expect(rangeMock).toHaveBeenCalledTimes(2);
      expect(rangeMock).toHaveBeenNthCalledWith(1, 0, 999);
      expect(rangeMock).toHaveBeenNthCalledWith(2, 1000, 1999);
    }

    // اختبار التصدير المتدرج المباشر من العميل عند عدم وجود جلسة خادمية
    mockGetSession.mockResolvedValueOnce({ data: { session: null } });
    const clientRangeMock = vi
      .fn()
      .mockResolvedValueOnce({ data: page1, error: null })
      .mockResolvedValueOnce({ data: page2, error: null });
    mockFrom.mockImplementationOnce(() => ({
      select: vi.fn(() => ({ range: clientRangeMock })),
    }));
    mockFrom.mockImplementationOnce(() => ({
      select: vi.fn(() => ({ range: clientRangeMock })),
    }));

    const clientExport = await exportTablesFromSupabase(["consultations"], "admin@test.ye");
    expect(clientExport.bundle.tableCounts["consultations"]).toBe(1250);
  });

  it("3. التحقق من طلب التهيئة يرفض العبارات الخاطئة أو المجموعات الفارغة ويقبل كلمة تهيئة", () => {
    expect(
      validateResetRequestPayload({
        groups: ["operations"],
        confirmationPhrase: "حذف",
      }).ok,
    ).toBe(false);

    expect(
      validateResetRequestPayload({
        groups: [],
        confirmationPhrase: RESET_CONFIRMATION_PHRASE,
      }).ok,
    ).toBe(false);

    expect(
      validateResetRequestPayload({
        groups: ["user_roles"],
        confirmationPhrase: RESET_CONFIRMATION_PHRASE,
      }).ok,
    ).toBe(false);

    const valid = validateResetRequestPayload({
      groups: ["operations", "non_admin_users"],
      confirmationPhrase: `  ${RESET_CONFIRMATION_PHRASE}  `,
    });
    expect(valid.ok).toBe(true);
  });

  it("4. خادم التهيئة يرفض غير الأدمن بـ 403 ويرفض عبارة التأكيد الخاطئة بـ 400", async () => {
    const fakeClient = {} as SupabaseClient<Database>;

    const nonAdminRes = await handleAdminDatabaseReset({
      caller: { userId: "user-1", isAdmin: false },
      writeClient: fakeClient,
      hasServiceRole: true,
      groups: ["operations"],
      confirmationPhrase: RESET_CONFIRMATION_PHRASE,
    });
    expect(nonAdminRes.ok).toBe(false);
    if (!nonAdminRes.ok) {
      expect(nonAdminRes.httpStatus).toBe(403);
    }

    const badPhraseRes = await handleAdminDatabaseReset({
      caller: { userId: "admin-1", isAdmin: true },
      writeClient: fakeClient,
      hasServiceRole: true,
      groups: ["operations"],
      confirmationPhrase: "reset",
    });
    expect(badPhraseRes.ok).toBe(false);
    if (!badPhraseRes.ok) {
      expect(badPhraseRes.httpStatus).toBe(400);
    }
  });

  it("5. خادم التهيئة يحذف المجموعات وحسابات غير الأدمن فقط ويحمي جميع حسابات الأدمن وuser_roles ويعيد تهيئة الكتالوج", async () => {
    const deletedTablesOrder: string[] = [];
    const deletedProfileBatches: string[][] = [];
    const deletedAuthUserIds: string[] = [];
    const upsertedTables: string[] = [];
    const auditLogsInserted: Record<string, unknown>[] = [];

    const fakeWriteClient = {
      auth: {
        admin: {
          listUsers: vi.fn().mockResolvedValue({
            data: {
              users: [
                { id: "admin-caller" },
                { id: "admin-other" },
                { id: "regular-user-1" },
                { id: "regular-user-2" },
              ],
            },
            error: null,
          }),
          deleteUser: vi.fn(async (uid: string) => {
            deletedAuthUserIds.push(uid);
            return { error: null };
          }),
        },
      },
      from: vi.fn((table: string) => {
        if (table === "user_roles") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn().mockResolvedValue({
                data: [{ user_id: "admin-caller" }, { user_id: "admin-other" }],
                error: null,
              }),
            })),
            delete: vi.fn(() => {
              throw new Error("MUST NEVER DELETE FROM user_roles");
            }),
          };
        }

        if (table === "profiles") {
          return {
            select: vi.fn(() => ({
              range: vi.fn().mockResolvedValue({
                data: [
                  { id: "admin-caller" },
                  { id: "admin-other" },
                  { id: "regular-user-1" },
                  { id: "regular-user-2" },
                ],
                error: null,
              }),
            })),
            delete: vi.fn(() => ({
              in: vi.fn(async (_col: string, ids: string[]) => {
                deletedTablesOrder.push("profiles");
                deletedProfileBatches.push(ids);
                return { count: ids.length, error: null };
              }),
            })),
          };
        }

        if (table === "audit_log") {
          return {
            insert: vi.fn(async (payload: Record<string, unknown>) => {
              auditLogsInserted.push(payload);
              return { error: null };
            }),
            delete: vi.fn(() => ({
              not: vi.fn(async () => {
                deletedTablesOrder.push("audit_log");
                return { count: 5, error: null };
              }),
            })),
          };
        }

        return {
          delete: vi.fn(() => ({
            not: vi.fn(async () => {
              deletedTablesOrder.push(table);
              return { count: 2, error: null };
            }),
          })),
          upsert: vi.fn(async () => {
            upsertedTables.push(table);
            return { error: null };
          }),
        };
      }),
    } as unknown as SupabaseClient<Database>;

    const res = await handleAdminDatabaseReset({
      caller: { userId: "admin-caller", isAdmin: true },
      writeClient: fakeWriteClient,
      hasServiceRole: true,
      groups: ["catalog_settings", "non_admin_users", "operations"],
      confirmationPhrase: RESET_CONFIRMATION_PHRASE,
      reseedCatalog: true,
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    // 1. ترتيب الحذف الآمن: operations (deed_audits + lawsuit_drafts -> requests) ثم non_admin_users ثم catalog_settings
    expect(deletedTablesOrder).not.toContain("invoices");
    expect(deletedTablesOrder.indexOf("deed_audits")).toBeLessThan(
      deletedTablesOrder.indexOf("requests"),
    );
    expect(deletedTablesOrder.indexOf("lawsuit_drafts")).toBeLessThan(
      deletedTablesOrder.indexOf("requests"),
    );
    expect(deletedTablesOrder.indexOf("requests")).toBeLessThan(
      deletedTablesOrder.indexOf("profiles"),
    );
    expect(deletedTablesOrder.indexOf("profiles")).toBeLessThan(
      deletedTablesOrder.indexOf("cards"),
    );
    expect(deletedTablesOrder.indexOf("cards")).toBeLessThan(
      deletedTablesOrder.indexOf("sections"),
    );
    expect(deletedTablesOrder).not.toContain("user_roles");

    // 2. لم يُحذف أي حساب أدمن لا من profiles ولا من auth.users
    expect(deletedProfileBatches.flat()).toEqual(["regular-user-1", "regular-user-2"]);
    expect(deletedProfileBatches.flat()).not.toContain("admin-caller");
    expect(deletedProfileBatches.flat()).not.toContain("admin-other");

    expect(deletedAuthUserIds).toEqual(["regular-user-1", "regular-user-2"]);
    expect(deletedAuthUserIds).not.toContain("admin-caller");
    expect(deletedAuthUserIds).not.toContain("admin-other");

    expect(res.deletedAuthUsers).toBe(2);
    expect(res.preservedAdminCount).toBe(2);
    expect(res.reseededCatalog).toBe(true);
    expect(upsertedTables).toEqual(["sections", "cards", "calculators"]);

    // 3. توثيق العملية في سجل التدقيق
    expect(auditLogsInserted).toHaveLength(1);
    expect(auditLogsInserted[0]?.["action"]).toBe("database_reset");
  });

  it("6. واجهة تهيئة قاعدة البيانات تصدّر نسخة أمان تلقائياً وتلزم كتابة كلمة تهيئة قبل التنفيذ", async () => {
    const createObjectUrlSpy = vi.fn(() => "blob:mock-safety-backup");
    const revokeObjectUrlSpy = vi.fn();
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL: createObjectUrlSpy,
      revokeObjectURL: revokeObjectUrlSpy,
    });

    const fetchMock = vi
      .fn()
      // 1) تصدير نسخة الأمان التلقائية عبر /api/admin-database
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ok: true,
          tablesData: { sections: [{ id: "legal_services" }] },
          errors: [],
        }),
      })
      // 2) تنفيذ التهيئة عبر /api/admin-database
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ok: true,
          results: [{ table: "consultations", label: "الاستشارات القانونية", deleted: 4 }],
          totalDeletedRows: 4,
          deletedAuthUsers: 2,
          preservedAdminCount: 1,
          reseededCatalog: false,
          warnings: [],
        }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <AdminDatabaseBackup adminEmail="admin@almustashar.ye" />
      </QueryClientProvider>,
    );

    // شارة حماية الأدمن موجودة دائماً
    expect(screen.getByText(/حسابات وصلاحيات الأدمن محمية دائماً ولن تُحذف/)).toBeInTheDocument();

    // الضغط على زر التهيئة يفتح التأكيد الثنائي ويبدأ نسخة الأمان التلقائية
    fireEvent.click(screen.getByRole("button", { name: /تهيئة قاعدة البيانات \(عدا الأدمن\)/i }));

    await waitFor(() => {
      expect(screen.getByText(/تم التنزيل: almostashar-pre-reset-/)).toBeInTheDocument();
    });
    expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);

    // زر التأكيد النهائي معطل قبل كتابة كلمة "تهيئة"
    const confirmBtn = screen.getByRole("button", { name: /تأكيد تنفيذ التهيئة الآن/i });
    expect(confirmBtn).toBeDisabled();

    // كتابة كلمة غير مطابقة يبقي الزر معطلاً
    const input = screen.getByPlaceholderText(/اكتب كلمة: تهيئة/);
    fireEvent.change(input, { target: { value: "مسح" } });
    expect(confirmBtn).toBeDisabled();

    // كتابة الكلمة الدقيقة "تهيئة" تفعّل الزر
    fireEvent.change(input, { target: { value: RESET_CONFIRMATION_PHRASE } });
    expect(confirmBtn).not.toBeDisabled();

    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(screen.getByText("تقرير تهيئة قاعدة البيانات النهائي")).toBeInTheDocument();
    });

    // التحقق من الطلب المرسل إلى /api/admin-database
    const resetCall = fetchMock.mock.calls[1];
    expect(resetCall?.[0]).toBe("/api/admin-database");
    const sentBody = JSON.parse(String((resetCall?.[1] as RequestInit)?.body));
    expect(sentBody.action).toBe("reset");
    expect(sentBody.confirmationPhrase).toBe("تهيئة");
    expect(sentBody.groups).toEqual(["operations", "court_chat", "non_admin_users"]);
  });

  it("7. الاستيراد يفك الارتباط الآمن لـ requests.user_id و deed_audits.assigned_lawyer_id اليتيمة قبل الكتابة", async () => {
    const upsertedPayloads: Record<string, Record<string, unknown>[]> = {};

    const fakeWriteClient = {
      from: vi.fn((table: string) => {
        if (table === "profiles") {
          return {
            select: vi.fn(() => ({
              in: vi.fn().mockResolvedValue({
                data: [{ id: "existing-profile-1" }],
                error: null,
              }),
            })),
          };
        }
        if (table === "lawyers") {
          return {
            select: vi.fn(() => ({
              in: vi.fn().mockResolvedValue({
                data: [{ id: "existing-lawyer-1" }],
                error: null,
              }),
            })),
          };
        }
        return {
          upsert: vi.fn(async (rows: Record<string, unknown>[]) => {
            upsertedPayloads[table] = rows;
            return { error: null };
          }),
        };
      }),
    } as unknown as SupabaseClient<Database>;

    const reqRes = await handleAdminTableImport({
      caller: { userId: "admin-1", isAdmin: true },
      writeClient: fakeWriteClient,
      table: "requests",
      mode: "upsert",
      rows: [
        { id: "req-1", user_id: "existing-profile-1", status: "pending" },
        { id: "req-2", user_id: "missing-profile-999", status: "pending" },
      ],
    });

    expect(reqRes.ok).toBe(true);
    expect(upsertedPayloads["requests"]).toEqual([
      { id: "req-1", user_id: "existing-profile-1", status: "pending" },
      { id: "req-2", user_id: null, status: "pending" },
    ]);

    const deedRes = await handleAdminTableImport({
      caller: { userId: "admin-1", isAdmin: true },
      writeClient: fakeWriteClient,
      table: "deed_audits",
      mode: "upsert",
      rows: [
        { id: "audit-1", assigned_lawyer_id: "existing-lawyer-1", audit_status: "pending" },
        { id: "audit-2", assigned_lawyer_id: "missing-lawyer-999", audit_status: "pending" },
      ],
    });

    expect(deedRes.ok).toBe(true);
    expect(upsertedPayloads["deed_audits"]).toEqual([
      { id: "audit-1", assigned_lawyer_id: "existing-lawyer-1", audit_status: "pending" },
      { id: "audit-2", assigned_lawyer_id: null, audit_status: "pending" },
    ]);
  });
});

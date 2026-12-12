import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import {
  ARCHIVED_STATUS,
  buildServiceRequestArchiveDetails,
  clearLocalDeedAuditCache,
  isConsultationArchived,
  isDeedAuditArchived,
  isServiceRequestArchived,
  validateArchivePayload,
} from "@/lib/record-archive";
import { handleArchiveMutation } from "@/routes/api/records-archive";
import { ConsultationList } from "@/components/consultation-list";
import { AdminConsultations } from "@/components/admin-consultations";
import { AdminServiceRequests } from "@/components/admin/admin-requests-and-feedback";

const {
  mockConsultations,
  mockServiceRequests,
  mockDeedAudits,
  mockDeleteSpy,
  mockArchiveOrRestore,
} = vi.hoisted(() => ({
  mockConsultations: [
    {
      id: "cons-active-1",
      tracking_number: "CONS-2026-1001",
      full_name: "صالح العمري",
      phone: "777100200",
      question: "استشارة حول عقد إيجار تجاري في صنعاء",
      attachments: ["user-1/contract.pdf"],
      is_paid: false,
      status: "new",
      legal_opinion: null,
      payment_receipt: null,
      payment_status: "free",
      created_at: "2026-06-01T10:00:00.000Z",
      updated_at: "2026-06-01T10:00:00.000Z",
    },
    {
      id: "cons-archived-1",
      tracking_number: "CONS-2026-1002",
      full_name: "أحمد السماوي",
      phone: "777200300",
      question: "استشارة مؤرشفة سابقة حول تركة",
      attachments: ["user-2/deed.pdf"],
      is_paid: true,
      status: "archived",
      legal_opinion: "رأي قانوني محفوظ",
      payment_receipt: "user-2/receipt.jpg",
      payment_status: "verified",
      created_at: "2026-06-02T10:00:00.000Z",
      updated_at: "2026-06-03T10:00:00.000Z",
    },
  ],
  mockServiceRequests: [
    {
      id: "req-active-1",
      card_id: "drafting_lawsuits",
      notes: "طلب صياغة دعوى إخلاء",
      status: "new",
      details: { client_name: "محمد الحداد", phone: "777300400", city: "صنعاء" },
      attachments: [],
      created_at: "2026-06-01T09:00:00.000Z",
    },
    {
      id: "req-archived-1",
      card_id: "appointments",
      notes: "طلب خدمة مؤرشف مسبقاً",
      status: "cancelled",
      details: {
        client_name: "خالد المنصور",
        phone: "777400500",
        archived: true,
        previous_status: "in_progress",
      },
      attachments: [],
      created_at: "2026-06-02T09:00:00.000Z",
    },
  ],
  mockDeedAudits: [
    {
      id: "deed-active-1",
      tracking_number: "DEED-2026-0001",
      applicant_name: "ياسر القاسمي",
      phone: "777888999",
      deed_type: "بصيرة بيع عقاري",
      property_location: "صنعاء - حدة",
      payment_option: "bank",
      payment_method: "الكريمي",
      deed_file_url: "https://example.com/deed-1.jpg",
      receipt_file_url: "https://example.com/receipt-1.jpg",
      payment_status: "verified",
      audit_status: "pending_verification",
      legal_verdict: null,
      legal_report: null,
      created_at: "2026-06-01T08:00:00.000Z",
    },
    {
      id: "deed-archived-1",
      tracking_number: "DEED-2026-0002",
      applicant_name: "نبيل الشرفي",
      phone: "777111222",
      deed_type: "عقد قسمة",
      property_location: "تعز",
      payment_option: "bank",
      payment_method: "النجم",
      deed_file_url: "https://example.com/deed-2.jpg",
      receipt_file_url: null,
      payment_status: "pending",
      audit_status: "archived",
      legal_verdict: "سليم",
      legal_report: "تقرير محفوظ في الأرشيف",
      created_at: "2026-06-02T08:00:00.000Z",
    },
  ],
  mockDeleteSpy: vi.fn(),
  mockArchiveOrRestore: vi.fn(
    async (params: { id: string; recordType: string; action?: string }) => ({
      ok: true as const,
      id: params.id,
      recordType: params.recordType,
      action: params.action ?? "archive",
      status: params.action === "restore" ? "new" : "archived",
    }),
  ),
}));

function makeTableChain(table: string) {
  const rows =
    table === "consultations"
      ? mockConsultations
      : table === "requests"
        ? mockServiceRequests
        : table === "deed_audits"
          ? mockDeedAudits
          : [];
  const res = { data: rows, error: null };
  const chain: Record<string, unknown> = {
    then: (resolve: (v: unknown) => unknown, reject?: (r: unknown) => unknown) =>
      Promise.resolve(res).then(resolve, reject),
    catch: (reject: (r: unknown) => unknown) => Promise.resolve(res).catch(reject),
    select: () => chain,
    order: () => chain,
    limit: () => chain,
    eq: () => chain,
    in: () => chain,
    or: () => chain,
    maybeSingle: () => Promise.resolve({ data: rows[0] ?? null, error: null }),
    single: () => Promise.resolve({ data: rows[0] ?? null, error: null }),
    insert: () => Promise.resolve({ data: null, error: null }),
    update: () => chain,
    delete: () => {
      mockDeleteSpy(table);
      return chain;
    },
  };
  return chain;
}

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: vi.fn((table: string) => makeTableChain(table)),
    storage: {
      from: vi.fn(() => ({
        createSignedUrl: vi
          .fn()
          .mockResolvedValue({ data: { signedUrl: "https://example.com/file" }, error: null }),
      })),
    },
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
    },
  },
}));

vi.mock("@/lib/record-archive", async () => {
  const actual =
    await vi.importActual<typeof import("@/lib/record-archive")>("@/lib/record-archive");
  return {
    ...actual,
    archiveOrRestoreRecord: (...args: Parameters<typeof actual.archiveOrRestoreRecord>) =>
      mockArchiveOrRestore(...args),
  };
});

function createFakeServerDb(initial: {
  consultations?: Array<Record<string, unknown>>;
  deed_audits?: Array<Record<string, unknown>>;
  requests?: Array<Record<string, unknown>>;
}) {
  const db: Record<string, Array<Record<string, unknown>>> = {
    consultations: (initial.consultations ?? []).map((r) => ({ ...r })),
    deed_audits: (initial.deed_audits ?? []).map((r) => ({ ...r })),
    requests: (initial.requests ?? []).map((r) => ({ ...r })),
    audit_log: [],
  };

  const client = {
    from: (table: string) => ({
      select: () => ({
        eq: (_col: string, val: unknown) => ({
          maybeSingle: async () => {
            const found = (db[table] ?? []).find((r) => r.id === val) ?? null;
            return { data: found ? { ...found } : null, error: null };
          },
        }),
      }),
      update: (patch: Record<string, unknown>) => ({
        eq: async (_col: string, val: unknown) => {
          const rows = db[table] ?? [];
          const idx = rows.findIndex((r) => r.id === val);
          if (idx >= 0) {
            rows[idx] = { ...rows[idx], ...patch };
          }
          return { data: null, error: null };
        },
      }),
      insert: async (payload: Record<string, unknown>) => {
        (db[table] ??= []).push({ ...payload });
        return { data: null, error: null };
      },
    }),
  } as unknown as SupabaseClient<Database>;

  return { db, client };
}

function renderWithQuery(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe("record-archive helpers & validation", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("validates allowed record types, actions, and safe identifiers", () => {
    expect(
      validateArchivePayload({
        recordType: "consultation",
        id: "cons-123",
        action: "archive",
      }),
    ).toEqual({
      ok: true,
      data: { recordType: "consultation", id: "cons-123", action: "archive" },
    });

    expect(
      validateArchivePayload({
        recordType: "unknown_table",
        id: "cons-123",
        action: "archive",
      }).ok,
    ).toBe(false);

    expect(
      validateArchivePayload({
        recordType: "deed_audit",
        id: "bad id; DROP TABLE",
        action: "archive",
      }).ok,
    ).toBe(false);

    expect(
      validateArchivePayload({
        recordType: "service_request",
        id: "req-1",
        action: "hard_delete",
      }).ok,
    ).toBe(false);
  });

  it("identifies archived records across all 3 record types accurately", () => {
    expect(isConsultationArchived({ status: ARCHIVED_STATUS })).toBe(true);
    expect(isConsultationArchived({ status: "answered" })).toBe(false);

    expect(isDeedAuditArchived({ audit_status: ARCHIVED_STATUS })).toBe(true);
    expect(isDeedAuditArchived({ audit_status: "completed" })).toBe(false);

    expect(isServiceRequestArchived({ status: "cancelled", details: { archived: true } })).toBe(
      true,
    );
    // مرفوض عادي من الأدمن بدون archived: true لا يُعتبر مؤرشفاً
    expect(isServiceRequestArchived({ status: "cancelled", details: {} })).toBe(false);
  });

  it("preserves previous_status when archiving and restores it when unarchiving service requests", () => {
    const archived = buildServiceRequestArchiveDetails(
      { notes: "تفاصيل مهمة" },
      "archive",
      "user",
      "in_progress",
      "2026-06-10T12:00:00.000Z",
    );
    expect(archived.nextStatus).toBe("cancelled");
    expect(archived.details).toMatchObject({
      notes: "تفاصيل مهمة",
      archived: true,
      archived_by: "user",
      previous_status: "in_progress",
    });

    const restored = buildServiceRequestArchiveDetails(
      archived.details,
      "restore",
      "admin",
      "cancelled",
      "2026-06-11T12:00:00.000Z",
    );
    expect(restored.nextStatus).toBe("in_progress");
    expect(restored.details).toMatchObject({
      notes: "تفاصيل مهمة",
      archived: false,
      restored_by: "admin",
    });
  });

  it("clears local deed audit cache without touching unrelated keys", () => {
    window.localStorage.setItem("deed_audit_cache_deed-1", "{}");
    window.localStorage.setItem("pending_deed_audit_id", "deed-1");
    window.localStorage.setItem("deed_audit_cache_deed-2", "{}");

    clearLocalDeedAuditCache("deed-1");

    expect(window.localStorage.getItem("deed_audit_cache_deed-1")).toBeNull();
    expect(window.localStorage.getItem("pending_deed_audit_id")).toBeNull();
    expect(window.localStorage.getItem("deed_audit_cache_deed-2")).toBe("{}");
  });
});

describe("handleArchiveMutation server authorization & audit trail", () => {
  it("allows owner to archive own records in any status while preserving attachments and logging audit", async () => {
    const { db, client } = createFakeServerDb({
      consultations: [
        {
          id: "c-1",
          user_id: "u-1",
          status: "answered",
          attachments: ["u-1/file.pdf"],
          legal_opinion: "رأي معتمد",
        },
      ],
      deed_audits: [
        {
          id: "d-1",
          user_id: "u-1",
          audit_status: "completed",
          deed_file_url: "https://example.com/deed.jpg",
          legal_report: "تقرير سليم",
        },
      ],
      requests: [
        {
          id: "r-1",
          user_id: "u-1",
          status: "done",
          details: { city: "تعز" },
        },
      ],
    });

    const cRes = await handleArchiveMutation({
      caller: { userId: "u-1", isAdmin: false },
      writeClient: client,
      recordType: "consultation",
      id: "c-1",
      action: "archive",
    });
    expect(cRes).toEqual({ ok: true, status: "archived" });
    expect(db.consultations[0].status).toBe("archived");
    expect(db.consultations[0].attachments).toEqual(["u-1/file.pdf"]);
    expect(db.consultations[0].legal_opinion).toBe("رأي معتمد");

    const dRes = await handleArchiveMutation({
      caller: { userId: "u-1", isAdmin: false },
      writeClient: client,
      recordType: "deed_audit",
      id: "d-1",
      action: "archive",
    });
    expect(dRes).toEqual({ ok: true, status: "archived" });
    expect(db.deed_audits[0].audit_status).toBe("archived");
    expect(db.deed_audits[0].deed_file_url).toBe("https://example.com/deed.jpg");

    const rRes = await handleArchiveMutation({
      caller: { userId: "u-1", isAdmin: false },
      writeClient: client,
      recordType: "service_request",
      id: "r-1",
      action: "archive",
    });
    expect(rRes).toEqual({ ok: true, status: "archived" });
    expect(db.requests[0].status).toBe("cancelled");
    expect((db.requests[0].details as Record<string, unknown>).archived).toBe(true);
    expect(db.audit_log).toHaveLength(3);
  });

  it("blocks non-owner users from archiving another user's records (403)", async () => {
    const { db, client } = createFakeServerDb({
      consultations: [{ id: "c-2", user_id: "u-owner", status: "new" }],
      deed_audits: [{ id: "d-2", user_id: "u-owner", audit_status: "pending_verification" }],
      requests: [{ id: "r-2", user_id: "u-owner", status: "new", details: {} }],
    });

    for (const [recordType, id] of [
      ["consultation", "c-2"],
      ["deed_audit", "d-2"],
      ["service_request", "r-2"],
    ] as const) {
      const res = await handleArchiveMutation({
        caller: { userId: "u-attacker", isAdmin: false },
        writeClient: client,
        recordType,
        id,
        action: "archive",
      });
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.httpStatus).toBe(403);
    }

    expect(db.consultations[0].status).toBe("new");
    expect(db.deed_audits[0].audit_status).toBe("pending_verification");
    expect(db.requests[0].status).toBe("new");
    expect(db.audit_log).toHaveLength(0);
  });

  it("forbids non-admin users from restoring archived records (403) and allows admin archive/restore", async () => {
    const { db, client } = createFakeServerDb({
      consultations: [{ id: "c-3", user_id: "u-1", status: "archived" }],
      requests: [
        {
          id: "r-3",
          user_id: "u-1",
          status: "cancelled",
          details: { archived: true, previous_status: "in_progress" },
        },
      ],
    });

    const forbidden = await handleArchiveMutation({
      caller: { userId: "u-1", isAdmin: false },
      writeClient: client,
      recordType: "consultation",
      id: "c-3",
      action: "restore",
    });
    expect(forbidden.ok).toBe(false);
    if (!forbidden.ok) expect(forbidden.httpStatus).toBe(403);

    const adminRestoreCons = await handleArchiveMutation({
      caller: { userId: "admin-1", isAdmin: true },
      writeClient: client,
      recordType: "consultation",
      id: "c-3",
      action: "restore",
    });
    expect(adminRestoreCons).toEqual({ ok: true, status: "new" });
    expect(db.consultations[0].status).toBe("new");

    const adminRestoreReq = await handleArchiveMutation({
      caller: { userId: "admin-1", isAdmin: true },
      writeClient: client,
      recordType: "service_request",
      id: "r-3",
      action: "restore",
    });
    expect(adminRestoreReq).toEqual({ ok: true, status: "in_progress" });
    expect(db.requests[0].status).toBe("in_progress");
    expect((db.requests[0].details as Record<string, unknown>).archived).toBe(false);
    expect(db.audit_log).toHaveLength(2);
  });
});

describe("User & Admin archive UI workflows", () => {
  beforeEach(() => {
    mockArchiveOrRestore.mockClear();
    mockDeleteSpy.mockClear();
  });

  it("ConsultationList requires inline confirmation before archiving", async () => {
    const onArchive = vi.fn().mockResolvedValue(undefined);
    const consultationRow = {
      id: "c-ui-1",
      user_id: "u-1",
      tracking_number: "CONS-2026-9999",
      full_name: "سالم اليماني",
      phone: "777555666",
      question: "سؤال قانوني عن عقد بيع أرض",
      attachments: [],
      status: "new",
      is_paid: false,
      amount: 0,
      payment_status: "free",
      payment_receipt: null,
      legal_opinion: null,
      created_at: "2026-06-05T10:00:00.000Z",
      updated_at: "2026-06-05T10:00:00.000Z",
    };

    render(<ConsultationList rows={[consultationRow]} onArchive={onArchive} />);

    const deleteBtn = screen.getByRole("button", { name: "حذف الاستشارة CONS-2026-9999" });
    fireEvent.click(deleteBtn);

    expect(
      screen.getByText(/هل تريد إلغاء وأرشفة هذه الاستشارة وإخفاءها من قائمتك؟/),
    ).toBeInTheDocument();
    expect(onArchive).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "تأكيد الحذف" }));
    await waitFor(() => {
      expect(onArchive).toHaveBeenCalledWith(consultationRow);
    });
  });

  it("AdminConsultations hides archived records by default and supports Archive filter & Restore", async () => {
    renderWithQuery(<AdminConsultations userId="admin-1" />);

    await waitFor(() => {
      expect(screen.getByText("صالح العمري")).toBeInTheDocument();
    });
    expect(screen.queryByText("أحمد السماوي")).not.toBeInTheDocument();

    // Switch to Archive view
    const archiveToggle = screen.getByRole("button", { name: /الأرشيف/ });
    fireEvent.click(archiveToggle);

    await waitFor(() => {
      expect(screen.getByText("أحمد السماوي")).toBeInTheDocument();
    });
    expect(screen.queryByText("صالح العمري")).not.toBeInTheDocument();

    const restoreBtn = screen.getByRole("button", { name: "استعادة الاستشارة CONS-2026-1002" });
    fireEvent.click(restoreBtn);

    await waitFor(() => {
      expect(mockArchiveOrRestore).toHaveBeenCalledWith(
        expect.objectContaining({
          recordType: "consultation",
          id: "cons-archived-1",
          action: "restore",
          actorRole: "admin",
        }),
      );
    });
  });

  it("AdminServiceRequests soft-archives without calling hard delete and manages deed audits archive", async () => {
    renderWithQuery(<AdminServiceRequests />);

    await waitFor(() => {
      expect(screen.getByText("طلب صياغة دعوى إخلاء")).toBeInTheDocument();
    });
    expect(screen.queryByText("طلب خدمة مؤرشف مسبقاً")).not.toBeInTheDocument();

    // Trigger archive on active service request
    fireEvent.click(screen.getByTitle("حذف وأرشفة الطلب"));
    fireEvent.click(screen.getByRole("button", { name: "نعم، حذف وأرشفة" }));

    await waitFor(() => {
      expect(mockArchiveOrRestore).toHaveBeenCalledWith(
        expect.objectContaining({
          recordType: "service_request",
          id: "req-active-1",
          action: "archive",
          actorRole: "admin",
        }),
      );
    });
    expect(mockDeleteSpy).not.toHaveBeenCalled();

    // Switch to Archive tab for service requests
    fireEvent.click(screen.getByRole("button", { name: /الأرشيف/ }));
    await waitFor(() => {
      expect(screen.getByText("طلب خدمة مؤرشف مسبقاً")).toBeInTheDocument();
    });

    // Switch to Deed Audits sub-tab
    fireEvent.click(screen.getByRole("button", { name: /طلبات فحص البصائر/ }));
    await waitFor(() => {
      expect(screen.getByText("ياسر القاسمي")).toBeInTheDocument();
    });
    expect(screen.queryByText("نبيل الشرفي")).not.toBeInTheDocument();

    // Switch Deed Audits filter to Archive and restore
    fireEvent.click(screen.getByRole("button", { name: /الأرشيف/ }));
    await waitFor(() => {
      expect(screen.getByText("نبيل الشرفي")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "استعادة طلب فحص البصيرة DEED-2026-0002" }));
    await waitFor(() => {
      expect(mockArchiveOrRestore).toHaveBeenCalledWith(
        expect.objectContaining({
          recordType: "deed_audit",
          id: "deed-archived-1",
          action: "restore",
          actorRole: "admin",
        }),
      );
    });
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  APPROVED_CALCULATOR_IDS,
  buildStaticCalculatorRows,
  formatCalculatorResultSaveError,
} from "@/lib/approved-calculators";
import { ensureOwnProfile } from "@/lib/ensure-profile";
import { deleteVirtualCourtSession } from "@/lib/virtual-court-history";

const mockFrom = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (...args: unknown[]) => mockFrom(...args),
  },
}));

describe("تصلب المفاتيح الأجنبية والحاسبات والمحكمة الافتراضية", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("buildStaticCalculatorRows يولّد صفوف الحاسبات الست المعتمدة بما فيها court_fees", () => {
    const rows = buildStaticCalculatorRows();
    expect(rows.map((r) => r.id)).toEqual([...APPROVED_CALCULATOR_IDS]);
    const courtFees = rows.find((r) => r.id === "court_fees");
    expect(courtFees).toBeDefined();
    expect(courtFees?.status).toBe("published");
    expect(courtFees?.published).toBeDefined();
    expect(courtFees?.draft).toBeDefined();
  });

  it("formatCalculatorResultSaveError يعيد رسالة عربية واضحة عند خطأ 23503 ويحتفظ بالبديل لغيره", () => {
    const fkMsg = formatCalculatorResultSaveError(
      {
        code: "23503",
        message:
          'insert or update on table "calculator_results" violates foreign key constraint "calculator_results_calculator_id_fkey"',
      },
      "تعذّر الحفظ",
    );
    expect(fkMsg).toContain("الحاسبة غير مهيأ بعد في قاعدة البيانات");

    const genericMsg = formatCalculatorResultSaveError(
      { code: "500", message: "network error" },
      "تعذّر الحفظ",
    );
    expect(genericMsg).toBe("تعذّر الحفظ");
  });

  it("ensureOwnProfile يستخدم upsert غير متعارض بدلاً من insert لتفادي أخطاء التكرار والتزامن", async () => {
    const upsertMock = vi.fn().mockResolvedValue({ error: null });
    mockFrom.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
            })),
          })),
          upsert: upsertMock,
        };
      }
      return {};
    });

    await ensureOwnProfile({
      id: "user-uuid-123",
      email: "client@example.com",
      user_metadata: { full_name: "أحمد علي", phone: "777123456" },
    });

    expect(mockFrom).toHaveBeenCalledWith("profiles");
    expect(upsertMock).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "user-uuid-123",
        email: "client@example.com",
        full_name: "أحمد علي",
        phone: "777123456",
      }),
      { onConflict: "id", ignoreDuplicates: true },
    );
  });

  it("deleteVirtualCourtSession يحذف الجداول الفرعية قبل court_cases بالترتيب الآمن للمفاتيح الأجنبية", async () => {
    const deleteOrder: string[] = [];
    mockFrom.mockImplementation((table: string) => ({
      delete: vi.fn(() => ({
        eq: vi.fn(() => ({
          eq: vi.fn(async () => {
            deleteOrder.push(table);
            return { error: null };
          }),
        })),
      })),
    }));

    const caseUuid = "11111111-2222-4333-8444-555555555555";
    await deleteVirtualCourtSession("user-1", caseUuid);

    expect(deleteOrder).toEqual([
      "court_verdicts",
      "court_evidences",
      "court_pleadings",
      "court_hearings",
      "court_cases",
    ]);
  });
});

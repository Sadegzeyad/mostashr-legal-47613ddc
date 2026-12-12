import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useFavorites } from "@/hooks/useFavorites";

let mockAuthUser: { id: string } | null = null;
let mockCloudRows: Array<{ item_id: string; item_type: string }> = [];

const mockUpsert = vi.fn().mockResolvedValue({ error: null });
const mockDeleteEqItem = vi.fn().mockResolvedValue({ error: null });
const mockDeleteEqUser = vi.fn(() => ({ eq: mockDeleteEqItem }));
const mockDelete = vi.fn(() => ({ eq: mockDeleteEqUser }));
const mockSelectEq = vi.fn();
const mockFrom = vi.fn();

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: mockAuthUser, ready: true }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (...args: unknown[]) => mockFrom(...args),
  },
}));

describe("مزامنة المفضلة السحابية (useFavorites + user_favorites)", () => {
  beforeEach(() => {
    window.localStorage.clear();
    mockAuthUser = null;
    mockCloudRows = [];
    mockUpsert.mockClear();
    mockDelete.mockClear();
    mockDeleteEqUser.mockClear();
    mockDeleteEqItem.mockClear();
    mockSelectEq.mockReset();
    mockFrom.mockReset();

    mockSelectEq.mockImplementation(() => Promise.resolve({ data: mockCloudRows, error: null }));
    mockFrom.mockImplementation(() => ({
      select: vi.fn(() => ({ eq: mockSelectEq })),
      upsert: (...args: unknown[]) => mockUpsert(...args),
      delete: () => mockDelete(),
    }));
  });

  it("يعمل للزائر محلياً عبر localStorage دون استدعاء قاعدة البيانات", () => {
    const { result } = renderHook(() => useFavorites());

    act(() => {
      result.current.toggle("fees_calc");
    });

    expect(result.current.has("fees_calc")).toBe(true);
    expect(result.current.ids).toEqual(["fees_calc"]);
    expect(mockFrom).not.toHaveBeenCalled();

    act(() => {
      result.current.toggle("fees_calc");
    });
    expect(result.current.has("fees_calc")).toBe(false);
  });

  it("يدمج المفضلة المحلية للزائر مع جدول user_favorites تلقائياً عند تسجيل الدخول ويزامن الإضافة والحذف", async () => {
    window.localStorage.setItem("almostashar:favorites", JSON.stringify(["inheritance_calc"]));
    mockAuthUser = { id: "user-fav-1" };
    mockCloudRows = [{ item_id: "fees_calc", item_type: "card" }];

    const { result } = renderHook(() => useFavorites());

    await waitFor(() => {
      expect(result.current.isSynced).toBe(true);
      expect(result.current.has("fees_calc")).toBe(true);
      expect(result.current.has("inheritance_calc")).toBe(true);
    });

    expect(mockFrom).toHaveBeenCalledWith("user_favorites");
    expect(mockUpsert).toHaveBeenCalledWith(
      [{ user_id: "user-fav-1", item_id: "inheritance_calc", item_type: "card" }],
      { onConflict: "user_id,item_id,item_type", ignoreDuplicates: true },
    );

    mockUpsert.mockClear();

    // إضافة عنصر جديد تُحفظ في user_favorites
    act(() => {
      result.current.toggle("zakat_calc");
    });
    expect(result.current.has("zakat_calc")).toBe(true);
    expect(mockUpsert).toHaveBeenCalledWith(
      { user_id: "user-fav-1", item_id: "zakat_calc", item_type: "card" },
      { onConflict: "user_id,item_id,item_type", ignoreDuplicates: true },
    );

    // حذف عنصر يُحذف من user_favorites
    act(() => {
      result.current.toggle("fees_calc");
    });
    expect(result.current.has("fees_calc")).toBe(false);
    expect(mockDelete).toHaveBeenCalledTimes(1);
    expect(mockDeleteEqUser).toHaveBeenCalledWith("user_id", "user-fav-1");
    expect(mockDeleteEqItem).toHaveBeenCalledWith("item_id", "fees_calc");
  });
});

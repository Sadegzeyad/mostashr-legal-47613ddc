import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AdminCourts } from "@/components/admin-courts";
import type { JudicialEntityDbRow } from "@/lib/courts-and-rights-data";

const mockRows: JudicialEntityDbRow[] = [
  {
    id: "court-1",
    name: "محكمة استئناف أمانة العاصمة",
    previous_name: "محكمة استئناف صنعاء",
    entity_type: "appeal",
    type_label: "محكمة استئناف",
    governorate: "أمانة العاصمة",
    district: "الصافية",
    address: "صنعاء — شارع العدل",
    latitude: 15.3547,
    longitude: 44.2066,
    spatial_jurisdiction: "كامل أمانة العاصمة",
    specializations: ["طعون الاستئناف"],
    working_hours: "السبت إلى الأربعاء (8:30 ص – 1:30 م)",
    working_hours_status: "verified",
    source_reference: "قرار مجلس القضاء",
    verification_status: "verified",
    is_published: true,
    is_archived: false,
    order_num: 1,
  },
  {
    id: "court-2",
    name: "نيابة غرب الأمانة الابتدائية",
    entity_type: "prosecution",
    type_label: "نيابة عامة",
    governorate: "أمانة العاصمة",
    district: "معين",
    address: "صنعاء — شارع هائل",
    latitude: null,
    longitude: null,
    spatial_jurisdiction: "مديرية معين",
    specializations: ["تحقيق جزائي"],
    working_hours: "السبت إلى الأربعاء",
    working_hours_status: "needs_review",
    source_reference: null,
    verification_status: "needs_review",
    is_published: false,
    is_archived: false,
    order_num: 2,
  },
  {
    id: "court-3",
    name: "محكمة قديمة مؤرشفة",
    entity_type: "first_instance",
    type_label: "محكمة ابتدائية",
    governorate: "صنعاء",
    district: "همدان",
    address: "ضلاع همدان",
    latitude: null,
    longitude: null,
    spatial_jurisdiction: "همدان",
    specializations: [],
    working_hours: "غير محدد",
    working_hours_status: "unconfirmed",
    source_reference: null,
    verification_status: "unreviewed",
    is_published: false,
    is_archived: true,
    order_num: 3,
  },
];

const mockUpdateEq = vi.fn().mockResolvedValue({ error: null });
const mockUpdate = vi.fn(() => ({ eq: mockUpdateEq }));
const mockDeleteEq = vi.fn().mockResolvedValue({ error: null });
const mockDelete = vi.fn(() => ({ eq: mockDeleteEq }));
const mockUpsert = vi.fn().mockResolvedValue({ error: null });

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        order: vi.fn(() => ({
          order: vi.fn().mockResolvedValue({ data: mockRows, error: null }),
        })),
      })),
      update: mockUpdate,
      delete: mockDelete,
      upsert: mockUpsert,
    })),
  },
}));

vi.mock("@/components/courts-map", () => ({
  AdminLocationPickerMap: ({
    onConfirmCoordinates,
  }: {
    latitude: number | null;
    longitude: number | null;
    onConfirmCoordinates: (lat: number | null, lng: number | null) => void;
  }) => (
    <div data-testid="mock-location-picker">
      <button type="button" onClick={() => onConfirmCoordinates(15.36, 44.21)}>
        اعتماد إحداثيات تجريبية
      </button>
    </div>
  ),
}));

function renderAdminCourts() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <AdminCourts adminEmail="admin@almustashar.ye" />
    </QueryClientProvider>,
  );
}

describe("إدارة النيابات والمحاكم (AdminCourts)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  it("2. يبدّل بين النشطة والأرشيف ويفلتر بالبحث النصي", async () => {
    renderAdminCourts();
    await screen.findByText("محكمة استئناف أمانة العاصمة");

    // التبديل إلى الأرشيف
    fireEvent.click(screen.getByRole("button", { name: /الأرشيف \(1\)/i }));
    expect(screen.getByText("محكمة قديمة مؤرشفة")).toBeInTheDocument();
    expect(screen.queryByText("محكمة استئناف أمانة العاصمة")).not.toBeInTheDocument();

    // العودة إلى النشطة والبحث
    fireEvent.click(screen.getByRole("button", { name: /النشطة \(2\)/i }));
    const searchInput = screen.getByPlaceholderText(/ابحث بالاسم الرسمي/i);
    fireEvent.change(searchInput, { target: { value: "نيابة غرب" } });

    expect(screen.getByText("نيابة غرب الأمانة الابتدائية")).toBeInTheDocument();
    expect(screen.queryByText("محكمة استئناف أمانة العاصمة")).not.toBeInTheDocument();
  });
  it("4. يفتح لوحة التحرير الجانبية المدمجة دون نافذة منبثقة (role=dialog) ويدعم منتقي الخريطة", async () => {
    renderAdminCourts();
    await screen.findByText("محكمة استئناف أمانة العاصمة");

    const editBtns = screen.getAllByRole("button", { name: /تعديل/i });
    fireEvent.click(editBtns[0]!);

    expect(screen.getByText("تحرير المحكمة / النيابة")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByTestId("mock-location-picker")).toBeInTheDocument();
  });

  it("5. الحذف النهائي يستخدم التأكيد الموضعي (AdminInlineConfirm) دون window.confirm", async () => {
    const confirmSpy = vi.spyOn(window, "confirm");
    renderAdminCourts();
    await screen.findByText("محكمة استئناف أمانة العاصمة");

    const delBtn = screen.getByRole("button", { name: /حذف محكمة استئناف أمانة العاصمة/i });
    fireEvent.click(delBtn);

    expect(confirmSpy).not.toHaveBeenCalled();
    expect(
      screen.getAllByText(/تأكيد حذف «محكمة استئناف أمانة العاصمة» نهائياً؟/i).length,
    ).toBeGreaterThanOrEqual(1);

    const confirmBtns = screen.getAllByRole("button", { name: /نعم، احذف/i });
    fireEvent.click(confirmBtns[0]!);

    await waitFor(() => {
      expect(mockDelete).toHaveBeenCalled();
      expect(mockDeleteEq).toHaveBeenCalledWith("id", "court-1");
    });
  });
});

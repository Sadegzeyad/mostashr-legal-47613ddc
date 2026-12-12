import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

let mockAuthState: {
  user: { id: string; email?: string; user_metadata?: Record<string, unknown> } | null;
  ready: boolean;
} = {
  user: { id: "user-a", email: "usera@example.com", user_metadata: { full_name: "المستخدم أ" } },
  ready: true,
};

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    className,
    activeOptions: _activeOptions,
    activeProps: _activeProps,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    to?: string;
    activeOptions?: unknown;
    activeProps?: unknown;
  }) => (
    <a href={to} className={className} {...rest}>
      {children}
    </a>
  ),
  createFileRoute: () => () => ({ component: () => <div /> }),
  useRouter: () => ({ history: { back: vi.fn() } }),
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => mockAuthState,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        gt: vi.fn().mockResolvedValue({ count: 3, error: null }),
        eq: vi.fn(() => ({
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          order: vi.fn(() => ({
            limit: vi.fn().mockResolvedValue({ data: [], error: null }),
          })),
        })),
        in: vi.fn(() => ({
          order: vi.fn().mockResolvedValue({ data: [], error: null }),
        })),
      })),
      insert: vi.fn(() => ({
        select: vi.fn(() => ({
          single: vi.fn().mockResolvedValue({ data: null, error: { message: "offline" } }),
        })),
      })),
      update: vi.fn(() => ({
        eq: vi.fn(() => ({
          eq: vi.fn().mockResolvedValue({ error: null }),
        })),
      })),
      delete: vi.fn(() => ({
        eq: vi.fn().mockResolvedValue({ error: null }),
      })),
    })),
  },
}));

import { SideDrawer } from "@/components/side-drawer";
import { Advisor } from "@/routes/advisor";
import { VirtualCourtPage } from "@/routes/virtual-court";
import {
  getAdvisorStorageKey,
  loadAdvisorSessions,
  saveAdvisorSession,
} from "@/lib/advisor-history";
import {
  getVirtualCourtStorageKey,
  loadVirtualCourtSessions,
  saveVirtualCourtSession,
} from "@/lib/virtual-court-history";

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
    },
  });
}

describe("نقل جرس الإشعارات وسجل المساعد والمحكمة الافتراضية لكل مستخدم", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    Element.prototype.scrollIntoView = vi.fn();
    mockAuthState = {
      user: {
        id: "user-a",
        email: "usera@example.com",
        user_metadata: { full_name: "المستخدم أ" },
      },
      ready: true,
    };
  });

  it("1. القائمة الجانبية: تعرض أيقونة جرس الإشعارات بدون أدوات تغيير المظهر", async () => {
    const qc = createTestQueryClient();
    render(
      <QueryClientProvider client={qc}>
        <SideDrawer />
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "فتح القائمة الرئيسية" }));

    const drawerDialog = screen.getByRole("dialog", { name: "القائمة الجانبية" });
    const bellLink = within(drawerDialog).getByRole("link", { name: "الإشعارات" });

    expect(bellLink).toBeInTheDocument();
    expect(bellLink.getAttribute("href")).toBe("/notifications");
  });

  it("2. سجل محادثات المساعد: يعزل المحادثات لكل مستخدم ويتيح الاسترجاع والحذف", async () => {
    await saveAdvisorSession("user-a", {
      id: "adv-a-1",
      userId: "user-a",
      title: "سؤال المستخدم أ حول الإيجار",
      messages: [
        { role: "user", content: "ما هي حقوق المستأجر؟" },
        { role: "assistant", content: "يحق للمستأجر الانتفاع بالعين المؤجرة وفق العقد." },
      ],
      createdAt: "2026-11-12T10:00:00.000Z",
      updatedAt: "2026-11-12T10:00:00.000Z",
    });

    await saveAdvisorSession("user-b", {
      id: "adv-b-1",
      userId: "user-b",
      title: "سؤال المستخدم ب حول الشيكات",
      messages: [{ role: "user", content: "ما عقوبة الشيك بدون رصيد؟" }],
      createdAt: "2026-11-12T11:00:00.000Z",
      updatedAt: "2026-11-12T11:00:00.000Z",
    });

    expect(getAdvisorStorageKey("user-a")).not.toBe(getAdvisorStorageKey("user-b"));
    const userASessions = await loadAdvisorSessions("user-a");
    const userBSessions = await loadAdvisorSessions("user-b");
    expect(userASessions).toHaveLength(1);
    expect(userBSessions).toHaveLength(1);

    render(<Advisor />);

    await waitFor(() => {
      expect(screen.getByText(/استعراض سجل محادثاتك السابقة \(1\)/)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "سجل محادثات المساعد" }));
    expect(screen.getByText("سؤال المستخدم أ حول الإيجار")).toBeInTheDocument();
    expect(screen.queryByText("سؤال المستخدم ب حول الشيكات")).not.toBeInTheDocument();

    fireEvent.click(screen.getByText("سؤال المستخدم أ حول الإيجار"));
    expect(screen.getByText("ما هي حقوق المستأجر؟")).toBeInTheDocument();
    expect(screen.getByText("يحق للمستأجر الانتفاع بالعين المؤجرة وفق العقد.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "سجل محادثات المساعد" }));
    fireEvent.click(screen.getByRole("button", { name: "حذف محادثة سؤال المستخدم أ حول الإيجار" }));
    fireEvent.click(screen.getByRole("button", { name: "تأكيد الحذف" }));

    await waitFor(() => {
      expect(screen.queryByText("سؤال المستخدم أ حول الإيجار")).not.toBeInTheDocument();
    });
  });

  it("3. سجل المحكمة الافتراضية: يحفظ جلسات كل مستخدم بمعزل عن الآخر ويتيح استعادة الحكم وحذف الجلسة", async () => {
    await saveVirtualCourtSession("user-a", {
      id: "vc-a-1",
      userId: "user-a",
      title: "نزاع عقاري (مدعي) — استرداد عين مؤجرة",
      stage: "verdict",
      caseData: {
        role: "plaintiff",
        category: "نزاع عقاري وإيجارات",
        facts: "استرداد عين مؤجرة لانتهاء المدة",
        opponentDefenses: "يدعي التجديد الضمني",
      },
      transcript: [
        {
          id: "m1",
          role: "judge",
          content: "افتتحت الجلسة",
          timestamp: "10:00",
        },
      ],
      verdict: {
        caseNumber: "1447/900-م.ق",
        courtName: "محكمة المستشار الافتراضية",
        factsSummary: "تقدم المدعي بطلب إخلاء العين المؤجرة",
        legalGrounds: "وفقاً للقانون المدني اليمني",
        verdictRuling: "حكمت المحكمة بإلزام المدعى عليه بالإخلاء",
        courtCosts: "إلزام الخاسر بالمصاريف",
        strengthScore: 82,
        strengthAnalysis: "موقف قوي بنسبة 82%",
        recommendations: ["تنفيذ الحكم"],
      },
      createdAt: "2026-11-12T10:00:00.000Z",
      updatedAt: "2026-11-12T10:00:00.000Z",
    });

    await saveVirtualCourtSession("user-b", {
      id: "vc-b-1",
      userId: "user-b",
      title: "نزاع عمالي (مدعى عليه) — فصل تعسفي",
      stage: "courtroom",
      caseData: {
        role: "defendant",
        category: "نزاع عمالي",
        facts: "مطالبة بمستحقات نهاية الخدمة",
        opponentDefenses: "الاستقالة الطوعية",
      },
      transcript: [],
      verdict: null,
      createdAt: "2026-11-12T11:00:00.000Z",
      updatedAt: "2026-11-12T11:00:00.000Z",
    });

    expect(getVirtualCourtStorageKey("user-a")).not.toBe(getVirtualCourtStorageKey("user-b"));
    expect(await loadVirtualCourtSessions("user-a")).toHaveLength(1);
    expect(await loadVirtualCourtSessions("user-b")).toHaveLength(1);

    render(<VirtualCourtPage />);

    const historyBtn = await screen.findByRole("button", { name: /سجل جلسات المحكمة/i });
    expect(historyBtn).toHaveTextContent("(1)");

    fireEvent.click(historyBtn);
    expect(screen.getByText("نزاع عقاري (مدعي) — استرداد عين مؤجرة")).toBeInTheDocument();
    expect(screen.queryByText("نزاع عمالي (مدعى عليه) — فصل تعسفي")).not.toBeInTheDocument();

    // استعادة صك الحكم مباشرة
    fireEvent.click(screen.getByText("نزاع عقاري (مدعي) — استرداد عين مؤجرة"));
    const caseMatches = await screen.findAllByText(/1447\/900-م\.ق/);
    expect(caseMatches.length).toBeGreaterThan(0);
    expect(screen.getByText("حكمت المحكمة بإلزام المدعى عليه بالإخلاء")).toBeInTheDocument();

    // حذف الجلسة يعود لمرحلة قيد الدعوى
    fireEvent.click(screen.getByRole("button", { name: /سجل جلسات المحكمة/i }));
    fireEvent.click(
      screen.getByRole("button", { name: "حذف جلسة نزاع عقاري (مدعي) — استرداد عين مؤجرة" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "تأكيد الحذف" }));

    await waitFor(() => {
      expect(screen.getByLabelText(/١\. بياناتك ووقائع الدعوى/i)).toBeInTheDocument();
    });
  });
});

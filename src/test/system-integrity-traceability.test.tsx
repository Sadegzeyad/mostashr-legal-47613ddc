import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import fs from "node:fs";
import path from "node:path";

const mockFrom = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (...args: unknown[]) => mockFrom(...args),
    auth: {
      updateUser: vi.fn().mockResolvedValue({ data: { user: { id: "u-1" } }, error: null }),
    },
  },
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (opts: Record<string, unknown>) => opts,
  Link: ({
    children,
    onClick,
    className,
  }: {
    children: React.ReactNode;
    onClick?: () => void;
    className?: string;
  }) => (
    <a href="#mock-link" onClick={onClick} className={className}>
      {children}
    </a>
  ),
  Navigate: () => null,
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: { id: "user-123", email: "citizen@yemen.ye", user_metadata: { full_name: "أحمد" } },
    ready: true,
    isAdmin: false,
  }),
}));

vi.mock("@/hooks/useAppData", () => ({
  useAppData: () => ({
    cards: [{ id: "court_fees", title: "حاسبة الرسوم القضائية" }],
    sections: [],
  }),
}));

vi.mock("@/hooks/useConsultations", () => ({
  useConsultations: () => ({
    data: [],
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));

vi.mock("@/hooks/useConsultationModal", () => ({
  useConsultationModal: () => ({
    openModal: vi.fn(),
  }),
}));

import { AdminFeedbackAndRatings } from "@/components/admin/admin-requests-and-feedback";
import { UserOrdersAndConsultationsSection } from "@/routes/my-services";
import { KnowRightsView } from "@/components/know-rights-view";
import { SupremeCourtView } from "@/components/service-interactive-views";
import { createPost, createVideo, deleteVideo, updatePost, updateVideo } from "@/lib/media-center";
import { readCalculatorPrefill, clearCalculatorPrefill } from "@/lib/calc-prefill";

function renderWithQuery(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe("تكامل وترابط قاعدة البيانات مع الواجهات (System Integrity & Traceability)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    window.sessionStorage.clear();
  });
  it("2. AdminFeedbackAndRatings يقرأ من public.feedback و public.platform_reviews ويحدّث الحالة والنشر", async () => {
    const feedbackUpdateEq = vi.fn().mockResolvedValue({ error: null });
    const feedbackUpdate = vi.fn(() => ({ eq: feedbackUpdateEq }));
    const reviewUpdateEq = vi.fn().mockResolvedValue({ error: null });
    const reviewUpdate = vi.fn(() => ({ eq: reviewUpdateEq }));

    mockFrom.mockImplementation((table: string) => {
      if (table === "feedback") {
        return {
          select: vi.fn(() => {
            const payload = {
              data: [
                {
                  id: "fb-1",
                  tracking_number: "FB-2026-0001",
                  category: "suggestion",
                  name: "خالد الصنعاني",
                  phone: "777111222",
                  email: "khaled@yemen.ye",
                  message: "نقترح إضافة قسم لأحكام المحكمة التجارية.",
                  status: "new",
                  admin_reply: null,
                  replied_at: null,
                  created_at: "2026-05-01T10:00:00.000Z",
                },
              ],
              error: null,
            };
            return {
              order: vi.fn(() =>
                Object.assign(Promise.resolve(payload), {
                  limit: vi.fn().mockResolvedValue(payload),
                }),
              ),
            };
          }),
          update: feedbackUpdate,
          delete: vi.fn(() => ({ eq: vi.fn().mockResolvedValue({ error: null }) })),
        };
      }
      if (table === "platform_reviews") {
        return {
          select: vi.fn(() => {
            const payload = {
              data: [
                {
                  id: "rev-1",
                  author_name: "أ. منصور اليماني",
                  author_role: "مستفيد",
                  rating: 5,
                  comment: "منصة قانونية احترافية وسريعة الاستجابة.",
                  tag: "ممتازة",
                  is_published: true,
                  is_featured: false,
                  created_at: "2026-05-02T12:00:00.000Z",
                },
              ],
              error: null,
            };
            return {
              order: vi.fn(() =>
                Object.assign(Promise.resolve(payload), {
                  limit: vi.fn().mockResolvedValue(payload),
                }),
              ),
            };
          }),
          update: reviewUpdate,
          delete: vi.fn(() => ({ eq: vi.fn().mockResolvedValue({ error: null }) })),
        };
      }
      return {
        select: vi.fn(() => ({
          order: vi.fn(() =>
            Object.assign(Promise.resolve({ data: [], error: null }), {
              limit: vi.fn().mockResolvedValue({ data: [], error: null }),
            }),
          ),
        })),
      };
    });

    renderWithQuery(<AdminFeedbackAndRatings />);

    expect(await screen.findByText("FB-2026-0001")).toBeInTheDocument();
    expect(screen.getByText("خالد الصنعاني")).toBeInTheDocument();
    expect(screen.getAllByText(/أ\. منصور اليماني/).length).toBeGreaterThan(0);

    // تحديث حالة الشكوى إلى قيد المراجعة
    fireEvent.click(screen.getByRole("button", { name: "قيد المراجعة" }));
    await waitFor(() => {
      expect(feedbackUpdate).toHaveBeenCalledWith(expect.objectContaining({ status: "in_review" }));
      expect(feedbackUpdateEq).toHaveBeenCalledWith("id", "fb-1");
    });

    // إخفاء التقييم المنشور عن الجمهور
    fireEvent.click(screen.getByRole("button", { name: "إخفاء عن الجمهور" }));
    await waitFor(() => {
      expect(reviewUpdate).toHaveBeenCalledWith(expect.objectContaining({ is_published: false }));
      expect(reviewUpdateEq).toHaveBeenCalledWith("id", "rev-1");
    });
  });

  it("3. تبويب حساباتي المحفوظة يعرض calculator_results ويدعم فتح الحسبة مع تعبئة المدخلات وحذفها", async () => {
    const deleteUserEq = vi.fn().mockResolvedValue({ error: null });
    const deleteIdEq = vi.fn(() => ({ eq: deleteUserEq }));
    const deleteFn = vi.fn(() => ({ eq: deleteIdEq }));

    mockFrom.mockImplementation((table: string) => {
      if (table === "calculator_results") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              order: vi.fn().mockResolvedValue({
                data: [
                  {
                    id: "calc-row-1",
                    calculator_id: "court_fees",
                    inputs: { claim_amount: "500000" },
                    result: { total: 10000, totalLabel: "الرسوم القضائية التقديرية" },
                    created_at: "2026-05-03T08:00:00.000Z",
                    user_id: "user-123",
                  },
                ],
                error: null,
              }),
            })),
          })),
          delete: deleteFn,
        };
      }
      return {
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            order: vi.fn().mockResolvedValue({ data: [], error: null }),
          })),
          order: vi.fn().mockResolvedValue({ data: [], error: null }),
        })),
      };
    });

    renderWithQuery(<UserOrdersAndConsultationsSection />);

    // الانتقال إلى تبويب حساباتي المحفوظة
    const calcTab = await screen.findByRole("tab", { name: /حساباتي المحفوظة \(1\)/ });
    fireEvent.click(calcTab);

    expect(await screen.findByText("حاسبة الرسوم القضائية")).toBeInTheDocument();
    expect(screen.getByText(/الرسوم القضائية التقديرية/)).toBeInTheDocument();

    // الضغط على فتح الحسبة يكتب prefill في sessionStorage
    fireEvent.click(screen.getByText("فتح الحسبة"));
    const prefill = readCalculatorPrefill("court_fees");
    expect(prefill?.savedId).toBe("calc-row-1");
    expect(prefill?.inputs).toEqual({ claim_amount: "500000" });
    clearCalculatorPrefill("court_fees");

    // حذف الحسبة مع التأكيد
    fireEvent.click(screen.getByRole("button", { name: /حذف الحسبة المحفوظة/ }));
    fireEvent.click(screen.getByRole("button", { name: "تأكيد الحذف" }));

    await waitFor(() => {
      expect(deleteIdEq).toHaveBeenCalledWith("id", "calc-row-1");
      expect(deleteUserEq).toHaveBeenCalledWith("user_id", "user-123");
    });
  });

  it("4. المركز الإعلامي السحابي يرفع خطأً حقيقياً عند فشل قاعدة البيانات ولا يكتب في localStorage", async () => {
    mockFrom.mockImplementation(() => ({
      insert: vi.fn(() => ({
        select: vi.fn(() => ({
          single: vi.fn().mockResolvedValue({ data: null, error: { message: "RLS denied" } }),
        })),
      })),
      update: vi.fn(() => ({
        eq: vi.fn(() => ({
          select: vi.fn(() => ({
            single: vi.fn().mockResolvedValue({
              data: {
                id: "v-1",
                title: "فيديو محدّث",
                video_url: "https://www.youtube.com/shorts/abc123",
                thumbnail_url: "https://example.com/thumb.webp",
                views: 10,
                created_at: "2026-05-03T00:00:00.000Z",
                description: "وصف محدث",
                duration: "1:00",
              },
              error: null,
            }),
          })),
        })),
      })),
      delete: vi.fn(() => ({
        eq: vi.fn().mockResolvedValue({ error: { message: "Delete denied" } }),
      })),
    }));

    await expect(
      createVideo({
        title: "فيديو تجريبي",
        video_url: "https://www.youtube.com/shorts/abc123",
        thumbnail_url: "https://example.com/thumb.webp",
        views: 0,
      }),
    ).rejects.toThrow("RLS denied");

    await expect(
      createPost({
        title: "منشور تجريبي",
        content: "نص قانوني",
        author_name: "مستشار",
        likes: 0,
      }),
    ).rejects.toThrow("RLS denied");

    await expect(deleteVideo("v-1")).rejects.toThrow("Delete denied");
    expect(window.localStorage.getItem("media_center_videos_cache")).toBeNull();
    expect(window.localStorage.getItem("media_center_posts_cache")).toBeNull();

    // نجاح التحديث السحابي للفيديو والمنشور
    const updatedVid = await updateVideo("v-1", { title: "فيديو محدّث" });
    expect(updatedVid.title).toBe("فيديو محدّث");

    mockFrom.mockImplementationOnce(() => ({
      update: vi.fn(() => ({
        eq: vi.fn(() => ({
          select: vi.fn(() => ({
            single: vi.fn().mockResolvedValue({
              data: {
                id: "p-1",
                title: "مقال محدّث",
                content: "محتوى محدث",
                author_name: "المحامي",
                author_avatar: null,
                likes: 5,
                created_at: "2026-05-03T00:00:00.000Z",
              },
              error: null,
            }),
          })),
        })),
      })),
    }));
    const updatedPost = await updatePost("p-1", { title: "مقال محدّث" });
    expect(updatedPost.title).toBe("مقال محدّث");
  });

  it("5. اعرف حقوقك والمحكمة العليا يجلبان المحتوى السحابي من public.content عند توفره", async () => {
    mockFrom.mockImplementation((table: string) => {
      if (table === "content") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn((_col: string, val: string) => ({
              eq: vi.fn(() => ({
                order: vi.fn().mockResolvedValue({
                  data:
                    val === "legal_guide"
                      ? [
                          {
                            id: "guide-cloud-1",
                            title: "دليل سحابي: حقوق المستأجر عند النزاع",
                            description: "يضمن القانون اليمني استقرار العلاقة الإيجارية الموثقة.",
                            category: "عقارات",
                          },
                        ]
                      : [
                          {
                            id: "sc-cloud-1",
                            title: "مبدأ المحكمة العليا بشأن إثبات الحيازة",
                            description: "الحيازة الهادئة والمستمرة قرينة قانونية معتبرة.",
                            category: "مدني",
                          },
                        ],
                  error: null,
                }),
              })),
            })),
          })),
        };
      }
      return { select: vi.fn() };
    });

    render(<KnowRightsView />);
    expect(await screen.findByText("دليل سحابي: حقوق المستأجر عند النزاع")).toBeInTheDocument();

    render(<SupremeCourtView />);
    expect(await screen.findByText("مبدأ المحكمة العليا بشأن إثبات الحيازة")).toBeInTheDocument();
  });
});

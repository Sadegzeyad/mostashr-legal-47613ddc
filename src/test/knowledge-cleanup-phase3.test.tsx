// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  assessTextQuality,
  cleanLegalDocumentText,
  extractLawMetadataHints,
  findDuplicateSourceGroups,
  getMissingLawsPriorityList,
  suggestCategoryFromList,
} from "@/lib/knowledge-cleanup";
import type { KnowledgeSourceRecord } from "@/lib/rag-engine";
import { AdminRagCleanupPanel } from "@/components/admin/admin-rag-cleanup";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    })),
  },
}));

vi.mock("@tanstack/react-start", () => ({
  useServerFn: () => vi.fn().mockResolvedValue({ done: true }),
  createMiddleware: () => ({
    server: () => ({}),
  }),
  createServerFn: () => ({
    middleware: () => ({
      inputValidator: () => ({
        handler: () => vi.fn(),
      }),
      handler: () => vi.fn(),
    }),
  }),
}));

describe("المرحلة ٣: تنظيف المكتبة وكشف التكرار وجودة النصوص المستخرجة", () => {
  it("ينظف أشكال العرض العربية والرؤوس المتكررة وأرقام الصفحات مع الحفاظ على المواد", () => {
    const repeatedHeader = "الجريدة الرسمية للجمهورية اليمنية";
    const noisy = [
      repeatedHeader,
      "صفحة 1 من 20",
      "\uFEFB يجوز التحايل على ا\uFEDFقانون",
      "- 2 -",
      repeatedHeader,
      "المادة (1): تسري أحكام هذا القانون على كافة المواطنين.",
      repeatedHeader,
      "صفحة 3 من 20",
      ...Array.from({ length: 24 }, (_, i) => `سطر نظامي رقم ${i + 1} من النص القانوني.`),
    ].join("\n");

    const cleaned = cleanLegalDocumentText(noisy);
    expect(cleaned).toContain("لا يجوز التحايل");
    expect(cleaned).toContain("المادة (1):");
    expect(cleaned).not.toContain("صفحة 1 من 20");
    expect(cleaned).not.toContain("- 2 -");
    expect(cleaned).not.toContain(repeatedHeader);
  });

  it("يرفض مخرجات OCR المشوّهة أو الملفات المصوّرة الخالية من النص", () => {
    const garbled = "\uFFFD\uFFFD ### $$$ @@@ *** %%% 1234567890 ??? !!! ~~~~ |||| \\\\\\ ";
    const bad = assessTextQuality(garbled, 1);
    expect(bad.acceptable).toBe(false);
    expect(bad.reason).toBeTruthy();

    const emptyScan = assessTextQuality("كلمة", 5);
    expect(emptyScan.acceptable).toBe(false);

    const good = assessTextQuality(
      "المادة (1): يُسمى هذا القانون قانون الإثبات الشرعي.\nالمادة (2): البينة على من ادعى واليمين على من أنكر.",
      1,
    );
    expect(good.acceptable).toBe(true);
    expect(good.articleCount).toBe(2);
  });

  it("يقترح تصنيفاً دقيقاً من قائمة KNOWLEDGE_CATEGORIES ويستخرج بيانات القانون الوصفية", () => {
    const suggestion = suggestCategoryFromList(
      "قانون المرافعات والتنفيذ المدني",
      "تنظم المواد مواعيد الاستئناف والطعن بالنقض والاختصاص المكاني والحجز التنفيذي.",
    );
    expect(suggestion.category).toBe("مرافعات وتنفيذ");

    const hints = extractLawMetadataHints(
      "القانون رقم (40) لسنة 2002م بشأن المرافعات",
      "صدر هذا القانون في صنعاء تعديل لسنة 2021م",
    );
    expect(hints.lawNumber).toContain("40");
    expect(hints.lawYear).toContain("2002");
    expect(hints.lastAmended).toContain("2021");
    expect(hints.jurisdictionScope).toBe("صنعاء");
  });

  it("يكتشف التكرارات المتطابقة في الحجم أو النص مثل المرافعات 2021 و RAG ويرشّح الأحدث للإبقاء", () => {
    const body =
      "المادة (1): تسري أحكام قانون المرافعات والتنفيذ المدني اليمني على الدعاوى المدنية والتجارية في المحاكم اليمنية. ".repeat(
        10,
      );

    const sources: KnowledgeSourceRecord[] = [
      {
        id: "dup-old",
        title: "قانون_المرافعات_والتنفيذ_المدني_RAG",
        category: null,
        content: body,
        file_url: null,
        source_type: "statute",
        chunks_count: 10,
        indexed: true,
        created_at: "2024-01-01T00:00:00Z",
      },
      {
        id: "dup-new",
        title: "المرافعات وفق تعديلات 2021",
        category: "مرافعات وتنفيذ",
        content: body,
        file_url: null,
        source_type: "statute",
        chunks_count: 10,
        indexed: true,
        created_at: "2025-05-01T00:00:00Z",
        law_number: "رقم 40 لسنة 2002",
      },
    ];

    const groups = findDuplicateSourceGroups(sources);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.recommendedPrimaryId).toBe("dup-new");
    expect(groups[0]?.duplicateIds).toEqual(["dup-old"]);
  });

  it("يرتّب قائمة «قوانين تحتاج نصاً» حسب تكرار الاستفسارات أولاً ثم القوانين الأساسية", () => {
    const sources: KnowledgeSourceRecord[] = [
      {
        id: "stub-rare",
        title: "قانون الجمارك الإجرائي",
        category: null,
        content: "عنوان فقط",
        file_url: null,
        source_type: "statute",
        chunks_count: 0,
        indexed: true,
        created_at: null,
      },
      {
        id: "stub-civil",
        title: "القانون المدني اليمني",
        category: "قانون مدني",
        content: "عنوان فقط",
        file_url: null,
        source_type: "statute",
        chunks_count: 0,
        indexed: true,
        created_at: null,
      },
      {
        id: "stub-asked",
        title: "قانون الإيجارات",
        category: "قانون مدني",
        content: "عنوان فقط",
        file_url: null,
        source_type: "statute",
        chunks_count: 0,
        indexed: true,
        created_at: null,
      },
    ];

    const prioritized = getMissingLawsPriorityList(sources, {
      "قانون الإيجارات": 9,
    });
    expect(prioritized[0]?.source.id).toBe("stub-asked");
    expect(prioritized[1]?.source.id).toBe("stub-civil");
  });

  it("يعرض لوحة تنظيف المكتبة وإعادة الفهرسة مع أزرار التأكيد اليدوي والاعتماد", () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const sampleBody = "المادة (1): نص قانوني طويل متطابق للاختبار. ".repeat(15);
    const mockSources: KnowledgeSourceRecord[] = [
      {
        id: "s1",
        title: "قانون الإثبات (نسخة 1)",
        category: null,
        content: sampleBody,
        file_url: null,
        source_type: "statute",
        chunks_count: 2,
        indexed: true,
        created_at: "2024-01-01",
      },
      {
        id: "s2",
        title: "قانون الإثبات (نسخة 2)",
        category: "قانون إثبات",
        content: sampleBody,
        file_url: null,
        source_type: "statute",
        chunks_count: 2,
        indexed: true,
        created_at: "2025-01-01",
      },
      {
        id: "s3",
        title: "القانون المدني اليمني",
        category: null,
        content: "عنوان فقط",
        file_url: null,
        source_type: "statute",
        chunks_count: 0,
        indexed: true,
        created_at: "2024-01-01",
      },
    ];

    render(
      <QueryClientProvider client={qc}>
        <AdminRagCleanupPanel sources={mockSources} onEditSource={vi.fn()} />
      </QueryClientProvider>,
    );

    expect(screen.getByRole("button", { name: /إعادة فهرسة المكتبة/ })).toBeInTheDocument();
    expect(screen.getByText(/تنظيف التكرارات/)).toBeInTheDocument();
    expect(screen.getByText(/قوانين تحتاج نصاً/)).toBeInTheDocument();
    expect(screen.getByText(/تصنيف آلي مقترح للمصادر غير المصنفة/)).toBeInTheDocument();
  });
});

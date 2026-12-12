import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  chunkLegalText,
  normalizeArabicText,
  retrieveRelevantKnowledge,
  type KnowledgeSourceRecord,
} from "@/lib/rag-engine";
import {
  AI_PROMPT_PRESETS,
  DEFAULT_AI_PROMPTS_CONFIG,
  MAX_PROMPT_HISTORY_ENTRIES,
  PROMPT_FIELD_DESCRIPTORS,
  appendPromptHistory,
  normalizePromptsConfig,
  type PromptHistoryEntry,
} from "@/lib/ai-config";
import { retrieveVerifiedYemeniStatutes, verifyLegalCitations } from "@/lib/yemeni-legal-rag";
import {
  buildDatabaseBackupPayload,
  parseAndValidateBackup,
  BACKUP_TABLE_DEFINITIONS,
} from "@/lib/database-backup";
import { reindexLibraryBatchFn, reindexSingleSourceFn } from "@/lib/admin-ai-tools.functions";
import { AdminAiRagManager } from "@/components/admin/admin-ai-rag";
import { AdminDatabaseBackup } from "@/components/admin/admin-database-backup";

const { mockReindexSingle, mockReindexBatch } = vi.hoisted(() => ({
  mockReindexSingle: vi.fn().mockResolvedValue({
    ok: true,
    sourceId: "src-new-1",
    totalChunks: 2,
    embeddedChunks: 2,
    reusedChunks: 0,
  }),
  mockReindexBatch: vi.fn().mockResolvedValue({
    processedSources: 0,
    totalSources: 0,
    embeddedChunks: 0,
    reusedChunks: 0,
    nextOffset: 0,
    done: true,
    errors: [],
  }),
}));

vi.mock("@tanstack/react-start", async () => {
  const actual =
    await vi.importActual<typeof import("@tanstack/react-start")>("@tanstack/react-start");
  return {
    ...actual,
    useServerFn: (fn: unknown) => {
      if (fn === reindexSingleSourceFn) return mockReindexSingle;
      if (fn === reindexLibraryBatchFn) return mockReindexBatch;
      return vi.fn().mockResolvedValue({});
    },
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: vi.fn((table: string) => {
      const sampleSources =
        table === "knowledge_sources"
          ? [
              {
                id: "src-existing-1",
                title: "قانون الإثبات الشرعي",
                category: "قانون إثبات",
                content: "المادة (1): البينة على من ادعى واليمين على من أنكر.",
                file_url: null,
                source_type: "statute",
                chunks_count: 1,
                indexed: true,
                created_at: "2026-12-01T00:00:00.000Z",
              },
            ]
          : [];
      return {
        select: vi.fn(() => ({
          in: vi.fn().mockResolvedValue({ data: [], error: null }),
          order: vi.fn(() =>
            Object.assign(Promise.resolve({ data: sampleSources, error: null }), {
              limit: vi.fn().mockResolvedValue({ data: sampleSources, error: null }),
            }),
          ),
          eq: vi.fn().mockResolvedValue({ data: [], error: null }),
        })),
        upsert: vi.fn().mockResolvedValue({ error: null }),
        insert: vi.fn(() => ({
          select: vi.fn(() => ({
            maybeSingle: vi.fn().mockResolvedValue({ data: { id: "src-new-1" }, error: null }),
          })),
        })),
        update: vi.fn(() => ({
          eq: vi.fn(() => ({
            select: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({ data: { id: "src-edit-1" }, error: null }),
            })),
          })),
        })),
        delete: vi.fn(() => ({ eq: vi.fn().mockResolvedValue({ error: null }) })),
      };
    }),
  },
}));

describe("محرك الذكاء الاصطناعي وRAG واستيراد/تصدير قاعدة البيانات", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          providers: [
            {
              id: "gemini",
              label: "Google Gemini AI",
              envVarName: "GEMINI_API_KEY",
              configured: true,
              defaultModel: "gemini-4-hydrogen",
              capabilities: "تحليل البصائر",
            },
          ],
          activeProvidersCount: 1,
        }),
      }),
    );
  });

  it("1. محرك RAG يطبع النصوص العربية ويقسم الوثائق إلى مقاطع ويسترجع المراجع ذات الصلة", () => {
    expect(normalizeArabicText("أحكام الإثبات الشرعية المُعمدة")).toBe(
      "احكام الاثبات الشرعيه المعمدة".replace("ة", "ه").replace("المعمدة", "المعمده"),
    );

    const longLaw = [
      "المادة (2): البينة على من ادعى واليمين على من أنكر.",
      "المادة (98): الورقة الرسمية حجة على الكافة بما دون فيها ما لم يثبت تزويرها، ويشترط التعميد والختم الرسمي والتاريخ.",
      "المادة (105): المحرر العرفي يعتبر صادراً ممن وقعه ما لم ينكر خطه أو إمضاءه أو بصمته.",
    ].join("\n\n");

    const chunks = chunkLegalText(longLaw, 130, 20);
    expect(chunks.length).toBeGreaterThanOrEqual(2);

    const sources: KnowledgeSourceRecord[] = [
      {
        id: "src-1",
        title: "قانون الإثبات اليمني رقم 21 لسنة 1992",
        category: "قانون إثبات",
        content: longLaw,
        file_url: null,
        source_type: "statute",
        chunks_count: chunks.length,
        indexed: true,
        created_at: new Date().toISOString(),
      },
      {
        id: "src-2",
        title: "قانون العمل",
        category: "عمل وتأمينات",
        content: "تستحق مكافأة نهاية الخدمة عند انتهاء العقد.",
        file_url: null,
        source_type: "statute",
        chunks_count: 1,
        indexed: false,
        created_at: new Date().toISOString(),
      },
    ];

    const retrieval = retrieveRelevantKnowledge("ما هي حجية الورقة الرسمية والتعميد؟", sources, 3);
    expect(retrieval.matches.length).toBeGreaterThan(0);
    expect(retrieval.matches[0]?.title).toContain("قانون الإثبات");
    expect(retrieval.contextBlock).toContain("RAG");
    // المصدر غير المفهرس (indexed=false) يجب ألا يظهر
    expect(retrieval.matches.some((m) => m.sourceId === "src-2")).toBe(false);
  });

  it("2. أداة النسخ الاحتياطي تبني حزمة JSON قياسية وتتحقق من صحة ملفات الاستيراد", () => {
    const bundle = buildDatabaseBackupPayload(
      {
        sections: [{ id: "sec1", title: "قسم" }],
        app_settings: [{ key: "ai_runtime_config", value: { temperature: 0.2 } }],
      },
      "admin@almustashar.ye",
    );

    expect(bundle.schemaVersion).toBe("1.0");
    expect(bundle.tableCounts["sections"]).toBe(1);
    expect(bundle.tableCounts["app_settings"]).toBe(1);

    const parsedValid = parseAndValidateBackup(JSON.stringify(bundle));
    expect(parsedValid.valid).toBe(true);
    expect(parsedValid.detectedTables.length).toBe(2);
    expect(parsedValid.detectedTables[1]?.conflictKey).toBe("key");

    const parsedInvalid = parseAndValidateBackup("{bad-json");
    expect(parsedInvalid.valid).toBe(false);
    expect(parsedInvalid.error).toBeTruthy();

    const parsedMissingTables = parseAndValidateBackup(JSON.stringify({ hello: "world" }));
    expect(parsedMissingTables.valid).toBe(false);
    expect(BACKUP_TABLE_DEFINITIONS.length).toBe(30);
  });

  it("3. مكون AdminAiRagManager يعرض حالة المفاتيح دون حقول إدخال سرية ويتنقل بين البرومبتات ومحرك RAG", async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <AdminAiRagManager />
      </QueryClientProvider>,
    );

    expect(
      screen.getByText("حالة مفاتيح الذكاء الاصطناعي في بيئة الخادم (.env)"),
    ).toBeInTheDocument();
    expect(screen.getByText("توجيه النماذج ومعاملات التشغيل (AI Routing)")).toBeInTheDocument();

    // التحقق من عدم وجود أي حقول إدخال مفاتيح API سرية في الواجهة
    expect(screen.queryByPlaceholderText(/sk-/)).not.toBeInTheDocument();

    // الانتقال إلى تبويب البرومبتات
    fireEvent.click(screen.getByRole("tab", { name: /إدارة البرومبتات/i }));
    expect(
      screen.getByText("محرر التعليمات النظامية والبرومبتات (System Prompts)"),
    ).toBeInTheDocument();
    expect(screen.getByText(/برومبت المستشار القانوني الذكي/)).toBeInTheDocument();
    expect(screen.getByText(/برومبت فضيلة القاضي الافتراضي/)).toBeInTheDocument();
    expect(screen.getByText(/برومبت رئيس الدائرة الاستئنافية/)).toBeInTheDocument();
    expect(screen.getByText(/برومبت محامي المستأنف ضده/)).toBeInTheDocument();
    expect(screen.getByText(/برومبت وكيل التحليل الخلفي للقضية/)).toBeInTheDocument();
    expect(screen.getByText(/برومبت فاحص المستندات والصور/)).toBeInTheDocument();
    expect(screen.getByText("مختبر اختبار البرومبت الحي (Prompt Sandbox)")).toBeInTheDocument();

    // الانتقال إلى تبويب قاعدة المعرفة RAG
    fireEvent.click(screen.getByRole("tab", { name: /قاعدة المعرفة ومحرك RAG/i }));
    expect(screen.getByText("إضافة مرجع لمحرك RAG")).toBeInTheDocument();
    expect(
      screen.getByText("مختبر فحص الاسترجاع الدلالي (RAG Retrieval Tester)"),
    ).toBeInTheDocument();
    expect(screen.getByText(/التصنيف القانوني \(لتعزيز دقة RAG\)/)).toBeInTheDocument();
  });

  it("4. مكون AdminDatabaseBackup يعرض واجهة التصدير والاستيراد وزر النسخة الكاملة وتهيئة القاعدة عدا الأدمن", async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <AdminDatabaseBackup adminEmail="admin@almustashar.ye" />
      </QueryClientProvider>,
    );

    expect(screen.getByText("تصدير قاعدة البيانات (Export)")).toBeInTheDocument();
    expect(screen.getByText("استيراد واستعادة البيانات (Import)")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /نسخة احتياطية كاملة الآن/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /تصدير وتنزيل JSON/i })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /تهيئة قاعدة البيانات \(عدا الأدمن\)/i }),
    ).toBeInTheDocument();
  });

  it("5. توسيع المرادفات اليمنية والتقسيم الهيكلي للمواد وتعزيز التصنيف والتحقق المزدوج من المواد", () => {
    const structuredLaw = [
      "المادة (10): نص تمهيدي حول التبليغ في الدعوى.",
      "المادة (15): يجب على المحكمة الحكم بعدم جواز نظر الدعوى لوجود شرط التحكيم.",
      "المادة (21): المحرر العرفي الموقع غير المعمد يحتاج إقراراً أو بينة تكميلية.",
    ].join("\n");

    const chunks = chunkLegalText(structuredLaw, 95, 15);
    expect(chunks.some((c) => c.startsWith("المادة (15):"))).toBe(true);

    const sources: KnowledgeSourceRecord[] = [
      {
        id: "cat-1",
        title: "أحكام البصائر والمحررات",
        category: "قانون إثبات",
        content:
          "المادة (105): المحرر العرفي والوثيقة غير المعمدة أمام قلم التوثيق يصح الطعن فيها بالإنكار ما لم يثبت التوقيع.",
        file_url: null,
        source_type: "statute",
        chunks_count: 1,
        indexed: true,
        created_at: new Date().toISOString(),
      },
      {
        id: "cat-2",
        title: "أحكام الشيكات",
        category: "تجاري وشركات",
        content: "المحررات التجارية والشيكات تخضع لأحكام القانون التجاري.",
        file_url: null,
        source_type: "statute",
        chunks_count: 1,
        indexed: true,
        created_at: new Date().toISOString(),
      },
    ];

    // استعلام بكلمة "بصيرة" يجب أن يطابق "محرر" و"وثيقة" عبر المرادفات اليمنية ويعزز تصنيف "قانون إثبات"
    const synRes = retrieveRelevantKnowledge("ما حجية البصيرة غير المعمدة؟", sources, 2, {
      preferredCategory: "قانون إثبات",
    });
    expect(synRes.matches[0]?.sourceId).toBe("cat-1");
    expect(synRes.matches[0]?.category).toBe("قانون إثبات");
    expect(synRes.contextBlock).toContain("(قانون إثبات)");

    // التحقق من تمرير dbMatches مباشرة دون بترها عند 220 حرفاً
    const longContent = "نص تشريعي طويل ".repeat(30) + "المادة (400): التزام تعاقدي نافذ.";
    const bundle = retrieveVerifiedYemeniStatutes({
      query: "التزام تعاقدي",
      dbMatches: [
        {
          sourceId: "long-1",
          title: "القانون المدني اليمني",
          category: "قانون مدني",
          excerpt: longContent,
          score: 15,
          chunkIndex: 0,
        },
      ],
    });
    const dbCit = bundle.citations.find((c) => c.sourceKind === "knowledge_sources_rag");
    expect(dbCit?.excerpt?.length ?? 0).toBeGreaterThan(220);

    // التحقق المزدوج: المادة (15) موجودة في التحكيم، لكن نسبتها لقانون العقوبات يجب أن تُرفض
    const mismatchCheck = verifyLegalCitations(
      "استناداً إلى المادة (15) من قانون العقوبات والمادة (15) تحكيم.",
      bundle.citations,
    );
    expect(mismatchCheck.unverifiedClaims.some((u) => u.includes("العقوبات"))).toBe(true);
    expect(mismatchCheck.verifiedCitations.some((c) => c.lawName.includes("التحكيم"))).toBe(true);
  });

  it("6. تكوين البرومبتات التسعة والقوالب الجاهزة وسجل النسخ (حد أقصى 5 نسخ)", () => {
    expect(PROMPT_FIELD_DESCRIPTORS).toHaveLength(9);
    expect(AI_PROMPT_PRESETS.length).toBeGreaterThanOrEqual(3);

    const normalized = normalizePromptsConfig({
      advisorSystemPrompt: "تعليمات مخصصة",
      courtJudgeAppealPrompt: "توجيه استئنافي مخصص",
    });
    expect(normalized.advisorSystemPrompt).toBe("تعليمات مخصصة");
    expect(normalized.courtJudgeAppealPrompt).toBe("توجيه استئنافي مخصص");
    expect(normalized.courtOpponentPrompt).toBe(DEFAULT_AI_PROMPTS_CONFIG.courtOpponentPrompt);

    let history: PromptHistoryEntry[] = [];
    for (let i = 1; i <= 7; i += 1) {
      history = appendPromptHistory(history, normalized, `نسخة ${i}`);
    }
    expect(history).toHaveLength(MAX_PROMPT_HISTORY_ENTRIES);
    expect(history[0]?.label).toBe("نسخة 7");
  });

  it("7. تبويب RAG يعرض زر «إعادة فهرسة المكتبة» وزر نسخ SQL الفهرس الدلالي ويعيد الفهرسة تلقائياً عند إضافة مرجع", async () => {
    mockReindexSingle.mockClear();
    mockReindexBatch.mockClear();

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <AdminAiRagManager />
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByRole("tab", { name: /قاعدة المعرفة ومحرك RAG/i }));

    const reindexBtn = await screen.findByRole("button", { name: /إعادة فهرسة المكتبة/i });
    await waitFor(() => {
      expect(reindexBtn).not.toBeDisabled();
    });
    expect(screen.getByRole("button", { name: /نسخ SQL الفهرس الدلالي/i })).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/قانون الإثبات اليمني/), {
      target: { value: "قانون الإثبات التجريبي" },
    });
    fireEvent.change(screen.getByPlaceholderText(/الصق مواد القانون/), {
      target: {
        value: "المادة (1): البينة على من ادعى.\nالمادة (2): اليمين على من أنكر.",
      },
    });

    fireEvent.click(screen.getByRole("button", { name: /حفظ وفهرسة في محرك RAG/i }));

    await waitFor(() => {
      expect(mockReindexSingle).toHaveBeenCalledWith({ data: { sourceId: "src-new-1" } });
    });

    fireEvent.click(reindexBtn);
    await waitFor(() => {
      expect(mockReindexBatch).toHaveBeenCalled();
    });
  });
});

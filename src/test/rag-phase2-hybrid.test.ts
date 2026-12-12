import { describe, expect, it } from "vitest";
import {
  DEFAULT_RAG_TOP_K,
  buildMultiTurnRagQuery,
  chunkLegalTextWithMetadata,
  classifyKnowledgeSourceStatus,
  computeContentHash,
  reciprocalRankFusion,
  retrieveRelevantKnowledge,
  type KnowledgeSourceRecord,
} from "@/lib/rag-engine";
import { retrieveUnifiedProjectKnowledge } from "@/lib/project-knowledge-rag";
import {
  partitionChunksByContentHash,
  rewriteColloquialQueryDeterministic,
} from "@/lib/rag-hybrid.server";
import { RAG_HYBRID_AND_BENCHMARK_SQL } from "@/lib/rag-sql-blueprint";

describe("المرحلة ٢: تقسيم القوانين على حدود المواد والبحث الهجين RRF", () => {
  it("يقسّم النصوص التشريعية على حدود المواد بالأرقام العربية والهندية ومكرر و م/ ويحفظ الباب والفصل معاً", () => {
    const statute = `
الباب الأول: أحكام عامة
الفصل الثاني: حجية المحررات
«المادة (١)»: تسري أحكام هذا القانون على كافة المعاملات المدنية في الجمهورية اليمنية.
مادة 2 مكرر: يُعد المحرر العرفي حجة على من وقّعه ما لم ينكره صراحة.
م/12: لا يجوز سماع الدعوى بعد مضي المدة المحددة قانوناً متى تمسك الخصم بالتقادم.
`;

    const chunks = chunkLegalTextWithMetadata(statute, { lawName: "القانون المدني التجريبي" });
    const articleNums = chunks.map((c) => c.articleNumber).filter(Boolean);

    expect(articleNums).toEqual(["1", "2 مكرر", "12"]);
    expect(chunks[0]?.partTitle).toContain("الباب الأول");
    expect(chunks[0]?.chapterTitle).toContain("الفصل الثاني");
    expect(chunks[0]?.sectionHeading).toContain("الباب الأول");
    expect(chunks[0]?.sectionHeading).toContain("الفصل الثاني");
    expect(chunks[0]?.isStatute).toBe(true);
    expect(chunks[1]?.content).toContain("مادة 2 مكرر");
    expect(chunks[2]?.content).toContain("م/12");
  });

  it("يقسّم المادة الطويلة (>1500 حرف) على حدود الفقرات مع تكرار اسم القانون ورقم المادة", () => {
    const p1 =
      "الفقرة الأولى: " + "تُثبت الملكية العقارية بالبصيرة الشرعية المستوفية للأركان. ".repeat(22);
    const p2 =
      "الفقرة الثانية: " + "يتوجب التعميد في قلم التوثيق المختص وحضور الشهود العدول. ".repeat(22);
    const longArticle = `المادة (45):\n${p1}\n${p2}`;

    const chunks = chunkLegalTextWithMetadata(longArticle, {
      lawName: "قانون السجل العقاري",
      statuteMaxChars: 1500,
    });

    expect(chunks.length).toBeGreaterThanOrEqual(2);
    expect(chunks.every((c) => c.articleNumber === "45")).toBe(true);
    expect(chunks[0]?.content.startsWith("قانون السجل العقاري – المادة (45)")).toBe(true);
    expect(chunks[1]?.content.startsWith("قانون السجل العقاري – المادة (45)")).toBe(true);
  });

  it("يحتفظ بالتقسيم المتداخل القياسي للنصوص غير القانونية حتى عند ذكر رقم مادة في سياق النثر", () => {
    const essay = Array.from({ length: 18 }, (_, i) =>
      i === 4
        ? `فقرة بحثية رقم 5: واستند الحكم إلى المادة (138) من القانون المدني اليمني في تأكيد لزوم العقد.`
        : `فقرة بحثية رقم ${i + 1}: يناقش هذا المبحث الفقهي أثر التضمين والحيازة في المعاملات التجارية اليمنية المعاصرة.`,
    ).join("\n\n");

    const chunks = chunkLegalTextWithMetadata(essay, { maxChars: 650, overlap: 90 });
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((c) => c.isStatute === false && c.articleNumber === null)).toBe(true);
  });

  it("يدمج نتائج البحث الحرفي والبحث الدلالي عبر خوارزمية Reciprocal Rank Fusion", () => {
    const lexical = [
      { sourceId: "s1", chunkIndex: 0, score: 12, label: "lex1" },
      { sourceId: "s2", chunkIndex: 1, score: 8, label: "shared" },
    ];
    const vector = [
      { sourceId: "s2", chunkIndex: 1, score: 0.91, label: "shared" },
      { sourceId: "s3", chunkIndex: 0, score: 0.88, label: "vec1" },
    ];

    const fused = reciprocalRankFusion([
      { items: lexical, weight: 1.0 },
      { items: vector, weight: 1.15 },
    ]);

    expect(fused[0]?.sourceId).toBe("s2");
    expect(fused[0]?.chunkIndex).toBe(1);
    expect(fused.length).toBe(3);
  });

  it("يبني استعلاماً متعدد الدورات يراعي آخر دورتين لأسئلة المتابعة", () => {
    const query = buildMultiTurnRagQuery([
      { role: "user", content: "استأجرت شقة في صنعاء بعقد مكتوب لسنتين." },
      {
        role: "assistant",
        content: "العقد شريعة المتعاقدين ولا يملك المؤجر الإخلاء قبل انتهاء المدة.",
      },
      { role: "user", content: "هل يختلف الحكم لو لم أدفع الإيجار؟" },
    ]);

    expect(query).toContain("هل يختلف الحكم لو لم أدفع الإيجار؟");
    expect(query).toContain("استأجرت شقة في صنعاء");
  });

  it("يستبعد مصادر «عنوان فقط» (<200 حرف) من الاسترجاع وينبّه المستشار عند السؤال عنها", () => {
    const stubSource: KnowledgeSourceRecord = {
      id: "stub-1",
      title: "قانون السجل العقاري رقم 39 لسنة 1991",
      category: "قانون مدني",
      content: "قانون السجل العقاري اليمني",
      file_url: null,
      source_type: "statute",
      chunks_count: 0,
      indexed: true,
      created_at: null,
    };

    expect(classifyKnowledgeSourceStatus(stubSource)).toBe("title_only");

    const lexicalOnly = retrieveRelevantKnowledge(
      "ما أحكام قانون السجل العقاري؟",
      [stubSource],
      DEFAULT_RAG_TOP_K,
      { strictExcludeTitleOnly: true },
    );
    expect(lexicalOnly.matches).toHaveLength(0);

    const unified = retrieveUnifiedProjectKnowledge({
      query: "ما نص المادة 5 من قانون السجل العقاري؟",
      knowledgeSources: [stubSource],
      strictExcludeTitleOnly: true,
      includeStaticOfficial: true,
    });

    expect(unified.missingTitleOnlyLaws).toContain("قانون السجل العقاري رقم 39 لسنة 1991");
    expect(unified.contextBlock).toContain("تنبيه مصادر غير متوفرة النص");
    expect(unified.sources.some((s) => s.id === "rag:stub-1")).toBe(false);
  });

  it("يعيد صياغة الأسئلة العامية اليمنية إلى مصطلحات فقهية وقانونية للبحث", () => {
    const rewritten = rewriteColloquialQueryDeterministic(
      "صاحب البيت يشتي يطردني من الشقة وأنا قد دفعت له سلفة",
    );
    expect(rewritten).toContain("عقد الإيجار");
    expect(rewritten).toContain("عقد القرض");
  });

  it("ينتج بصمة محتوى ثابتة ويعيد استخدام تضمين المقاطع غير المتغيرة عبر content_hash", () => {
    const h1 = computeContentHash("نص القانون\r\nالمادة 1");
    const h2 = computeContentHash("نص القانون\nالمادة 1");
    expect(h1).toBe(h2);

    const chunks = chunkLegalTextWithMetadata(
      "المادة (1): العقد شريعة المتعاقدين.\nالمادة (2): البينة على من ادعى واليمين على من أنكر.",
      { lawName: "القانون المدني" },
    );
    expect(chunks).toHaveLength(2);

    const partitioned = partitionChunksByContentHash(chunks, [
      {
        content_hash: chunks[0]!.contentHash,
        embedding: "[0.1,0.2,0.3]",
      },
    ]);

    expect(partitioned.reusedChunks).toBe(1);
    expect(partitioned.cachedEmbeddingByHash.get(chunks[0]!.contentHash)).toBe("[0.1,0.2,0.3]");
    expect(partitioned.chunksNeedingEmbedding.map((c) => c.articleNumber)).toEqual(["2"]);
  });

  it("يحتوي مخطط SQL على pgvector وجميع أعمدة knowledge_chunks وفهرس HNSW وحظر قراءة المتصفح بالكامل", () => {
    expect(RAG_HYBRID_AND_BENCHMARK_SQL).toContain("create extension if not exists vector");
    expect(RAG_HYBRID_AND_BENCHMARK_SQL).toContain(
      "create table if not exists public.knowledge_chunks",
    );
    expect(RAG_HYBRID_AND_BENCHMARK_SQL).toContain("law_name text");
    expect(RAG_HYBRID_AND_BENCHMARK_SQL).toContain("article_number text");
    expect(RAG_HYBRID_AND_BENCHMARK_SQL).toContain("content_hash text");
    expect(RAG_HYBRID_AND_BENCHMARK_SQL).toContain("using hnsw (embedding vector_cosine_ops)");
    expect(RAG_HYBRID_AND_BENCHMARK_SQL).toContain("to anon, authenticated");
    expect(RAG_HYBRID_AND_BENCHMARK_SQL).toContain("using (false)");
    expect(RAG_HYBRID_AND_BENCHMARK_SQL).toContain(
      "revoke all on function public.match_knowledge_chunks_vector",
    );
  });
});

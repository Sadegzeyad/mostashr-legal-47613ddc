import { describe, expect, it } from "vitest";
import {
  buildPostStreamVerificationNotice,
  retrieveUnifiedProjectKnowledge,
} from "@/lib/project-knowledge-rag";
import {
  chunkLegalTextWithMetadata,
  extractExplicitArticleAndLawHints,
  normalizeLegalQueryInput,
  retrieveRelevantKnowledge,
  scoreLegalChunk,
  type KnowledgeSourceRecord,
} from "@/lib/rag-engine";
import { verifyLegalCitations } from "@/lib/yemeni-legal-rag";

describe("ترقية محرك RAG وفاحص الاستشهادات (حزمة اختبارات الانحدار والقبول)", () => {
  it("1-7: يستخرج رقم المادة واسم القانون بدقة في الصيغ العامية والمشرقية والفارسية والمختصرة", () => {
    const cases: Array<{
      query: string;
      expectedArticle: string;
      expectedLaw: string;
    }> = [
      { query: "الماه ٨٦ من المرفعات", expectedArticle: "86", expectedLaw: "المرافعات" },
      { query: "ماده ٨٦ مرافعات", expectedArticle: "86", expectedLaw: "المرافعات" },
      { query: "م. ٨٦ مرافعات", expectedArticle: "86", expectedLaw: "المرافعات" },
      {
        query: "المادة 86 من قانون المرافعات",
        expectedArticle: "86",
        expectedLaw: "المرافعات",
      },
      { query: "المرفعات ٨٦", expectedArticle: "86", expectedLaw: "المرافعات" },
      { query: "المادة ٨٦ من الجزايه", expectedArticle: "86", expectedLaw: "الجزائية" },
      { query: "قانون الاثبات ماده 15", expectedArticle: "15", expectedLaw: "الإثبات" },
      // حالات إضافية واقعية شائعة الأخطاء (استيفاء 15 حالة)
      { query: "86 من المرافعات", expectedArticle: "86", expectedLaw: "المرافعات" },
      { query: "م/٨٦ من قانون المرفعات", expectedArticle: "86", expectedLaw: "المرافعات" },
      { query: "الماده ۸۶ من الاحوال", expectedArticle: "86", expectedLaw: "الأحوال" },
      { query: "ماده 12 مكرر من المرافعات", expectedArticle: "12 مكرر", expectedLaw: "المرافعات" },
      {
        query: "قانون المرافعات والتنفيذ المدني مادة ٨٦",
        expectedArticle: "86",
        expectedLaw: "المرافعات",
      },
      { query: "م. ١٥ من الاثبات", expectedArticle: "15", expectedLaw: "الإثبات" },
      { query: "الماده 210 من العقوبات", expectedArticle: "210", expectedLaw: "العقوبات" },
      { query: "التحكيم 15", expectedArticle: "15", expectedLaw: "التحكيم" },
    ];

    expect(cases).toHaveLength(15);

    for (const c of cases) {
      const extracted = extractExplicitArticleAndLawHints(c.query);
      expect(extracted.articleNumbers, `فشل استخراج المادة للاستعلام: ${c.query}`).toContain(
        c.expectedArticle,
      );
      expect(extracted.lawHints, `فشل استخراج القانون للاستعلام: ${c.query}`).toContain(
        c.expectedLaw,
      );
    }
  });

  it("يتجنب التباس الأرقام المالية والزمنية (مثل 4 سنوات أو 50 مليون) كأرقام مواد", () => {
    const q1 = extractExplicitArticleAndLawHints(
      "أقرضت صديقي مليون ريال قبل 4 سنوات دون سند مكتوب",
    );
    expect(q1.articleNumbers).toEqual([]);

    const q2 = extractExplicitArticleAndLawHints("كم الرسوم القضائية لدعوى قيمتها 50 مليون ريال؟");
    expect(q2.articleNumbers).toEqual([]);

    expect(normalizeLegalQueryInput("الماه ۸۶ مرفعات")).toBe("المادة 86 المرافعات");
  });

  it("8: عزل سياق النفي — عدم إطلاق أي تحذير عندما تنفي الجملة توفر نص المادة دون فعل إثبات", () => {
    const negatedSamples = [
      "المادة 86 غير متوفرة في المراجع المتاحة لدي حالياً.",
      "لم أجد نص المادة (86) من قانون المرافعات في المصادر المسترجعة.",
      "المادة (999) غير متاحة ولا أستطيع سرد نصها دون مصدر رسمي.",
      "لا يوجد نص للمادة 86 في قاعدة المعرفة الحالية؛ يُرجى مراجعة الجريدة الرسمية.",
    ];

    for (const sample of negatedSamples) {
      const checked = verifyLegalCitations(sample, []);
      expect(checked.unverifiedClaims, `تحذير خاطئ على جملة نفي: ${sample}`).toHaveLength(0);
      expect(checked.sanitizedText).toBe(sample);

      const postNotice = buildPostStreamVerificationNotice(sample, []);
      expect(postNotice).toBe("");
    }
  });

  it("9: فحص الإثبات — يلتقط المادة غير الموثقة متى وردت مع فعل إثبات أو استشهاد جازم", () => {
    const affirmativeText = "المادة 86 تنظم اختصاص المحكمة الابتدائية بنظر الدعوى.";
    const checked = verifyLegalCitations(affirmativeText, []);
    expect(checked.unverifiedClaims.length).toBeGreaterThanOrEqual(1);
    expect(checked.unverifiedClaims.some((c) => c.includes("86"))).toBe(true);

    const mixedNegationAndAssertion =
      "رغم أن الشرح غير متاح بالتفصيل، فإن المادة 86 تلزم المدعي بتحديد قيمة الطلب.";
    const mixedChecked = verifyLegalCitations(mixedNegationAndAssertion, []);
    expect(mixedChecked.unverifiedClaims.some((c) => c.includes("86"))).toBe(true);

    const postNotice = buildPostStreamVerificationNotice(affirmativeText, []);
    expect(postNotice).toContain("⚠️ تنبيه دقة مرجعية");
    expect(postNotice).toContain("86");
  });

  it("10: يمنع تكرار رقم المادة في قائمة التحذير وفي تنبيه ما بعد البث حتى مع تعدد ذكرها", () => {
    const repeatedText = [
      "تنص المادة (86) من قانون المرافعات على قاعدة مهمة.",
      "كما تؤكد المادة (86) من قانون المرافعات على وجوب الاختصاص.",
      "وبحسب المادة 86 مرافعات أيضاً يمتد الأثر.",
    ].join(" ");

    const outcome = verifyLegalCitations(repeatedText, []);
    expect(outcome.unverifiedClaims).toHaveLength(1);

    const notice = buildPostStreamVerificationNotice(repeatedText, []);
    const occurrencesOf86 = notice.match(/86/g) ?? [];
    expect(occurrencesOf86).toHaveLength(1);
  });

  it("يرفع تصدر نص المادة (86) الحقيقي إلى المركز #1 في محرك الترتيب عند السؤال «الماه ٨٦ من المرفعات»", () => {
    const largeCivilProcedureText = [
      "مادة (85): تحدد المحكمة جلسة لنظر الدفع بعدم الاختصاص قبل الفصل في الموضوع.",
      "مادة (86) : يحدد الاختصاص المكاني للمحكمة بموطن المدعى عليه، وإذا تعدد المدعى عليهم كان الاختصاص للمحكمة التي يقع في دائرتها موطن أحدهم، ووفقاً للمادة (89) مرافعات.",
      "مادة (87): في الدعاوى العقارية يكون الاختصاص للمحكمة التي يقع في دائرتها العقار أو جزء منه.",
      "مادة (104): الدفع بعدم الاختصاص المكاني أو بإحالة الدعوى للارتباط يجب إبداؤه قبل أي طلب أو دفاع في الدعوى، مع الإشارة إلى المادة (86) مرافعات.",
    ].join("\n");

    const source: KnowledgeSourceRecord = {
      id: "ks-murafaat-137k",
      title: "قانون_المرافعات_والتنفيذ_المدني_RAG",
      category: "مرافعات وتنفيذ",
      content: largeCivilProcedureText,
      file_url: null,
      source_type: "statute",
      chunks_count: 4,
      indexed: true,
      created_at: null,
    };

    const chunks = chunkLegalTextWithMetadata(largeCivilProcedureText, { lawName: source.title });
    const art86Chunk = chunks.find((c) => c.articleNumber === "86");
    const art104Chunk = chunks.find((c) => c.articleNumber === "104");
    expect(art86Chunk).toBeDefined();
    expect(art104Chunk).toBeDefined();

    const s86 = scoreLegalChunk(
      ["الماده", "86", "المرافعات"],
      "الماه ٨٦ من المرفعات",
      art86Chunk!.content,
      source.title,
      { articleNumber: art86Chunk!.articleNumber },
    );
    const s104 = scoreLegalChunk(
      ["الماده", "86", "المرافعات"],
      "الماه ٨٦ من المرفعات",
      art104Chunk!.content,
      source.title,
      { articleNumber: art104Chunk!.articleNumber },
    );
    expect(s86 - s104).toBeGreaterThanOrEqual(45);

    // 1. محرك الاسترجاع النصي المباشر
    const directRes = retrieveRelevantKnowledge("الماه ٨٦ من المرفعات", [source], 4);
    expect(directRes.matches[0]?.articleNumber).toBe("86");
    expect(directRes.matches[0]?.excerpt).toContain("مادة (86)");

    // 2. محرك المعرفة الموحد
    const unifiedRes = retrieveUnifiedProjectKnowledge({
      query: "الماه ٨٦ من المرفعات",
      knowledgeSources: [source],
      topK: 6,
      includeStaticOfficial: true,
    });
    expect(unifiedRes.sources[0]?.articleNumber).toBe("86");
    expect(unifiedRes.sources[0]?.excerpt).toContain("يحدد الاختصاص المكاني للمحكمة");

    // 3. لا يصدر تنبيه خطأ بعد البث لأن المادة 86 مسترجعة وموثقة في citations
    const cleanPostNotice = buildPostStreamVerificationNotice(
      "تنص المادة (86) من قانون المرافعات على تحديد الاختصاص المكاني بموطن المدعى عليه.",
      unifiedRes.citations,
    );
    expect(cleanPostNotice).toBe("");
  });

  it("يحافظ على زمن استجابة أقل من 10ms لمرحلة التطبيع والاستخراج الصريح", () => {
    const start = performance.now();
    for (let i = 0; i < 50; i += 1) {
      normalizeLegalQueryInput("الماه ٨٦ من المرفعات");
      extractExplicitArticleAndLawHints("الماه ٨٦ من المرفعات وماده ١٥ من الاثبات");
    }
    const elapsedPerCallMs = (performance.now() - start) / 50;
    expect(elapsedPerCallMs).toBeLessThan(10);
  });
});

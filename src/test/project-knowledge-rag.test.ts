import { describe, expect, it } from "vitest";
import {
  buildPostStreamVerificationNotice,
  buildProjectRagSyncCandidates,
  buildStaticOfficialProjectSources,
  decodeAdvisorSourcesHeader,
  encodeAdvisorSourcesHeader,
  isSafeSourceUrl,
  retrieveUnifiedProjectKnowledge,
} from "@/lib/project-knowledge-rag";

describe("محرك المعرفة الموحد للمستشار الذكي (project-knowledge-rag)", () => {
  it("1. يبني المصادر الرسمية الثابتة (دليل الحقوق، مواعيد الطعن، رسوم 2025 صنعاء) بالمستوى الأول", () => {
    const staticSources = buildStaticOfficialProjectSources();
    expect(staticSources.length).toBeGreaterThanOrEqual(5);
    expect(staticSources.every((s) => s.trustTier === 1)).toBe(true);
    expect(staticSources.some((s) => s.id === "official:yemeni-appeal-deadlines")).toBe(true);
    expect(staticSources.some((s) => s.id === "official:court-fees-2025-sanaa")).toBe(true);
  });

  it("2. يسترجع المصادر عبر القوانين الرسمية ومكتبة المشروع والمنشورات ودليل المحاكم وفق هرمية الثقة", () => {
    const res = retrieveUnifiedProjectKnowledge({
      query: "ما مدة الطعن بالاستئناف وحجية البصيرة العرفية وأين تقع محكمة غرب الأمانة؟",
      knowledgeSources: [
        {
          id: "ks-1",
          title: "قانون الإثبات اليمني — باب المحررات",
          category: "قانون إثبات",
          content: "المادة (105): المحرر العرفي يكون حجة على من وقعه ما لم ينكر خطه أو بصمته.",
          file_url: null,
          source_type: "statute",
          chunks_count: 1,
          indexed: true,
          created_at: null,
        },
      ],
      libraryContent: [
        {
          id: "lib-1",
          title: "قانون المرافعات والتنفيذ المدني اليمني رقم 40 لسنة 2002",
          description: "ينظم إجراءات التقاضي ومواعيد الطعن بالاستئناف خلال 60 يوماً.",
          category: "yemeni",
          type: "law",
          file_url: "https://example.com/murafaat.pdf",
          visible: true,
        },
      ],
      mediaPosts: [
        {
          id: "post-1",
          title: "كيف تحمي حقك عند شراء أرض ببصيرة عرفية في صنعاء؟",
          content:
            "عند شراء أرض ببصيرة عرفية يجب التأكد من توثيقها وتعميدها في قلم التوثيق ومطابقة الحدود والشهود.",
          author_name: "مكتب المحامي عصام عبدالله مرفق",
        },
      ],
      judicialEntities: [
        {
          id: "court-1",
          name: "محكمة غرب الأمانة الابتدائية",
          type_label: "محكمة ابتدائية",
          governorate: "أمانة العاصمة",
          district: "معين والوحدة",
          spatial_jurisdiction: "مديرية معين ومديرية الوحدة غرب صنعاء",
          verification_status: "verified",
          is_published: true,
          is_archived: false,
        },
      ],
      topK: 6,
    });

    expect(res.sources.length).toBeGreaterThanOrEqual(3);
    // المستوى الأول (التشريعات الرسمية) يجب أن يتقدم في السياق
    expect(res.sources[0]?.trustTier).toBe(1);
    expect(res.contextBlock).toContain("المستوى الأول");
    expect(res.contextBlock).toContain("قواعد إلزامية لصياغة إجابة ذكية، موثقة، ومهنية");
    // استرجاع متنوع يضم مصدراً من المنصة أيضاً
    expect(
      res.sources.some(
        (s) =>
          s.sourceOrigin === "official_guide" ||
          s.sourceOrigin === "library_law" ||
          s.sourceOrigin === "media_post" ||
          s.sourceOrigin === "judicial_directory",
      ),
    ).toBe(true);
  });

  it("3. يرمّز ويفك ترميز ترويسة X-Advisor-Sources مع رفض الروابط غير الآمنة (javascript:)", () => {
    expect(isSafeSourceUrl("https://example.com/law.pdf")).toBe(true);
    expect(isSafeSourceUrl("storage:laws/file.pdf")).toBe(true);
    expect(isSafeSourceUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeSourceUrl("data:text/html,<h1>x</h1>")).toBe(false);

    const encoded = encodeAdvisorSourcesHeader([
      {
        id: "s1",
        title: "قانون الإثبات اليمني — المادة (2)",
        sourceOrigin: "yemeni_statute",
        originLabel: "تشريع يمني رسمي",
        trustTier: 1,
        articleNumber: "2",
        lawNumber: "القانون رقم (21) لسنة 1992م",
        excerpt: "البينة على من ادعى واليمين على من أنكر.",
        score: 42,
        fileUrl: "javascript:alert(1)",
      },
    ]);

    const decoded = decodeAdvisorSourcesHeader(encoded);
    expect(decoded).toHaveLength(1);
    expect(decoded[0]?.title).toContain("قانون الإثبات");
    expect(decoded[0]?.fileUrl).toBeNull();
  });

  it("4. يكتشف في فحص ما بعد البث أي رقم مادة غير موثق أو إشارة لقانون غير يمني", () => {
    const cleanNotice = buildPostStreamVerificationNotice(
      "استناداً إلى المادة (2) من قانون الإثبات اليمني فإن البينة على من ادعى.",
      [],
    );
    expect(cleanNotice).toBe("");

    const flaggedNotice = buildPostStreamVerificationNotice(
      "وفق المادة (9999) من القانون المدني المصري يجوز ذلك.",
      [],
    );
    expect(flaggedNotice).toContain("تنبيه دقة مرجعية");
    expect(flaggedNotice).toContain("9999");
  });

  it("5. يجهز دفعة المزامنة لمصادر المشروع دون تكرار السجلات الموجودة مسبقاً في knowledge_sources", () => {
    const { candidates, skippedExisting } = buildProjectRagSyncCandidates({
      existingSources: [
        {
          id: "old-1",
          title: "مواعيد الطعن بالاستئناف والنقض والتماس إعادة النظر في القانون اليمني",
          category: "مرافعات وتنفيذ",
          content: "نص قديم",
          file_url: null,
          source_type: "statute",
          chunks_count: 1,
          indexed: true,
          created_at: null,
        },
      ],
      libraryContent: [
        {
          id: "c1",
          title: "قانون الوقف اليمني",
          description: "أحكام الوقف الشرعي وشروط صحته وإدارته في اليمن.",
          category: "yemeni",
          type: "law",
          file_url: "https://example.com/waqf.pdf",
          visible: true,
        },
      ],
      mediaPosts: [
        {
          id: "p1",
          title: "ضوابط عقود الإيجار السكنية بصنعاء",
          content:
            "يجب تحرير عقد الإيجار كتابة وتحديد الأجرة والمدة والضمانات لتجنب النزاعات أمام المحاكم.",
          author_name: "فريق المنصة",
        },
      ],
    });

    expect(skippedExisting).toBeGreaterThanOrEqual(1);
    expect(candidates.some((c) => c.title === "قانون الوقف اليمني")).toBe(true);
    expect(candidates.some((c) => c.title === "ضوابط عقود الإيجار السكنية بصنعاء")).toBe(true);
    expect(
      candidates.some(
        (c) => c.title === "مواعيد الطعن بالاستئناف والنقض والتماس إعادة النظر في القانون اليمني",
      ),
    ).toBe(false);
  });
});

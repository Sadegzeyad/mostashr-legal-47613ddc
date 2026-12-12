import { YEMENI_APPEAL_TYPES } from "@/lib/appeal-deadlines-yemen";
import { COURT_FEE_MINIMUM, COURT_FEE_TIERS } from "@/lib/court-fees-2025";
import { LEGAL_GUIDES } from "@/lib/legal-guides";
import {
  DEFAULT_RAG_TOP_K,
  MAX_RAG_CONTEXT_CHARS,
  STATUTE_ARTICLE_MAX_CHARS,
  TITLE_ONLY_MAX_CHARS,
  chunkLegalTextWithMetadata,
  expandYemeniLegalTerms,
  extractExplicitArticleAndLawHints,
  extractQueryTerms,
  findMentionedTitleOnlySources,
  isTitleOnlyStub,
  normalizeArabicText,
  normalizeHindiNumerals,
  normalizeLegalQueryInput,
  reciprocalRankFusion,
  scoreLegalChunk,
  type KnowledgeSourceRecord,
  type RagMatch,
} from "@/lib/rag-engine";
import type { SanaaAdenDivergenceNote, VerifiedLegalCitation } from "@/lib/virtual-court-types";
import {
  APPROVED_YEMENI_LEGAL_SOURCES,
  retrieveVerifiedYemeniStatutes,
  verifyLegalCitations,
  type YemeniStatuteEntry,
} from "@/lib/yemeni-legal-rag";

export type ProjectSourceOrigin =
  | "yemeni_statute"
  | "knowledge_rag"
  | "official_guide"
  | "library_law"
  | "library_research"
  | "library_template"
  | "judicial_directory"
  | "media_post"
  | "media_video";

/**
 * هرمية الثقة المرجعية:
 * 1 = نصوص رسمية وتشريعات يمنية ومبادئ محكمة عليا وقرارات قضائية نافذة (أعلى أولوية)
 * 2 = قاعدة المعرفة RAG المعتمدة، مكتبة القوانين، ودليل المحاكم الموثق
 * 3 = أبحاث ودراسات ومنشورات المركز الإعلامي التوعوية في المنصة (مساندة وشرحية)
 */
export type SourceTrustTier = 1 | 2 | 3;

export interface ProjectKnowledgeRecord {
  id: string;
  title: string;
  category: string | null;
  content: string;
  sourceOrigin: ProjectSourceOrigin;
  originLabel: string;
  trustTier: SourceTrustTier;
  lawNumber?: string | null;
  sourceCitation?: string | null;
  effectiveDate?: string | null;
  jurisdictionScope?: string | null;
  amendmentStatus?: string | null;
  fileUrl?: string | null;
  authorName?: string | null;
}

export interface AdvisorGroundedSource {
  id: string;
  title: string;
  sourceOrigin: ProjectSourceOrigin;
  originLabel: string;
  trustTier: SourceTrustTier;
  category?: string | null;
  articleNumber?: string | null;
  chunkIndex?: number;
  lawNumber?: string | null;
  sourceCitation?: string | null;
  jurisdictionScope?: string | null;
  effectiveDate?: string | null;
  excerpt: string;
  score: number;
  fileUrl?: string | null;
  matchedTerms?: string[];
  officialSource?: string | null;
  adenDivergenceNote?: string | null;
  retrievalMethod?: "lexical" | "vector" | "hybrid";
}

export interface LibraryContentRow {
  id: string;
  title: string | null;
  description: string | null;
  category: string | null;
  type: string | null;
  file_url: string | null;
  visible: boolean | null;
  extracted_text?: string | null;
  law_number?: string | null;
  source_citation?: string | null;
  effective_date?: string | null;
}

export interface MediaPostRow {
  id: string;
  title: string;
  content: string;
  author_name?: string | null;
  category?: string | null;
  source_citation?: string | null;
  created_at?: string | null;
}

export interface MediaVideoRow {
  id: string;
  title: string;
  description: string | null;
  video_url?: string | null;
  transcript_text?: string | null;
}

export interface JudicialEntityRow {
  id: string;
  name: string;
  type_label?: string | null;
  governorate?: string | null;
  district?: string | null;
  address?: string | null;
  spatial_jurisdiction?: string | null;
  specializations?: string[] | null;
  working_hours?: string | null;
  source_reference?: string | null;
  verification_status?: string | null;
  is_published?: boolean | null;
  is_archived?: boolean | null;
  public_notes?: string | null;
}

export interface UnifiedProjectRagResult {
  sources: AdvisorGroundedSource[];
  citations: VerifiedLegalCitation[];
  statuteMatches: YemeniStatuteEntry[];
  divergences: SanaaAdenDivergenceNote[];
  ragMatchesCount: number;
  contextBlock: string;
  sourceBreakdown: Record<ProjectSourceOrigin, number>;
  missingTitleOnlyLaws?: string[];
}

export const SOURCE_ORIGIN_LABELS: Record<ProjectSourceOrigin, string> = {
  yemeni_statute: "تشريع يمني رسمي",
  knowledge_rag: "قاعدة المعرفة (RAG)",
  official_guide: "مرجع رسمي بالمنصة",
  library_law: "مكتبة القوانين",
  library_research: "أبحاث ودراسات المنصة",
  library_template: "نماذج العقود المعتمدة",
  judicial_directory: "دليل المحاكم والنيابات",
  media_post: "منشور قانوني بالمنصة",
  media_video: "محتوى مرئي توعوي",
};

const TRUST_TIER_MULTIPLIER: Record<SourceTrustTier, number> = {
  1: 1.32,
  2: 1.15,
  3: 0.92,
};

export function isSafeSourceUrl(url?: string | null): boolean {
  const clean = (url || "").trim();
  if (!clean) return false;
  if (clean.startsWith("storage:")) return true;
  try {
    const parsed = new URL(clean);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * تحويل المراجع الرسمية الثابتة والموثقة داخل كود المشروع (الأدلة، مواعيد الطعن، رسوم 2025)
 * إلى سجلات RAG قابلة للبحث والاستشهاد.
 */
export function buildStaticOfficialProjectSources(): ProjectKnowledgeRecord[] {
  const records: ProjectKnowledgeRecord[] = [];

  for (const guide of Object.values(LEGAL_GUIDES)) {
    for (const sec of guide.sections) {
      const pointsText = sec.points.map((p) => `- ${p}`).join("\n");
      const tipsText = sec.tips?.length
        ? `\nتوجيهات عملية:\n${sec.tips.map((t) => `• ${t}`).join("\n")}`
        : "";
      records.push({
        id: `guide:${guide.id}:${sec.id}`,
        title: `${guide.title} — ${sec.title}`,
        category: guide.badge,
        content: `السند القانوني: ${sec.lawBasis}\n${sec.summary}\n${pointsText}${tipsText}`,
        sourceOrigin: "official_guide",
        originLabel: SOURCE_ORIGIN_LABELS.official_guide,
        trustTier: 1,
        lawNumber: sec.lawBasis,
        sourceCitation: sec.lawBasis,
        jurisdictionScope: "صنعاء",
      });
    }
  }

  const deadlinesContent = YEMENI_APPEAL_TYPES.map(
    (item) =>
      `• ${item.label}: المدة النظامية (${item.days} يوماً) تبدأ من ${item.startDateLabel}. السند القانوني: ${item.legalBasis}.`,
  ).join("\n");

  records.push({
    id: "official:yemeni-appeal-deadlines",
    title: "مواعيد الطعن بالاستئناف والنقض والتماس إعادة النظر في القانون اليمني",
    category: "مرافعات وتنفيذ",
    content: `مواعيد الطعن الرسمية النافذة وفق قانون المرافعات رقم (40) لسنة 2002م وقانون الإجراءات الجزائية رقم (13) لسنة 1994م:\n${deadlinesContent}\nملاحظة إجرائية: إذا صادف آخر يوم في ميعاد الطعن يوم عطلة رسمية (الجمعة أو السبت في اليمن) يمتد الميعاد إلى أول يوم عمل يليه.`,
    sourceOrigin: "official_guide",
    originLabel: SOURCE_ORIGIN_LABELS.official_guide,
    trustTier: 1,
    lawNumber: "قانون المرافعات رقم (40) لسنة 2002م وقانون الإجراءات الجزائية رقم (13) لسنة 1994م",
    sourceCitation:
      "المواد (242، 275، 276، 292، 304، 306) مرافعات والمادتان (417، 434) إجراءات جزائية",
    effectiveDate: "نافذ في صنعاء",
    jurisdictionScope: "موحّد",
  });

  const feeTiersText = COURT_FEE_TIERS.map(
    (t) => `- ${t.label}: نسبة الرسم ${t.rate}% بالريال اليمني.`,
  ).join("\n");

  records.push({
    id: "official:court-fees-2025-sanaa",
    title: "الرسوم القضائية في اليمن (صنعاء) — قرار مجلس القضاء الأعلى رقم (41) لسنة 2025م",
    category: "مرافعات وتنفيذ",
    content: `الرسوم القضائية النافذة في صنعاء بموجب قرار رئيس مجلس القضاء الأعلى رقم (41) لسنة 2025م المعدل للقانون رقم (26) لسنة 2013م (الحساب بالريال اليمني فقط):\n${feeTiersText}\n- الحد الأدنى للرسم القضائي: ${COURT_FEE_MINIMUM.toLocaleString("en-US")} ريال يمني.\n- يُسدد 80% من الرسم عند قيد الدعوى، و20% عند صدور الحكم، ويُخصص 50% لصندوق دعم القضاء.`,
    sourceOrigin: "official_guide",
    originLabel: SOURCE_ORIGIN_LABELS.official_guide,
    trustTier: 1,
    lawNumber: "قرار رئيس مجلس القضاء الأعلى رقم (41) لسنة 2025م المعدل للقانون (26) لسنة 2013م",
    sourceCitation: "قرار رئيس مجلس القضاء الأعلى رقم (41) لسنة 2025م — صنعاء",
    effectiveDate: "2025 (نافذ بصنعاء)",
    jurisdictionScope: "صنعاء",
  });

  const officialRegistryLines = APPROVED_YEMENI_LEGAL_SOURCES.map(
    (s, i) => `${i + 1}. ${s.name} (${s.authority}): ${s.scope} [${s.urlOrRef}]`,
  ).join("\n");
  records.push({
    id: "official:approved-yemeni-sources",
    title: "المصادر الرسمية المعتمدة للقوانين اليمنية وتعديلاتها ومبادئ المحكمة العليا",
    category: "لوائح وإجراءات",
    content: `المصادر الرسمية المعتمدة للاستناد التشريعي والقضائي في الجمهورية اليمنية (صنعاء كأساس مع رصد اختلافات عدن):\n${officialRegistryLines}`,
    sourceOrigin: "official_guide",
    originLabel: SOURCE_ORIGIN_LABELS.official_guide,
    trustTier: 1,
    lawNumber: "الجريدة الرسمية — YNIC — المكتب الفني بالمحكمة العليا — مجلس القضاء الأعلى",
    sourceCitation: "السجل الرسمي الموحد لمصادر التشريع والقضاء اليمني",
    effectiveDate: "محدّث 2025م",
    jurisdictionScope: "موحّد",
  });

  records.push({
    id: "official:anti-usury-2023-sanaa",
    title: "قانون منع المعاملات الربوية رقم (4) لسنة 1444هـ/2023م (صنعاء مقابل عدن)",
    category: "تجاري وشركات",
    content: `في صنعاء: صدر القانون رقم (4) لسنة 1444هـ (مارس 2023م) الذي يحرّم الفوائد الربوية الدائنة والمدينة في العقود المدنية والتجارية والمصرفية، ويبطل أي شرط فائدة أو غرامة تأخير ربوية ويُلزم البنوك بالتحول الكامل إلى الصيرفة الإسلامية وفق قانون المصارف الإسلامية رقم (21) لسنة 1996م.
ملاحظة الاختلاف التشريعي (صنعاء مقابل عدن): في عدن لا يُعترف بقانون منع المعاملات الربوية الصادر بصنعاء وتستمر الفوائد التجارية والأنشطة المصرفية التقليدية وفق قانون التجارة رقم (32) لسنة 1991م وتعليمات البنك المركزي بعدن.`,
    sourceOrigin: "official_guide",
    originLabel: SOURCE_ORIGIN_LABELS.official_guide,
    trustTier: 1,
    lawNumber: "القانون رقم (4) لسنة 1444هـ / 2023م (صنعاء)",
    sourceCitation: "الجريدة الرسمية — صنعاء 2023م",
    effectiveDate: "2023م (صنعاء)",
    jurisdictionScope: "صنعاء",
  });

  records.push({
    id: "official:investment-law-2025-sanaa",
    title: "قانون الاستثمار الجديد رقم (3) لسنة 1446هـ / 2025م وتمديد السجل التجاري (صنعاء)",
    category: "تجاري وشركات",
    content: `في صنعاء: دخل حيز النفاذ قانون الاستثمار الجديد رقم (3) لسنة 1446هـ/2025م في (101 مادة و6 أبواب)، واستحدث النافذة الواحدة لإصدار التراخيص، ودمج السجل الصناعي بالتجاري، ومدّد صلاحية السجل التجاري إلى 5 سنوات، ومنح إعفاءات وحوافز لأول 1000 مشروع إنتاجي وصناعي وزراعي.
ملاحظة الاختلاف التشريعي (صنعاء مقابل عدن): في عدن يُطبّق قانون الاستثمار رقم (15) لسنة 2010م ولوائح هيئة الاستثمار بعدن دون تطبيق إجراءات قانون 2025م الصادر في صنعاء.`,
    sourceOrigin: "official_guide",
    originLabel: SOURCE_ORIGIN_LABELS.official_guide,
    trustTier: 1,
    lawNumber: "القانون رقم (3) لسنة 1446هـ / 2025م — صنعاء",
    sourceCitation: "الجريدة الرسمية — صنعاء 2025م",
    effectiveDate: "2025م (صنعاء)",
    jurisdictionScope: "صنعاء",
  });

  records.push({
    id: "official:currency-zakat-tax-sanaa-aden",
    title: "العملة النقدية والريال الإلكتروني والزكاة والضرائب — التباين بين صنعاء وعدن",
    category: "لوائح وإجراءات",
    content: `في صنعاء: يُمنع تداول الأوراق النقدية المطبوعة بعد 2016م، وتُعتمد العملة القانونية القديمة والعملة المعدنية فئة (100 ريال) والريال الإلكتروني، كما تُطبَّق توسعات قانون الزكاة (2/1999م وتعديلاته بصنعاء).
ملاحظة الاختلاف التشريعي (صنعاء مقابل عدن): في عدن تُعتمد الطبعة النقدية الجديدة الصادرة بعد 2016م وتُطبّق تعديلات ضريبية وجمركية مرتبطة بسعر الصرف المحلي في عدن دون اعتماد إصدارات أو تعليمات البنك المركزي بصنعاء.`,
    sourceOrigin: "official_guide",
    originLabel: SOURCE_ORIGIN_LABELS.official_guide,
    trustTier: 1,
    lawNumber: "تعليمات البنك المركزي اليمني وقانون الزكاة رقم (2) لسنة 1999م",
    sourceCitation: "البنك المركزي اليمني — صنعاء وعدن",
    effectiveDate: "2019–2025م",
    jurisdictionScope: "صنعاء",
  });

  return records;
}

/**
 * تحويل سجلات جدول knowledge_sources إلى تنسيق موحد مع استبعاد مصادر «عنوان فقط»
 */
export function normalizeKnowledgeSourcesToRag(
  rows: KnowledgeSourceRecord[],
  options?: { strictExcludeTitleOnly?: boolean },
): ProjectKnowledgeRecord[] {
  const strictMinChars = options?.strictExcludeTitleOnly ? TITLE_ONLY_MAX_CHARS : 0;
  return (rows || [])
    .filter(
      (r) =>
        r.indexed !== false && Boolean(r.content?.trim()) && !isTitleOnlyStub(r, strictMinChars),
    )
    .map((r) => {
      const srcType = (r.source_type || "").toLowerCase();
      const isStatuteOrPrecedent =
        srcType === "statute" || srcType === "precedent" || srcType === "statute_library";
      return {
        id: `rag:${r.id}`,
        title: r.title?.trim() || "مرجع قاعدة المعرفة",
        category: r.category ?? null,
        content: r.content!.trim(),
        sourceOrigin: "knowledge_rag",
        originLabel: isStatuteOrPrecedent
          ? "مرجع رسمي (قاعدة RAG)"
          : SOURCE_ORIGIN_LABELS.knowledge_rag,
        trustTier: isStatuteOrPrecedent ? 1 : 2,
        lawNumber: r.law_number ?? null,
        sourceCitation: r.source_citation ?? null,
        effectiveDate: r.effective_date ?? null,
        jurisdictionScope: r.jurisdiction_scope ?? null,
        amendmentStatus: r.amendment_status ?? null,
        fileUrl: isSafeSourceUrl(r.file_url) ? r.file_url : null,
      };
    });
}

/**
 * تحويل سجلات مكتبة القوانين والأبحاث ونماذج العقود (جدول content) إلى سجلات RAG
 */
export function normalizeLibraryContentToRag(rows: LibraryContentRow[]): ProjectKnowledgeRecord[] {
  const result: ProjectKnowledgeRecord[] = [];
  for (const row of rows || []) {
    if (row.visible === false) continue;
    const title = (row.title || "").trim();
    if (!title) continue;

    const extracted = (row.extracted_text || "").trim();
    const desc = (row.description || "").trim();
    const rawType = (row.type || "").toLowerCase();

    if (!extracted && !desc && title.length < 6) continue;

    let sourceOrigin: ProjectSourceOrigin = "library_law";
    let trustTier: SourceTrustTier = 2;
    let catLabel = row.category || "قوانين يمنية";

    if (rawType === "research") {
      sourceOrigin = "library_research";
      trustTier = 3;
      catLabel =
        row.category === "studies"
          ? "دراسات قانونية"
          : row.category === "reports"
            ? "تقارير قانونية"
            : row.category === "articles"
              ? "مقالات بحثية"
              : row.category || "أبحاث قانونية";
    } else if (rawType === "template") {
      sourceOrigin = "library_template";
      trustTier = 2;
      catLabel = row.category || "نماذج عقود";
    } else {
      sourceOrigin = "library_law";
      trustTier = extracted.length >= 120 ? 1 : 2;
      catLabel =
        row.category === "amended"
          ? "قوانين يمنية معدلة"
          : row.category === "yemeni"
            ? "قوانين يمنية"
            : row.category || "مكتبة القوانين";
    }

    const parts = [
      title,
      row.law_number ? `الرقم التشريعي: ${row.law_number}` : "",
      row.source_citation ? `المصدر الرسمي: ${row.source_citation}` : "",
      desc ? `نبذة المرجع: ${desc}` : "",
      extracted ? `النص المستخرج:\n${extracted}` : "",
    ].filter(Boolean);

    result.push({
      id: `content:${row.id}`,
      title,
      category: catLabel,
      content: parts.join("\n"),
      sourceOrigin,
      originLabel: SOURCE_ORIGIN_LABELS[sourceOrigin],
      trustTier,
      lawNumber: row.law_number ?? null,
      sourceCitation: row.source_citation ?? null,
      effectiveDate: row.effective_date ?? null,
      fileUrl: isSafeSourceUrl(row.file_url) ? row.file_url : null,
    });
  }
  return result;
}

/**
 * تحويل منشورات وفيديوهات المركز الإعلامي بالمشروع إلى سجلات RAG داعمة (المستوى 3)
 */
export function normalizeMediaPostsToRag(
  posts: MediaPostRow[],
  videos: MediaVideoRow[] = [],
): ProjectKnowledgeRecord[] {
  const records: ProjectKnowledgeRecord[] = [];

  for (const post of posts || []) {
    const title = (post.title || "").trim();
    const content = (post.content || "").trim();
    if (!title || content.length < 25) continue;

    const authorLine = post.author_name ? `الكاتب: ${post.author_name}` : "";
    const citationLine = post.source_citation ? `المرجع المذكور: ${post.source_citation}` : "";

    records.push({
      id: `post:${post.id}`,
      title,
      category: post.category || "منشورات قانونية",
      content: [title, authorLine, citationLine, content].filter(Boolean).join("\n"),
      sourceOrigin: "media_post",
      originLabel: SOURCE_ORIGIN_LABELS.media_post,
      trustTier: 3,
      sourceCitation: post.source_citation ?? null,
      authorName: post.author_name ?? null,
    });
  }

  for (const vid of videos || []) {
    const title = (vid.title || "").trim();
    const text = (vid.transcript_text || vid.description || "").trim();
    if (!title || text.length < 30) continue;

    records.push({
      id: `video:${vid.id}`,
      title,
      category: "فيديوهات توعوية",
      content: `${title}\n${text}`,
      sourceOrigin: "media_video",
      originLabel: SOURCE_ORIGIN_LABELS.media_video,
      trustTier: 3,
      fileUrl: isSafeSourceUrl(vid.video_url) ? vid.video_url : null,
    });
  }

  return records;
}

/**
 * تحويل دليل المحاكم والنيابات المنشور والموثق إلى سجلات RAG للأسئلة الإجرائية والمكانية
 */
export function normalizeJudicialEntitiesToRag(
  entities: JudicialEntityRow[],
): ProjectKnowledgeRecord[] {
  const records: ProjectKnowledgeRecord[] = [];
  for (const ent of entities || []) {
    if (ent.is_published === false || ent.is_archived === true) continue;
    const name = (ent.name || "").trim();
    if (!name) continue;

    const details = [
      `الجهة القضائية: ${name}`,
      ent.type_label ? `النوع: ${ent.type_label}` : "",
      ent.governorate || ent.district
        ? `الموقع: ${[ent.governorate, ent.district].filter(Boolean).join(" — ")}`
        : "",
      ent.address ? `العنوان: ${ent.address}` : "",
      ent.spatial_jurisdiction ? `الاختصاص المكاني: ${ent.spatial_jurisdiction}` : "",
      ent.specializations?.length ? `الاختصاص النوعي: ${ent.specializations.join("، ")}` : "",
      ent.working_hours ? `أوقات الدوام: ${ent.working_hours}` : "",
      ent.public_notes ? `ملاحظات: ${ent.public_notes}` : "",
      ent.source_reference ? `المصدر: ${ent.source_reference}` : "",
    ].filter(Boolean);

    records.push({
      id: `court:${ent.id}`,
      title: name,
      category: "دليل المحاكم والنيابات",
      content: details.join("\n"),
      sourceOrigin: "judicial_directory",
      originLabel: SOURCE_ORIGIN_LABELS.judicial_directory,
      trustTier: ent.verification_status === "verified" ? 2 : 3,
      sourceCitation: ent.source_reference ?? null,
    });
  }
  return records;
}

export interface UnifiedProjectRagParams {
  query: string;
  rewrittenQuery?: string | null;
  category?: string | null;
  knowledgeSources?: KnowledgeSourceRecord[];
  vectorMatches?: RagMatch[];
  libraryContent?: LibraryContentRow[];
  mediaPosts?: MediaPostRow[];
  mediaVideos?: MediaVideoRow[];
  judicialEntities?: JudicialEntityRow[];
  includeStaticOfficial?: boolean;
  strictExcludeTitleOnly?: boolean;
  topK?: number;
  maxContextChars?: number;
}

/**
 * محرك الاسترجاع الموحد متعدد المصادر للمستشار الذكي (الهجين: حرفي BM25 + متجهات دلالية RRF):
 * يدمج التشريعات اليمنية الرسمية + قاعدة RAG + مكتبة القوانين والأبحاث + المنشورات + دليل المحاكم
 * مع استبعاد مصادر «عنوان فقط» وتنبيه المستشار إذا سُئل عنها، وحد أقصى لطول السياق.
 */
export function retrieveUnifiedProjectKnowledge(
  params: UnifiedProjectRagParams,
): UnifiedProjectRagResult {
  const query = (params.query || "").trim();
  const rewrittenQuery = (params.rewrittenQuery || "").trim();
  const searchQuery =
    rewrittenQuery && normalizeArabicText(rewrittenQuery) !== normalizeArabicText(query)
      ? `${query} ${rewrittenQuery}`
      : query;

  const topK = Math.max(2, Math.min(params.topK ?? DEFAULT_RAG_TOP_K, 12));
  const maxContextChars = params.maxContextChars ?? MAX_RAG_CONTEXT_CHARS;

  const emptyBreakdown: Record<ProjectSourceOrigin, number> = {
    yemeni_statute: 0,
    knowledge_rag: 0,
    official_guide: 0,
    library_law: 0,
    library_research: 0,
    library_template: 0,
    judicial_directory: 0,
    media_post: 0,
    media_video: 0,
  };

  if (!query) {
    return {
      sources: [],
      citations: [],
      statuteMatches: [],
      divergences: [],
      ragMatchesCount: 0,
      contextBlock: "",
      sourceBreakdown: emptyBreakdown,
      missingTitleOnlyLaws: [],
    };
  }

  // رصد أي قانون مذكور في السؤال وحالته في المكتبة «عنوان فقط – يحتاج نصاً»
  const mentionedTitleOnly = findMentionedTitleOnlySources(
    searchQuery,
    params.knowledgeSources ?? [],
  );
  const missingTitleOnlyLaws = mentionedTitleOnly
    .map((s) => (s.title || "").trim())
    .filter(Boolean);

  // 1. التشريعات اليمنية الرسمية من المدونة الثابتة
  const statuteBundle = retrieveVerifiedYemeniStatutes({
    query: searchQuery,
    category: params.category ?? undefined,
    topK: Math.min(4, topK),
  });

  // 2. تجميع كل المصادر الأخرى (مع استبعاد مصادر «عنوان فقط»)
  const pool: ProjectKnowledgeRecord[] = [
    ...(params.includeStaticOfficial !== false ? buildStaticOfficialProjectSources() : []),
    ...normalizeKnowledgeSourcesToRag(params.knowledgeSources ?? [], {
      strictExcludeTitleOnly: params.strictExcludeTitleOnly,
    }),
    ...normalizeLibraryContentToRag(params.libraryContent ?? []),
    ...normalizeJudicialEntitiesToRag(params.judicialEntities ?? []),
    ...normalizeMediaPostsToRag(params.mediaPosts ?? [], params.mediaVideos ?? []),
  ];

  const dedupedPool: ProjectKnowledgeRecord[] = [];
  const seenTitleKeys = new Map<string, ProjectKnowledgeRecord>();
  for (const item of pool) {
    const key = normalizeArabicText(item.title);
    const prev = seenTitleKeys.get(key);
    if (!prev) {
      seenTitleKeys.set(key, item);
      dedupedPool.push(item);
    } else if (
      item.trustTier < prev.trustTier ||
      (item.trustTier === prev.trustTier && item.content.length > prev.content.length)
    ) {
      const idx = dedupedPool.indexOf(prev);
      if (idx !== -1) dedupedPool[idx] = item;
      seenTitleKeys.set(key, item);
    }
  }

  const cleanSearchQuery = normalizeLegalQueryInput(searchQuery);
  const normalizedQuery = normalizeArabicText(cleanSearchQuery);
  const queryTerms = extractQueryTerms(cleanSearchQuery);
  const synonymTerms = expandYemeniLegalTerms(queryTerms, normalizedQuery);

  const chunkEntries: Array<{
    record: ProjectKnowledgeRecord;
    excerpt: string;
    normExcerpt: string;
    tokenLen: number;
    chunkIndex: number;
    articleNumber: string | null;
  }> = [];

  for (const record of dedupedPool) {
    const chunks = chunkLegalTextWithMetadata(record.content, {
      lawName: record.title,
      statuteMaxChars: STATUTE_ARTICLE_MAX_CHARS,
      maxChars: 1100,
      overlap: 120,
    });
    for (const chunk of chunks) {
      const normExcerpt = normalizeArabicText(chunk.content);
      chunkEntries.push({
        record,
        excerpt: chunk.content,
        normExcerpt,
        tokenLen: Math.max(1, normExcerpt.split(" ").length),
        chunkIndex: chunk.chunkIndex,
        articleNumber: chunk.articleNumber,
      });
    }
  }

  const N = Math.max(1, chunkEntries.length);
  const avgChunkTokens =
    chunkEntries.length > 0
      ? chunkEntries.reduce((sum, item) => sum + item.tokenLen, 0) / chunkEntries.length
      : 65;

  const idfMap = new Map<string, number>();
  for (const term of queryTerms) {
    let df = 0;
    for (const item of chunkEntries) {
      if (item.normExcerpt.includes(term)) df += 1;
    }
    const idf = Math.log((N - df + 0.5) / (df + 0.5) + 1);
    idfMap.set(term, Math.max(0.6, idf));
  }

  const lexicalRaw: Array<{
    sourceId: string;
    chunkIndex: number;
    score: number;
    grounded: AdvisorGroundedSource;
  }> = [];

  for (const item of chunkEntries) {
    const rawScore = scoreLegalChunk(queryTerms, normalizedQuery, item.excerpt, item.record.title, {
      idfMap,
      avgChunkTokens,
      synonymTerms,
      category: item.record.category,
      preferredCategory: params.category,
      articleNumber: item.articleNumber,
    });

    if (rawScore <= 0) continue;

    const weightedScore = Number(
      (rawScore * TRUST_TIER_MULTIPLIER[item.record.trustTier]).toFixed(3),
    );
    const rawArtMatch =
      item.articleNumber ||
      normalizeHindiNumerals(item.excerpt).match(
        /(?:المادة|مادة|م\s*\/)\s*\(?\s*(\d+(?:\s*مكرر)?)\s*\)?/,
      )?.[1] ||
      null;
    const artMatch = rawArtMatch ? normalizeHindiNumerals(rawArtMatch) : null;
    const matchedTerms = [
      ...queryTerms.filter((t) => item.normExcerpt.includes(t)),
      ...synonymTerms.filter((s) => item.normExcerpt.includes(s)).map((s) => `مرادف: ${s}`),
    ].slice(0, 5);

    lexicalRaw.push({
      sourceId: item.record.id,
      chunkIndex: item.chunkIndex,
      score: weightedScore,
      grounded: {
        id: item.record.id,
        title: item.record.title,
        sourceOrigin: item.record.sourceOrigin,
        originLabel: item.record.originLabel,
        trustTier: item.record.trustTier,
        category: item.record.category,
        articleNumber: artMatch,
        chunkIndex: item.chunkIndex,
        lawNumber: item.record.lawNumber ?? null,
        sourceCitation: item.record.sourceCitation ?? null,
        jurisdictionScope: item.record.jurisdictionScope ?? null,
        effectiveDate: item.record.effectiveDate ?? null,
        excerpt: item.excerpt.slice(0, STATUTE_ARTICLE_MAX_CHARS),
        score: weightedScore,
        fileUrl: item.record.fileUrl ?? null,
        matchedTerms,
        retrievalMethod: "lexical",
      },
    });
  }

  lexicalRaw.sort((a, b) => b.score - a.score);

  let scoredPool: AdvisorGroundedSource[] = [];
  const vectorMatches = params.vectorMatches ?? [];

  if (vectorMatches.length > 0) {
    const lexicalRanked = lexicalRaw.slice(0, 24).map((x) => ({
      sourceId: x.sourceId,
      chunkIndex: x.chunkIndex,
      score: x.score,
      grounded: x.grounded,
    }));

    const vectorRanked = vectorMatches.slice(0, 24).map((v) => ({
      sourceId: `rag:${v.sourceId}`,
      chunkIndex: v.chunkIndex,
      score: v.score,
      grounded: {
        id: `rag:${v.sourceId}`,
        title: v.title,
        sourceOrigin: "knowledge_rag" as ProjectSourceOrigin,
        originLabel: "مرجع رسمي (بحث دلالي هجين)",
        trustTier: 1 as SourceTrustTier,
        category: v.category ?? null,
        articleNumber: v.articleNumber ?? null,
        chunkIndex: v.chunkIndex,
        lawNumber: v.lawNumber ?? null,
        jurisdictionScope: v.jurisdictionScope ?? null,
        excerpt: v.excerpt.slice(0, STATUTE_ARTICLE_MAX_CHARS),
        score: v.score,
        retrievalMethod: "hybrid" as const,
      },
    }));

    const fused = reciprocalRankFusion([
      { items: lexicalRanked, weight: 1.0 },
      { items: vectorRanked, weight: 1.15 },
    ]);

    scoredPool = fused.map((entry) => ({
      ...entry.grounded,
      score: entry.score,
      retrievalMethod:
        lexicalRanked.some(
          (l) => l.sourceId === entry.sourceId && l.chunkIndex === entry.chunkIndex,
        ) &&
        vectorRanked.some((v) => v.sourceId === entry.sourceId && v.chunkIndex === entry.chunkIndex)
          ? "hybrid"
          : entry.grounded.retrievalMethod,
    }));
  } else {
    scoredPool = lexicalRaw.map((x) => x.grounded);
  }

  const statuteSources: AdvisorGroundedSource[] = statuteBundle.statuteMatches.map((s, idx) => ({
    id: `statute:${s.id}`,
    title: `${s.lawName} — المادة (${s.articleNumber})`,
    sourceOrigin: "yemeni_statute",
    originLabel: SOURCE_ORIGIN_LABELS.yemeni_statute,
    trustTier: 1,
    category: s.category,
    articleNumber: s.articleNumber,
    chunkIndex: 0,
    lawNumber: s.lawNumber,
    sourceCitation: `${s.lawNumber} | نفاذ: ${s.effectiveDate}`,
    jurisdictionScope: s.adenDivergenceNote ? "صنعاء" : "موحّد",
    effectiveDate: s.effectiveDate,
    excerpt: s.supremeCourtPrinciple ? `${s.text}\n• ${s.supremeCourtPrinciple}` : s.text,
    score: Number((45 - idx * 3).toFixed(2)),
    fileUrl: null,
    matchedTerms: s.keywords.slice(0, 4),
    officialSource: s.officialSource ?? null,
    adenDivergenceNote: s.adenDivergenceNote ?? null,
    retrievalMethod: "lexical",
  }));

  const { articleNumbers: explicitTargetArticles } =
    extractExplicitArticleAndLawHints(cleanSearchQuery);
  const perRecordCount = new Map<string, number>();
  const finalSources: AdvisorGroundedSource[] = [];

  // عند استهداف مادة صريحة وتطابق رقمها مع المقطع المسترجع نُقدّمها إلى المركز #1 فوراً
  const exactPoolPriority =
    explicitTargetArticles.length > 0
      ? scoredPool.filter(
          (cand) =>
            cand.trustTier <= 2 &&
            Boolean(cand.articleNumber) &&
            explicitTargetArticles.some(
              (art) => normalizeArabicText(art) === normalizeArabicText(cand.articleNumber || ""),
            ) &&
            cand.score >= 30,
        )
      : [];
  for (const cand of exactPoolPriority) {
    if (finalSources.length >= topK) break;
    const countForRecord = perRecordCount.get(cand.id) ?? 0;
    if (countForRecord >= 2) continue;
    finalSources.push(cand);
    perRecordCount.set(cand.id, countForRecord + 1);
  }

  const maxStatutes = Math.min(3, statuteSources.length, topK - finalSources.length);
  for (let i = 0; i < maxStatutes; i += 1) {
    if (finalSources.length >= topK) break;
    finalSources.push(statuteSources[i]!);
  }

  let tier3Count = finalSources.filter((s) => s.trustTier === 3).length;
  for (const cand of scoredPool) {
    if (finalSources.length >= topK) break;
    if (finalSources.some((s) => s.id === cand.id && s.chunkIndex === cand.chunkIndex)) continue;
    const countForRecord = perRecordCount.get(cand.id) ?? 0;
    if (countForRecord >= 2) continue;
    if (cand.trustTier === 3 && tier3Count >= 2 && finalSources.length >= 2) continue;

    finalSources.push(cand);
    perRecordCount.set(cand.id, countForRecord + 1);
    if (cand.trustTier === 3) tier3Count += 1;
  }

  for (let i = maxStatutes; i < statuteSources.length && finalSources.length < topK; i += 1) {
    if (!finalSources.some((s) => s.id === statuteSources[i]!.id)) {
      finalSources.push(statuteSources[i]!);
    }
  }

  const sourceBreakdown: Record<ProjectSourceOrigin, number> = { ...emptyBreakdown };
  for (const src of finalSources) {
    sourceBreakdown[src.sourceOrigin] = (sourceBreakdown[src.sourceOrigin] ?? 0) + 1;
  }

  const citations: VerifiedLegalCitation[] = [...statuteBundle.citations];
  for (const src of finalSources) {
    if (src.sourceOrigin === "yemeni_statute") continue;
    citations.push({
      lawName: src.title,
      lawNumber: src.lawNumber ?? undefined,
      articleNumber: src.articleNumber || "نص مرجعي",
      excerpt: src.excerpt.slice(0, 650),
      verified: true,
      sourceKind: "knowledge_sources_rag",
    });
  }

  // تطبيق سقف الطول الإجمالي للمقاطع المسترجعة حتى لا يطغى على تعليمات النظام
  let runningChars = 0;
  const formatSourceLine = (
    s: AdvisorGroundedSource,
    idx: number,
    prefix: string,
  ): string | null => {
    const scopePart = s.jurisdictionScope ? ` | النطاق: ${s.jurisdictionScope}` : "";
    const metaPart = [s.lawNumber || "", s.effectiveDate ? `نفاذ/سنة: ${s.effectiveDate}` : ""]
      .filter(Boolean)
      .join(" — ");
    const line = `[${prefix} #${idx + 1} | ${s.originLabel} | ${s.title}${metaPart ? ` — ${metaPart}` : ""}${scopePart}]:\n${s.excerpt}`;
    if (runningChars > 0 && runningChars + line.length > maxContextChars) {
      return null;
    }
    runningChars += line.length;
    return line;
  };

  const tier1Lines: string[] = [];
  finalSources
    .filter((s) => s.trustTier === 1)
    .forEach((s, i) => {
      const l = formatSourceLine(s, i, "مصدر رسمي");
      if (l) tier1Lines.push(l);
    });

  const tier2Lines: string[] = [];
  finalSources
    .filter((s) => s.trustTier === 2)
    .forEach((s, i) => {
      const l = formatSourceLine(s, i, "مرجع معتمد بالمنصة");
      if (l) tier2Lines.push(l);
    });

  const tier3Lines: string[] = [];
  finalSources
    .filter((s) => s.trustTier === 3)
    .forEach((s, i) => {
      const l = formatSourceLine(s, i, "محتوى توعوي/بحثي بالمنصة");
      if (l) tier3Lines.push(l);
    });

  const sections: string[] = [];
  if (tier1Lines.length > 0) {
    sections.push(
      `--- المستوى الأول: النصوص القانونية اليمنية الرسمية والمراجع المعتمدة (الأولوية القصوى) ---\n${tier1Lines.join("\n\n")}`,
    );
  }
  if (tier2Lines.length > 0) {
    sections.push(
      `--- المستوى الثاني: قاعدة المعرفة RAG ومكتبة القوانين ودليل المحاكم ---\n${tier2Lines.join("\n\n")}`,
    );
  }
  if (tier3Lines.length > 0) {
    sections.push(
      `--- المستوى الثالث: أبحاث ومنشورات المنصة التوعوية (للتوضيح ولا تُقدَّم على النص التشريعي) ---\n${tier3Lines.join("\n\n")}`,
    );
  }

  const missingLawsNotice =
    missingTitleOnlyLaws.length > 0
      ? `\n\n=== تنبيه مصادر غير متوفرة النص (إلزامي الصراحة) ===\nالقانون/المصدر التالي مسجل في الفهرس كعنوان فقط دون نص كامل حالياً: (${missingTitleOnlyLaws.join("، ")}). يُمنع منعاً باتاً الإجابة من الذاكرة عن مواد هذا القانون أو تخمين أرقام مواده؛ صرّح بوضوح للمستخدم أن نص هذا القانون غير متوفر حالياً في المراجع المتاحة لدينا.`
      : "";

  const divergenceNoteSection = statuteBundle.divergencePromptBlock
    ? `\n\n${statuteBundle.divergencePromptBlock}`
    : "";

  const contextBlock =
    sections.length > 0
      ? `=== بروتوكول الدقة ومنهجية الإجابة القانونية الاحترافية (القانون اليمني — صنعاء) ===
قواعد إلزامية لصياغة إجابة ذكية، موثقة، ومهنية:
1. الترتيب المرجعي الصارم: اعتمد أولاً على «المستوى الأول» (التشريعات اليمنية الرسمية والمراجع المعتمدة ومبادئ المحكمة العليا) ثم «المستوى الثاني» (قاعدة RAG ومكتبة القوانين ودليل المحاكم)، واستعن بـ «المستوى الثالث» (أبحاث ومنشورات المنصة) للشرح والتفصيل دون أن يخالف نصاً تشريعياً.
2. ذِكر نص المادة وشرحها (إلزامي عند توفر نص):
   - ابدأ بـ «### الخلاصة القانونية» بجواب مباشر وواضح يحل إشكال السائل بدقة وفق القانون النافذ في صنعاء.
   - في «### السند القانوني ونص المادة»: اذكر اسم القانون اليمني ورقم المادة، ثم أورد نص المادة الدقيق كما ورد في المراجع أدناه داخل اقتباس واضح يبدأ بـ (> ) مثال:
     > **المادة (رقم) من قانون (...):** «نص المادة كما ورد في المرجع»
   - في «### الشرح والتطبيق العملي»: لا تكتفِ بنقل النص؛ قدّم شرحاً قانونياً ذكياً وعميقاً يوضح المقصود بالمادة، وشروط تطبيقها، والاستثناءات أو المواعيد أو عبء الإثبات، ومبادئ النقض المتصلة، واربط ذلك مباشرةً بوقائع سؤال المستخدم.
   - في «### الخطوة العملية الموصى بها»: قدّم خطوات عملية محددة تحمي حق السائل (ويمكنك في سطر أخير طرح سؤال استيضاحي واحد ذكي فقط إذا كانت هناك واقعة حاسمة ناقصة تغيّر التكييف القانوني)، مع تنبيه مختصر بأن الإجابة استرشادية ولا تغني عن استشارة المحامي عصام عبدالله مرفق (+967770313875).
3. قاعدة الاختلاف التشريعي (صنعاء مقابل عدن): المرجع الأساسي هو القانون النافذ في **صنعاء**. وإذا تطرّق السؤال لمسألة تختلف أحكامها أو إجراءاتها أو تعديلاتها الحديثة في **عدن** (مثل الفوائد الربوية/البنوك، قانون الاستثمار 2025، الرسوم القضائية 2025، العملة والريال الإلكتروني، الزكاة والضرائب)، التزم بكتابة تنبيه مستقل يبدأ تماماً بـ:
   ⚠️ ملاحظة الاختلاف التشريعي (صنعاء مقابل عدن): ...
4. حظر الاختلاق والتشريعات الأجنبية: يُمنع منعاً باتاً اختلاق أي رقم مادة أو نص مادة غير وارد في المراجع أدناه أو الاستشهاد بقانون غير يمني (مصري أو سعودي أو غيره). وعند الاستفادة من مكتبة القوانين أو منشورات المنصة أشر إلى عنوان المرجع صراحةً.
5. الصراحة المهنية: إذا خلت المراجع أدناه من نص صريح لجزئية محددة في سؤال المستخدم، صرّح بوضوح أن «لم أجد نص المادة في المراجع المتاحة لدي» ولا تخمّن أرقام مواد أو نصوصاً من الذاكرة.
6. المرونة الذكية: إذا كانت رسالة المستخدم مجرد تحية أو شكر قصير فلا تفرض القالب المطوّل وأجب بلباقة وإيجاز.${missingLawsNotice}${divergenceNoteSection}

${sections.join("\n\n")}`
      : `=== بروتوكول الدقة ومنهجية الإجابة القانونية الاحترافية ===
لم تُسترجع نصوص تفصيلية مطابقة من قاعدة القوانين أو المكتبة أو المنشورات لهذا السؤال تحديداً. قدّم تحليلاً قانونياً ذكياً ومنظماً (الخلاصة القانونية، التكييف والمبدأ العام في القانون اليمني النافذ بصنعاء، الشرح والتطبيق العملي، والخطوة التالية الموصى بها)، وإذا كان هناك تباين معروف بين صنعاء وعدن فأدرج تنبيهاً مستقلاً يبدأ بـ «⚠️ ملاحظة الاختلاف التشريعي (صنعاء مقابل عدن):»، وامتنع تماماً عن ذكر أرقام مواد غير متأكد منها أو قوانين غير يمنية، وصرّح بـ «لم أجد نص المادة في المراجع المتاحة لدي» لأي مادة غير موجودة، مع الإحالة لمكتب المحامي عصام عبدالله مرفق (+967770313875).${missingLawsNotice}${divergenceNoteSection}`;

  return {
    sources: finalSources,
    citations,
    statuteMatches: statuteBundle.statuteMatches,
    divergences: statuteBundle.divergences,
    ragMatchesCount: finalSources.length,
    contextBlock,
    sourceBreakdown,
    missingTitleOnlyLaws,
  };
}

/**
 * ترميز/فك ترميز ترويسة X-Advisor-Sources لنقل المصادر الموثقة مع البث النصي دون كسر التوافق
 */
export const ADVISOR_SOURCES_HEADER = "X-Advisor-Sources";

function encodeUtf8Base64(json: string): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(json, "utf-8").toString("base64");
  }
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary);
}

export function encodeAdvisorSourcesHeader(sources: AdvisorGroundedSource[]): string {
  const buildPayload = (limitCount: number, excerptMax: number, includeNotes: boolean) =>
    sources.slice(0, limitCount).map((s) => ({
      id: s.id,
      title: s.title.slice(0, 100),
      sourceOrigin: s.sourceOrigin,
      originLabel: s.originLabel,
      trustTier: s.trustTier,
      category: s.category ?? null,
      articleNumber: s.articleNumber ?? null,
      chunkIndex: typeof s.chunkIndex === "number" ? s.chunkIndex : 0,
      lawNumber: s.lawNumber ? s.lawNumber.slice(0, 80) : null,
      jurisdictionScope: s.jurisdictionScope ?? null,
      excerpt: excerptMax > 0 ? s.excerpt.slice(0, excerptMax) : "",
      score: s.score,
      fileUrl: isSafeSourceUrl(s.fileUrl) ? s.fileUrl : null,
      officialSource: includeNotes && s.officialSource ? s.officialSource.slice(0, 80) : null,
      adenDivergenceNote:
        includeNotes && s.adenDivergenceNote ? s.adenDivergenceNote.slice(0, 120) : null,
      retrievalMethod: s.retrievalMethod ?? "lexical",
    }));

  const MAX_HEADER_BYTES = 6000;
  for (const [count, excerptMax, includeNotes] of [
    [DEFAULT_RAG_TOP_K, 140, true],
    [DEFAULT_RAG_TOP_K, 40, true],
    [4, 70, true],
    [4, 0, true],
    [2, 0, true],
    [2, 0, false],
  ] as const) {
    const encoded = encodeUtf8Base64(JSON.stringify(buildPayload(count, excerptMax, includeNotes)));
    if (encoded.length <= MAX_HEADER_BYTES) {
      return encoded;
    }
  }
  return encodeUtf8Base64(JSON.stringify(buildPayload(2, 0, false)));
}

export function decodeAdvisorSourcesHeader(raw: string | null): AdvisorGroundedSource[] {
  if (!raw || !raw.trim()) return [];
  try {
    let json = "";
    if (typeof Buffer !== "undefined") {
      json = Buffer.from(raw.trim(), "base64").toString("utf-8");
    } else {
      const binary = atob(raw.trim());
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      json = new TextDecoder().decode(bytes);
    }
    const parsed = JSON.parse(json);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
      .map((item) => ({
        id: String(item["id"] || ""),
        title: String(item["title"] || "مرجع قانوني"),
        sourceOrigin: (item["sourceOrigin"] as ProjectSourceOrigin) || "knowledge_rag",
        originLabel: String(item["originLabel"] || "مرجع معتمد"),
        trustTier: (item["trustTier"] === 1 || item["trustTier"] === 2 || item["trustTier"] === 3
          ? item["trustTier"]
          : 2) as SourceTrustTier,
        category: typeof item["category"] === "string" ? item["category"] : null,
        articleNumber: typeof item["articleNumber"] === "string" ? item["articleNumber"] : null,
        chunkIndex: typeof item["chunkIndex"] === "number" ? item["chunkIndex"] : 0,
        lawNumber: typeof item["lawNumber"] === "string" ? item["lawNumber"] : null,
        jurisdictionScope:
          typeof item["jurisdictionScope"] === "string" ? item["jurisdictionScope"] : null,
        excerpt: String(item["excerpt"] || ""),
        score: Number(item["score"] || 0),
        fileUrl:
          typeof item["fileUrl"] === "string" && isSafeSourceUrl(item["fileUrl"])
            ? item["fileUrl"]
            : null,
        officialSource: typeof item["officialSource"] === "string" ? item["officialSource"] : null,
        adenDivergenceNote:
          typeof item["adenDivergenceNote"] === "string" ? item["adenDivergenceNote"] : null,
        retrievalMethod:
          item["retrievalMethod"] === "hybrid"
            ? ("hybrid" as const)
            : item["retrievalMethod"] === "vector"
              ? ("vector" as const)
              : ("lexical" as const),
      }))
      .filter((s) => Boolean(s.title));
  } catch {
    return [];
  }
}

/**
 * فحص لاحق لإجابة المستشار بعد انتهاء البث: يعيد تنبيهاً مقتضباً فقط إذا اكتشف استشهاداً
 * برقم مادة غير موثق أو إشارة لقانون أجنبي، دون تعديل البث المباشر الذي وصل للمستخدم.
 */
export function buildPostStreamVerificationNotice(
  fullAnswer: string,
  allowedCitations: VerifiedLegalCitation[],
): string {
  const outcome = verifyLegalCitations(fullAnswer, allowedCitations);
  const uniqueUnverified = Array.from(
    new Set(outcome.unverifiedClaims.map((c) => c.trim()).filter(Boolean)),
  );
  if (outcome.foreignLawViolations.length === 0 && uniqueUnverified.length === 0) {
    return "";
  }
  const parts: string[] = [];
  if (outcome.foreignLawViolations.length > 0) {
    parts.push("وردت إشارة لتشريع غير يمني؛ العبرة دائماً بالقانون اليمني النافذ في صنعاء.");
  }
  if (uniqueUnverified.length > 0) {
    parts.push(
      `المواد التالية لم تُطابق رقمياً نصاً موثقاً في قاعدة المشروع الحالية ويُستحسن مراجعتها في النص الرسمي: (${uniqueUnverified.slice(0, 3).join("، ")}).`,
    );
  }
  return `\n\n⚠️ تنبيه دقة مرجعية: ${parts.join(" ")}`;
}

/**
 * تجهيز دفعة المزامنة الآمنة لمصادر المشروع إلى جدول knowledge_sources (متوافقة مع المخطط الحالي)
 */
export interface RagSyncCandidate {
  title: string;
  category: string;
  content: string;
  file_url: string | null;
  source_type: string;
  chunks_count: number;
  indexed: boolean;
}

export function buildProjectRagSyncCandidates(params: {
  existingSources: KnowledgeSourceRecord[];
  libraryContent: LibraryContentRow[];
  mediaPosts: MediaPostRow[];
  judicialEntities?: JudicialEntityRow[];
  includeStaticOfficial?: boolean;
}): { candidates: RagSyncCandidate[]; skippedExisting: number } {
  const existingTitles = new Set(
    (params.existingSources || []).map((s) => normalizeArabicText(s.title || "")).filter(Boolean),
  );

  const pool: ProjectKnowledgeRecord[] = [
    ...(params.includeStaticOfficial !== false ? buildStaticOfficialProjectSources() : []),
    ...normalizeLibraryContentToRag(params.libraryContent),
    ...normalizeMediaPostsToRag(params.mediaPosts),
    ...normalizeJudicialEntitiesToRag(params.judicialEntities ?? []),
  ];

  const candidates: RagSyncCandidate[] = [];
  let skippedExisting = 0;
  const queuedTitles = new Set<string>();

  for (const item of pool) {
    const normTitle = normalizeArabicText(item.title);
    if (!normTitle || !item.content.trim()) continue;
    if (existingTitles.has(normTitle) || queuedTitles.has(normTitle)) {
      skippedExisting += 1;
      continue;
    }
    queuedTitles.add(normTitle);

    const sourceType =
      item.sourceOrigin === "official_guide" || item.sourceOrigin === "library_law"
        ? "statute"
        : item.sourceOrigin === "judicial_directory"
          ? "precedent"
          : "legal_text";

    const chunksCount = Math.max(
      1,
      chunkLegalTextWithMetadata(item.content, { lawName: item.title }).length,
    );

    candidates.push({
      title: item.title,
      category: item.category || item.originLabel,
      content: item.content,
      file_url: item.fileUrl ?? null,
      source_type: sourceType,
      chunks_count: chunksCount,
      indexed: true,
    });
  }

  return { candidates, skippedExisting };
}

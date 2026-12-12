import { supabase } from "@/integrations/supabase/client";
import {
  AI_CONFIG_KEYS,
  DEFAULT_AI_PROMPTS_CONFIG,
  DEFAULT_AI_RUNTIME_CONFIG,
  normalizePromptsConfig,
  normalizeRuntimeConfig,
  type AiPromptsConfig,
  type AiRuntimeConfig,
  AI_MODEL_IDS,
} from "@/lib/ai-config";
import {
  DEFAULT_RAG_TOP_K,
  retrieveRelevantKnowledge,
  type KnowledgeSourceRecord,
  type RagRetrievalResult,
} from "@/lib/rag-engine";
import {
  retrieveUnifiedProjectKnowledge,
  type JudicialEntityRow,
  type LibraryContentRow,
  type MediaPostRow,
  type MediaVideoRow,
  type UnifiedProjectRagResult,
} from "@/lib/project-knowledge-rag";

export interface ServerProviderStatus {
  id: "gemini" | "lovable" | "openai";
  label: string;
  envVarName: string;
  configured: boolean;
  defaultModel: string;
  capabilities: string;
}

export interface LoadedServerAiSettings {
  runtime: AiRuntimeConfig;
  prompts: AiPromptsConfig;
}

interface CachedProjectCorpus {
  knowledgeSources: KnowledgeSourceRecord[];
  libraryContent: LibraryContentRow[];
  mediaPosts: MediaPostRow[];
  mediaVideos: MediaVideoRow[];
  judicialEntities: JudicialEntityRow[];
  fetchedAt: number;
}

let cachedSettings: { data: LoadedServerAiSettings; fetchedAt: number } | null = null;
let cachedCorpus: CachedProjectCorpus | null = null;
const SETTINGS_CACHE_TTL_MS = 20_000;
const CORPUS_CACHE_TTL_MS = 60_000;
const MISSING_LAW_HITS_KEY = "missing_law_query_hits";
const inMemoryMissingLawHits = new Map<string, number>();

export function clearServerAiSettingsCache() {
  cachedSettings = null;
  cachedCorpus = null;
}

export function getInMemoryMissingLawHits(): Record<string, number> {
  return Object.fromEntries(inMemoryMissingLawHits.entries());
}

async function recordMissingLawQueryHits(titles: string[]): Promise<void> {
  if (!titles || titles.length === 0) return;
  for (const t of titles) {
    const key = t.trim();
    if (!key) continue;
    inMemoryMissingLawHits.set(key, (inMemoryMissingLawHits.get(key) ?? 0) + 1);
  }
  try {
    const { getPortableSupabaseAdmin, resolvePortableSupabaseConfig } =
      await import("@/lib/server-env.server");
    if (!resolvePortableSupabaseConfig().serviceRoleKey) return;
    const supabaseAdmin = await getPortableSupabaseAdmin();
    if (!supabaseAdmin) return;
    const { data } = await supabaseAdmin
      .from("app_settings")
      .select("value")
      .eq("key", MISSING_LAW_HITS_KEY)
      .maybeSingle();
    const current: Record<string, number> =
      data?.value && typeof data.value === "object" && !Array.isArray(data.value)
        ? { ...(data.value as Record<string, number>) }
        : {};
    for (const t of titles) {
      const key = t.trim();
      if (!key) continue;
      current[key] = Number(current[key] || 0) + 1;
    }
    await supabaseAdmin.from("app_settings").upsert(
      {
        key: MISSING_LAW_HITS_KEY,
        value: current,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "key" },
    );
  } catch {
    // non-fatal telemetry
  }
}

/**
 * فحص حالة مفاتيح الذكاء الاصطناعي المعرّفة في متغيرات بيئة الخادم فقط (دون كشف القيم السرية)
 */
export function getServerAiKeyStatus(): ServerProviderStatus[] {
  const env = typeof process !== "undefined" ? process.env : {};
  const geminiConfigured = Boolean(
    env["GEMINI_API_KEY"]?.trim() ||
    env["GOOGLE_API_KEY"]?.trim() ||
    env["GOOGLE_GENERATIVE_AI_API_KEY"]?.trim(),
  );
  return [
    {
      id: "gemini",
      label: "Google Gemini AI (المحكمة والمستشار)",
      envVarName: "GEMINI_API_KEY",
      configured: geminiConfigured,
      defaultModel: AI_MODEL_IDS.geminiPrimary,
      capabilities: "نص + تحليل بصائر ومستندات بالصور + مخرجات JSON مهيكلة",
    },
    {
      id: "lovable",
      label: "Lovable AI Gateway (المستشار الذكي)",
      envVarName: "LOVABLE_API_KEY",
      configured: Boolean(env["LOVABLE_API_KEY"]?.trim()),
      defaultModel: AI_MODEL_IDS.lovableDefault,
      capabilities: "بث تفاعلي مباشر (Streaming) + بديل تلقائي للمحكمة",
    },
    {
      id: "openai",
      label: "OpenAI API (GPT-4o)",
      envVarName: "OPENAI_API_KEY",
      configured: Boolean(env["OPENAI_API_KEY"]?.trim()),
      defaultModel: AI_MODEL_IDS.openaiDefault,
      capabilities: "تحليل قانوني وصياغة أحكام JSON مهيكلة",
    },
  ];
}

export async function loadServerAiSettings(): Promise<LoadedServerAiSettings> {
  if (cachedSettings && Date.now() - cachedSettings.fetchedAt < SETTINGS_CACHE_TTL_MS) {
    return cachedSettings.data;
  }

  try {
    const { data, error } = await supabase
      .from("app_settings")
      .select("key,value")
      .in("key", [AI_CONFIG_KEYS.runtime, AI_CONFIG_KEYS.prompts]);

    if (error || !Array.isArray(data)) {
      return {
        runtime: { ...DEFAULT_AI_RUNTIME_CONFIG },
        prompts: { ...DEFAULT_AI_PROMPTS_CONFIG },
      };
    }

    const runtimeRow = data.find((r) => r.key === AI_CONFIG_KEYS.runtime);
    const promptsRow = data.find((r) => r.key === AI_CONFIG_KEYS.prompts);

    const loaded: LoadedServerAiSettings = {
      runtime: normalizeRuntimeConfig(runtimeRow?.value),
      prompts: normalizePromptsConfig(promptsRow?.value),
    };

    cachedSettings = { data: loaded, fetchedAt: Date.now() };
    return loaded;
  } catch {
    return {
      runtime: { ...DEFAULT_AI_RUNTIME_CONFIG },
      prompts: { ...DEFAULT_AI_PROMPTS_CONFIG },
    };
  }
}

async function loadServerProjectCorpus(): Promise<CachedProjectCorpus> {
  if (cachedCorpus && Date.now() - cachedCorpus.fetchedAt < CORPUS_CACHE_TTL_MS) {
    return cachedCorpus;
  }

  const [ksRes, contentRes, postsRes, videosRes, courtsRes] = await Promise.all([
    supabase
      .from("knowledge_sources")
      .select(
        "id,title,category,content,file_url,source_type,chunks_count,indexed,created_at,law_number,effective_date,amendment_status,jurisdiction_scope,source_citation,content_hash",
      )
      .eq("indexed", true)
      .order("created_at", { ascending: false })
      .limit(500),
    supabase
      .from("content")
      .select("id,title,description,category,type,file_url,visible")
      .eq("visible", true)
      .order("created_at", { ascending: false })
      .limit(300),
    supabase
      .from("posts")
      .select("id,title,content,author_name,created_at")
      .order("created_at", { ascending: false })
      .limit(150),
    supabase
      .from("videos")
      .select("id,title,description,video_url")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("judicial_entities")
      .select(
        "id,name,type_label,governorate,district,address,spatial_jurisdiction,specializations,working_hours,source_reference,verification_status,is_published,is_archived,public_notes",
      )
      .eq("is_published", true)
      .eq("is_archived", false)
      .limit(200),
  ]);

  const corpus: CachedProjectCorpus = {
    knowledgeSources: Array.isArray(ksRes.data) ? (ksRes.data as KnowledgeSourceRecord[]) : [],
    libraryContent: Array.isArray(contentRes.data)
      ? (contentRes.data as unknown as LibraryContentRow[])
      : [],
    mediaPosts: Array.isArray(postsRes.data) ? (postsRes.data as unknown as MediaPostRow[]) : [],
    mediaVideos: Array.isArray(videosRes.data)
      ? (videosRes.data as unknown as MediaVideoRow[])
      : [],
    judicialEntities: Array.isArray(courtsRes.data)
      ? (courtsRes.data as unknown as JudicialEntityRow[])
      : [],
    fetchedAt: Date.now(),
  };

  cachedCorpus = corpus;
  return corpus;
}

async function searchKnowledgeChunksRpc(
  query: string,
  matchLimit: number,
  preferredCategory?: string | null,
): Promise<
  Array<{
    chunk_id: string;
    source_id: string;
    chunk_index: number;
    title: string;
    category: string | null;
    source_type: string;
    content: string;
    law_number: string | null;
    article_number: string | null;
    source_citation: string | null;
    jurisdiction_scope: string;
    score: number;
  }>
> {
  if (typeof (supabase as { rpc?: unknown }).rpc !== "function") return [];
  try {
    const args: { query_text: string; match_limit?: number; filter_category?: string } = {
      query_text: query,
      match_limit: matchLimit,
    };
    if (preferredCategory && preferredCategory.trim()) {
      args.filter_category = preferredCategory.trim();
    }
    const { data, error } = await supabase.rpc("search_knowledge_chunks", args);
    if (error || !Array.isArray(data)) return [];
    return data;
  } catch {
    return [];
  }
}

export async function loadServerRagContext(
  query: string,
  enabled: boolean,
  topK = 4,
  preferredCategory?: string | null,
): Promise<RagRetrievalResult> {
  if (!enabled || !query.trim()) {
    return { matches: [], contextBlock: "" };
  }

  try {
    const rpcRows = await searchKnowledgeChunksRpc(query, topK, preferredCategory);
    if (rpcRows.length > 0) {
      const matches = rpcRows.slice(0, topK).map((row) => ({
        sourceId: row.source_id || row.chunk_id,
        title: row.title || "مرجع معرفي",
        category: row.category,
        excerpt: row.content,
        score: Number(row.score || 0),
        chunkIndex: Number(row.chunk_index || 0),
        articleNumber: row.article_number,
        lawNumber: row.law_number,
        jurisdictionScope: row.jurisdiction_scope,
      }));
      const contextBlock = matches
        .map(
          (m, idx) =>
            `[${idx + 1}] ${m.title}${m.category ? ` (${m.category})` : ""}:\n${m.excerpt}`,
        )
        .join("\n\n");
      return { matches, contextBlock };
    }

    const corpus = await loadServerProjectCorpus();
    if (corpus.knowledgeSources.length === 0) {
      return { matches: [], contextBlock: "" };
    }

    return retrieveRelevantKnowledge(query, corpus.knowledgeSources, topK, {
      preferredCategory,
      strictExcludeTitleOnly: true,
    });
  } catch {
    return { matches: [], contextBlock: "" };
  }
}

export async function loadUnifiedProjectRagContext(
  query: string,
  enabled: boolean,
  topK = DEFAULT_RAG_TOP_K,
  preferredCategory?: string | null,
  options?: { multiTurnQuery?: string; runtime?: Partial<AiRuntimeConfig> },
): Promise<UnifiedProjectRagResult> {
  const effectiveQuery = (options?.multiTurnQuery || query || "").trim();
  if (!enabled || !query.trim()) {
    return retrieveUnifiedProjectKnowledge({
      query: "",
      topK,
      includeStaticOfficial: false,
    });
  }

  try {
    // تشغيل إعادة صياغة السؤال الدارج اليمني + البحث الدلالي المتجهي بالتوازي على الخادم عند توفرهما
    let rewrittenQuery = "";
    let vectorMatches: Awaited<
      ReturnType<typeof import("@/lib/rag-hybrid.server").vectorSearchKnowledgeChunks>
    > = [];
    if (typeof process !== "undefined") {
      try {
        const { rewriteLegalQueryForSearch, vectorSearchKnowledgeChunks } =
          await import("@/lib/rag-hybrid.server");
        rewrittenQuery = await rewriteLegalQueryForSearch(query, options?.runtime);
        const vectorSeed =
          rewrittenQuery && rewrittenQuery !== query
            ? `${query} ${rewrittenQuery}`
            : effectiveQuery;
        vectorMatches = await vectorSearchKnowledgeChunks(vectorSeed, {
          topK: Math.max(topK + 4, 12),
          category: preferredCategory,
        });
      } catch {
        // التراجع الصامت إلى البحث الحرفي إذا لم تتوفر مفاتيح أو فهرس التضمين
      }
    }

    const rpcSearchText = rewrittenQuery || query;
    const [rpcRows, corpus] = await Promise.all([
      searchKnowledgeChunksRpc(rpcSearchText, Math.max(topK, 12), preferredCategory),
      loadServerProjectCorpus(),
    ]);

    const rpcKnowledgeSources: KnowledgeSourceRecord[] =
      rpcRows.length > 0
        ? rpcRows.map((r) => ({
            id: r.source_id || r.chunk_id,
            title: r.title,
            category: r.category,
            content: r.content,
            file_url: null,
            source_type: r.source_type,
            chunks_count: 1,
            indexed: true,
            created_at: null,
            law_number: r.law_number,
            jurisdiction_scope: r.jurisdiction_scope,
            source_citation: r.source_citation,
          }))
        : [];

    // دمج المصادر الحية حتى تظل عناوين "عنوان فقط" مرئية للتحذير فقط دون إشراكها في الاسترجاع
    const mergedKnowledgeSources =
      rpcKnowledgeSources.length > 0
        ? [
            ...rpcKnowledgeSources,
            ...corpus.knowledgeSources.filter(
              (ks) => !rpcKnowledgeSources.some((r) => r.id === ks.id),
            ),
          ]
        : corpus.knowledgeSources;

    const result = retrieveUnifiedProjectKnowledge({
      query: effectiveQuery,
      rewrittenQuery,
      category: preferredCategory,
      knowledgeSources: mergedKnowledgeSources,
      vectorMatches,
      libraryContent: corpus.libraryContent,
      mediaPosts: corpus.mediaPosts,
      mediaVideos: corpus.mediaVideos,
      judicialEntities: corpus.judicialEntities,
      includeStaticOfficial: true,
      strictExcludeTitleOnly: true,
      topK,
    });

    if (result.missingTitleOnlyLaws && result.missingTitleOnlyLaws.length > 0) {
      void recordMissingLawQueryHits(result.missingTitleOnlyLaws);
    }

    return result;
  } catch {
    // حتى لو تعذّر الاتصال بقاعدة البيانات، يعتمد المساعد على المراجع الرسمية الثابتة بالمشروع
    return retrieveUnifiedProjectKnowledge({
      query: effectiveQuery,
      category: preferredCategory,
      includeStaticOfficial: true,
      strictExcludeTitleOnly: true,
      topK,
    });
  }
}

export function buildComposedCourtPrompt(prompts: AiPromptsConfig, maxRounds = 3): string {
  return `أنت تدير محاكاة قاعة محكمة يمنية ثلاثية الأطراف تابعة لمنصة المستشار القانوني (مكتب المحامي عصام عبدالله مرفق — صنعاء).

الأطراف في كل جولة (عدا الافتتاح):
1. محامي الخصم الافتراضي (opponentReply):
${prompts.courtOpponentPrompt}
   - إذا كانت الجلسة في مرحلتها الافتتاحية قبل أول رد من المستخدم، يمكن أن يوجز دفعاً شكلياً تمهيدياً ليواجهه المستخدم.

2. فضيلة القاضي الافتراضي (judgeReply):
${prompts.courtJudgePrompt}
   - لا تعلن قفل باب المرافعة (isClosing=true) إلا بعد استيفاء ${maxRounds} أسئلة قضائية على الأقل (أو إعلان المستخدم الاكتفاء وطلب الحكم).

3. تحديث مؤشر قوة الموقف القضائي للمستخدم (caseStrength): رقم صحيح من 0 إلى 100 يعكس اتجاه الكفة بناءً على البينات والردود ودفوع الخصم، مع وصف مختصر في (strengthTrendLabel) من 3-6 كلمات.`;
}

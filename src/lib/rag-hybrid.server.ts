import {
  DEFAULT_GEMINI_MODEL,
  PUBLIC_GEMINI_RUNTIME_FALLBACKS,
  AI_MODEL_IDS,
  type AiRuntimeConfig,
} from "@/lib/ai-config";
import { buildEnvProviderPlan } from "@/lib/ai-provider-cascade.server";
import { isGeminiModelNotFoundError } from "@/lib/lovable-ai-gateway";
import {
  chunkLegalTextWithMetadata,
  classifyKnowledgeSourceStatus,
  computeContentHash,
  normalizeArabicText,
  type LegalChunkMetadata,
  type RagMatch,
} from "@/lib/rag-engine";
import { getPortableSupabaseAdmin } from "@/lib/server-env.server";

export const EMBEDDING_DIMENSION = 768;
export const GEMINI_EMBEDDING_MODEL = "gemini-embedding-2";
const GEMINI_EMBEDDING_CANDIDATES = [GEMINI_EMBEDDING_MODEL, "gemini-embedding-001"] as const;
const EMBEDDING_BATCH_SIZE = 16;

const YEMENI_COLLOQUIAL_PATTERNS: Array<[RegExp, string]> = [
  [/(?:فلوسي|سلفت|سلفة|دين قديم|اقرضت|أقرضت)/gi, "عقد القرض المطالبة بدين وإثباته والتقادم"],
  [/(?:صاحب البيت|المؤجر|الشقة|طردني|اخرجني|أخرجني)/gi, "عقد الإيجار الإخلاء والمستأجر والمؤجر"],
  [
    /(?:بصيرة|بصائر|أرضي|ارضى|اعتدى|بنى في ارضي)/gi,
    "الملكية العقارية البصيرة السجل العقاري الاعتداء",
  ],
  [/(?:المرة|زوجتي|زوجي|نكد|ضربني|طلاق للضرر|فسخ)/gi, "الأحوال الشخصية الفسخ للضرر الشقاق والنشوز"],
  [/(?:عيال|أطفال|حضانة|نفقة)/gi, "الحضانة والنفقة الشرعية قانون الأحوال الشخصية"],
  [/(?:ورث|ورثة|تركة|توفي|أخي يرفض قسمة)/gi, "المواريث وقسمة التركة الفروض والتعصيب"],
  [
    /(?:طردني من الشغل|فصلني|الشغل|صاحب العمل|راتبي)/gi,
    "قانون العمل الفصل التعسفي مكافأة نهاية الخدمة",
  ],
  [/(?:شيك طاير|شيك بدون رصيد|شيك مرتجع)/gi, "جريمة إصدار شيك بدون رصيد القانون التجاري والجزائي"],
  [/(?:بنك|فوائد|ربا|قرض بنكي)/gi, "قانون منع المعاملات الربوية الصيرفة الإسلامية صنعاء عدن"],
  [/(?:رسوم|كم الرسوم|قيد دعوى)/gi, "قرار الرسوم القضائية 41 لسنة 2025 صنعاء عدن"],
  [/(?:جاري|مشكلة مع جاري|أذى الجار)/gi, "مضار الجوار وحقوق الارتفاق القانون المدني"],
  [/(?:واتساب|رسائل|محادثات)/gi, "حجية المحررات والرسائل الإلكترونية وقانون الإثبات"],
  [/(?:دهس|حادث مروري|اصابة|إصابة)/gi, "الدية والأرش والحوادث المرورية"],
  [/(?:تشهير|سبني|فيسبوك|تواصل)/gi, "جريمة القذف والسب والتشهير والنشر الإلكتروني"],
];

/**
 * تحويل سريع حتمي للعبارات الدارجة اليمنية إلى مصطلحات فقهية وقانونية فصحى للبحث
 */
export function rewriteColloquialQueryDeterministic(query: string): string {
  const clean = (query || "").trim();
  if (!clean) return "";

  const additions: string[] = [];
  for (const [pattern, formal] of YEMENI_COLLOQUIAL_PATTERNS) {
    if (pattern.test(clean)) {
      additions.push(formal);
    }
    pattern.lastIndex = 0;
  }

  if (additions.length === 0) return clean;
  return `${clean} (${additions.join(" ؛ ")})`;
}

/**
 * إعادة صياغة سؤال المستخدم (اللهجة اليمنية/السؤال العامي) إلى استعلام بحثي فصيح مع حفظ المعنى
 * يبدأ بمتغيرات البيئة أولاً ثم يتراجع لقاعدة البيانات، وأخيراً للتوسيع الحتمي عند عدم التوفر.
 */
export async function rewriteLegalQueryForSearch(
  query: string,
  runtime?: Partial<AiRuntimeConfig>,
): Promise<string> {
  const clean = (query || "").trim();
  if (!clean || clean.length < 6) return clean;

  const deterministic = rewriteColloquialQueryDeterministic(clean);
  const plan = buildEnvProviderPlan({
    prefer: runtime?.primaryProvider,
    defaultOrder: ["gemini", "lovable", "openai"],
  });

  const prompt = `حوّل السؤال القانوني التالي إلى استعلام بحثي موجز (سطر واحد، 6-14 كلمة عربية فصحى فقط) يحوي المصطلحات القانونية اليمنية المقابلة دون شرح أو مقدمات:\n${clean}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3200);

  const tryRewriteWithKey = async (
    provider: "gemini" | "lovable" | "openai",
    apiKey: string,
  ): Promise<string | null> => {
    if (provider === "gemini") {
      const { GoogleGenAI } = await import("@google/genai");
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { "User-Agent": "aistudio-build" } },
      });
      const rewriteModels = [DEFAULT_GEMINI_MODEL, ...PUBLIC_GEMINI_RUNTIME_FALLBACKS];
      for (let mIdx = 0; mIdx < rewriteModels.length; mIdx += 1) {
        try {
          const res = await ai.models.generateContent({
            model: rewriteModels[mIdx]!,
            config: {
              maxOutputTokens: 80,
              temperature: 0,
            },
            contents: prompt,
          });
          const out = (res.text || "").replace(/\s+/g, " ").trim();
          if (out && out.length >= 4 && out.length <= 220) {
            return `${out} ${deterministic !== clean ? deterministic : ""}`.trim();
          }
          break;
        } catch (err) {
          if (isGeminiModelNotFoundError(err) && mIdx < rewriteModels.length - 1) {
            continue;
          }
          break;
        }
      }
      return null;
    }

    const endpoint =
      provider === "lovable"
        ? "https://ai.gateway.lovable.dev/v1/chat/completions"
        : "https://api.openai.com/v1/chat/completions";
    const model = provider === "lovable" ? AI_MODEL_IDS.lovableLightChat : AI_MODEL_IDS.openaiLight;

    const res = await fetch(endpoint, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: prompt }],
        temperature: 0,
        max_tokens: 70,
      }),
    });
    if (res.ok) {
      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const out = (json.choices?.[0]?.message?.content || "").replace(/\s+/g, " ").trim();
      if (out && out.length >= 4 && out.length <= 220) {
        return `${out} ${deterministic !== clean ? deterministic : ""}`.trim();
      }
    }
    return null;
  };

  try {
    for (const candidate of plan.envCandidates) {
      const rewritten = await tryRewriteWithKey(candidate.provider, candidate.apiKey);
      if (rewritten) return rewritten;
    }
  } catch {
    // تراجع آمن إلى التوسيع الحتمي دون إبطاء الاستجابة
  } finally {
    clearTimeout(timeout);
  }

  return deterministic;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeEmbeddingVector(
  values: unknown,
  targetDims = EMBEDDING_DIMENSION,
): number[] | null {
  if (!Array.isArray(values) || values.length === 0) return null;
  if (values.length === targetDims) {
    return values.map((v) => Number(v) || 0);
  }
  return null;
}

/**
 * توليد متجهات التضمين الدلالي (Embeddings 768-dim) دفعياً مع إعادة المحاولة عبر Gemini أو Lovable AI أو OpenAI
 */
export async function generateEmbeddingsBatch(texts: string[]): Promise<Array<number[] | null>> {
  const cleanTexts = texts.map((t) => (t || "").trim().slice(0, 6000));
  if (cleanTexts.length === 0) return [];

  const plan = buildEnvProviderPlan({
    defaultOrder: ["gemini", "lovable", "openai"],
  });

  const nonEmptyItems = cleanTexts
    .map((text, index) => ({ text, index }))
    .filter((item) => Boolean(item.text));
  if (nonEmptyItems.length === 0) return cleanTexts.map(() => null);

  const tryEmbedWithCandidate = async (
    provider: "gemini" | "lovable" | "openai",
    apiKey: string,
  ): Promise<Array<number[] | null> | null> => {
    const results: Array<number[] | null> = new Array(cleanTexts.length).fill(null);

    if (provider === "gemini") {
      const { GoogleGenAI } = await import("@google/genai");
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { "User-Agent": "aistudio-build" } },
      });

      let activeEmbeddingModelIdx = 0;
      let fatalAuthError = false;

      for (let start = 0; start < nonEmptyItems.length; start += EMBEDDING_BATCH_SIZE) {
        if (fatalAuthError) break;
        const batch = nonEmptyItems.slice(start, start + EMBEDDING_BATCH_SIZE);
        let attempt = 0;
        let batchSucceeded = false;

        while (attempt < 3 && activeEmbeddingModelIdx < GEMINI_EMBEDDING_CANDIDATES.length) {
          const embeddingModel = GEMINI_EMBEDDING_CANDIDATES[activeEmbeddingModelIdx]!;
          try {
            // تمرير كل عنصر بصيغة Content منفصلة لضمان استرجاع متجه لكل نص في الدفعة
            const response = await ai.models.embedContent({
              model: embeddingModel,
              contents: batch.map((b) => ({ parts: [{ text: b.text }] })),
              config: {
                outputDimensionality: EMBEDDING_DIMENSION,
              },
            });
            const embs =
              (response as { embeddings?: Array<{ values?: unknown }> }).embeddings ?? [];
            if (embs.length === batch.length) {
              batch.forEach((b, idx) => {
                const vec = normalizeEmbeddingVector(embs[idx]?.values);
                if (vec) results[b.index] = vec;
              });
              batchSucceeded = true;
              break;
            }
            // عند عدم تطابق العدد نحاول التضمين الفردي لعناصر الدفعة
            break;
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err ?? "");
            if (/\b401\b|\b403\b|PERMISSION_DENIED|API_KEY_INVALID|UNAUTHENTICATED/i.test(msg)) {
              fatalAuthError = true;
              break;
            }
            if (
              isGeminiModelNotFoundError(err) &&
              activeEmbeddingModelIdx < GEMINI_EMBEDDING_CANDIDATES.length - 1
            ) {
              activeEmbeddingModelIdx += 1;
              continue;
            }
            attempt += 1;
            if (attempt < 3 && /\b429\b|\b503\b|RESOURCE_EXHAUSTED|rate/i.test(msg)) {
              await sleep(450 * attempt);
              continue;
            }
            break;
          }
        }

        if (
          !batchSucceeded &&
          !fatalAuthError &&
          activeEmbeddingModelIdx < GEMINI_EMBEDDING_CANDIDATES.length
        ) {
          for (const item of batch) {
            if (fatalAuthError) break;
            for (let itemTry = 0; itemTry < 2; itemTry += 1) {
              try {
                const singleRes = await ai.models.embedContent({
                  model: GEMINI_EMBEDDING_CANDIDATES[activeEmbeddingModelIdx]!,
                  contents: item.text,
                  config: { outputDimensionality: EMBEDDING_DIMENSION },
                });
                const vec = normalizeEmbeddingVector(
                  (singleRes as { embeddings?: Array<{ values?: unknown }> }).embeddings?.[0]
                    ?.values ??
                    (singleRes as { embedding?: { values?: unknown } }).embedding?.values,
                );
                if (vec) results[item.index] = vec;
                break;
              } catch (itemErr) {
                const itemMsg = itemErr instanceof Error ? itemErr.message : String(itemErr ?? "");
                if (
                  /\b401\b|\b403\b|PERMISSION_DENIED|API_KEY_INVALID|UNAUTHENTICATED/i.test(itemMsg)
                ) {
                  fatalAuthError = true;
                  break;
                }
                if (itemTry === 0) await sleep(350);
              }
            }
          }
        }
      }
      return results.some(Boolean) ? results : null;
    }

    const endpoint =
      provider === "lovable"
        ? "https://ai.gateway.lovable.dev/v1/embeddings"
        : "https://api.openai.com/v1/embeddings";
    const embeddingModels =
      provider === "lovable"
        ? ["openai/text-embedding-3-small", "text-embedding-3-small"]
        : ["text-embedding-3-small"];

    for (const embModel of embeddingModels) {
      let modelSupported = true;
      for (let start = 0; start < nonEmptyItems.length; start += EMBEDDING_BATCH_SIZE) {
        const batch = nonEmptyItems.slice(start, start + EMBEDDING_BATCH_SIZE);
        let attempt = 0;
        while (attempt < 3) {
          try {
            const res = await fetch(endpoint, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${apiKey}`,
              },
              body: JSON.stringify({
                model: embModel,
                input: batch.map((b) => b.text),
                dimensions: EMBEDDING_DIMENSION,
              }),
            });
            if (res.ok) {
              const json = (await res.json()) as {
                data?: Array<{ index: number; embedding?: unknown }>;
              };
              for (const entry of json.data ?? []) {
                const target = batch[entry.index];
                const vec = normalizeEmbeddingVector(entry.embedding);
                if (target && vec) {
                  results[target.index] = vec;
                }
              }
              break;
            }
            if (res.status === 404 || res.status === 400) {
              modelSupported = false;
              break;
            }
            if ((res.status === 429 || res.status >= 500) && attempt < 2) {
              attempt += 1;
              await sleep(450 * attempt);
              continue;
            }
            break;
          } catch {
            attempt += 1;
            if (attempt < 3) await sleep(400 * attempt);
          }
        }
        if (!modelSupported) break;
      }
      if (results.some(Boolean)) return results;
    }
    return null;
  };

  for (const candidate of plan.envCandidates) {
    const out = await tryEmbedWithCandidate(candidate.provider, candidate.apiKey);
    if (out) return out;
  }

  return cleanTexts.map(() => null);
}

/**
 * البحث الدلالي عبر pgvector في جدول knowledge_chunks (يتراجع بهدوء لـ [] إذا لم تُفعَّل الدالة بعد)
 */
export async function vectorSearchKnowledgeChunks(
  query: string,
  options?: { topK?: number; category?: string | null },
): Promise<RagMatch[]> {
  const clean = (query || "").trim();
  if (!clean) return [];

  const [embedding] = await generateEmbeddingsBatch([clean]);
  if (!embedding) return [];

  try {
    const supabaseAdmin = await getPortableSupabaseAdmin();
    if (!supabaseAdmin) return [];
    const vectorLiteral = `[${embedding.join(",")}]`;
    const { data, error } = await (
      supabaseAdmin as unknown as {
        rpc: (
          fn: string,
          args: Record<string, unknown>,
        ) => Promise<{ data: unknown; error: { message?: string } | null }>;
      }
    ).rpc("match_knowledge_chunks_vector", {
      query_embedding: vectorLiteral,
      match_limit: Math.max(4, options?.topK ?? 12),
      filter_category: options?.category?.trim() || null,
    });

    if (error || !Array.isArray(data)) return [];

    return data
      .filter((row): row is Record<string, unknown> => Boolean(row && typeof row === "object"))
      .map((row) => ({
        sourceId: String(row["source_id"] || row["chunk_id"] || ""),
        title: String(row["title"] || "مرجع قاعدة المعرفة"),
        category: typeof row["category"] === "string" ? row["category"] : null,
        excerpt: String(row["content"] || ""),
        score: Number(row["similarity"] ?? row["score"] ?? 0),
        chunkIndex: Number(row["chunk_index"] ?? 0),
        articleNumber: typeof row["article_number"] === "string" ? row["article_number"] : null,
        sectionHeading: typeof row["chapter_title"] === "string" ? row["chapter_title"] : null,
        lawNumber: typeof row["law_number"] === "string" ? row["law_number"] : null,
        jurisdictionScope:
          typeof row["jurisdiction_scope"] === "string" ? row["jurisdiction_scope"] : null,
        retrievalMethod: "vector" as const,
      }))
      .filter((m) => Boolean(m.sourceId && m.excerpt));
  } catch {
    return [];
  }
}

export interface ExistingKnowledgeChunkHashRow {
  content_hash?: string | null;
  metadata?: unknown;
  embedding?: unknown;
}

/**
 * مقارنة بصمة كل مقطع (content_hash) لتفادي إعادة استدعاء التضمين للمقاطع غير المتغيرة
 */
export function partitionChunksByContentHash(
  chunks: LegalChunkMetadata[],
  existingRows: ExistingKnowledgeChunkHashRow[],
): {
  cachedEmbeddingByHash: Map<string, string>;
  chunksNeedingEmbedding: LegalChunkMetadata[];
  reusedChunks: number;
} {
  const cachedEmbeddingByHash = new Map<string, string>();
  for (const row of existingRows || []) {
    const meta =
      row.metadata && typeof row.metadata === "object" && !Array.isArray(row.metadata)
        ? (row.metadata as Record<string, unknown>)
        : null;
    const hash =
      (typeof row.content_hash === "string" && row.content_hash.trim()) ||
      (typeof meta?.["contentHash"] === "string" && meta["contentHash"].trim()) ||
      "";
    const embStr =
      typeof row.embedding === "string" && row.embedding.trim()
        ? row.embedding.trim()
        : Array.isArray(row.embedding) && row.embedding.length > 0
          ? `[${row.embedding.join(",")}]`
          : "";
    if (hash && embStr) {
      cachedEmbeddingByHash.set(hash, embStr);
    }
  }

  const chunksNeedingEmbedding: LegalChunkMetadata[] = [];
  let reusedChunks = 0;

  for (const chunk of chunks) {
    if (cachedEmbeddingByHash.has(chunk.contentHash)) {
      reusedChunks += 1;
    } else {
      chunksNeedingEmbedding.push(chunk);
    }
  }

  return { cachedEmbeddingByHash, chunksNeedingEmbedding, reusedChunks };
}

export interface ReindexSingleSourceResult {
  ok: boolean;
  sourceId: string;
  title: string;
  status: "indexed" | "skipped_unchanged" | "cleared_stub" | "error";
  chunksWritten: number;
  embeddedChunks: number;
  reusedChunks?: number;
  error?: string;
}

/**
 * إعادة تقسيم وتضمين مصدر واحد وحفظ مقاطعه في knowledge_chunks مع تجنب إعادة تضمين المقاطع غير المتغيرة (عبر content_hash)
 */
export async function reindexSingleSourceServer(
  sourceId: string,
  options?: { force?: boolean },
): Promise<ReindexSingleSourceResult> {
  try {
    const supabaseAdmin = await getPortableSupabaseAdmin();
    if (!supabaseAdmin) {
      return {
        ok: false,
        sourceId,
        title: "",
        status: "error",
        chunksWritten: 0,
        embeddedChunks: 0,
        reusedChunks: 0,
        error: "تعذر الاتصال بقاعدة البيانات بصلاحية الخادم.",
      };
    }
    const { data: source, error: fetchError } = await supabaseAdmin
      .from("knowledge_sources")
      .select("id,title,content,category,indexed,content_hash,law_number,jurisdiction_scope")
      .eq("id", sourceId)
      .maybeSingle();

    if (fetchError || !source) {
      return {
        ok: false,
        sourceId,
        title: "",
        status: "error",
        chunksWritten: 0,
        embeddedChunks: 0,
        reusedChunks: 0,
        error: fetchError?.message || "المصدر غير موجود في قاعدة البيانات.",
      };
    }

    const title = (source.title || "مرجع قانوني").trim();
    const content = (source.content || "").trim();
    const completeness = classifyKnowledgeSourceStatus({ title, content });
    const nextHash = computeContentHash(`${title}\n${content}`);

    if (completeness === "title_only" || !content) {
      await supabaseAdmin.from("knowledge_chunks").delete().eq("source_id", sourceId);
      await supabaseAdmin
        .from("knowledge_sources")
        .update({
          chunks_count: 0,
          content_hash: nextHash,
        })
        .eq("id", sourceId);

      return {
        ok: true,
        sourceId,
        title,
        status: "cleared_stub",
        chunksWritten: 0,
        embeddedChunks: 0,
        reusedChunks: 0,
      };
    }

    const chunks = chunkLegalTextWithMetadata(content, { lawName: title });

    let existingRows: ExistingKnowledgeChunkHashRow[] = [];
    if (!options?.force) {
      const { data: chunkRows, error: chunkQueryErr } = await supabaseAdmin
        .from("knowledge_chunks")
        .select("content_hash,metadata,embedding")
        .eq("source_id", sourceId);
      if (chunkQueryErr) {
        // توافق تلقائي إذا لم يُضَف عمود content_hash على knowledge_chunks بعد
        const fallbackRes = await supabaseAdmin
          .from("knowledge_chunks")
          .select("metadata,embedding")
          .eq("source_id", sourceId);
        existingRows = Array.isArray(fallbackRes.data)
          ? (fallbackRes.data as ExistingKnowledgeChunkHashRow[])
          : [];
      } else {
        existingRows = Array.isArray(chunkRows)
          ? (chunkRows as ExistingKnowledgeChunkHashRow[])
          : [];
      }
    }

    const { cachedEmbeddingByHash, chunksNeedingEmbedding, reusedChunks } = options?.force
      ? {
          cachedEmbeddingByHash: new Map<string, string>(),
          chunksNeedingEmbedding: chunks,
          reusedChunks: 0,
        }
      : partitionChunksByContentHash(chunks, existingRows);

    if (
      !options?.force &&
      source.content_hash === nextHash &&
      existingRows.length === chunks.length &&
      chunksNeedingEmbedding.length === 0
    ) {
      return {
        ok: true,
        sourceId,
        title,
        status: "skipped_unchanged",
        chunksWritten: chunks.length,
        embeddedChunks: 0,
        reusedChunks,
      };
    }

    const embeddingInputs = chunksNeedingEmbedding.map(
      (c) =>
        `${title}${c.articleNumber ? ` - المادة ${c.articleNumber}` : ""}${c.sectionHeading ? ` - ${c.sectionHeading}` : ""}\n${c.content}`,
    );

    const newEmbeddings =
      embeddingInputs.length > 0 ? await generateEmbeddingsBatch(embeddingInputs) : [];
    const newEmbeddingByHash = new Map<string, string>();
    let newlyEmbedded = 0;
    chunksNeedingEmbedding.forEach((chunk, idx) => {
      const vec = newEmbeddings[idx];
      if (vec) {
        newlyEmbedded += 1;
        newEmbeddingByHash.set(chunk.contentHash, `[${vec.join(",")}]`);
      }
    });

    await supabaseAdmin.from("knowledge_chunks").delete().eq("source_id", sourceId);

    const buildRows = (includeExtendedColumns: boolean) =>
      chunks.map((chunk) => {
        const reusedVec = cachedEmbeddingByHash.get(chunk.contentHash) ?? null;
        const freshVec = newEmbeddingByHash.get(chunk.contentHash) ?? null;
        const base = {
          source_id: sourceId,
          chunk_index: chunk.chunkIndex,
          content: chunk.content,
          normalized_content: normalizeArabicText(chunk.content),
          article_number: chunk.articleNumber,
          chapter_title: chunk.sectionHeading,
          token_count: chunk.tokenCount,
          embedding: reusedVec ?? freshVec,
          metadata: {
            lawName: chunk.lawName,
            contentHash: chunk.contentHash,
            partTitle: chunk.partTitle ?? null,
            chapterTitle: chunk.chapterTitle ?? null,
            isStatute: chunk.isStatute,
            lawNumber: source.law_number ?? null,
            jurisdictionScope: source.jurisdiction_scope ?? null,
          },
        };
        if (!includeExtendedColumns) return base;
        return {
          ...base,
          law_name: chunk.lawName,
          content_hash: chunk.contentHash,
        };
      });

    const rows = buildRows(true);
    let useLegacyColumnsOnly = false;

    if (rows.length > 0) {
      for (let i = 0; i < rows.length; i += 40) {
        const slice = useLegacyColumnsOnly
          ? buildRows(false).slice(i, i + 40)
          : rows.slice(i, i + 40);
        const { error: insertErr } = await supabaseAdmin.from("knowledge_chunks").insert(slice);
        if (insertErr) {
          if (
            !useLegacyColumnsOnly &&
            /(?:law_name|content_hash|column.*does not exist)/i.test(insertErr.message || "")
          ) {
            useLegacyColumnsOnly = true;
            const retrySlice = buildRows(false).slice(i, i + 40);
            const retryRes = await supabaseAdmin.from("knowledge_chunks").insert(retrySlice);
            if (!retryRes.error) continue;
            return {
              ok: false,
              sourceId,
              title,
              status: "error",
              chunksWritten: i,
              embeddedChunks: newlyEmbedded,
              reusedChunks,
              error: retryRes.error.message,
            };
          }
          return {
            ok: false,
            sourceId,
            title,
            status: "error",
            chunksWritten: i,
            embeddedChunks: newlyEmbedded,
            reusedChunks,
            error: insertErr.message,
          };
        }
      }
    }

    await supabaseAdmin
      .from("knowledge_sources")
      .update({
        chunks_count: rows.length,
        content_hash: nextHash,
        indexed: true,
      })
      .eq("id", sourceId);

    return {
      ok: true,
      sourceId,
      title,
      status: "indexed",
      chunksWritten: rows.length,
      embeddedChunks: newlyEmbedded,
      reusedChunks,
    };
  } catch (err) {
    return {
      ok: false,
      sourceId,
      title: "",
      status: "error",
      chunksWritten: 0,
      embeddedChunks: 0,
      reusedChunks: 0,
      error: err instanceof Error ? err.message : "تعذرت فهرسة المصدر.",
    };
  }
}

export interface ReindexBatchResult {
  ok: boolean;
  totalSources: number;
  processedInBatch: number;
  indexed: number;
  skipped: number;
  clearedStubs: number;
  failed: number;
  embeddedChunks: number;
  nextOffset: number;
  done: boolean;
  details: ReindexSingleSourceResult[];
}

/**
 * إعادة فهرسة المكتبة على دفعات متتالية لدعم شريط التقدم وتفادي مهلة الطلبات الطويلة
 */
export async function reindexLibraryBatchServer(options?: {
  offset?: number;
  batchSize?: number;
  force?: boolean;
}): Promise<ReindexBatchResult> {
  const offset = Math.max(0, options?.offset ?? 0);
  const batchSize = Math.max(1, Math.min(20, options?.batchSize ?? 8));

  const supabaseAdmin = await getPortableSupabaseAdmin();
  if (!supabaseAdmin) {
    return {
      ok: false,
      totalSources: 0,
      processedInBatch: 0,
      indexed: 0,
      skipped: 0,
      clearedStubs: 0,
      failed: 0,
      embeddedChunks: 0,
      nextOffset: offset,
      done: true,
      details: [],
    };
  }
  const { data: allSources, error } = await supabaseAdmin
    .from("knowledge_sources")
    .select("id")
    .order("created_at", { ascending: true })
    .limit(1000);

  if (error || !Array.isArray(allSources)) {
    return {
      ok: false,
      totalSources: 0,
      processedInBatch: 0,
      indexed: 0,
      skipped: 0,
      clearedStubs: 0,
      failed: 0,
      embeddedChunks: 0,
      nextOffset: offset,
      done: true,
      details: [],
    };
  }

  const totalSources = allSources.length;
  const batchIds = allSources.slice(offset, offset + batchSize).map((r) => r.id);

  const details: ReindexSingleSourceResult[] = [];
  let indexed = 0;
  let skipped = 0;
  let clearedStubs = 0;
  let failed = 0;
  let embeddedChunks = 0;

  for (const id of batchIds) {
    const res = await reindexSingleSourceServer(id, { force: options?.force });
    details.push(res);
    embeddedChunks += res.embeddedChunks;
    if (!res.ok) failed += 1;
    else if (res.status === "indexed") indexed += 1;
    else if (res.status === "skipped_unchanged") skipped += 1;
    else if (res.status === "cleared_stub") clearedStubs += 1;
  }

  const nextOffset = Math.min(totalSources, offset + batchIds.length);
  return {
    ok: true,
    totalSources,
    processedInBatch: batchIds.length,
    indexed,
    skipped,
    clearedStubs,
    failed,
    embeddedChunks,
    nextOffset,
    done: nextOffset >= totalSources || batchIds.length === 0,
    details,
  };
}

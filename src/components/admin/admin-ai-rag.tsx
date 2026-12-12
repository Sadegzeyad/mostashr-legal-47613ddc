import { AdminLegalNotebooks } from "./admin-legal-notebooks";
import { AiProviderCredentials } from "./ai-provider-credentials";
import { AdminAiBenchmark } from "./admin-ai-benchmark";
import { AdminRagCleanupPanel } from "./admin-rag-cleanup";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { authJsonHeaders } from "@/lib/auth-headers";
import {
  Activity,
  ArrowUp,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Cpu,
  Database,
  FileUp,
  History,
  Loader2,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  AI_CONFIG_KEYS,
  AI_PROMPT_PRESETS,
  AVAILABLE_AI_MODELS,
  AI_MODEL_IDS,
  DEFAULT_AI_PROMPTS_CONFIG,
  DEFAULT_AI_RUNTIME_CONFIG,
  KNOWLEDGE_CATEGORIES,
  MAX_PROMPT_HISTORY_ENTRIES,
  PROMPT_FIELD_DESCRIPTORS,
  appendPromptHistory,
  normalizePromptHistory,
  normalizePromptsConfig,
  normalizeRuntimeConfig,
  type AiPromptKey,
  type AiPromptsConfig,
  type AiProviderPreference,
  type AiRuntimeConfig,
  type PromptFieldDescriptor,
  type PromptHistoryEntry,
} from "@/lib/ai-config";
import {
  invalidateAdminAiCache,
  reindexSingleSourceFn,
  testAdminPrompt,
} from "@/lib/admin-ai-tools.functions";
import {
  chunkLegalText,
  chunkLegalTextWithMetadata,
  type KnowledgeSourceRecord,
} from "@/lib/rag-engine";
import { RAG_HYBRID_AND_BENCHMARK_SQL } from "@/lib/rag-sql-blueprint";
import { YEMENI_STATUTE_ARTICLES } from "@/lib/yemeni-legal-rag";
import {
  buildProjectRagSyncCandidates,
  buildStaticOfficialProjectSources,
  retrieveUnifiedProjectKnowledge,
  type JudicialEntityRow,
  type LibraryContentRow,
  type MediaPostRow,
} from "@/lib/project-knowledge-rag";
import {
  WORD_FILE_ACCEPT,
  extractWordDocumentText,
  isWordDocumentFile,
} from "@/lib/word-document-extractor";
import type { VerifiedLegalCitation } from "@/lib/virtual-court-types";
import { scrollToFirstError } from "@/lib/form-feedback";
import {
  FIELD_ERROR_RING,
  FieldErrorText,
  InlineFeedbackBanner,
} from "@/components/ui/action-feedback";
import {
  ADMIN_BTN_PRIMARY_CLS,
  ADMIN_BTN_SECONDARY_CLS,
  ADMIN_INPUT_CLS,
  ADMIN_SELECT_CLS,
  ADMIN_SELECTED_CARD_CLS,
  ADMIN_SELECTED_ROW_CLS,
  ADMIN_TEXTAREA_CLS,
  AdminEmptyState,
  AdminInlineConfirm,
  AdminPanel,
  AdminSelectedIndicator,
  AdminStatusText,
  AdminStickyFormBar,
  scrollWorkspaceIntoView,
  useScrollIntoViewOnChange,
  type AdminFormFeedback,
} from "@/components/admin/admin-ui";

interface ProviderStatusItem {
  id: "gemini" | "lovable" | "openai";
  label: string;
  envVarName: string;
  configured: boolean;
  defaultModel: string;
  capabilities: string;
}

type TestablePromptKey = Exclude<AiPromptKey, "courtEvidenceVisionPrompt">;

const PROMPT_GROUP_TABS: Array<{
  id: "all" | PromptFieldDescriptor["group"];
  label: string;
}> = [
  { id: "all", label: "جميع الوكلاء (9)" },
  { id: "court_primary", label: "القضاء والخصومة والحكم (3)" },
  { id: "court_appeal", label: "الاستئناف (2)" },
  { id: "court_support", label: "التحليل والمستشار والأدلة (3)" },
  { id: "advisor", label: "المستشار العام (1)" },
];

const SANDBOX_SAMPLES: Array<{ label: string; category: string; query: string }> = [
  {
    label: "بصيرة غير معمدة",
    category: "عقار وملكية",
    query:
      "اشترى موكلي قطعة أرض في صنعاء بموجب بصيرة محررة بخط أمين شرعي قبل سنتين دون تعميد في قلم التوثيق، والآن ينكر البائع البيع ويدفع بعدم رسمية البصيرة.",
  },
  {
    label: "شرط تحكيم",
    category: "تجاري وشركات",
    query:
      "أقام المدعي دعوى مطالبة مالية بمبلغ 5 مليون ريال عن عقد مقاولات يتضمن شرطاً صريحاً بإحالة أي نزاع للتحكيم، وقد دفع المدعى عليه بشرط التحكيم قبل إبداء أي طلب في الموضوع.",
  },
  {
    label: "فصل تعسفي",
    category: "عمل وتأمينات",
    query:
      "عمل موظف لدى شركة خاصة لمدة 4 سنوات بعقد عمل محدد الأجر وتم فصله شفوياً دون إنذار أو تحقيق أو صرف مستحقات نهاية الخدمة.",
  },
];

export function AdminAiRagManager() {
  const qc = useQueryClient();
  const callInvalidateCache = useServerFn(invalidateAdminAiCache);
  const callTestPrompt = useServerFn(testAdminPrompt);
  const callReindexSingle = useServerFn(reindexSingleSourceFn);
  const [providerModels, setProviderModels] = useState<Record<string, string[]>>({});
  const [showVectorSql, setShowVectorSql] = useState(false);
  const [copiedVectorSql, setCopiedVectorSql] = useState(false);

  const [subTab, setSubTab] = useState<"runtime" | "prompts" | "rag" | "benchmark" | "notebooks">("runtime");

  // 1. حالة مفاتيح البيئة على الخادم (بدون إدخال أو كشف مفاتيح سرية في الواجهة)
  const serverStatusQuery = useQuery({
    queryKey: ["admin-ai-server-status"],
    queryFn: async (): Promise<{
      providers: ProviderStatusItem[];
      activeProvidersCount: number;
    }> => {
      try {
        const res = await fetch("/api/ai-status", { headers: await authJsonHeaders() });
        if (!res.ok) throw new Error("Failed");
        return (await res.json()) as {
          providers: ProviderStatusItem[];
          activeProvidersCount: number;
        };
      } catch {
        return {
          providers: [
            {
              id: "gemini",
              label: "Google Gemini AI (المحكمة والمستشار)",
              envVarName: "GEMINI_API_KEY",
              configured: false,
              defaultModel: AI_MODEL_IDS.geminiPrimary,
              capabilities: "تحليل البصائر والصور + مخرجات JSON",
            },
            {
              id: "lovable",
              label: "Lovable AI Gateway (المستشار الذكي)",
              envVarName: "LOVABLE_API_KEY",
              configured: false,
              defaultModel: AI_MODEL_IDS.lovableDefault,
              capabilities: "بث تفاعلي مباشر (Streaming)",
            },
            {
              id: "openai",
              label: "OpenAI API (GPT-4o)",
              envVarName: "OPENAI_API_KEY",
              configured: false,
              defaultModel: AI_MODEL_IDS.openaiDefault,
              capabilities: "صياغة قانونية ومخرجات مهيكلة",
            },
          ],
          activeProvidersCount: 0,
        };
      }
    },
  });

  // 2. قراءة إعدادات AI والبرومبت وسجل النسخ من app_settings
  const settingsQuery = useQuery({
    queryKey: ["admin-ai-app-settings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("app_settings")
        .select("key,value,updated_at")
        .in("key", [AI_CONFIG_KEYS.runtime, AI_CONFIG_KEYS.prompts, AI_CONFIG_KEYS.promptHistory]);
      if (error) return [];
      return data ?? [];
    },
  });

  // 3. قراءة مصادر المعرفة من knowledge_sources
  const knowledgeQuery = useQuery({
    queryKey: ["admin-knowledge-sources"],
    queryFn: async (): Promise<KnowledgeSourceRecord[]> => {
      const ordered = supabase
        .from("knowledge_sources")
        .select("*")
        .order("created_at", { ascending: false });
      const { data, error } =
        typeof (ordered as { limit?: unknown }).limit === "function"
          ? await ordered.limit(250)
          : await ordered;
      if (error) throw error;
      return (data as KnowledgeSourceRecord[]) ?? [];
    },
  });

  // 4. قراءة مصادر المشروع الإضافية (مكتبة القوانين والأبحاث + المنشورات + دليل المحاكم) للمعاينة والمزامنة
  const projectCorpusQuery = useQuery({
    queryKey: ["admin-rag-project-corpus"],
    queryFn: async (): Promise<{
      libraryContent: LibraryContentRow[];
      mediaPosts: MediaPostRow[];
      judicialEntities: JudicialEntityRow[];
    }> => {
      try {
        const contentOrdered = supabase
          .from("content")
          .select("id,title,description,category,type,file_url,visible")
          .order("created_at", { ascending: false });
        const postsOrdered = supabase
          .from("posts")
          .select("id,title,content,author_name,created_at")
          .order("created_at", { ascending: false });
        const courtsOrdered = supabase
          .from("judicial_entities")
          .select(
            "id,name,type_label,governorate,district,address,spatial_jurisdiction,specializations,working_hours,source_reference,verification_status,is_published,is_archived,public_notes",
          )
          .order("order_num", { ascending: true });

        const [contentRes, postsRes, courtsRes] = await Promise.all([
          typeof (contentOrdered as { limit?: unknown }).limit === "function"
            ? contentOrdered.limit(250)
            : contentOrdered,
          typeof (postsOrdered as { limit?: unknown }).limit === "function"
            ? postsOrdered.limit(200)
            : postsOrdered,
          typeof (courtsOrdered as { limit?: unknown }).limit === "function"
            ? courtsOrdered.limit(250)
            : courtsOrdered,
        ]);

        const libraryContent = (
          Array.isArray(contentRes.data) ? (contentRes.data as unknown as LibraryContentRow[]) : []
        ).filter((r) => r.visible !== false);

        const mediaPosts = Array.isArray(postsRes.data)
          ? (postsRes.data as unknown as MediaPostRow[])
          : [];

        const judicialEntities = (
          Array.isArray(courtsRes.data) ? (courtsRes.data as unknown as JudicialEntityRow[]) : []
        ).filter((e) => e.is_published !== false && e.is_archived !== true);

        return { libraryContent, mediaPosts, judicialEntities };
      } catch {
        return { libraryContent: [], mediaPosts: [], judicialEntities: [] };
      }
    },
  });

  const [runtime, setRuntime] = useState<AiRuntimeConfig>(DEFAULT_AI_RUNTIME_CONFIG);
  const modelOptions = [
    ...AVAILABLE_AI_MODELS,
    ...Object.entries(providerModels).flatMap(([provider, models]) =>
      models.map((id) => ({ id, label: `${provider}: ${id}` })),
    ),
    ...[runtime.advisorModel, runtime.courtModel].map((id) => ({ id, label: id })),
  ].filter((m, i, all) => all.findIndex((other) => other.id === m.id) === i);
  const [prompts, setPrompts] = useState<AiPromptsConfig>(DEFAULT_AI_PROMPTS_CONFIG);
  const [promptHistory, setPromptHistory] = useState<PromptHistoryEntry[]>([]);
  const [promptGroup, setPromptGroup] = useState<"all" | PromptFieldDescriptor["group"]>("all");
  const [promptSaveLabel, setPromptSaveLabel] = useState("تحديث يدوي للبرومبتات");
  const [savingRuntime, setSavingRuntime] = useState(false);
  const [savingPrompts, setSavingPrompts] = useState(false);
  const [runtimeFeedback, setRuntimeFeedback] = useState<AdminFormFeedback | null>(null);
  const [promptsFeedback, setPromptsFeedback] = useState<AdminFormFeedback | null>(null);
  const [pingResult, setPingResult] = useState<{
    ok: boolean;
    providerUsed: string;
    latencyMs: number;
    message: string;
  } | null>(null);
  const [pingBusy, setPingBusy] = useState(false);

  // Live Prompt Sandbox states
  const [sandboxAgent, setSandboxAgent] = useState<TestablePromptKey>("courtJudgePrompt");
  const [sandboxCategory, setSandboxCategory] = useState<string>("عقار وملكية");
  const [sandboxQuery, setSandboxQuery] = useState<string>(SANDBOX_SAMPLES[0]!.query);
  const [sandboxBusy, setSandboxBusy] = useState(false);
  const [sandboxError, setSandboxError] = useState<string | null>(null);
  const [sandboxResult, setSandboxResult] = useState<{
    output: string;
    modelUsed: string;
    latencyMs: number;
    ragMatchesCount: number;
    verifiedCitations: VerifiedLegalCitation[];
    unverifiedClaims: string[];
  } | null>(null);

  useEffect(() => {
    const rows = settingsQuery.data;
    if (!rows || rows.length === 0) return;
    const rtRow = rows.find((r) => r.key === AI_CONFIG_KEYS.runtime);
    const prRow = rows.find((r) => r.key === AI_CONFIG_KEYS.prompts);
    const histRow = rows.find((r) => r.key === AI_CONFIG_KEYS.promptHistory);
    if (rtRow?.value) setRuntime(normalizeRuntimeConfig(rtRow.value));
    if (prRow?.value) setPrompts(normalizePromptsConfig(prRow.value));
    if (histRow?.value) setPromptHistory(normalizePromptHistory(histRow.value));
  }, [settingsQuery.data]);

  const handleSaveRuntime = async () => {
    if (savingRuntime) return;
    setSavingRuntime(true);
    setRuntimeFeedback(null);
    const { error } = await supabase.from("app_settings").upsert({
      key: AI_CONFIG_KEYS.runtime,
      value: runtime as never,
      updated_at: new Date().toISOString(),
    });
    setSavingRuntime(false);
    if (error) {
      setRuntimeFeedback({
        tone: "error",
        title: "تعذّر حفظ إعدادات النماذج والتوجيه",
        message: error.message || "تحقق من الصلاحيات أو الاتصال ثم أعد المحاولة.",
        onRetry: () => void handleSaveRuntime(),
        onDismiss: () => setRuntimeFeedback(null),
      });
    } else {
      void callInvalidateCache({}).catch(() => {});
      setRuntimeFeedback({
        tone: "success",
        title: "تم حفظ إعدادات الذكاء الاصطناعي",
        message: "تم اعتماد التوجيه والنماذج وتحديث ذاكرة الخادم فوراً.",
        onDismiss: () => setRuntimeFeedback(null),
      });
      void qc.invalidateQueries({ queryKey: ["admin-ai-app-settings"] });
    }
  };

  const handleSavePrompts = async () => {
    if (savingPrompts) return;
    setSavingPrompts(true);
    setPromptsFeedback(null);
    const nowIso = new Date().toISOString();
    const { error } = await supabase.from("app_settings").upsert({
      key: AI_CONFIG_KEYS.prompts,
      value: prompts as never,
      updated_at: nowIso,
    });
    if (error) {
      setSavingPrompts(false);
      setPromptsFeedback({
        tone: "error",
        title: "تعذّر حفظ البرومبتات",
        message: error.message || "يرجى المحاولة مرة أخرى.",
        onRetry: () => void handleSavePrompts(),
        onDismiss: () => setPromptsFeedback(null),
      });
      return;
    }

    const nextHistory = appendPromptHistory(
      promptHistory,
      prompts,
      promptSaveLabel.trim() || "تحديث يدوي للبرومبتات",
    );
    setPromptHistory(nextHistory);
    setPromptSaveLabel("تحديث يدوي للبرومبتات");
    await supabase.from("app_settings").upsert({
      key: AI_CONFIG_KEYS.promptHistory,
      value: nextHistory as never,
      updated_at: nowIso,
    });
    void callInvalidateCache({}).catch(() => {});

    setSavingPrompts(false);
    setPromptsFeedback({
      tone: "success",
      title: "تم اعتماد البرومبتات النظامية",
      message: `تم تحديث تعليمات المستشار ووكلاء المحكمة الـ 7 وحفظ نسخة في السجل (آخر ${MAX_PROMPT_HISTORY_ENTRIES}) وتحديث الخادم فوراً.`,
      onDismiss: () => setPromptsFeedback(null),
    });
    void qc.invalidateQueries({ queryKey: ["admin-ai-app-settings"] });
  };

  const handleRunPromptSandbox = async () => {
    if (sandboxBusy || !sandboxQuery.trim()) return;
    setSandboxBusy(true);
    setSandboxError(null);
    try {
      const res = await callTestPrompt({
        data: {
          agentKey: sandboxAgent,
          promptText: prompts[sandboxAgent],
          sampleQuery: sandboxQuery.trim(),
          sampleCategory: sandboxCategory.trim() || "مطالبة مالية وتعاقدية",
        },
      });
      setSandboxResult({
        output: res.output,
        modelUsed: res.modelUsed,
        latencyMs: res.latencyMs,
        ragMatchesCount: res.ragMatchesCount,
        verifiedCitations: res.verifiedCitations ?? [],
        unverifiedClaims: res.unverifiedClaims ?? [],
      });
    } catch (err) {
      setSandboxError(
        err instanceof Error ? err.message : "تعذّر تشغيل الاختبار الحي للبرومبت الآن.",
      );
    } finally {
      setSandboxBusy(false);
    }
  };

  const handleRunConnectivityCheck = async () => {
    if (pingBusy) return;
    setPingBusy(true);
    try {
      const res = await fetch("/api/ai-status", {
        method: "POST",
        headers: await authJsonHeaders(),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as {
        ok: boolean;
        providerUsed: string;
        latencyMs: number;
        message: string;
      };
      setPingResult(data);
    } catch {
      setPingResult({
        ok: false,
        providerUsed: "server",
        latencyMs: 0,
        message: "تعذّر فحص الاتصال بنقطة الخادم (/api/ai-status). تأكد من عمل الخادم.",
      });
    } finally {
      setPingBusy(false);
      void serverStatusQuery.refetch();
    }
  };

  const [modelTest, setModelTest] = useState<{ target: string; ok: boolean; message: string } | null>(
    null,
  );
  const [modelTestBusy, setModelTestBusy] = useState("");
  const handleTestModel = async (target: "advisor" | "court") => {
    const model = target === "advisor" ? runtime.advisorModel : runtime.courtModel;
    if (!model || modelTestBusy) return;
    setModelTestBusy(target);
    try {
      const res = await fetch("/api/ai-status", {
        method: "POST",
        headers: await authJsonHeaders(),
        body: JSON.stringify({ model }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        message?: string;
        latencyMs?: number;
      } | null;
      setModelTest({
        target,
        ok: Boolean(data?.ok),
        message: data?.message
          ? `${data.message}${data.latencyMs ? ` (${data.latencyMs}ms)` : ""}`
          : `تعذّر تشغيل الاختبار (HTTP ${res.status}).`,
      });
    } catch {
      setModelTest({ target, ok: false, message: "تعذّر الوصول إلى الخادم لتشغيل الاختبار." });
    } finally {
      setModelTestBusy("");
    }
  };

  // RAG Editor & Tester states
  const [editingId, setEditingId] = useState<string | null>(null);
  const [sourceTitle, setSourceTitle] = useState("");
  const [sourceCategory, setSourceCategory] = useState<string>("");
  const [sourceType, setSourceType] = useState<"legal_text" | "statute" | "precedent" | "file">(
    "statute",
  );
  const [sourceContent, setSourceContent] = useState("");
  const [sourceFileUrl, setSourceFileUrl] = useState("");
  const [sourceIndexed, setSourceIndexed] = useState(true);
  const [savingSource, setSavingSource] = useState(false);
  const [fieldErrs, setFieldErrs] = useState<{ sourceTitle?: string; sourceContent?: string }>({});
  const [sourceFeedback, setSourceFeedback] = useState<AdminFormFeedback | null>(null);
  const [sourceFileFeedback, setSourceFileFeedback] = useState<AdminFormFeedback | null>(null);
  const [ragListFeedback, setRagListFeedback] = useState<AdminFormFeedback | null>(null);
  const [busyToggleId, setBusyToggleId] = useState<string | null>(null);
  const [ragQuery, setRagQuery] = useState("");
  const [ragTestCategory, setRagTestCategory] = useState("");
  const [ragTested, setRagTested] = useState(false);
  const [ragCategoryFilter, setRagCategoryFilter] = useState<string>("ALL");
  const [ragSearchFilter, setRagSearchFilter] = useState<string>("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingSource, setDeletingSource] = useState(false);
  const [syncingProjectRag, setSyncingProjectRag] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<AdminFormFeedback | null>(null);

  const [ragFormNonce, setRagFormNonce] = useState(0);

  const sourceTitleRef = useRef<HTMLInputElement>(null);
  const sourceContentRef = useRef<HTMLTextAreaElement>(null);
  const ragListRef = useRef<HTMLDivElement>(null);
  const ragFormRef = useRef<HTMLElement>(null);

  useScrollIntoViewOnChange(
    ragFormNonce > 0 ? `${editingId ?? "new"}-${ragFormNonce}` : null,
    ragFormRef,
    subTab === "rag" && ragFormNonce > 0,
  );

  const previewChunksMeta = useMemo(
    () =>
      chunkLegalTextWithMetadata(sourceContent, {
        lawName: sourceTitle.trim() || undefined,
      }),
    [sourceContent, sourceTitle],
  );
  const previewChunks = useMemo(() => previewChunksMeta.map((c) => c.content), [previewChunksMeta]);

  const sources = useMemo(() => knowledgeQuery.data ?? [], [knowledgeQuery.data]);
  const filteredSources = useMemo(() => {
    const q = ragSearchFilter.trim().toLowerCase();
    return sources.filter((src) => {
      if (ragCategoryFilter !== "ALL") {
        if (ragCategoryFilter === "UNCATEGORIZED") {
          if (src.category) return false;
        } else if (src.category !== ragCategoryFilter) {
          return false;
        }
      }
      if (!q) return true;
      return (
        (src.title || "").toLowerCase().includes(q) ||
        (src.category || "").toLowerCase().includes(q) ||
        (src.content || "").toLowerCase().includes(q)
      );
    });
  }, [sources, ragCategoryFilter, ragSearchFilter]);

  const projectCorpus = useMemo(
    () =>
      projectCorpusQuery.data ?? {
        libraryContent: [],
        mediaPosts: [],
        judicialEntities: [],
      },
    [projectCorpusQuery.data],
  );

  const staticOfficialCount = useMemo(
    () => YEMENI_STATUTE_ARTICLES.length + buildStaticOfficialProjectSources().length,
    [],
  );

  const ragTestResults = useMemo(() => {
    if (!ragTested || !ragQuery.trim()) return null;
    const unified = retrieveUnifiedProjectKnowledge({
      query: ragQuery,
      category: ragTestCategory || undefined,
      knowledgeSources: sources,
      libraryContent: projectCorpus.libraryContent,
      mediaPosts: projectCorpus.mediaPosts,
      judicialEntities: projectCorpus.judicialEntities,
      includeStaticOfficial: true,
      topK: 6,
    });
    return {
      unifiedSources: unified.sources,
      statuteMatches: unified.statuteMatches,
      totalHits: unified.sources.length,
    };
  }, [ragTested, ragQuery, ragTestCategory, sources, projectCorpus]);

  const handleSyncProjectSourcesToRag = async () => {
    if (syncingProjectRag) return;
    setSyncingProjectRag(true);
    setSyncFeedback(null);
    try {
      const { candidates, skippedExisting } = buildProjectRagSyncCandidates({
        existingSources: sources,
        libraryContent: projectCorpus.libraryContent,
        mediaPosts: projectCorpus.mediaPosts,
        judicialEntities: projectCorpus.judicialEntities,
        includeStaticOfficial: true,
      });

      if (candidates.length === 0) {
        setSyncFeedback({
          tone: "success",
          title: "قاعدة المعرفة محدّثة بالكامل",
          message: `جميع مراجع المكتبة والمنشورات والأدلة الرسمية (${skippedExisting} مرجع) مفهرسة مسبقاً في قاعدة RAG.`,
          onDismiss: () => setSyncFeedback(null),
        });
        return;
      }

      const { error } = await supabase.from("knowledge_sources").insert(candidates);
      if (error) throw error;

      void callInvalidateCache({}).catch(() => {});
      void qc.invalidateQueries({ queryKey: ["admin-knowledge-sources"] });
      setSyncFeedback({
        tone: "success",
        title: "تمت مزامنة مصادر المشروع بنجاح",
        message: `تمت إضافة وفهرسة ${candidates.length} مرجعاً جديداً من المكتبة والمنشورات والأدلة الرسمية (وتخطي ${skippedExisting} مرجع موجود مسبقاً).`,
        onDismiss: () => setSyncFeedback(null),
      });
    } catch (err) {
      setSyncFeedback({
        tone: "error",
        title: "تعذّرت مزامنة مصادر المشروع",
        message: err instanceof Error ? err.message : "تحقق من الصلاحيات ثم أعد المحاولة.",
        onRetry: () => void handleSyncProjectSourcesToRag(),
        onDismiss: () => setSyncFeedback(null),
      });
    } finally {
      setSyncingProjectRag(false);
    }
  };

  const resetSourceForm = () => {
    setEditingId(null);
    setSourceTitle("");
    setSourceCategory("");
    setSourceType("statute");
    setSourceContent("");
    setSourceFileUrl("");
    setSourceIndexed(true);
    setFieldErrs({});
    setSourceFileFeedback(null);
  };

  const handleLoadEditSource = (item: KnowledgeSourceRecord) => {
    setEditingId(item.id);
    setSourceTitle(item.title || "");
    setSourceCategory(item.category || "");
    setSourceType(
      (item.source_type as "legal_text" | "statute" | "precedent" | "file") || "statute",
    );
    setSourceContent(item.content || "");
    setSourceFileUrl(item.file_url || "");
    setSourceIndexed(item.indexed !== false);
    setFieldErrs({});
    setSourceFeedback(null);
    setSourceFileFeedback(null);
    setRagFormNonce((n) => n + 1);
  };

  const handleStartNewSource = () => {
    resetSourceForm();
    setSourceFeedback(null);
    setRagFormNonce((n) => n + 1);
  };

  const handleKnowledgeFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSourceFileFeedback(null);
    const lowerName = file.name.toLowerCase();
    const isWord = isWordDocumentFile(file);
    const isPlainText =
      lowerName.endsWith(".txt") || lowerName.endsWith(".md") || lowerName.endsWith(".json");

    if (!isWord && !isPlainText) {
      setSourceFileFeedback({
        tone: "error",
        message:
          "صيغة الملف غير مدعومة؛ يرجى رفع ملف Word (.doc / .docx) أو نصي (.txt / .md / .json).",
        onDismiss: () => setSourceFileFeedback(null),
      });
      e.target.value = "";
      return;
    }

    const maxBytes = isWord ? 25 * 1024 * 1024 : 2 * 1024 * 1024;
    if (file.size > maxBytes) {
      setSourceFileFeedback({
        tone: "error",
        message: isWord
          ? "الحد الأقصى لحجم ملف Word هو 25 ميجابايت."
          : "الحد الأقصى لحجم الملف النصي 2 ميجابايت.",
        onDismiss: () => setSourceFileFeedback(null),
      });
      e.target.value = "";
      return;
    }
    try {
      let extractedText = "";
      if (isWord) {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const res = extractWordDocumentText(bytes, file.name);
        if (res.readabilityStatus === "unreadable" || !res.text.trim()) {
          setSourceFileFeedback({
            tone: "error",
            message:
              res.note ||
              "تعذّر استخراج نص قابل للقراءة من ملف Word؛ تأكد أن الملف غير تالف وغير محمي بكلمة مرور.",
            onDismiss: () => setSourceFileFeedback(null),
          });
          return;
        }
        extractedText = res.text.trim();
      } else {
        extractedText = (await file.text()).trim();
      }

      if (!extractedText) {
        setSourceFileFeedback({
          tone: "error",
          message: "الملف المرفوع فارغ ولا يحتوي على نص.",
          onDismiss: () => setSourceFileFeedback(null),
        });
        return;
      }
      if (!sourceTitle.trim()) {
        setSourceTitle(file.name.replace(/\.[^.]+$/, ""));
        setFieldErrs((prev) => ({ ...prev, sourceTitle: undefined }));
      }
      setSourceType(isWord ? "statute" : "file");
      setSourceContent(extractedText);
      setFieldErrs((prev) => ({ ...prev, sourceContent: undefined }));
      setSourceFileFeedback({
        tone: "success",
        message: `تم استخراج النص من (${file.name}) وتجهيزه للفهرسة (${chunkLegalText(extractedText).length} مقطع).`,
        onDismiss: () => setSourceFileFeedback(null),
      });
    } catch {
      setSourceFileFeedback({
        tone: "error",
        message:
          "تعذّر قراءة الملف، يرجى استخدام ملف Word (.doc / .docx) أو نصي (.txt / .md / .json).",
        onDismiss: () => setSourceFileFeedback(null),
      });
    } finally {
      e.target.value = "";
    }
  };

  const saveSourceRecord = async () => {
    if (savingSource) return;
    const nextErrs: { sourceTitle?: string; sourceContent?: string } = {};
    if (!sourceTitle.trim()) nextErrs.sourceTitle = "عنوان المرجع أو القانون مطلوب.";
    if (!sourceContent.trim()) nextErrs.sourceContent = "النص القانوني القابل للفهرسة مطلوب.";

    if (nextErrs.sourceTitle || nextErrs.sourceContent) {
      setFieldErrs(nextErrs);
      setSourceFeedback({
        tone: "error",
        title: "بيانات ناقصة",
        message: "يرجى استكمال الحقول المحددة باللون الأحمر قبل الفهرسة والحفظ.",
        onDismiss: () => setSourceFeedback(null),
      });
      scrollToFirstError(Object.keys(nextErrs), {
        sourceTitle: sourceTitleRef.current,
        sourceContent: sourceContentRef.current,
      });
      return;
    }

    setFieldErrs({});
    setSourceFeedback(null);
    setSavingSource(true);
    const chunksCount = Math.max(1, previewChunks.length);
    const wasEditing = Boolean(editingId);

    const payload = {
      title: sourceTitle.trim(),
      category: sourceCategory.trim() || null,
      source_type: sourceType,
      content: sourceContent.trim(),
      file_url: sourceFileUrl.trim() || null,
      chunks_count: chunksCount,
      indexed: sourceIndexed,
    };

    const baseWrite = editingId
      ? supabase.from("knowledge_sources").update(payload).eq("id", editingId)
      : supabase.from("knowledge_sources").insert(payload);

    let writeError: { message?: string } | null = null;
    let savedSourceId: string | null = editingId;

    if (baseWrite && typeof (baseWrite as unknown as { select?: unknown }).select === "function") {
      const res = await (
        baseWrite as unknown as {
          select: (cols: string) => {
            maybeSingle: () => Promise<{
              data: { id?: string } | null;
              error: { message?: string } | null;
            }>;
          };
        }
      )
        .select("id")
        .maybeSingle();
      writeError = res.error;
      if (!savedSourceId && res.data?.id) savedSourceId = res.data.id;
    } else {
      const res = await baseWrite;
      writeError = res.error;
    }

    if (writeError) {
      setSavingSource(false);
      setSourceFeedback({
        tone: "error",
        title: "تعذّر حفظ المصدر المعرفي",
        message: writeError.message || "يرجى المحاولة مرة أخرى.",
        onRetry: () => void saveSourceRecord(),
        onDismiss: () => setSourceFeedback(null),
      });
      return;
    }

    let reindexNote = "";
    if (sourceIndexed && savedSourceId) {
      try {
        const reindexRes = await callReindexSingle({ data: { sourceId: savedSourceId } });
        if (reindexRes?.ok) {
          reindexNote =
            reindexRes.embeddedChunks > 0
              ? ` وتضمين ${reindexRes.embeddedChunks} مقطعاً دلالياً.`
              : reindexRes.reusedChunks
                ? ` (احتُفظ بتضمين ${reindexRes.reusedChunks} مقطعاً دون تغيير).`
                : "";
        }
      } catch {
        // non-fatal: DB save succeeded; admin can run full library reindex separately
      }
    }

    setSavingSource(false);
    resetSourceForm();
    void callInvalidateCache({}).catch(() => {});
    setSourceFeedback({
      tone: "success",
      title: wasEditing ? "تم تحديث المصدر وإعادة فهرسته" : "تمت إضافة المصدر لمحرك RAG",
      message: wasEditing
        ? `تم تحديث المرجع وتقسيمه إلى ${chunksCount} مقطع${reindexNote || "."}`
        : `تمت إضافة المرجع وفهرسة ${chunksCount} مقطع في محرك RAG${reindexNote || "."}`,
      onDismiss: () => setSourceFeedback(null),
    });
    void qc.invalidateQueries({ queryKey: ["admin-knowledge-sources"] });
  };

  const handleSaveSource = (e: React.FormEvent) => {
    e.preventDefault();
    void saveSourceRecord();
  };

  const handleToggleIndexed = async (item: KnowledgeSourceRecord) => {
    if (busyToggleId === item.id) return;
    setBusyToggleId(item.id);
    setRagListFeedback(null);
    const nextVal = item.indexed === false;
    const { error } = await supabase
      .from("knowledge_sources")
      .update({ indexed: nextVal })
      .eq("id", item.id);
    setBusyToggleId(null);
    if (error) {
      setRagListFeedback({
        tone: "error",
        title: "تعذّر تحديث حالة الفهرسة",
        message: error.message || "يرجى المحاولة مرة أخرى.",
        onRetry: () => void handleToggleIndexed(item),
        onDismiss: () => setRagListFeedback(null),
      });
    } else {
      setRagListFeedback({
        tone: "success",
        message: nextVal
          ? `تم تفعيل المصدر «${item.title}» في البحث الدلالي.`
          : `تم استبعاد المصدر «${item.title}» مؤقتاً من البحث.`,
        onDismiss: () => setRagListFeedback(null),
      });
      void qc.invalidateQueries({ queryKey: ["admin-knowledge-sources"] });
    }
  };

  const handleDeleteSource = async (id: string) => {
    if (deletingSource) return;
    setDeletingSource(true);
    setRagListFeedback(null);
    const { error } = await supabase.from("knowledge_sources").delete().eq("id", id);
    setDeletingSource(false);
    setConfirmDeleteId(null);
    if (error) {
      setRagListFeedback({
        tone: "error",
        title: "تعذّر حذف المصدر",
        message: error.message || "تحقق من الصلاحيات ثم أعد المحاولة.",
        onRetry: () => void handleDeleteSource(id),
        onDismiss: () => setRagListFeedback(null),
      });
    } else {
      if (editingId === id) resetSourceForm();
      setRagListFeedback({
        tone: "success",
        message: "تم حذف المصدر من قاعدة المعرفة.",
        onDismiss: () => setRagListFeedback(null),
      });
      void qc.invalidateQueries({ queryKey: ["admin-knowledge-sources"] });
    }
  };

  const providers = serverStatusQuery.data?.providers ?? [];

  return (
    <div className="space-y-4">
      {/* شريط التبويبات الفرعية المؤسسي */}
      <div
        role="tablist"
        aria-label="تبويبات إدارة الذكاء الاصطناعي"
        className="grid w-full grid-cols-1 gap-1.5 rounded-xl border border-border bg-card p-1.5 sm:grid-cols-2 lg:inline-flex lg:w-auto"
      >
        {[
          { id: "runtime", label: "المفاتيح والنماذج والتوجيه", icon: Cpu },
          { id: "prompts", label: "إدارة البرومبتات (المستشار والمحكمة)", icon: Sparkles },
          { id: "rag", label: `قاعدة المعرفة ومحرك RAG (${sources.length})`, icon: Database },
          { id: "notebooks", label: "الدفاتر والمواد والتحقق", icon: Database },
          { id: "benchmark", label: "اختبار جودة المستشار", icon: ClipboardCheck },
        ].map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(t.id as typeof subTab)}
              className={`inline-flex min-h-[44px] sm:min-h-[40px] items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-center text-xs font-extrabold transition-colors whitespace-normal sm:whitespace-nowrap ${
                active
                  ? "bg-[#0F2E36] text-[#C9A24A] shadow-xs"
                  : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* ================================================================= */}
      {/* 1. المفاتيح على الخادم + إعدادات النماذج والتوجيه                  */}
      {/* ================================================================= */}
      {subTab === "runtime" ? (
        <div className="space-y-4">
          <AdminPanel
            title="حالة مفاتيح الذكاء الاصطناعي في بيئة الخادم (.env)"
            subtitle="تُدار المفاتيح السرية على مستوى الخادم حصراً ولا تُطلب أو تُخزن في المتصفح لحماية الأمان."
            noPadding
            actions={
              <button
                type="button"
                onClick={() => void handleRunConnectivityCheck()}
                disabled={pingBusy}
                className={ADMIN_BTN_PRIMARY_CLS}
              >
                <Activity className="h-3.5 w-3.5" />
                <span>{pingBusy ? "جارٍ الفحص..." : "فحص الاتصال الحي"}</span>
              </button>
            }
          >
            {pingResult ? (
              <div className="border-b border-border px-4 py-3">
                <InlineFeedbackBanner
                  tone={pingResult.ok ? "success" : "warning"}
                  title={pingResult.ok ? "الاتصال بالخادم سليم" : "تنبيه فحص الاتصال"}
                  message={`${pingResult.message} (${pingResult.providerUsed} · ${pingResult.latencyMs}ms)`}
                  onRetry={pingResult.ok ? undefined : () => void handleRunConnectivityCheck()}
                  onDismiss={() => setPingResult(null)}
                />
              </div>
            ) : null}

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-right text-xs border-collapse">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-muted-foreground">
                    <th className="py-2.5 px-4 font-bold">المزود</th>
                    <th className="py-2.5 px-4 font-bold">متغير البيئة</th>
                    <th className="py-2.5 px-4 font-bold">النموذج الافتراضي</th>
                    <th className="py-2.5 px-4 font-bold">القدرات</th>
                    <th className="py-2.5 px-4 font-bold">الحالة على الخادم</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {providers.map((p) => (
                    <tr key={p.id} className="hover:bg-muted/30">
                      <td className="py-3 px-4 font-bold text-foreground">{p.label}</td>
                      <td className="py-3 px-4 font-mono text-[11px]" dir="ltr">
                        {p.envVarName}
                      </td>
                      <td
                        className="py-3 px-4 font-mono text-[11px] text-muted-foreground"
                        dir="ltr"
                      >
                        {p.defaultModel}
                      </td>
                      <td className="py-3 px-4 text-muted-foreground">{p.capabilities}</td>
                      <td className="py-3 px-4">
                        {p.configured ? (
                          <AdminStatusText
                            tone="success"
                            label="مهيأ ومفعّل"
                            icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                          />
                        ) : (
                          <AdminStatusText
                            tone="warning"
                            label="غير مضاف في الخادم"
                            icon={<XCircle className="h-3.5 w-3.5" />}
                          />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-border/70 md:hidden">
              {providers.map((p) => (
                <article key={p.id} className="p-3.5 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-extrabold text-foreground">{p.label}</p>
                    {p.configured ? (
                      <AdminStatusText
                        tone="success"
                        label="مهيأ"
                        icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                      />
                    ) : (
                      <AdminStatusText
                        tone="warning"
                        label="غير مضاف"
                        icon={<XCircle className="h-3.5 w-3.5" />}
                      />
                    )}
                  </div>
                  <p className="text-[11px] text-muted-foreground">{p.capabilities}</p>
                  <p className="font-mono text-[10px] text-muted-foreground" dir="ltr">
                    {p.envVarName} · {p.defaultModel}
                  </p>
                </article>
              ))}
            </div>
          </AdminPanel>

          <AiProviderCredentials
            onModels={(provider, models) =>
              setProviderModels((prev) => ({ ...prev, [provider]: models }))
            }
          />

          <AdminPanel
            title="توجيه النماذج ومعاملات التشغيل (AI Routing)"
            subtitle="يتحكم مباشرة بنقاط الخادم /api/chat و /api/virtual-court-chat و /api/virtual-court-verdict."
            noPadding
          >
            <div className="p-4 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <label className="space-y-1.5 text-xs font-bold text-foreground">
                  <span>أولوية المزود (Primary Provider)</span>
                  <select
                    value={runtime.primaryProvider}
                    onChange={(e) =>
                      setRuntime((prev) => ({
                        ...prev,
                        primaryProvider: e.target.value as AiProviderPreference,
                      }))
                    }
                    className={ADMIN_SELECT_CLS}
                  >
                    <option value="auto">تلقائي ذكي (حسب المفاتيح المتاحة)</option>
                    <option value="gemini">Google Gemini أولاً</option>
                    <option value="lovable">Lovable AI Gateway أولاً</option>
                    <option value="openai">OpenAI أولاً</option>
                  </select>
                </label>

                <label className="space-y-1.5 text-xs font-bold text-foreground">
                  <span>نموذج المستشار الذكي (/advisor)</span>
                  <select
                    value={runtime.advisorModel}
                    onChange={(e) =>
                      setRuntime((prev) => ({ ...prev, advisorModel: e.target.value }))
                    }
                    className={ADMIN_SELECT_CLS}
                  >
                    {modelOptions.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleTestModel("advisor")}
                    disabled={Boolean(modelTestBusy)}
                    className="mt-1 rounded-lg border border-border px-3 py-1.5 text-xs font-bold hover:bg-muted disabled:opacity-50"
                  >
                    {modelTestBusy === "advisor" ? "جارٍ الاختبار..." : "اختبار هذا النموذج"}
                  </button>
                  {modelTest?.target === "advisor" ? (
                    <p
                      role="status"
                      className={`text-xs font-medium ${modelTest.ok ? "text-emerald-600" : "text-destructive"}`}
                    >
                      {modelTest.ok ? "✅ " : "⚠️ "}
                      {modelTest.message}
                    </p>
                  ) : null}
                </label>

                <label className="space-y-1.5 text-xs font-bold text-foreground">
                  <span>نموذج المحكمة الافتراضية (/virtual-court)</span>
                  <select
                    value={runtime.courtModel}
                    onChange={(e) =>
                      setRuntime((prev) => ({ ...prev, courtModel: e.target.value }))
                    }
                    className={ADMIN_SELECT_CLS}
                  >
                    {modelOptions.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleTestModel("court")}
                    disabled={Boolean(modelTestBusy)}
                    className="mt-1 rounded-lg border border-border px-3 py-1.5 text-xs font-bold hover:bg-muted disabled:opacity-50"
                  >
                    {modelTestBusy === "court" ? "جارٍ الاختبار..." : "اختبار هذا النموذج"}
                  </button>
                  {modelTest?.target === "court" ? (
                    <p
                      role="status"
                      className={`text-xs font-medium ${modelTest.ok ? "text-emerald-600" : "text-destructive"}`}
                    >
                      {modelTest.ok ? "✅ " : "⚠️ "}
                      {modelTest.message}
                    </p>
                  ) : null}
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                <label className="space-y-1.5 text-xs font-bold text-foreground">
                  <div className="flex items-center justify-between">
                    <span>درجة الدقة (Temperature)</span>
                    <span className="font-mono text-[#0F2E36] dark:text-[#C9A24A] tabular-nums">
                      {runtime.temperature.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={runtime.temperature}
                    onChange={(e) =>
                      setRuntime((prev) => ({ ...prev, temperature: Number(e.target.value) }))
                    }
                    className="w-full accent-[#C9A24A]"
                  />
                  <span className="block text-[10px] font-normal text-muted-foreground">
                    0.20 موصى بها للدقة القانونية والالتزام بالمواد.
                  </span>
                </label>

                <label className="space-y-1.5 text-xs font-bold text-foreground">
                  <span>الحد الأقصى للرموز (Max Tokens)</span>
                  <input
                    type="number"
                    min={400}
                    max={4096}
                    step={100}
                    value={runtime.maxTokens}
                    onChange={(e) =>
                      setRuntime((prev) => ({
                        ...prev,
                        maxTokens: Number(e.target.value) || 1400,
                      }))
                    }
                    className={`${ADMIN_INPUT_CLS} tabular-nums`}
                  />
                </label>

                <label className="space-y-1.5 text-xs font-bold text-foreground">
                  <span>جولات المحكمة قبل قفل المرافعة</span>
                  <input
                    type="number"
                    min={2}
                    max={8}
                    value={runtime.courtMaxRoundsBeforeClose}
                    onChange={(e) =>
                      setRuntime((prev) => ({
                        ...prev,
                        courtMaxRoundsBeforeClose: Number(e.target.value) || 3,
                      }))
                    }
                    className={`${ADMIN_INPUT_CLS} tabular-nums`}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-border">
                <label className="flex items-center justify-between gap-3 rounded-lg border border-border px-3.5 py-2.5 cursor-pointer hover:bg-muted/30">
                  <div>
                    <p className="text-xs font-bold text-foreground">
                      تفعيل محرك المعرفة RAG في المستشار الذكي
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      حقن المقاطع المطابقة من جدول knowledge_sources في كل سؤال للمستشار.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={runtime.enableRagForAdvisor}
                    onChange={(e) =>
                      setRuntime((prev) => ({ ...prev, enableRagForAdvisor: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#C9A24A]"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 rounded-lg border border-border px-3.5 py-2.5 cursor-pointer hover:bg-muted/30">
                  <div>
                    <p className="text-xs font-bold text-foreground">
                      تفعيل محرك المعرفة RAG في المحكمة الافتراضية
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      دعم القاضي والخصم وصك الحكم بالسوابق والمواد القانونية المفهرسة.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={runtime.enableRagForCourt}
                    onChange={(e) =>
                      setRuntime((prev) => ({ ...prev, enableRagForCourt: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#C9A24A]"
                  />
                </label>
              </div>
            </div>

            <div className="sm:sticky sm:bottom-0 z-10 space-y-2.5 border-t border-border bg-card/95 px-3.5 sm:px-4 py-3 backdrop-blur-sm">
              {runtimeFeedback ? (
                <InlineFeedbackBanner
                  tone={runtimeFeedback.tone}
                  title={runtimeFeedback.title}
                  message={runtimeFeedback.message}
                  onRetry={runtimeFeedback.onRetry}
                  onDismiss={runtimeFeedback.onDismiss}
                />
              ) : null}
              <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setRuntime({ ...DEFAULT_AI_RUNTIME_CONFIG });
                    setRuntimeFeedback({
                      tone: "info",
                      message: "تمت استعادة إعدادات التوجيه الافتراضية؛ اضغط حفظ لتطبيقها.",
                      onDismiss: () => setRuntimeFeedback(null),
                    });
                  }}
                  disabled={savingRuntime}
                  className={`w-full sm:w-auto ${ADMIN_BTN_SECONDARY_CLS}`}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>استعادة الافتراضي</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveRuntime()}
                  disabled={savingRuntime}
                  className={`w-full sm:w-auto ${ADMIN_BTN_PRIMARY_CLS}`}
                >
                  {savingRuntime ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  <span>{savingRuntime ? "جارٍ الحفظ..." : "حفظ إعدادات التشغيل"}</span>
                </button>
              </div>
            </div>
          </AdminPanel>
        </div>
      ) : null}

      {/* ================================================================= */}
      {/* 2. إدارة البرومبتات (9 وكلاء متكاملين + قوالب + سجل + مختبر حي)  */}
      {/* ================================================================= */}
      {subTab === "prompts" ? (
        <div className="space-y-4">
          <AdminPanel
            title="محرر التعليمات النظامية والبرومبتات (System Prompts)"
            subtitle="تحكم كامل بجميع وكلاء المحكمة الافتراضية الـ 7 (ابتدائي واستئنافي) والمستشار العام، مع قوالب جاهزة وسجل تراجع."
            noPadding
          >
            {/* شريط القوالب الجاهزة وتصفية الوكلاء */}
            <div className="border-b border-border bg-muted/20 p-3.5 sm:p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-foreground">
                  قوالب التوجيه القانوني السريعة (Presets):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {AI_PROMPT_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      title={preset.description}
                      onClick={() => {
                        setPrompts({ ...preset.prompts });
                        setPromptSaveLabel(`قالب: ${preset.label}`);
                        setPromptsFeedback({
                          tone: "info",
                          message: `تم تحميل «${preset.label}» في المحرر؛ يمكنك التعديل عليه ثم الضغط على «حفظ البرومبتات».`,
                          onDismiss: () => setPromptsFeedback(null),
                        });
                      }}
                      className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-[11px] font-bold text-foreground transition-colors hover:border-[#C9A24A] hover:text-[#0F2E36] dark:hover:text-[#C9A24A]"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {PROMPT_GROUP_TABS.map((g) => {
                  const active = promptGroup === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setPromptGroup(g.id)}
                      className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                        active
                          ? "bg-[#0F2E36] text-[#C9A24A]"
                          : "border border-border bg-background text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {g.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* شبكة محرر البرومبتات الـ 9 */}
            <div className="p-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
              {PROMPT_FIELD_DESCRIPTORS.filter(
                (field) => promptGroup === "all" || field.group === promptGroup,
              ).map((field) => {
                const isTestable = field.key !== "courtEvidenceVisionPrompt";
                return (
                  <div
                    key={field.key}
                    className="rounded-xl border border-border/80 bg-background/60 p-3.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-0.5 min-w-0">
                        <label className="block text-xs font-extrabold text-foreground">
                          {field.title}
                        </label>
                        <span className="inline-block rounded bg-[#0F2E36]/10 dark:bg-[#C9A24A]/15 px-2 py-0.5 text-[10px] font-bold text-[#0F2E36] dark:text-[#C9A24A]">
                          {field.roleBadge}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[10px] font-mono text-muted-foreground tabular-nums">
                          {prompts[field.key].length} حرف
                        </span>
                        {isTestable ? (
                          <button
                            type="button"
                            onClick={() => setSandboxAgent(field.key as TestablePromptKey)}
                            className="rounded border border-border px-2 py-1 text-[10px] font-bold text-foreground hover:border-[#C9A24A]"
                          >
                            تحديد للاختبار
                          </button>
                        ) : null}
                        <button
                          type="button"
                          title="استعادة افتراضي هذا الوكيل فقط"
                          onClick={() =>
                            setPrompts((prev) => ({
                              ...prev,
                              [field.key]: DEFAULT_AI_PROMPTS_CONFIG[field.key],
                            }))
                          }
                          className="rounded border border-border px-2 py-1 text-[10px] font-bold text-muted-foreground hover:text-foreground"
                        >
                          افتراضي
                        </button>
                      </div>
                    </div>

                    <textarea
                      rows={field.rows}
                      value={prompts[field.key]}
                      onChange={(e) =>
                        setPrompts((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      className={`${ADMIN_TEXTAREA_CLS} leading-relaxed`}
                    />

                    <p className="text-[11px] text-muted-foreground">{field.hint}</p>

                    <details className="rounded-lg border border-border/60 bg-muted/30 px-2.5 py-1.5 text-[11px]">
                      <summary className="cursor-pointer font-bold text-foreground/85 flex items-center gap-1.5">
                        <ShieldCheck className="h-3.5 w-3.5 text-[#C9A24A] inline shrink-0" />
                        <span>القواعد النظامية الثابتة المحقونة برمجياً بالخادم</span>
                      </summary>
                      <p className="mt-1.5 text-muted-foreground leading-relaxed">
                        {field.fixedRulesSummary}
                      </p>
                    </details>
                  </div>
                );
              })}
            </div>

            {/* سجل النسخ السابقة للتراجع الفوري */}
            {promptHistory.length > 0 ? (
              <div className="border-t border-border bg-muted/15 px-4 py-3 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-foreground">
                  <History className="h-3.5 w-3.5 text-[#C9A24A]" />
                  <span>سجل النسخ المحفوظة (آخر {MAX_PROMPT_HISTORY_ENTRIES} تعديلات للتراجع)</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {promptHistory.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-center gap-2 rounded-lg border border-border bg-background px-2.5 py-1.5 text-[11px]"
                    >
                      <span className="font-bold text-foreground">{entry.label}</span>
                      <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                        {new Date(entry.savedAt).toLocaleString("ar-YE", {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setPrompts({ ...entry.prompts });
                          setPromptsFeedback({
                            tone: "info",
                            message: `تم تحميل نسخة «${entry.label}» في المحرر؛ اضغط «حفظ البرومبتات» لاعتمادها.`,
                            onDismiss: () => setPromptsFeedback(null),
                          });
                        }}
                        className="rounded bg-[#0F2E36] px-2 py-0.5 text-[10px] font-bold text-[#C9A24A]"
                      >
                        استرجاع
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="sm:sticky sm:bottom-0 z-10 space-y-2.5 border-t border-border bg-card/95 px-3.5 sm:px-4 py-3 backdrop-blur-sm">
              {promptsFeedback ? (
                <InlineFeedbackBanner
                  tone={promptsFeedback.tone}
                  title={promptsFeedback.title}
                  message={promptsFeedback.message}
                  onRetry={promptsFeedback.onRetry}
                  onDismiss={promptsFeedback.onDismiss}
                />
              ) : null}
              <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-between gap-2">
                <input
                  type="text"
                  value={promptSaveLabel}
                  onChange={(e) => setPromptSaveLabel(e.target.value)}
                  placeholder="وصف التعديل للسجل (اختياري)..."
                  aria-label="وصف التعديل للسجل"
                  className={`${ADMIN_INPUT_CLS} sm:max-w-xs text-xs`}
                />
                <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPrompts({ ...DEFAULT_AI_PROMPTS_CONFIG });
                      setPromptSaveLabel("استعادة الصيغ الافتراضية");
                      setPromptsFeedback({
                        tone: "info",
                        message:
                          "تمت استعادة الصيغ الافتراضية المعتمدة؛ اضغط «حفظ البرومبتات» لتطبيقها.",
                        onDismiss: () => setPromptsFeedback(null),
                      });
                    }}
                    disabled={savingPrompts}
                    className={`w-full sm:w-auto ${ADMIN_BTN_SECONDARY_CLS}`}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>استعادة الافتراضي للكل</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSavePrompts()}
                    disabled={savingPrompts}
                    className={`w-full sm:w-auto ${ADMIN_BTN_PRIMARY_CLS}`}
                  >
                    {savingPrompts ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    <span>{savingPrompts ? "جارٍ الحفظ..." : "حفظ البرومبتات"}</span>
                  </button>
                </div>
              </div>
            </div>
          </AdminPanel>

          {/* مختبر اختبار البرومبت الحي قبل الاعتماد */}
          <AdminPanel
            title="مختبر اختبار البرومبت الحي (Prompt Sandbox)"
            subtitle="جرّب النص الحالي في المحرر على واقعة اختبارية قبل حفظه، وتحقق من التزام الوكيل بالمواد اليمنية."
          >
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-muted-foreground">وقائع جاهزة:</span>
                {SANDBOX_SAMPLES.map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() => {
                      setSandboxCategory(s.category);
                      setSandboxQuery(s.query);
                    }}
                    className="rounded-md border border-border px-2 py-1 text-[11px] font-bold text-foreground hover:border-[#C9A24A]"
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <label className="space-y-1 text-xs font-bold text-foreground">
                  <span>الوكيل المستهدف بالاختبار</span>
                  <select
                    value={sandboxAgent}
                    onChange={(e) => setSandboxAgent(e.target.value as TestablePromptKey)}
                    className={ADMIN_SELECT_CLS}
                  >
                    {PROMPT_FIELD_DESCRIPTORS.filter(
                      (d) => d.key !== "courtEvidenceVisionPrompt",
                    ).map((d) => (
                      <option key={d.key} value={d.key}>
                        {d.title.replace(/^برومبت\s+/, "")}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 text-xs font-bold text-foreground">
                  <span>تصنيف النزاع لتعزيز RAG</span>
                  <select
                    value={sandboxCategory}
                    onChange={(e) => setSandboxCategory(e.target.value)}
                    className={ADMIN_SELECT_CLS}
                  >
                    <option value="مطالبة مالية وتعاقدية">مطالبة مالية وتعاقدية</option>
                    <option value="عقار وملكية">عقار وملكية</option>
                    {KNOWLEDGE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block space-y-1 text-xs font-bold text-foreground">
                <span>نص الواقعة أو السؤال الاختباري</span>
                <textarea
                  rows={3}
                  value={sandboxQuery}
                  onChange={(e) => setSandboxQuery(e.target.value)}
                  className={ADMIN_TEXTAREA_CLS}
                />
              </label>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={sandboxBusy || !sandboxQuery.trim()}
                  onClick={() => void handleRunPromptSandbox()}
                  className={ADMIN_BTN_PRIMARY_CLS}
                >
                  {sandboxBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Play className="h-3.5 w-3.5" />
                  )}
                  <span>{sandboxBusy ? "جارٍ الاختبار الحي..." : "تشغيل الاختبار الحي"}</span>
                </button>
              </div>

              {sandboxError ? (
                <InlineFeedbackBanner
                  tone="error"
                  message={sandboxError}
                  onDismiss={() => setSandboxError(null)}
                />
              ) : null}

              {sandboxResult ? (
                <div className="rounded-xl border border-[#C9A24A]/40 bg-background p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] border-b border-border pb-2">
                    <span className="font-extrabold text-[#0F2E36] dark:text-[#C9A24A]">
                      نتيجة الاختبار الحي ({sandboxResult.modelUsed})
                    </span>
                    <span className="font-mono text-muted-foreground tabular-nums">
                      {sandboxResult.latencyMs}ms · RAG: {sandboxResult.ragMatchesCount} مراجع
                    </span>
                  </div>
                  <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-foreground">
                    {sandboxResult.output}
                  </pre>
                  {sandboxResult.verifiedCitations.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {sandboxResult.verifiedCitations.map((c, i) => (
                        <span
                          key={`${c.lawName}-${c.articleNumber}-${i}`}
                          className="rounded bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300"
                        >
                          مادة ({c.articleNumber}) — {c.lawName}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </AdminPanel>
        </div>
      ) : null}

      {/* ================================================================= */}
      {/* 3. محرك المعرفة RAG (المختبر الهجين + السجل + المحرر بالتصنيفات)  */}
      {/* ================================================================= */}
      {subTab === "rag" ? (
        <div className="space-y-4">
          <AdminPanel
            title="مصادر المعرفة الموحدة للمساعد الذكي ومزامنة المشروع"
            subtitle="يعتمد المساعد تلقائياً على هرمية موثقة: (١) التشريعات اليمنية والأدلة الرسمية ← (٢) قاعدة RAG ومكتبة القوانين والمحاكم ← (٣) الأبحاث ومنشورات المنصة."
            actions={
              <button
                type="button"
                disabled={syncingProjectRag}
                onClick={() => void handleSyncProjectSourcesToRag()}
                className={ADMIN_BTN_PRIMARY_CLS}
              >
                {syncingProjectRag ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                <span>
                  {syncingProjectRag
                    ? "جارٍ المزامنة والفهرسة..."
                    : "مزامنة المكتبة والمنشورات والأدلة إلى RAG"}
                </span>
              </button>
            }
          >
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 text-xs">
                <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-2.5">
                  <p className="text-[11px] font-bold text-muted-foreground">تشريعات وأدلة رسمية</p>
                  <p className="mt-1 text-base font-black text-foreground tabular-nums">
                    {staticOfficialCount}
                  </p>
                  <p className="text-[10px] text-emerald-700 dark:text-emerald-300">
                    المستوى ١ · مفعّل دائماً
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-background p-2.5">
                  <p className="text-[11px] font-bold text-muted-foreground">قاعدة RAG المخصصة</p>
                  <p className="mt-1 text-base font-black text-foreground tabular-nums">
                    {sources.filter((s) => s.indexed !== false).length}
                  </p>
                  <p className="text-[10px] text-muted-foreground">من أصل {sources.length} مرجع</p>
                </div>
                <div className="rounded-lg border border-border bg-background p-2.5">
                  <p className="text-[11px] font-bold text-muted-foreground">
                    مكتبة القوانين والأبحاث
                  </p>
                  <p className="mt-1 text-base font-black text-foreground tabular-nums">
                    {projectCorpus.libraryContent.length}
                  </p>
                  <p className="text-[10px] text-muted-foreground">متصلة آلياً بالمساعد</p>
                </div>
                <div className="rounded-lg border border-border bg-background p-2.5">
                  <p className="text-[11px] font-bold text-muted-foreground">
                    منشورات المركز الإعلامي
                  </p>
                  <p className="mt-1 text-base font-black text-foreground tabular-nums">
                    {projectCorpus.mediaPosts.length}
                  </p>
                  <p className="text-[10px] text-muted-foreground">المستوى ٣ · داعمة وتوعوية</p>
                </div>
                <div className="rounded-lg border border-border bg-background p-2.5">
                  <p className="text-[11px] font-bold text-muted-foreground">دليل المحاكم الموثق</p>
                  <p className="mt-1 text-base font-black text-foreground tabular-nums">
                    {projectCorpus.judicialEntities.length}
                  </p>
                  <p className="text-[10px] text-muted-foreground">الاختصاص المكاني والعناوين</p>
                </div>
              </div>

              {syncFeedback ? (
                <InlineFeedbackBanner
                  tone={syncFeedback.tone}
                  title={syncFeedback.title}
                  message={syncFeedback.message}
                  onRetry={syncFeedback.onRetry}
                  onDismiss={syncFeedback.onDismiss}
                />
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-[11px]">
                <span className="text-muted-foreground">
                  مخطط قاعدة البيانات للبحث الدلالي الهجين (pgvector + knowledge_chunks HNSW + RLS
                  للخادم فقط):
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(RAG_HYBRID_AND_BENCHMARK_SQL).then(() => {
                        setCopiedVectorSql(true);
                        setTimeout(() => setCopiedVectorSql(false), 2500);
                      });
                    }}
                    className={ADMIN_BTN_SECONDARY_CLS}
                  >
                    <Copy className="h-3 w-3" />
                    <span>{copiedVectorSql ? "تم النسخ ✓" : "نسخ SQL الفهرس الدلالي"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowVectorSql((v) => !v)}
                    className={ADMIN_BTN_SECONDARY_CLS}
                  >
                    <span>{showVectorSql ? "إخفاء SQL" : "عرض SQL"}</span>
                  </button>
                </div>
              </div>

              {showVectorSql ? (
                <pre
                  dir="ltr"
                  className="max-h-64 overflow-auto rounded-lg border border-border bg-muted/40 p-3 text-left font-mono text-[11px] leading-relaxed text-foreground"
                >
                  {RAG_HYBRID_AND_BENCHMARK_SQL}
                </pre>
              ) : null}
            </div>
          </AdminPanel>

          <AdminRagCleanupPanel sources={sources} onEditSource={handleLoadEditSource} />

          <AdminPanel
            title="مختبر فحص الاسترجاع الدلالي (RAG Retrieval Tester)"
            subtitle="اختبر الاسترجاع الموحد عبر التشريعات اليمنية الرسمية + قاعدة RAG + مكتبة القوانين + منشورات المنصة + دليل المحاكم."
          >
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={ragQuery}
                  onChange={(e) => {
                    setRagQuery(e.target.value);
                    if (ragTested) setRagTested(false);
                  }}
                  placeholder="اكتب سؤالاً قانونياً لاختبار المقاطع التي سيجلبها النظام (مثال: مواعيد الاستئناف أو حجية البصيرة)..."
                  className={`${ADMIN_INPUT_CLS} flex-1`}
                />
                <select
                  value={ragTestCategory}
                  onChange={(e) => {
                    setRagTestCategory(e.target.value);
                    if (ragTested) setRagTested(false);
                  }}
                  aria-label="تصنيف اختبار RAG"
                  className={`${ADMIN_SELECT_CLS} sm:w-48`}
                >
                  <option value="">كل التصنيفات</option>
                  {KNOWLEDGE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setRagTested(true)}
                  disabled={!ragQuery.trim()}
                  className={`w-full sm:w-auto ${ADMIN_BTN_PRIMARY_CLS}`}
                >
                  <Search className="h-3.5 w-3.5" />
                  <span>اختبار الاسترجاع</span>
                </button>
              </div>

              {ragTestResults ? (
                <div className="border-t border-border pt-3 space-y-3">
                  {ragTestResults.totalHits === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      لم تطابق أي مقاطع مفهرسة أو مواد مدونة هذا الاستعلام حتى الآن. أضف مراجع تحتوي
                      على مصطلحات مرتبطة.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-[11px] font-extrabold text-foreground">
                        المراجع المسترجعة للمساعد وفق هرمية الثقة ({ragTestResults.totalHits}):
                      </p>
                      {ragTestResults.unifiedSources.map((src, idx) => (
                        <div
                          key={`${src.id}-${idx}`}
                          className={`rounded-lg border p-3 space-y-1.5 ${
                            src.trustTier === 1
                              ? "border-emerald-500/30 bg-emerald-500/5"
                              : "border-border bg-background"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-bold text-foreground tabular-nums">
                                #{idx + 1} {src.title}
                              </span>
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                  src.trustTier === 1
                                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                    : src.trustTier === 2
                                      ? "bg-[#0F2E36]/10 dark:bg-[#C9A24A]/15 text-[#0F2E36] dark:text-[#C9A24A]"
                                      : "bg-muted text-muted-foreground"
                                }`}
                              >
                                مستوى {src.trustTier} · {src.originLabel}
                              </span>
                            </div>
                            <span className="font-mono text-[#0F2E36] dark:text-[#C9A24A] tabular-nums">
                              score: {src.score}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
                            {src.excerpt}
                          </p>
                          {src.matchedTerms && src.matchedTerms.length > 0 ? (
                            <div className="flex flex-wrap gap-1 pt-0.5">
                              {src.matchedTerms.map((term) => (
                                <span
                                  key={term}
                                  className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground"
                                >
                                  {term}
                                </span>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          </AdminPanel>

          <div ref={ragListRef}>
            <AdminPanel
              title={`سجل مصادر المعرفة (${filteredSources.length})`}
              noPadding
              actions={
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="search"
                    value={ragSearchFilter}
                    onChange={(e) => setRagSearchFilter(e.target.value)}
                    placeholder="بحث في المصادر..."
                    aria-label="بحث في مصادر المعرفة"
                    className={`${ADMIN_INPUT_CLS} w-40 sm:w-48 py-1 text-xs`}
                  />
                  <select
                    value={ragCategoryFilter}
                    onChange={(e) => setRagCategoryFilter(e.target.value)}
                    aria-label="تصفية حسب التصنيف"
                    className={`${ADMIN_SELECT_CLS} w-36 py-1 text-xs`}
                  >
                    <option value="ALL">كل التصنيفات</option>
                    <option value="UNCATEGORIZED">بدون تصنيف</option>
                    {KNOWLEDGE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => void knowledgeQuery.refetch()}
                    aria-label="تحديث مصادر المعرفة"
                    className={ADMIN_BTN_SECONDARY_CLS}
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${knowledgeQuery.isFetching ? "animate-spin" : ""}`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={handleStartNewSource}
                    className={ADMIN_BTN_PRIMARY_CLS}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>إضافة مرجع جديد</span>
                  </button>
                </div>
              }
            >
              {ragListFeedback ? (
                <div className="border-b border-border p-3">
                  <InlineFeedbackBanner
                    tone={ragListFeedback.tone}
                    title={ragListFeedback.title}
                    message={ragListFeedback.message}
                    onRetry={ragListFeedback.onRetry}
                    onDismiss={ragListFeedback.onDismiss}
                  />
                </div>
              ) : null}

              {knowledgeQuery.isLoading ? (
                <p className="p-6 text-center text-xs text-muted-foreground">
                  جارٍ تحميل قاعدة المعرفة...
                </p>
              ) : knowledgeQuery.isError ? (
                <div className="p-4">
                  <InlineFeedbackBanner
                    tone="error"
                    title="تعذّر تحميل قاعدة المعرفة"
                    message={
                      knowledgeQuery.error instanceof Error
                        ? knowledgeQuery.error.message
                        : "تحقق من الاتصال بقاعدة البيانات ثم أعد المحاولة."
                    }
                    onRetry={() => void knowledgeQuery.refetch()}
                  />
                </div>
              ) : filteredSources.length === 0 ? (
                <div className="p-4">
                  <AdminEmptyState
                    icon={<Database className="h-5 w-5" />}
                    title="لا توجد مصادر معرفة بعد"
                    description="أضف قوانين أو مبادئ قضائية لتمكين محرك RAG من النموذج بالأسفل."
                  />
                </div>
              ) : (
                <>
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-right text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-border bg-muted/40 text-muted-foreground">
                          <th className="py-2.5 px-3 font-bold">المصدر</th>
                          <th className="py-2.5 px-3 font-bold">المقاطع</th>
                          <th className="py-2.5 px-3 font-bold">الفهرسة</th>
                          <th className="py-2.5 px-3 font-bold text-left">إجراءات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/60">
                        {filteredSources.map((src) => {
                          const isIndexed = src.indexed !== false;
                          const isSelected = editingId === src.id;
                          const chunkNum =
                            src.chunks_count ?? chunkLegalText(src.content || "").length;
                          return (
                            <tr
                              key={src.id}
                              aria-current={isSelected ? "true" : undefined}
                              className={isSelected ? ADMIN_SELECTED_ROW_CLS : "hover:bg-muted/30"}
                            >
                              <td className="py-2.5 px-3 max-w-[260px]">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <p className="font-bold text-foreground truncate">{src.title}</p>
                                  {src.category ? (
                                    <span className="rounded bg-[#0F2E36]/10 dark:bg-[#C9A24A]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#0F2E36] dark:text-[#C9A24A]">
                                      {src.category}
                                    </span>
                                  ) : null}
                                </div>
                                {isSelected ? (
                                  <AdminSelectedIndicator
                                    label="قيد التعديل بالأسفل"
                                    className="mt-1"
                                  />
                                ) : (
                                  <p className="text-[11px] text-muted-foreground truncate">
                                    {(src.content || "").slice(0, 75)}
                                  </p>
                                )}
                                {confirmDeleteId === src.id ? (
                                  <div className="mt-2">
                                    <AdminInlineConfirm
                                      message={`حذف المصدر «${src.title}»؟`}
                                      busy={deletingSource}
                                      onCancel={() => setConfirmDeleteId(null)}
                                      onConfirm={() => void handleDeleteSource(src.id)}
                                    />
                                  </div>
                                ) : null}
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums">{chunkNum}</td>
                              <td className="py-2.5 px-3">
                                <button
                                  type="button"
                                  disabled={busyToggleId === src.id}
                                  onClick={() => void handleToggleIndexed(src)}
                                  className="rounded px-1.5 py-1 hover:bg-muted disabled:opacity-50"
                                >
                                  <AdminStatusText
                                    tone={isIndexed ? "success" : "neutral"}
                                    label={
                                      busyToggleId === src.id
                                        ? "جارٍ التحديث..."
                                        : isIndexed
                                          ? "مفهرس"
                                          : "معطّل"
                                    }
                                  />
                                </button>
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="flex items-center justify-end gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleLoadEditSource(src)}
                                    title="تعديل"
                                    aria-label={`تعديل ${src.title}`}
                                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                                      isSelected
                                        ? "border-[#C9A24A] bg-[#0F2E36] text-[#C9A24A]"
                                        : "border-border text-foreground hover:border-[#C9A24A]"
                                    }`}
                                  >
                                    <span className="inline-flex items-center gap-1">
                                      <Pencil className="h-3 w-3" />
                                      <span>تعديل</span>
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmDeleteId((cur) => (cur === src.id ? null : src.id))
                                    }
                                    title="حذف"
                                    aria-label={`حذف ${src.title}`}
                                    className="rounded-lg border border-border p-1.5 text-red-600 dark:text-red-400 hover:bg-red-500/10"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* بطاقات الجوال لمصادر المعرفة */}
                  <div className="divide-y divide-border/70 md:hidden">
                    {filteredSources.map((src) => {
                      const isIndexed = src.indexed !== false;
                      const isSelected = editingId === src.id;
                      const chunkNum = src.chunks_count ?? chunkLegalText(src.content || "").length;
                      return (
                        <article
                          key={src.id}
                          aria-current={isSelected ? "true" : undefined}
                          className={`p-3.5 space-y-2.5 transition-colors ${
                            isSelected ? ADMIN_SELECTED_CARD_CLS : ""
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 space-y-0.5">
                              <h4 className="text-xs font-extrabold text-foreground">
                                {src.title}
                              </h4>
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground tabular-nums">
                                <span>{chunkNum} مقطع</span>
                                {src.category ? (
                                  <span className="rounded bg-[#0F2E36]/10 dark:bg-[#C9A24A]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#0F2E36] dark:text-[#C9A24A]">
                                    {src.category}
                                  </span>
                                ) : null}
                              </div>
                              {isSelected ? (
                                <AdminSelectedIndicator label="قيد التعديل بالأسفل" />
                              ) : null}
                            </div>
                            <button
                              type="button"
                              disabled={busyToggleId === src.id}
                              onClick={() => void handleToggleIndexed(src)}
                              className="min-h-[36px] rounded-md border border-border px-2 text-[11px] font-bold"
                            >
                              <AdminStatusText
                                tone={isIndexed ? "success" : "neutral"}
                                label={isIndexed ? "مفهرس" : "معطّل"}
                              />
                            </button>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleLoadEditSource(src)}
                              className={`flex-1 ${
                                isSelected ? ADMIN_BTN_PRIMARY_CLS : ADMIN_BTN_SECONDARY_CLS
                              }`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              <span>{isSelected ? "قيد التعديل بالأسفل" : "تعديل"}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDeleteId((cur) => (cur === src.id ? null : src.id))
                              }
                              aria-label={`حذف ${src.title}`}
                              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-red-600/25 bg-red-600/5 text-red-600 dark:text-red-400"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          {confirmDeleteId === src.id ? (
                            <AdminInlineConfirm
                              message={`حذف المصدر «${src.title}»؟`}
                              busy={deletingSource}
                              onCancel={() => setConfirmDeleteId(null)}
                              onConfirm={() => void handleDeleteSource(src.id)}
                            />
                          ) : null}
                        </article>
                      );
                    })}
                  </div>
                </>
              )}
            </AdminPanel>
          </div>

          {/* نموذج إضافة / تعديل مصدر معرفة أسفل القائمة مباشرة */}
          <section ref={ragFormRef} data-workspace-panel="open" className="scroll-mt-20">
            <form noValidate onSubmit={handleSaveSource}>
              <AdminPanel
                className="border-[#C9A24A]/50"
                title={editingId ? "تعديل مصدر معرفة (RAG)" : "إضافة مرجع لمحرك RAG"}
                subtitle="تقسيم وفهرسة المواد التشريعية والسوابق لاسترجاعها أثناء المرافعة والاستشارة."
                noPadding
                actions={
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => scrollWorkspaceIntoView(ragListRef.current)}
                      className="inline-flex min-h-[36px] sm:min-h-0 items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] font-bold text-muted-foreground hover:text-foreground"
                    >
                      <ArrowUp className="h-3 w-3" />
                      <span>العودة للقائمة</span>
                    </button>
                    {editingId ? (
                      <button
                        type="button"
                        onClick={resetSourceForm}
                        className={ADMIN_BTN_SECONDARY_CLS}
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>إلغاء التعديل</span>
                      </button>
                    ) : null}
                  </div>
                }
              >
                <div className="p-4 space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <label className="block space-y-1 text-xs font-bold text-foreground md:col-span-2">
                      <span>عنوان المرجع أو القانون *</span>
                      <input
                        ref={sourceTitleRef}
                        value={sourceTitle}
                        onChange={(e) => {
                          setSourceTitle(e.target.value);
                          if (fieldErrs.sourceTitle) {
                            setFieldErrs((prev) => ({ ...prev, sourceTitle: undefined }));
                          }
                        }}
                        placeholder="مثال: قانون الإثبات اليمني — باب المحررات الرسمية"
                        aria-invalid={Boolean(fieldErrs.sourceTitle)}
                        className={`${ADMIN_INPUT_CLS} ${fieldErrs.sourceTitle ? FIELD_ERROR_RING : ""}`}
                      />
                      <FieldErrorText message={fieldErrs.sourceTitle} />
                    </label>

                    <label className="block space-y-1 text-xs font-bold text-foreground">
                      <span>التصنيف القانوني (لتعزيز دقة RAG)</span>
                      <select
                        value={sourceCategory}
                        onChange={(e) => setSourceCategory(e.target.value)}
                        className={ADMIN_SELECT_CLS}
                      >
                        <option value="">عام / بدون تصنيف</option>
                        {KNOWLEDGE_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block space-y-1 text-xs font-bold text-foreground">
                      <span>نوع المصدر المعرفي</span>
                      <select
                        value={sourceType}
                        onChange={(e) =>
                          setSourceType(
                            e.target.value as "legal_text" | "statute" | "precedent" | "file",
                          )
                        }
                        className={ADMIN_SELECT_CLS}
                      >
                        <option value="statute">نص قانوني / تشريع</option>
                        <option value="precedent">مبدأ أو حكم محكمة عليا</option>
                        <option value="legal_text">مذكرة أو شرح فقهي/قانوني</option>
                        <option value="file">ملف مستورد</option>
                      </select>
                    </label>
                  </div>

                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-border px-3 py-2">
                      <span className="text-[11px] font-bold text-muted-foreground">
                        استيراد محتوى مباشر من ملف (Word: .doc / .docx أو .txt / .md / .json)
                      </span>
                      <label className={`${ADMIN_BTN_SECONDARY_CLS} cursor-pointer py-1 px-2.5`}>
                        <FileUp className="h-3.5 w-3.5" />
                        <span>اختيار ملف</span>
                        <input
                          type="file"
                          accept={`${WORD_FILE_ACCEPT},.txt,.md,.json,text/plain`}
                          onChange={(e) => void handleKnowledgeFileUpload(e)}
                          className="hidden"
                        />
                      </label>
                    </div>
                    {sourceFileFeedback ? (
                      <InlineFeedbackBanner
                        tone={sourceFileFeedback.tone}
                        message={sourceFileFeedback.message}
                        onDismiss={sourceFileFeedback.onDismiss}
                      />
                    ) : null}
                  </div>

                  <label className="block space-y-1 text-xs font-bold text-foreground">
                    <div className="flex items-center justify-between">
                      <span>نص المحتوى / مواد الفهرس *</span>
                      <span className="text-[10px] font-mono text-[#0F2E36] dark:text-[#C9A24A] tabular-nums">
                        المقاطع المتوقعة: {previewChunks.length}
                      </span>
                    </div>
                    <textarea
                      ref={sourceContentRef}
                      rows={10}
                      value={sourceContent}
                      onChange={(e) => {
                        setSourceContent(e.target.value);
                        if (fieldErrs.sourceContent) {
                          setFieldErrs((prev) => ({ ...prev, sourceContent: undefined }));
                        }
                      }}
                      placeholder="الصق مواد القانون أو المبادئ القضائية هنا ليتم تقسيمها وفهرستها تلقائياً في محرك RAG..."
                      aria-invalid={Boolean(fieldErrs.sourceContent)}
                      className={`${ADMIN_TEXTAREA_CLS} leading-relaxed ${
                        fieldErrs.sourceContent ? FIELD_ERROR_RING : ""
                      }`}
                    />
                    <FieldErrorText message={fieldErrs.sourceContent} />
                  </label>
                </div>

                <AdminStickyFormBar
                  saveType="submit"
                  isSaving={savingSource}
                  saveLabel={editingId ? "تحديث وإعادة الفهرسة" : "حفظ وفهرسة في محرك RAG"}
                  savingLabel="جارٍ الفهرسة والحفظ..."
                  cancelLabel={editingId ? "إلغاء التعديل" : "مسح الحقول"}
                  onCancel={resetSourceForm}
                  feedback={sourceFeedback}
                />
              </AdminPanel>
            </form>
          </section>
        </div>
      ) : null}

      {/* ================================================================= */}
      {/* 4. اختبار جودة المستشار (30 سؤالاً قياسياً)                       */}
      {/* ================================================================= */}
      {subTab === "notebooks" ? <AdminLegalNotebooks /> : null}
      {subTab === "benchmark" ? <AdminAiBenchmark /> : null}
    </div>
  );
}

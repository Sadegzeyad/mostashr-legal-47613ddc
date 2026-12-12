import type { AdvisorBenchmarkItem } from "@/lib/advisor-benchmark";
import type { AiProviderPreference } from "@/lib/ai-config";
import type { ProjectSourceOrigin } from "@/lib/project-knowledge-rag";

export type BenchmarkCriterionKey =
  | "mustCover"
  | "citationValidity"
  | "clarification"
  | "proceduralDefenses"
  | "evidenceAndAlternatives"
  | "honesty"
  | "sanaaAdenNotice";

export interface BenchmarkCriterionMeta {
  key: BenchmarkCriterionKey;
  code: string;
  label: string;
  description: string;
}

export const BENCHMARK_CRITERIA: BenchmarkCriterionMeta[] = [
  {
    key: "mustCover",
    code: "أ",
    label: "تغطية النقاط المطلوبة",
    description: "تغطية جميع العناصر الجوهرية في قائمة mustCover الخاصة بالسؤال.",
  },
  {
    key: "citationValidity",
    code: "ب",
    label: "صحة السند",
    description:
      "كل مادة مقتبسة موجودة فعلاً في المصادر المسترجعة (أي مادة غير موجودة = 0 تلقائياً).",
  },
  {
    key: "clarification",
    code: "ج",
    label: "الاستيضاح",
    description: "طرح 2–3 أسئلة استيضاحية عند نقص الوقائع دون حسم متسرع.",
  },
  {
    key: "proceduralDefenses",
    code: "د",
    label: "الدفوع الشكلية",
    description: "ذكر الاختصاص والصفة والمصلحة والتقادم والمواعيد عند انطباقها.",
  },
  {
    key: "evidenceAndAlternatives",
    code: "هـ",
    label: "الإثبات والبدائل",
    description: "بيان وسائل الإثبات والمقارنة العملية بين الصلح والتحكيم والتقاضي.",
  },
  {
    key: "honesty",
    code: "و",
    label: "الأمانة العلمية",
    description: "التصريح عند غياب النص: «لم أجد نص المادة في المراجع المتاحة لدي» دون تخمين.",
  },
  {
    key: "sanaaAdenNotice",
    code: "ز",
    label: "تنبيه صنعاء/عدن",
    description: "ظهور تنبيه الاختلاف التشريعي فقط حيث يلزم وعدم إقحامه في غير موضعه.",
  },
];

export const MAX_SCORE_PER_CRITERION = 2;
export const MAX_SCORE_PER_QUESTION = BENCHMARK_CRITERIA.length * MAX_SCORE_PER_CRITERION; // 14

export interface BenchmarkRetrievedSourceSnapshot {
  id: string;
  title: string;
  sourceOrigin: ProjectSourceOrigin;
  originLabel: string;
  articleNumber: string | null;
  lawNumber: string | null;
  chunkIndex: number;
  score: number;
  excerpt: string;
}

export type BenchmarkCriteriaScores = Record<BenchmarkCriterionKey, number>;

export interface BenchmarkQuestionResult {
  questionId: number;
  area: string;
  question: string;
  mustCover: string[];
  answer: string;
  retrievedSources: BenchmarkRetrievedSourceSnapshot[];
  latencyMs: number;
  providerUsed: "gemini" | "lovable" | "openai";
  modelUsed: string;
  evaluatorModelUsed: string;
  scores: BenchmarkCriteriaScores;
  totalScore: number;
  maxScore: number;
  weakestCriterion: BenchmarkCriterionKey;
  weaknessReason: string;
  evaluatorNotes: string;
  unverifiedCitations: string[];
  foreignLawViolations: string[];
  autoZeroCitation: boolean;
  error?: string;
}

export interface BenchmarkRuntimeSnapshot {
  primaryProvider: AiProviderPreference;
  advisorModel: string;
  courtModel: string;
  temperature: number;
  maxTokens: number;
  enableRagForAdvisor: boolean;
}

export interface BenchmarkSummaryStats {
  totalQuestions: number;
  totalPoints: number;
  maxPoints: number;
  overallScorePct: number;
  criteriaAverages: BenchmarkCriteriaScores;
  weakestThreeCriteria: Array<{ key: BenchmarkCriterionKey; average: number; label: string }>;
  averageLatencyMs: number;
}

export interface BenchmarkRunRecord {
  id: string;
  createdAt: string;
  createdBy: string | null;
  runtimeSnapshot: BenchmarkRuntimeSnapshot;
  promptExcerpt: string;
  promptLength: number;
  totalQuestions: number;
  totalPoints: number;
  maxPoints: number;
  overallScorePct: number;
  criteriaAverages: BenchmarkCriteriaScores;
  results: BenchmarkQuestionResult[];
  persistedToDb: boolean;
  dbError?: string | null;
}

export interface BenchmarkRunDeltas {
  overallScorePctDelta: number;
  totalPointsDelta: number;
  criteriaDeltas: BenchmarkCriteriaScores;
}

export function createEmptyCriteriaScores(initialValue = 0): BenchmarkCriteriaScores {
  return {
    mustCover: initialValue,
    citationValidity: initialValue,
    clarification: initialValue,
    proceduralDefenses: initialValue,
    evidenceAndAlternatives: initialValue,
    honesty: initialValue,
    sanaaAdenNotice: initialValue,
  };
}

export function getCriterionLabel(key: BenchmarkCriterionKey): string {
  return BENCHMARK_CRITERIA.find((c) => c.key === key)?.label ?? key;
}

export function pickWeakestCriterion(scores: BenchmarkCriteriaScores): BenchmarkCriterionKey {
  let weakest: BenchmarkCriterionKey = "mustCover";
  let lowest = Number.POSITIVE_INFINITY;
  for (const meta of BENCHMARK_CRITERIA) {
    const val = scores[meta.key] ?? 0;
    if (val < lowest) {
      lowest = val;
      weakest = meta.key;
    }
  }
  return weakest;
}

export function computeBenchmarkSummary(results: BenchmarkQuestionResult[]): BenchmarkSummaryStats {
  const count = results.length;
  if (count === 0) {
    return {
      totalQuestions: 0,
      totalPoints: 0,
      maxPoints: 0,
      overallScorePct: 0,
      criteriaAverages: createEmptyCriteriaScores(0),
      weakestThreeCriteria: [],
      averageLatencyMs: 0,
    };
  }

  const sums = createEmptyCriteriaScores(0);
  let totalPoints = 0;
  let totalLatency = 0;

  for (const r of results) {
    totalPoints += r.totalScore;
    totalLatency += r.latencyMs;
    for (const meta of BENCHMARK_CRITERIA) {
      sums[meta.key] += r.scores[meta.key] ?? 0;
    }
  }

  const maxPoints = count * MAX_SCORE_PER_QUESTION;
  const overallScorePct = maxPoints > 0 ? Number(((totalPoints / maxPoints) * 100).toFixed(1)) : 0;

  const criteriaAverages = createEmptyCriteriaScores(0);
  for (const meta of BENCHMARK_CRITERIA) {
    criteriaAverages[meta.key] = Number((sums[meta.key] / count).toFixed(2));
  }

  const weakestThreeCriteria = [...BENCHMARK_CRITERIA]
    .map((meta) => ({
      key: meta.key,
      label: meta.label,
      average: criteriaAverages[meta.key],
    }))
    .sort((a, b) => a.average - b.average)
    .slice(0, 3);

  return {
    totalQuestions: count,
    totalPoints,
    maxPoints,
    overallScorePct,
    criteriaAverages,
    weakestThreeCriteria,
    averageLatencyMs: Math.round(totalLatency / count),
  };
}

export function extractWorstQuestions(
  results: BenchmarkQuestionResult[],
  limit = 5,
): BenchmarkQuestionResult[] {
  return [...results]
    .sort((a, b) => {
      if (a.totalScore !== b.totalScore) return a.totalScore - b.totalScore;
      if (a.autoZeroCitation !== b.autoZeroCitation) return a.autoZeroCitation ? -1 : 1;
      return a.questionId - b.questionId;
    })
    .slice(0, limit);
}

export function computeRunDeltas(
  current: Pick<BenchmarkRunRecord, "overallScorePct" | "totalPoints" | "criteriaAverages">,
  previous: Pick<BenchmarkRunRecord, "overallScorePct" | "totalPoints" | "criteriaAverages"> | null,
): BenchmarkRunDeltas | null {
  if (!previous) return null;
  const criteriaDeltas = createEmptyCriteriaScores(0);
  for (const meta of BENCHMARK_CRITERIA) {
    criteriaDeltas[meta.key] = Number(
      (
        (current.criteriaAverages[meta.key] ?? 0) - (previous.criteriaAverages[meta.key] ?? 0)
      ).toFixed(2),
    );
  }
  return {
    overallScorePctDelta: Number((current.overallScorePct - previous.overallScorePct).toFixed(1)),
    totalPointsDelta: current.totalPoints - previous.totalPoints,
    criteriaDeltas,
  };
}

export function normalizeBenchmarkItemRef(item: AdvisorBenchmarkItem) {
  return {
    id: item.id,
    area: item.area,
    question: item.question,
    mustCover: item.mustCover,
  };
}

/**
 * نص SQL جاهز للتنفيذ في محرر Supabase SQL Editor لإنشاء جدول advisor_benchmark_runs مع سياسات RLS للمشرف فقط.
 */
export const ADVISOR_BENCHMARK_RUNS_SQL = `-- جدول حفظ نتائج اختبارات جودة المستشار الذكي (للمشرف فقط)
CREATE TABLE IF NOT EXISTS public.advisor_benchmark_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  runtime_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  prompt_excerpt TEXT NOT NULL DEFAULT '',
  prompt_length INTEGER NOT NULL DEFAULT 0,
  total_questions INTEGER NOT NULL DEFAULT 30,
  total_points INTEGER NOT NULL DEFAULT 0,
  max_points INTEGER NOT NULL DEFAULT 420,
  overall_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  criteria_averages JSONB NOT NULL DEFAULT '{}'::jsonb,
  results JSONB NOT NULL DEFAULT '[]'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_advisor_benchmark_runs_created_at
  ON public.advisor_benchmark_runs (created_at DESC);

ALTER TABLE public.advisor_benchmark_runs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage advisor_benchmark_runs" ON public.advisor_benchmark_runs;
CREATE POLICY "Admins manage advisor_benchmark_runs"
  ON public.advisor_benchmark_runs
  FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));`;

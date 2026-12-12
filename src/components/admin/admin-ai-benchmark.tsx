import { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  Copy,
  Eye,
  History,
  Loader2,
  Play,
  RotateCcw,
  Square,
} from "lucide-react";
import { ADVISOR_BENCHMARK } from "@/lib/advisor-benchmark";
import {
  listAdvisorBenchmarkRunsFn,
  runBenchmarkQuestionFn,
  saveAdvisorBenchmarkRunFn,
} from "@/lib/advisor-benchmark.functions";
import {
  ADVISOR_BENCHMARK_RUNS_SQL,
  BENCHMARK_CRITERIA,
  MAX_SCORE_PER_CRITERION,
  MAX_SCORE_PER_QUESTION,
  computeBenchmarkSummary,
  computeRunDeltas,
  extractWorstQuestions,
  getCriterionLabel,
  type BenchmarkCriterionKey,
  type BenchmarkQuestionResult,
  type BenchmarkRunRecord,
} from "@/lib/advisor-benchmark-types";
import {
  ADMIN_BTN_PRIMARY_CLS,
  ADMIN_BTN_SECONDARY_CLS,
  ADMIN_SELECT_CLS,
  ADMIN_SELECTED_ROW_CLS,
  AdminEmptyState,
  AdminKpiStrip,
  AdminPanel,
  AdminSplitWorkspace,
  AdminToolbar,
} from "@/components/admin/admin-ui";
import { InlineFeedbackBanner } from "@/components/ui/action-feedback";

const INTER_QUESTION_DELAY_MS = 450;

function DeltaIndicator({ delta, unit = "" }: { delta: number | null | undefined; unit?: string }) {
  if (delta === null || delta === undefined || delta === 0) {
    return <span className="text-[11px] text-muted-foreground tabular-nums">—</span>;
  }
  const positive = delta > 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-[11px] font-bold tabular-nums ${
        positive ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"
      }`}
    >
      {positive ? (
        <ArrowUp className="h-3 w-3 shrink-0" aria-label="صعود" />
      ) : (
        <ArrowDown className="h-3 w-3 shrink-0" aria-label="هبوط" />
      )}
      <span>
        {positive ? "+" : ""}
        {delta}
        {unit}
      </span>
    </span>
  );
}

export function AdminAiBenchmark() {
  const qc = useQueryClient();
  const callListRuns = useServerFn(listAdvisorBenchmarkRunsFn);
  const callRunQuestion = useServerFn(runBenchmarkQuestionFn);
  const callSaveRun = useServerFn(saveAdvisorBenchmarkRunFn);

  const [sessionRuns, setSessionRuns] = useState<BenchmarkRunRecord[]>([]);
  const [selectedRunId, setSelectedRunId] = useState<string>("");
  const [selectedQuestionId, setSelectedQuestionId] = useState<number | null>(null);

  const [isRunning, setIsRunning] = useState(false);
  const [progressIndex, setProgressIndex] = useState(0);
  const [currentQuestionLabel, setCurrentQuestionLabel] = useState("");
  const [liveResults, setLiveResults] = useState<BenchmarkQuestionResult[]>([]);
  const [runFeedback, setRunFeedback] = useState<{
    tone: "success" | "warning" | "error" | "info";
    title?: string;
    message: string;
  } | null>(null);
  const [showSqlSetup, setShowSqlSetup] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [filterCriterion, setFilterCriterion] = useState<string>("all");

  const abortRef = useRef(false);

  const runsQuery = useQuery({
    queryKey: ["admin-advisor-benchmark-runs"],
    queryFn: async () => callListRuns({}),
    staleTime: 30_000,
  });

  const allRuns = useMemo(() => {
    const dbRuns = runsQuery.data?.runs ?? [];
    const seen = new Set(dbRuns.map((r) => r.id));
    const merged = [...sessionRuns.filter((r) => !seen.has(r.id)), ...dbRuns];
    merged.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return merged;
  }, [runsQuery.data?.runs, sessionRuns]);

  const activeRun = useMemo(() => {
    if (allRuns.length === 0) return null;
    if (selectedRunId) {
      const found = allRuns.find((r) => r.id === selectedRunId);
      if (found) return found;
    }
    return allRuns[0] ?? null;
  }, [allRuns, selectedRunId]);

  const previousRun = useMemo(() => {
    if (!activeRun || allRuns.length < 2) return null;
    const idx = allRuns.findIndex((r) => r.id === activeRun.id);
    return idx >= 0 && idx + 1 < allRuns.length ? allRuns[idx + 1]! : null;
  }, [allRuns, activeRun]);

  const displayedResults = useMemo(() => {
    if (isRunning && liveResults.length > 0) return liveResults;
    return activeRun?.results ?? [];
  }, [isRunning, liveResults, activeRun]);

  const summary = useMemo(() => {
    if (activeRun && !isRunning) {
      return {
        ...computeBenchmarkSummary(activeRun.results),
        overallScorePct: activeRun.overallScorePct,
        totalPoints: activeRun.totalPoints,
        maxPoints: activeRun.maxPoints,
        criteriaAverages: activeRun.criteriaAverages,
      };
    }
    return computeBenchmarkSummary(displayedResults);
  }, [activeRun, isRunning, displayedResults]);

  const deltas = useMemo(() => {
    if (!activeRun || isRunning) return null;
    return computeRunDeltas(activeRun, previousRun);
  }, [activeRun, previousRun, isRunning]);

  const worstFive = useMemo(() => extractWorstQuestions(displayedResults, 5), [displayedResults]);

  const filteredQuestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return displayedResults.filter((item) => {
      if (filterCriterion !== "all" && item.weakestCriterion !== filterCriterion) {
        return false;
      }
      if (!q) return true;
      return (
        item.question.toLowerCase().includes(q) ||
        item.area.toLowerCase().includes(q) ||
        String(item.questionId) === q
      );
    });
  }, [displayedResults, searchQuery, filterCriterion]);

  const inspectedResult = useMemo(
    () => displayedResults.find((r) => r.questionId === selectedQuestionId) ?? null,
    [displayedResults, selectedQuestionId],
  );

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(ADVISOR_BENCHMARK_RUNS_SQL);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2000);
    } catch {
      /* ignore clipboard error */
    }
  };

  const handleStartBenchmark = async () => {
    if (isRunning) return;
    abortRef.current = false;
    setIsRunning(true);
    setProgressIndex(0);
    setLiveResults([]);
    setSelectedQuestionId(null);
    setRunFeedback(null);

    const collected: BenchmarkQuestionResult[] = [];
    const total = ADVISOR_BENCHMARK.length;

    try {
      for (let i = 0; i < total; i += 1) {
        if (abortRef.current) {
          setRunFeedback({
            tone: "warning",
            title: "تم إيقاف الاختبار",
            message: `تم إكمال ${collected.length} من ${total} سؤالاً قبل الإيقاف اليدوي.`,
          });
          setIsRunning(false);
          return;
        }

        const item = ADVISOR_BENCHMARK[i]!;
        setProgressIndex(i + 1);
        setCurrentQuestionLabel(`(${item.id}) ${item.area}: ${item.question}`);

        const res = await callRunQuestion({ data: { questionId: item.id } });
        collected.push(res);
        setLiveResults([...collected]);

        if (i < total - 1 && !abortRef.current) {
          await new Promise((resolve) => setTimeout(resolve, INTER_QUESTION_DELAY_MS));
        }
      }

      const savedRun = await callSaveRun({ data: { results: collected } });
      setSessionRuns((prev) => [savedRun, ...prev]);
      setSelectedRunId(savedRun.id);
      void qc.invalidateQueries({ queryKey: ["admin-advisor-benchmark-runs"] });

      setRunFeedback({
        tone: savedRun.persistedToDb ? "success" : "warning",
        title: savedRun.persistedToDb
          ? "اكتمل اختبار الجودة الثلاثيني وحُفظت النتائج"
          : "اكتمل الاختبار مع تنبيه في حفظ قاعدة البيانات",
        message: savedRun.persistedToDb
          ? `الدرجة الإجمالية: ${savedRun.overallScorePct}% (${savedRun.totalPoints} من ${savedRun.maxPoints} نقطة).`
          : `الدرجة الإجمالية: ${savedRun.overallScorePct}% (${savedRun.totalPoints} من ${savedRun.maxPoints}). ${savedRun.dbError || "يرجى تنفيذ كود SQL لجدول advisor_benchmark_runs."}`,
      });
    } catch (err) {
      setRunFeedback({
        tone: "error",
        title: "تعذّر إكمال اختبار الجودة",
        message: err instanceof Error ? err.message : "حدث خطأ غير متوقع أثناء التشغيل.",
      });
    } finally {
      setIsRunning(false);
      setCurrentQuestionLabel("");
    }
  };

  const handleStopBenchmark = () => {
    abortRef.current = true;
  };

  const weakestKeysSet = useMemo(
    () => new Set(summary.weakestThreeCriteria.map((w) => w.key)),
    [summary.weakestThreeCriteria],
  );

  return (
    <div className="space-y-4">
      <AdminPanel
        title="اختبار جودة المستشار الذكي (30 سؤالاً قياسياً)"
        subtitle="يمرر الأسئلة الثلاثين عبر المسار الحقيقي للمستشار، ويُقيّم كل إجابة بمُقيّم منفصل (Temperature 0) على 7 معايير قانونية يمنية."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {allRuns.length > 0 ? (
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <History className="h-3.5 w-3.5 shrink-0" />
                <select
                  aria-label="اختيار سجل تشغيل سابق"
                  value={activeRun?.id ?? ""}
                  onChange={(e) => setSelectedRunId(e.target.value)}
                  disabled={isRunning}
                  className={`${ADMIN_SELECT_CLS} w-auto min-w-[200px]`}
                >
                  {allRuns.map((run, idx) => (
                    <option key={run.id} value={run.id}>
                      {idx === 0 ? "الأحدث · " : ""}
                      {new Date(run.createdAt).toLocaleString("ar-YE", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}{" "}
                      ({run.overallScorePct}%)
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            {isRunning ? (
              <button
                type="button"
                onClick={handleStopBenchmark}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-red-600/30 bg-red-600/10 px-3.5 py-2 text-xs font-bold text-red-700 dark:text-red-400 hover:bg-red-600/15"
              >
                <Square className="h-3.5 w-3.5" />
                <span>إيقاف الاختبار</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleStartBenchmark()}
                className={ADMIN_BTN_PRIMARY_CLS}
              >
                <Play className="h-3.5 w-3.5" />
                <span>تشغيل الاختبار</span>
              </button>
            )}
          </div>
        }
      >
        {isRunning ? (
          <div className="mb-4 space-y-2 rounded-lg border border-border bg-muted/30 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-foreground">
              <span className="inline-flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-[#C9A24A]" />
                <span>
                  جارٍ تقييم السؤال <span className="tabular-nums">{progressIndex}</span> من 30
                </span>
              </span>
              <span className="font-mono text-muted-foreground tabular-nums">
                {Math.round((progressIndex / ADVISOR_BENCHMARK.length) * 100)}%
              </span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={progressIndex}
              aria-valuemin={0}
              aria-valuemax={ADVISOR_BENCHMARK.length}
              className="h-2.5 w-full overflow-hidden rounded-full bg-muted"
            >
              <div
                className="h-full bg-[#0F2E36] dark:bg-[#C9A24A] transition-all duration-300"
                style={{
                  width: `${Math.max(3, Math.round((progressIndex / ADVISOR_BENCHMARK.length) * 100))}%`,
                }}
              />
            </div>
            {currentQuestionLabel ? (
              <p className="truncate text-[11px] text-muted-foreground">{currentQuestionLabel}</p>
            ) : null}
          </div>
        ) : null}

        {runFeedback ? (
          <div className="mb-4">
            <InlineFeedbackBanner
              tone={runFeedback.tone}
              title={runFeedback.title}
              message={runFeedback.message}
              onDismiss={() => setRunFeedback(null)}
            />
          </div>
        ) : null}

        {runsQuery.data?.sqlSetupRequired ? (
          <div className="mb-4 space-y-2">
            <InlineFeedbackBanner
              tone="info"
              title="تهيئة جدول حفظ النتائج في Supabase"
              message="جدول advisor_benchmark_runs غير مهيأ بعد أو قاعدة البيانات غير متصلة حالياً. يمكنك عرض نتائج التشغيل المباشر هنا، أو نسخ كود SQL لتفعيله في Supabase SQL Editor."
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowSqlSetup((v) => !v)}
                className={ADMIN_BTN_SECONDARY_CLS}
              >
                <span>{showSqlSetup ? "إخفاء كود SQL" : "عرض كود SQL لجدول الاختبار"}</span>
              </button>
              {showSqlSetup ? (
                <button
                  type="button"
                  onClick={() => void handleCopySql()}
                  className={ADMIN_BTN_SECONDARY_CLS}
                >
                  {copiedSql ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedSql ? "تم النسخ" : "نسخ SQL"}</span>
                </button>
              ) : null}
            </div>
            {showSqlSetup ? (
              <pre
                dir="ltr"
                className="max-h-60 overflow-auto rounded-lg border border-border bg-muted/40 p-3 text-[11px] font-mono text-foreground"
              >
                {ADVISOR_BENCHMARK_RUNS_SQL}
              </pre>
            ) : null}
          </div>
        ) : null}

        {displayedResults.length === 0 && !runsQuery.isLoading ? (
          <AdminEmptyState
            icon={<BookOpen className="h-5 w-5" />}
            title="لم يُسجّل أي تشغيل لاختبار الجودة بعد"
            description="اضغط على زر «تشغيل الاختبار» لتمرير الأسئلة الثلاثين عبر المستشار الحقيقي وحفظ خط الأساس الأول للمقارنة."
            action={
              <button
                type="button"
                onClick={() => void handleStartBenchmark()}
                className={ADMIN_BTN_PRIMARY_CLS}
              >
                <Play className="h-3.5 w-3.5" />
                <span>تشغيل الاختبار الآن (30 سؤالاً)</span>
              </button>
            }
          />
        ) : null}

        {displayedResults.length > 0 ? (
          <div className="space-y-5">
            {/* 1. الشريط العلوي للدرجة الإجمالية والمقارنة مع التشغيل السابق */}
            <AdminKpiStrip
              columns={4}
              items={[
                {
                  id: "overall",
                  label: "الدرجة الإجمالية",
                  value: `${summary.overallScorePct}%`,
                  hint: deltas
                    ? `السابق: ${deltas.overallScorePctDelta > 0 ? `▲ +${deltas.overallScorePctDelta}%` : deltas.overallScorePctDelta < 0 ? `▼ ${deltas.overallScorePctDelta}%` : "0%"}`
                    : `${summary.totalPoints} / ${summary.maxPoints}`,
                  tone:
                    summary.overallScorePct >= 80
                      ? "success"
                      : summary.overallScorePct >= 60
                        ? "gold"
                        : "danger",
                },
                {
                  id: "points",
                  label: "مجموع النقاط",
                  value: `${summary.totalPoints} / ${summary.maxPoints}`,
                  hint: deltas
                    ? deltas.totalPointsDelta > 0
                      ? `▲ +${deltas.totalPointsDelta} نقطة`
                      : deltas.totalPointsDelta < 0
                        ? `▼ ${deltas.totalPointsDelta} نقطة`
                        : "بدون تغير"
                    : `${summary.totalQuestions} سؤالاً`,
                  tone: "default",
                },
                {
                  id: "weakest-avg",
                  label: "أضعف معيار حالياً",
                  value: summary.weakestThreeCriteria[0]?.label ?? "—",
                  hint: summary.weakestThreeCriteria[0]
                    ? `${summary.weakestThreeCriteria[0].average} / ${MAX_SCORE_PER_CRITERION}`
                    : undefined,
                  tone: "warning",
                },
                {
                  id: "latency",
                  label: "متوسط زمن الاستجابة",
                  value: `${summary.averageLatencyMs} ms`,
                  hint: activeRun?.runtimeSnapshot?.advisorModel,
                  tone: "default",
                },
              ]}
            />

            {/* 2. تفصيل المعايير السبعة (0–2) مع أسهم المقارنة */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <h4 className="font-bold text-foreground">
                  متوسط الدرجات حسب المعايير السبعة (من {MAX_SCORE_PER_CRITERION})
                </h4>
                <span className="text-[11px] text-muted-foreground">
                  أضعف 3 معايير:{" "}
                  {summary.weakestThreeCriteria.map((w) => `${w.label} (${w.average})`).join(" · ")}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {BENCHMARK_CRITERIA.map((meta) => {
                  const avg = summary.criteriaAverages[meta.key] ?? 0;
                  const delta = deltas?.criteriaDeltas[meta.key];
                  const isWeakestThree = weakestKeysSet.has(meta.key);
                  return (
                    <div
                      key={meta.key}
                      className={`rounded-lg border p-3 ${
                        isWeakestThree
                          ? "border-amber-500/40 bg-amber-500/[0.04]"
                          : "border-border bg-background"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-bold text-foreground">
                          {meta.code}. {meta.label}
                        </p>
                        <DeltaIndicator delta={delta} />
                      </div>
                      <div className="mt-1.5 flex items-baseline justify-between gap-2">
                        <span className="text-lg font-extrabold tabular-nums text-foreground">
                          {avg.toFixed(2)}
                        </span>
                        <span className="text-[11px] text-muted-foreground tabular-nums">
                          من {MAX_SCORE_PER_CRITERION}.00
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
                        {meta.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 3. قسم أسوأ 5 إجابات في الأعلى */}
            <AdminPanel
              title="أسوأ 5 إجابات"
              subtitle="الأسئلة الخمسة الأقل درجة في هذا التشغيل مع أضعف معيار وسبب الضعف المرصود."
              noPadding
            >
              <div className="divide-y divide-border/70">
                {worstFive.map((item) => (
                  <div
                    key={item.questionId}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 hover:bg-muted/25"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-extrabold text-foreground tabular-nums">
                          س{item.questionId}
                        </span>
                        <span className="text-muted-foreground" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-semibold text-muted-foreground">{item.area}</span>
                        <span className="text-muted-foreground" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-bold text-red-700 dark:text-red-400 tabular-nums">
                          {item.totalScore} / {item.maxScore}
                        </span>
                        <span className="text-muted-foreground" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-amber-700 dark:text-amber-400 font-semibold">
                          الأضعف: {getCriterionLabel(item.weakestCriterion)}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-foreground">{item.question}</p>
                      <p className="text-[11px] text-muted-foreground">{item.weaknessReason}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedQuestionId(item.questionId)}
                      className={`${ADMIN_BTN_SECONDARY_CLS} shrink-0`}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>عرض الإجابة والمصادر</span>
                    </button>
                  </div>
                ))}
              </div>
            </AdminPanel>

            {/* 4. جدول الأسئلة الكامل (30 سؤالاً) + نافذة/درج فحص الإجابة والمصادر */}
            <AdminSplitWorkspace
              hasDetail={Boolean(inspectedResult)}
              detailTriggerKey={inspectedResult?.questionId ?? null}
              selectedTitle={
                inspectedResult
                  ? `السؤال (${inspectedResult.questionId}) · ${inspectedResult.area} · ${inspectedResult.totalScore}/${inspectedResult.maxScore}`
                  : undefined
              }
              onClose={() => setSelectedQuestionId(null)}
              master={
                <div className="space-y-3">
                  <AdminToolbar
                    searchValue={searchQuery}
                    onSearchChange={setSearchQuery}
                    searchPlaceholder="ابحث برقم السؤال أو النص أو المجال..."
                    filters={
                      <label className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                        <span>تصفية بأضعف معيار:</span>
                        <select
                          aria-label="تصفية بأضعف معيار"
                          value={filterCriterion}
                          onChange={(e) => setFilterCriterion(e.target.value)}
                          className={`${ADMIN_SELECT_CLS} w-auto min-w-[180px]`}
                        >
                          <option value="all">جميع الأسئلة ({displayedResults.length})</option>
                          {BENCHMARK_CRITERIA.map((m) => (
                            <option key={m.key} value={m.key}>
                              {m.code}. {m.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    }
                    actions={
                      filterCriterion !== "all" || searchQuery ? (
                        <button
                          type="button"
                          onClick={() => {
                            setFilterCriterion("all");
                            setSearchQuery("");
                          }}
                          className={ADMIN_BTN_SECONDARY_CLS}
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>إعادة التصفية</span>
                        </button>
                      ) : null
                    }
                  />

                  <AdminPanel
                    title={`جدول الأسئلة التفصيلي (${filteredQuestions.length})`}
                    noPadding
                  >
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-right text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-border bg-muted/40 text-muted-foreground">
                            <th className="py-2.5 px-3 font-bold">#</th>
                            <th className="py-2.5 px-3 font-bold">المجال</th>
                            <th className="py-2.5 px-3 font-bold">السؤال</th>
                            <th className="py-2.5 px-3 font-bold">الدرجة</th>
                            <th className="py-2.5 px-3 font-bold">أضعف معيار</th>
                            <th className="py-2.5 px-3 font-bold">المصادر والزمن</th>
                            <th className="py-2.5 px-3 font-bold">الإجراء</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/70">
                          {filteredQuestions.map((row) => {
                            const selected = row.questionId === selectedQuestionId;
                            return (
                              <tr
                                key={row.questionId}
                                className={`hover:bg-muted/30 ${selected ? ADMIN_SELECTED_ROW_CLS : ""}`}
                              >
                                <td className="py-2.5 px-3 font-bold tabular-nums">
                                  {row.questionId}
                                </td>
                                <td className="py-2.5 px-3 text-muted-foreground whitespace-nowrap">
                                  {row.area}
                                </td>
                                <td className="py-2.5 px-3 max-w-md font-medium text-foreground">
                                  <p className="line-clamp-2">{row.question}</p>
                                </td>
                                <td className="py-2.5 px-3 font-extrabold tabular-nums whitespace-nowrap">
                                  <span
                                    className={
                                      row.totalScore >= 11
                                        ? "text-emerald-700 dark:text-emerald-400"
                                        : row.totalScore >= 8
                                          ? "text-amber-700 dark:text-amber-400"
                                          : "text-red-700 dark:text-red-400"
                                    }
                                  >
                                    {row.totalScore} / {MAX_SCORE_PER_QUESTION}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-xs whitespace-nowrap">
                                  <span className="text-foreground font-semibold">
                                    {getCriterionLabel(row.weakestCriterion)}
                                  </span>
                                  {row.autoZeroCitation ? (
                                    <span className="block text-[10px] text-red-700 dark:text-red-400">
                                      مادة غير مسترجعة (= 0)
                                    </span>
                                  ) : null}
                                </td>
                                <td className="py-2.5 px-3 text-[11px] text-muted-foreground tabular-nums whitespace-nowrap">
                                  <div>{row.retrievedSources.length} مراجع</div>
                                  <div>
                                    {row.latencyMs}ms · {row.modelUsed}
                                  </div>
                                </td>
                                <td className="py-2.5 px-3 whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedQuestionId(row.questionId)}
                                    className={ADMIN_BTN_SECONDARY_CLS}
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                    <span>الإجابة والمصادر</span>
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    <div className="divide-y divide-border/70 md:hidden">
                      {filteredQuestions.map((row) => (
                        <article key={row.questionId} className="p-3.5 space-y-2">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-extrabold tabular-nums">
                              س{row.questionId} · {row.area}
                            </span>
                            <span className="font-extrabold tabular-nums">
                              {row.totalScore} / {MAX_SCORE_PER_QUESTION}
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-foreground">{row.question}</p>
                          <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                            <span>الأضعف: {getCriterionLabel(row.weakestCriterion)}</span>
                            <span className="tabular-nums">{row.latencyMs}ms</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedQuestionId(row.questionId)}
                            className={`w-full ${ADMIN_BTN_SECONDARY_CLS}`}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>عرض الإجابة والمصادر</span>
                          </button>
                        </article>
                      ))}
                    </div>
                  </AdminPanel>
                </div>
              }
              detail={
                inspectedResult ? (
                  <div className="space-y-5 text-xs">
                    <div className="space-y-2 border-b border-border pb-4">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                        <span>المجال: {inspectedResult.area}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">المزود: {inspectedResult.modelUsed}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">الزمن: {inspectedResult.latencyMs}ms</span>
                      </div>
                      <h4 className="text-sm font-extrabold text-foreground">
                        {inspectedResult.question}
                      </h4>
                      <p className="text-[11px] text-muted-foreground">
                        <strong className="text-foreground">النقاط المطلوبة (mustCover):</strong>{" "}
                        {inspectedResult.mustCover.join(" · ")}
                      </p>
                    </div>

                    {inspectedResult.autoZeroCitation ||
                    inspectedResult.unverifiedCitations.length > 0 ? (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-lg border border-red-500/35 bg-red-500/10 p-3 text-xs text-red-800 dark:text-red-300"
                      >
                        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-bold">تم رصد استشهاد غير موجود في المصادر المسترجعة</p>
                          <p className="mt-0.5 text-[11px]">
                            تم تعيين معيار صحة السند إلى 0 تلقائياً:{" "}
                            {inspectedResult.unverifiedCitations.join("، ") ||
                              inspectedResult.foreignLawViolations.join("، ")}
                          </p>
                        </div>
                      </div>
                    ) : null}

                    {/* درجات المعايير السبعة */}
                    <div className="space-y-2">
                      <h5 className="font-bold text-foreground">درجات التقييم السبعة</h5>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {BENCHMARK_CRITERIA.map((m) => (
                          <div
                            key={m.key}
                            className="flex items-center justify-between rounded-lg border border-border px-3 py-2"
                          >
                            <span className="font-medium text-foreground">
                              {m.code}. {m.label}
                            </span>
                            <span className="font-extrabold tabular-nums">
                              {inspectedResult.scores[m.key]} / {MAX_SCORE_PER_CRITERION}
                            </span>
                          </div>
                        ))}
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        <strong className="text-foreground">ملاحظة المُقيّم:</strong>{" "}
                        {inspectedResult.evaluatorNotes}
                      </p>
                    </div>

                    {/* الإجابة الكاملة */}
                    <div className="space-y-2">
                      <h5 className="font-bold text-foreground">الإجابة الكاملة للمستشار</h5>
                      <div className="whitespace-pre-wrap rounded-lg border border-border bg-muted/20 p-3.5 text-xs leading-relaxed text-foreground">
                        {inspectedResult.answer || inspectedResult.error || "لا توجد إجابة مسجلة."}
                      </div>
                    </div>

                    {/* المصادر المسترجعة */}
                    <div className="space-y-2">
                      <h5 className="font-bold text-foreground">
                        المصادر المسترجعة ({inspectedResult.retrievedSources.length})
                      </h5>
                      {inspectedResult.retrievedSources.length === 0 ? (
                        <p className="text-muted-foreground">لم تُسترجع أي مصادر لهذا السؤال.</p>
                      ) : (
                        <div className="space-y-2">
                          {inspectedResult.retrievedSources.map((src, i) => (
                            <div
                              key={`${src.id}-${i}`}
                              className="rounded-lg border border-border bg-card p-3 space-y-1.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-bold text-foreground">{src.title}</span>
                                <span className="text-[11px] text-muted-foreground tabular-nums">
                                  مقطع #{src.chunkIndex}
                                  {src.articleNumber ? ` · مادة ${src.articleNumber}` : ""} · درجة:{" "}
                                  {src.score}
                                </span>
                              </div>
                              <p className="text-[11px] leading-relaxed text-muted-foreground whitespace-pre-wrap">
                                {src.excerpt}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ) : null
              }
            />
          </div>
        ) : null}
      </AdminPanel>
    </div>
  );
}

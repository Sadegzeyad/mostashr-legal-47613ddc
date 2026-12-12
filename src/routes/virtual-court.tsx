import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CheckCircle2, Gavel, History, PlusCircle, Scale, Trash2, X } from "lucide-react";
import { CourtIntakeForm } from "@/components/virtual-court/court-intake-form";
import {
  CourtroomChat,
  type CourtroomSessionSnapshot,
} from "@/components/virtual-court/courtroom-chat";
import { CourtDeliberation } from "@/components/virtual-court/court-deliberation";
import { CourtVerdictDoc } from "@/components/virtual-court/court-verdict-doc";
import { useAuth } from "@/hooks/useAuth";
import {
  buildVirtualCourtTitle,
  deleteVirtualCourtSession,
  loadVirtualCourtSessions,
  saveVirtualCourtSession,
  type VirtualCourtSession,
  type VirtualCourtStage,
} from "@/lib/virtual-court-history";
import type {
  AdvisorGuidance,
  AppealFilingData,
  CaseAnalysisResult,
  CaseIntakeData,
  CourtMessage,
  EvidenceInspectionResult,
  JudicialReadinessState,
  VerdictData,
} from "@/lib/virtual-court-types";

export const Route = createFileRoute("/virtual-court")({
  head: () => ({
    meta: [
      { title: "المحكمة الافتراضية بالذكاء الاصطناعي — المستشار القانوني اليمني" },
      {
        name: "description",
        content:
          "محاكاة جلسة قضائية يمنية ذكية، مثّل دعواك وترافع أمام قاضٍ افتراضي مع صك حكم رسمي ومؤشر لقوة القضية.",
      },
      {
        property: "og:title",
        content: "المحكمة الافتراضية بالذكاء الاصطناعي — المستشار",
      },
      {
        property: "og:description",
        content:
          "محاكاة جلسة قضائية يمنية ذكية، مثّل دعواك وترافع أمام قاضٍ افتراضي مع صك حكم رسمي ومؤشر لقوة القضية.",
      },
    ],
  }),
  component: VirtualCourtPage,
});

const STAGE_LABELS: Record<VirtualCourtStage, string> = {
  intake: "قيد الدعوى",
  courtroom: "جلسة مرافعة",
  deliberating: "في المداولة",
  verdict: "صدر صك الحكم",
};

const JUDICIAL_STEPS: Array<{ id: VirtualCourtStage; num: string; label: string }> = [
  { id: "intake", num: "١", label: "قيد الدعوى" },
  { id: "courtroom", num: "٢", label: "قاعة الجلسة" },
  { id: "deliberating", num: "٣", label: "المداولة" },
  { id: "verdict", num: "٤", label: "صك الحكم" },
];

function formatCourtDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("ar-YE", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export function VirtualCourtPage() {
  const { user, ready } = useAuth();
  const userId = user?.id ?? null;

  const [sessions, setSessions] = useState<VirtualCourtSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const [stage, setStage] = useState<VirtualCourtStage>("intake");
  const [caseData, setCaseData] = useState<CaseIntakeData | null>(null);
  const [transcript, setTranscript] = useState<CourtMessage[]>([]);
  const [caseAnalysis, setCaseAnalysis] = useState<CaseAnalysisResult | null>(null);
  const [readinessState, setReadinessState] = useState<JudicialReadinessState | null>(null);
  const [evidences, setEvidences] = useState<EvidenceInspectionResult[]>([]);
  const [privateAdvices, setPrivateAdvices] = useState<AdvisorGuidance[]>([]);
  const [cumulativeSummary, setCumulativeSummary] = useState<string>("");

  const [verdict, setVerdict] = useState<VerdictData | null>(null);
  const [firstInstanceVerdict, setFirstInstanceVerdict] = useState<VerdictData | null>(null);
  const [appealFiling, setAppealFiling] = useState<AppealFilingData | null>(null);

  const [caseStrength, setCaseStrength] = useState<number | undefined>(undefined);
  const [strengthTrendLabel, setStrengthTrendLabel] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!ready) return;
    let active = true;
    setLoadingHistory(true);
    setActiveSessionId(null);
    setCaseData(null);
    setTranscript([]);
    setCaseAnalysis(null);
    setReadinessState(null);
    setEvidences([]);
    setPrivateAdvices([]);
    setCumulativeSummary("");
    setVerdict(null);
    setFirstInstanceVerdict(null);
    setAppealFiling(null);
    setCaseStrength(undefined);
    setStrengthTrendLabel(undefined);
    setStage("intake");

    void loadVirtualCourtSessions(userId).then((loaded) => {
      if (!active) return;
      setSessions(loaded);
      setLoadingHistory(false);
    });

    return () => {
      active = false;
    };
  }, [ready, userId]);

  useEffect(() => {
    if (!historyOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setHistoryOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [historyOpen]);

  const persistSession = async (patch: {
    sessionId?: string | null;
    stage: VirtualCourtStage;
    caseData: CaseIntakeData;
    transcript: CourtMessage[];
    verdict: VerdictData | null;
    firstInstanceVerdict?: VerdictData | null;
    appealFiling?: AppealFilingData | null;
    caseAnalysis?: CaseAnalysisResult | null;
    readinessState?: JudicialReadinessState | null;
    evidences?: EvidenceInspectionResult[];
    privateAdvices?: AdvisorGuidance[];
    cumulativeSummary?: string;
    caseStrength?: number;
    strengthTrendLabel?: string;
  }) => {
    const targetId = patch.sessionId ?? activeSessionId;
    const existing = targetId ? sessions.find((s) => s.id === targetId) : undefined;
    const now = new Date().toISOString();

    const draft: VirtualCourtSession = existing
      ? {
          ...existing,
          stage: patch.stage,
          caseData: patch.caseData,
          transcript: patch.transcript,
          verdict: patch.verdict,
          firstInstanceVerdict:
            patch.firstInstanceVerdict !== undefined
              ? patch.firstInstanceVerdict
              : existing.firstInstanceVerdict,
          appealFiling:
            patch.appealFiling !== undefined ? patch.appealFiling : existing.appealFiling,
          caseAnalysis:
            patch.caseAnalysis !== undefined ? patch.caseAnalysis : existing.caseAnalysis,
          readinessState:
            patch.readinessState !== undefined ? patch.readinessState : existing.readinessState,
          evidences: patch.evidences !== undefined ? patch.evidences : existing.evidences,
          privateAdvices:
            patch.privateAdvices !== undefined ? patch.privateAdvices : existing.privateAdvices,
          cumulativeSummary:
            patch.cumulativeSummary !== undefined
              ? patch.cumulativeSummary
              : existing.cumulativeSummary,
          caseStrength: patch.caseStrength ?? existing.caseStrength,
          strengthTrendLabel: patch.strengthTrendLabel ?? existing.strengthTrendLabel,
          updatedAt: now,
        }
      : {
          id: targetId || `vc_${Date.now()}`,
          userId,
          title: buildVirtualCourtTitle(patch.caseData),
          stage: patch.stage,
          caseData: patch.caseData,
          transcript: patch.transcript,
          verdict: patch.verdict,
          firstInstanceVerdict: patch.firstInstanceVerdict ?? null,
          appealFiling: patch.appealFiling ?? null,
          caseAnalysis: patch.caseAnalysis ?? null,
          readinessState: patch.readinessState ?? null,
          evidences: patch.evidences ?? [],
          privateAdvices: patch.privateAdvices ?? [],
          cumulativeSummary: patch.cumulativeSummary ?? "",
          caseStrength: patch.caseStrength,
          strengthTrendLabel: patch.strengthTrendLabel,
          createdAt: now,
          updatedAt: now,
        };

    const saved = await saveVirtualCourtSession(userId, draft);
    setActiveSessionId(saved.id);
    setSessions((prev) => {
      const filtered = prev.filter((s) => s.id !== draft.id && s.id !== saved.id);
      return [saved, ...filtered];
    });
    return saved.id;
  };

  const handleStartCourt = (data: CaseIntakeData) => {
    setCaseData(data);
    setTranscript([]);
    setCaseAnalysis(null);
    setReadinessState(null);
    setEvidences([]);
    setPrivateAdvices([]);
    setCumulativeSummary("");
    setVerdict(null);
    setFirstInstanceVerdict(null);
    setAppealFiling(null);
    setCaseStrength(undefined);
    setStrengthTrendLabel(undefined);
    setStage("courtroom");
    setHistoryOpen(false);
    void persistSession({
      sessionId: null,
      stage: "courtroom",
      caseData: data,
      transcript: [],
      verdict: null,
    });
  };

  const handleSessionStateChange = (snap: CourtroomSessionSnapshot) => {
    setTranscript(snap.transcript);
    setCaseStrength(snap.caseStrength);
    setStrengthTrendLabel(snap.strengthTrendLabel);
    setCaseAnalysis(snap.caseAnalysis);
    setReadinessState(snap.readinessState);
    setEvidences(snap.evidences);
    setPrivateAdvices(snap.privateAdvices);
    setCumulativeSummary(snap.cumulativeSummary);

    if (caseData) {
      void persistSession({
        stage: "courtroom",
        caseData,
        transcript: snap.transcript,
        verdict,
        firstInstanceVerdict,
        appealFiling,
        caseAnalysis: snap.caseAnalysis,
        readinessState: snap.readinessState,
        evidences: snap.evidences,
        privateAdvices: snap.privateAdvices,
        cumulativeSummary: snap.cumulativeSummary,
        caseStrength: snap.caseStrength,
        strengthTrendLabel: snap.strengthTrendLabel,
      });
    }
  };

  const handleDeliberationStart = (
    fullTranscript: CourtMessage[],
    extras?: {
      caseAnalysis: CaseAnalysisResult | null;
      readinessState: JudicialReadinessState;
      evidences: EvidenceInspectionResult[];
    },
  ) => {
    setTranscript(fullTranscript);
    if (extras) {
      setCaseAnalysis(extras.caseAnalysis);
      setReadinessState(extras.readinessState);
      setEvidences(extras.evidences);
    }
    setStage("deliberating");
    if (caseData) {
      void persistSession({
        stage: "deliberating",
        caseData,
        transcript: fullTranscript,
        verdict,
        firstInstanceVerdict,
        appealFiling,
        caseAnalysis: extras?.caseAnalysis ?? caseAnalysis,
        readinessState: extras?.readinessState ?? readinessState,
        evidences: extras?.evidences ?? evidences,
        privateAdvices,
        cumulativeSummary,
        caseStrength,
        strengthTrendLabel,
      });
    }
  };

  const handleVerdictReady = (verdictResult: VerdictData) => {
    setVerdict(verdictResult);
    if (!verdictResult.isAppeal) {
      setFirstInstanceVerdict(verdictResult);
    }
    setStage("verdict");
    if (caseData) {
      void persistSession({
        stage: "verdict",
        caseData,
        transcript,
        verdict: verdictResult,
        firstInstanceVerdict: verdictResult.isAppeal ? firstInstanceVerdict : verdictResult,
        appealFiling,
        caseAnalysis,
        readinessState,
        evidences,
        privateAdvices,
        cumulativeSummary,
        caseStrength: verdictResult.strengthScore,
        strengthTrendLabel,
      });
    }
  };

  // بدء الاستئناف يفتح جلسة استئنافية داخل قاعة الجلسة (ولا يقفز للمداولة مباشرة)
  const handleStartAppeal = (filing: AppealFilingData) => {
    if (!verdict || !caseData) return;
    setFirstInstanceVerdict(verdict);
    setAppealFiling(filing);
    setVerdict(null);
    setTranscript([]);
    setReadinessState(null);
    setStage("courtroom");
    void persistSession({
      stage: "courtroom",
      caseData,
      transcript: [],
      verdict: null,
      firstInstanceVerdict: verdict,
      appealFiling: filing,
      caseAnalysis,
      evidences,
      privateAdvices,
      cumulativeSummary,
      caseStrength,
      strengthTrendLabel,
    });
  };

  const handleReset = () => {
    setActiveSessionId(null);
    setCaseData(null);
    setTranscript([]);
    setCaseAnalysis(null);
    setReadinessState(null);
    setEvidences([]);
    setPrivateAdvices([]);
    setCumulativeSummary("");
    setVerdict(null);
    setFirstInstanceVerdict(null);
    setAppealFiling(null);
    setCaseStrength(undefined);
    setStrengthTrendLabel(undefined);
    setStage("intake");
    setHistoryOpen(false);
  };

  const handleRestoreSession = (session: VirtualCourtSession) => {
    setActiveSessionId(session.id);
    setCaseData(session.caseData);
    setTranscript(session.transcript);
    setCaseAnalysis(session.caseAnalysis ?? null);
    setReadinessState(session.readinessState ?? null);
    setEvidences(session.evidences ?? []);
    setPrivateAdvices(session.privateAdvices ?? []);
    setCumulativeSummary(session.cumulativeSummary ?? "");
    setVerdict(session.verdict);
    setFirstInstanceVerdict(
      session.firstInstanceVerdict ?? (session.verdict?.isAppeal ? null : session.verdict),
    );
    setAppealFiling(session.appealFiling ?? null);
    setCaseStrength(session.caseStrength);
    setStrengthTrendLabel(session.strengthTrendLabel);

    const targetStage: VirtualCourtStage = session.verdict
      ? "verdict"
      : session.stage === "deliberating"
        ? "courtroom"
        : session.stage;
    setStage(targetStage);
    setHistoryOpen(false);
    setConfirmDeleteId(null);
  };

  const handleDeleteSession = async (sessionId: string) => {
    const remaining = await deleteVirtualCourtSession(userId, sessionId);
    setSessions(remaining);
    setConfirmDeleteId(null);
    if (activeSessionId === sessionId) {
      handleReset();
    }
  };

  const activeStepIndex = JUDICIAL_STEPS.findIndex((step) => step.id === stage);

  return (
    <div className="min-h-screen pb-24 pt-3">
      <main className="mx-auto max-w-2xl px-3.5 sm:px-4 space-y-3.5">
        {/* الترويسة القضائية الملكية الموحدة */}
        <header className="relative overflow-hidden rounded-[22px] border border-[var(--gold-border)] bg-[#0D1B2A] p-4 sm:p-5 text-[#f7eed5] shadow-md space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] border border-[var(--gold-border)] bg-[#d4af37]/15 text-[#d4af37] shadow-xs">
                <Gavel className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#d4af37]">
                  <Scale className="h-3.5 w-3.5 shrink-0" />
                  <span>القانون اليمني (صنعاء) · مكتب المحامي عصام عبدالله مرفق</span>
                </p>
                <h1 className="text-base sm:text-xl font-black tracking-tight text-[#f7eed5] truncate">
                  المحكمة الافتراضية الذكية
                </h1>
              </div>
            </div>

            {appealFiling && (
              <span className="shrink-0 rounded-[10px] border border-[#d4af37]/50 bg-[#d4af37]/15 px-2.5 py-1 text-[10px] font-black text-[#d4af37]">
                الدائرة الاستئنافية
              </span>
            )}
          </div>

          {stage === "intake" && (
            <>
              <p className="text-xs text-[#f7eed5]/85 leading-relaxed">
                جلسة محاكاة قضائية كاملة تستند إلى التشريعات اليمنية النافذة في صنعاء وتعديلاتها
                الأخيرة ومبادئ النقض بالمحكمة العليا (مع رصد اختلافات عدن عند انطباقها).
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-[#f7eed5]/85 leading-relaxed">
                <div className="rounded-[12px] border border-[#d4af37]/20 bg-white/5 px-3 py-2">
                  <span className="font-black text-[#d4af37]">١. قيد الدعوى: </span>
                  سجّل الوقائع وموقف خصمك وأرفق مستندات Word (.doc/.docx) أو صوراً أو نصوصاً.
                </div>
                <div className="rounded-[12px] border border-[#d4af37]/20 bg-white/5 px-3 py-2">
                  <span className="font-black text-[#d4af37]">٢. المرافعة: </span>
                  ترافع أمام القاضي ومحامي الخصم مع مستشار خاص سري وفحص فوري للأدلة.
                </div>
                <div className="rounded-[12px] border border-[#d4af37]/20 bg-white/5 px-3 py-2">
                  <span className="font-black text-[#d4af37]">٣. صك الحكم: </span>
                  استلم صك حكم مسبّباً بالأسانيد الموثقة ومؤشر قوة القضية وإمكانية الاستئناف.
                </div>
              </div>
            </>
          )}
        </header>

        {/* شريط المراحل القضائي الموحد (٤ مراحل واضحة ومريحة للجوال) */}
        <nav
          aria-label="مراحل المحكمة الافتراضية"
          className="grid grid-cols-4 gap-1.5 rounded-[16px] border border-[var(--gold-border)] bg-card p-1.5 shadow-[var(--soft-shadow)] print:hidden"
        >
          {JUDICIAL_STEPS.map((step, idx) => {
            const isCurrent = step.id === stage;
            const isDone = idx < activeStepIndex;
            return (
              <div
                key={step.id}
                aria-current={isCurrent ? "step" : undefined}
                className={`flex min-h-[42px] items-center justify-center gap-1 rounded-[11px] px-1.5 py-1 text-center text-[10px] sm:text-xs font-extrabold transition-colors ${
                  isCurrent
                    ? "bg-[#0D1B2A] text-[#d4af37] shadow-xs"
                    : isDone
                      ? "bg-[var(--gold-wash)] text-[var(--text-gold)]"
                      : "text-muted-foreground"
                }`}
              >
                {isDone ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <span className="tabular-nums opacity-85">{step.num}.</span>
                )}
                <span className="truncate">{step.label}</span>
              </div>
            );
          })}
        </nav>

        {/* شريط التحكم العلوي: سجل القضايا + دعوى جديدة */}
        <div className="flex items-center justify-between gap-2 print:hidden">
          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            aria-expanded={historyOpen}
            aria-label={`سجل جلسات المحكمة${sessions.length > 0 ? ` (${sessions.length})` : ""}`}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[14px] border border-[var(--gold-border)] bg-card px-3.5 py-2 text-xs font-extrabold text-foreground hover:border-[var(--gold-primary)] transition shadow-[var(--soft-shadow)] whitespace-nowrap"
          >
            <History className="h-4 w-4 text-[var(--gold-primary)] shrink-0" />
            <span>سجل القضايا</span>
            {sessions.length > 0 && (
              <span className="tabular-nums text-[var(--text-gold)]">({sessions.length})</span>
            )}
          </button>

          {stage !== "intake" && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[14px] border border-border bg-card px-3.5 py-2 text-xs font-bold text-foreground hover:border-[var(--gold-primary)] transition whitespace-nowrap"
            >
              <PlusCircle className="h-4 w-4 text-[var(--gold-primary)] shrink-0" />
              <span>دعوى جديدة</span>
            </button>
          )}
        </div>

        {stage === "intake" && <CourtIntakeForm onStartCourt={handleStartCourt} />}

        {stage === "courtroom" && caseData && (
          <CourtroomChat
            key={`${activeSessionId || "new"}-${appealFiling ? "appeal" : "first"}`}
            caseData={caseData}
            initialMessages={transcript.length > 0 ? transcript : undefined}
            initialStrength={caseStrength}
            initialTrendLabel={strengthTrendLabel}
            initialCaseAnalysis={caseAnalysis}
            initialReadinessState={readinessState}
            initialEvidences={evidences}
            initialPrivateAdvices={privateAdvices}
            initialCumulativeSummary={cumulativeSummary}
            appealFiling={appealFiling}
            hasFirstInstanceVerdict={Boolean(firstInstanceVerdict)}
            onSessionStateChange={handleSessionStateChange}
            onDeliberationStart={handleDeliberationStart}
          />
        )}

        {stage === "deliberating" && caseData && (
          <CourtDeliberation
            caseId={activeSessionId}
            caseData={caseData}
            transcript={transcript}
            caseAnalysis={caseAnalysis}
            evidences={evidences}
            appealContext={
              appealFiling && firstInstanceVerdict
                ? {
                    isAppeal: true,
                    appealGrounds: appealFiling.appealGrounds,
                    appealFiling,
                    previousVerdict: firstInstanceVerdict,
                  }
                : undefined
            }
            onVerdictReady={handleVerdictReady}
            onBackToCourtroom={() => setStage("courtroom")}
          />
        )}

        {stage === "verdict" && verdict && caseData && (
          <CourtVerdictDoc
            verdict={verdict}
            caseData={caseData}
            onResetCase={handleReset}
            onStartAppeal={handleStartAppeal}
          />
        )}
      </main>

      {/* درج سجل جلسات المحكمة الجانبي */}
      {historyOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-start print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="سجل قضايا المحكمة الافتراضية"
        >
          <button
            type="button"
            aria-label="إغلاق سجل القضايا"
            onClick={() => setHistoryOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-[1px] transition-opacity"
          />
          <aside className="relative z-10 flex h-dvh w-[min(86vw,340px)] flex-col border-l border-[var(--gold-border)] bg-card shadow-2xl animate-in slide-in-from-right duration-200">
            <div className="flex items-center justify-between gap-2 border-b border-border/70 px-4 py-3">
              <div className="min-w-0">
                <h2 className="text-sm font-black text-foreground">
                  سجل قضايا المحكمة ({sessions.length})
                </h2>
                <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                  {user ? user.email || "محفوظ بحسابك" : "محفوظ محلياً على جهازك"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                aria-label="إغلاق سجل الجلسات"
                className="grid min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] shrink-0 place-items-center rounded-[10px] text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!user && (
              <div className="mx-3 mt-3 flex items-center justify-between gap-2 rounded-[12px] border border-[var(--gold-border)] bg-[var(--gold-wash)] px-3 py-2 text-[11px]">
                <span className="text-muted-foreground">سجّل الدخول لحفظ قضاياك وصكوك الأحكام.</span>
                <Link
                  to="/account"
                  className="font-extrabold text-[var(--text-gold)] underline shrink-0 whitespace-nowrap"
                >
                  تسجيل الدخول
                </Link>
              </div>
            )}

            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              {loadingHistory ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="h-16 animate-pulse rounded-[12px] bg-muted/60" />
                  ))}
                </div>
              ) : sessions.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <Gavel className="h-8 w-8 text-muted-foreground/45" />
                  <p className="mt-2.5 text-xs font-bold text-foreground">
                    لا توجد جلسات محفوظة بعد
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    ستُحفظ ملفات القضايا ومحاضرها تلقائياً هنا.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-border/60">
                  {sessions.map((s) => {
                    const isActive = activeSessionId === s.id;
                    const isConfirming = confirmDeleteId === s.id;
                    return (
                      <li key={s.id} className="py-1.5">
                        <div
                          className={`rounded-[12px] p-2.5 transition-colors ${
                            isActive ? "bg-[var(--gold-wash)]" : "hover:bg-muted/50"
                          }`}
                        >
                          <div className="flex items-start gap-2">
                            <button
                              type="button"
                              onClick={() => handleRestoreSession(s)}
                              className="min-w-0 flex-1 text-right space-y-1"
                            >
                              <p className="line-clamp-2 text-xs font-extrabold leading-snug text-foreground">
                                {s.title}
                              </p>
                              <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground tabular-nums">
                                <span className="font-bold text-[var(--text-gold)]">
                                  {s.appealFiling && !s.verdict?.isAppeal
                                    ? "جلسة استئناف"
                                    : STAGE_LABELS[s.stage] || "جلسة"}
                                </span>
                                {s.verdict?.caseNumber && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>رقم {s.verdict.caseNumber}</span>
                                  </>
                                )}
                                <span aria-hidden="true">·</span>
                                <span>{formatCourtDate(s.updatedAt)}</span>
                              </div>
                            </button>

                            {!isConfirming ? (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(s.id)}
                                aria-label={`حذف جلسة ${s.title}`}
                                className="grid h-11 w-11 sm:h-9 sm:w-9 shrink-0 place-items-center rounded-[10px] text-muted-foreground/75 hover:bg-destructive/10 hover:text-destructive transition"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            ) : null}
                          </div>

                          {isConfirming && (
                            <div className="mt-2 flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => void handleDeleteSession(s.id)}
                                className="min-h-[44px] sm:min-h-[34px] rounded-[8px] bg-destructive px-2.5 text-[11px] font-bold text-destructive-foreground"
                              >
                                تأكيد الحذف
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="min-h-[44px] sm:min-h-[34px] rounded-[8px] border border-border px-2.5 text-[11px] font-semibold text-muted-foreground"
                              >
                                إلغاء
                              </button>
                            </div>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {stage !== "intake" && (
              <div className="border-t border-border/70 p-3">
                <button
                  type="button"
                  onClick={handleReset}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[12px] bg-secondary px-4 text-xs font-extrabold text-secondary-foreground shadow-xs hover:opacity-95"
                >
                  <PlusCircle className="h-4 w-4 shrink-0" />
                  <span>فتح دعوى جديدة</span>
                </button>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}

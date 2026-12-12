import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { AlertCircle, ArrowRight, Gavel, LogIn, RotateCcw, Scale } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type {
  AppealFilingData,
  CaseAnalysisResult,
  CaseIntakeData,
  CourtMessage,
  EvidenceInspectionResult,
  VerdictData,
} from "@/lib/virtual-court-types";

export type { VerdictData };

interface Props {
  caseId?: string | null;
  caseData: CaseIntakeData;
  transcript: CourtMessage[];
  caseAnalysis?: CaseAnalysisResult | null;
  evidences?: EvidenceInspectionResult[];
  appealContext?: {
    isAppeal: boolean;
    appealGrounds: string;
    appealFiling?: AppealFilingData;
    previousVerdict: VerdictData;
  };
  onVerdictReady: (verdict: VerdictData) => void;
  onBackToCourtroom?: () => void;
}

const DELIBERATION_PHRASES = [
  "فضيلة القاضي يتأمل في أوراق النزاع ومحضر الجلسة الثلاثية...",
  "القاضي يراجع نصوص القانون المدني وقانون الإثبات اليمني رقم ٢١ لسنة ١٩٩٢م...",
  "المحكمة توازن بين البينات الخطية وأقوال محامي الخصم...",
  "جاري التحقق من أرقام المواد النظامية والتسبيب القانوني السليم...",
  "المحكمة في خلوة المداولة وتدبيج الأسباب والحيثيات...",
  "جاري صياغة منطوق الحكم القضائي الرسمي وإلزام الخاسر بالمصاريف...",
];

const APPEAL_PHRASES = [
  "الدائرة الاستئنافية تفحص عريضة الطعن ورد المستأنف ضده...",
  "مراجعة تسبيب الحكم الابتدائي ومدى موافقته لنصوص قانون الإثبات...",
  "تدقيق أوجه الخطأ في تطبيق القانون أو القصور في التسبيب...",
  "الشعبة الاستئنافية تصيغ المنطوق الاستئنافي النهائي...",
];

export function CourtDeliberation({
  caseId = null,
  caseData,
  transcript,
  caseAnalysis = null,
  evidences = [],
  appealContext,
  onVerdictReady,
  onBackToCourtroom,
}: Props) {
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [deliberationError, setDeliberationError] = useState<{
    message: string;
    blockingReasons?: string[];
    retryable: boolean;
    requiresAuth?: boolean;
  } | null>(null);

  const phrases = appealContext?.isAppeal ? APPEAL_PHRASES : DELIBERATION_PHRASES;

  useEffect(() => {
    const timer = setInterval(() => {
      setPhraseIndex((prev) => (prev + 1) % phrases.length);
    }, 2200);
    return () => clearInterval(timer);
  }, [phrases.length]);

  useEffect(() => {
    let isMounted = true;
    setDeliberationError(null);

    async function generateVerdict() {
      try {
        let accessToken: string | null = null;
        try {
          const { data: sessionData } = await supabase.auth.getSession();
          accessToken = sessionData?.session?.access_token ?? null;
        } catch {
          accessToken = null;
        }

        if (!accessToken) {
          if (isMounted) {
            setDeliberationError({
              message: "يتطلب استصدار الحكم القضائي تسجيل الدخول أولاً لحماية جلستك وحفظ ملف قضيتك.",
              retryable: false,
              requiresAuth: true,
            });
          }
          return;
        }

        const res = await fetch("/api/virtual-court-verdict", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            idempotencyKey: `verdict:${caseData.category}:${transcript.length}:${appealContext?.isAppeal ? "appeal" : "first"}:${attempt}`,
            caseId,
            caseData,
            role: caseData.role,
            category: caseData.category,
            facts: caseData.facts,
            opponentDefenses: caseData.opponentDefenses,
            evidenceTypes: caseData.evidenceTypes ?? [],
            parties: caseData.parties,
            messages: transcript,
            caseAnalysis,
            evidences,
            isAppeal: appealContext?.isAppeal ?? false,
            appealGrounds: appealContext?.appealGrounds,
            appealFiling: appealContext?.appealFiling,
            previousVerdictSummary: appealContext?.previousVerdict?.verdictRuling,
            hasFirstInstanceVerdict: Boolean(appealContext?.previousVerdict),
          }),
        });

        const data = await res.json();
        if (!res.ok || data.ok === false) {
          const requiresAuth = res.status === 401 || data.code === "auth_required";
          if (isMounted) {
            setDeliberationError({
              message: data.error || "تعذّر استصدار الحكم القضائي من الخادم.",
              blockingReasons: Array.isArray(data.blockingReasons)
                ? data.blockingReasons
                : undefined,
              retryable: !requiresAuth && res.status !== 422 && Boolean(data.retryable ?? true),
              requiresAuth,
            });
          }
          return;
        }

        if (isMounted) {
          onVerdictReady(data as VerdictData);
        }
      } catch (err) {
        if (isMounted) {
          setDeliberationError({
            message:
              err instanceof Error
                ? err.message
                : "تعذّر الاتصال ببوابة الذكاء الاصطناعي أثناء المداولة. لم يُصدر حكم وهمي.",
            retryable: true,
          });
        }
      }
    }

    void generateVerdict();
    return () => {
      isMounted = false;
    };
  }, [
    caseId,
    caseData,
    transcript,
    caseAnalysis,
    evidences,
    appealContext,
    onVerdictReady,
    attempt,
  ]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0D1B2A]/95 backdrop-blur-md p-6 text-center select-none animate-in fade-in duration-300">
      <div className="max-w-md w-full space-y-6">
        <div className="relative mx-auto grid h-24 w-24 place-items-center rounded-[24px] border-2 border-[#d4af37] bg-[#08121e] shadow-[0_0_40px_rgba(212,175,55,0.25)]">
          <Gavel className="h-12 w-12 text-[#d4af37] animate-bounce duration-1000 transform -rotate-12" />
        </div>

        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 border border-[#d4af37]/50 bg-[#d4af37]/15 text-[#d4af37] rounded-[12px] text-xs font-black tracking-wide">
            <Scale className="h-3.5 w-3.5" />
            <span>
              {appealContext?.isAppeal ? "مداولة محكمة الاستئناف" : "خلوة المداولة القضائية"}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-[#f7eed5] tracking-tight">
            {appealContext?.isAppeal
              ? "الدائرة الاستئنافية في المداولة"
              : "المحكمة في غرفة المداولة"}
          </h2>
          <p className="text-xs text-[#f7eed5]/75">تم قفل باب المرافعة وحجز الدعوى للنطق بالحكم</p>
        </div>

        {deliberationError ? (
          <div
            role="alert"
            className="rounded-[18px] border border-red-400/50 bg-[#08121e] p-4 text-right space-y-3"
          >
            <div className="flex items-start gap-2 text-red-300 text-xs">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-black">تعذّر إصدار الحكم القضائي</p>
                <p className="text-[#f7eed5]/85 leading-relaxed">{deliberationError.message}</p>
              </div>
            </div>

            {deliberationError.blockingReasons && deliberationError.blockingReasons.length > 0 && (
              <ul className="list-disc pr-5 text-[11px] text-amber-300 space-y-1">
                {deliberationError.blockingReasons.map((r, idx) => (
                  <li key={idx}>{r}</li>
                ))}
              </ul>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              {onBackToCourtroom && (
                <button
                  type="button"
                  onClick={onBackToCourtroom}
                  className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 rounded-[12px] border border-[#d4af37]/50 px-3.5 py-2 text-xs font-bold text-[#f7eed5] hover:bg-white/5"
                >
                  <ArrowRight className="h-3.5 w-3.5 text-[#d4af37]" />
                  <span>العودة لقاعة الجلسة</span>
                </button>
              )}

              {deliberationError.requiresAuth && (
                <Link
                  to="/account"
                  className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 rounded-[12px] bg-[#d4af37] px-4 py-2 text-xs font-black text-[#0D1B2A]"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  <span>تسجيل الدخول لإصدار الحكم</span>
                </Link>
              )}

              {deliberationError.retryable && (
                <button
                  type="button"
                  onClick={() => setAttempt((a) => a + 1)}
                  className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 rounded-[12px] bg-[#d4af37] px-4 py-2 text-xs font-black text-[#0D1B2A]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>إعادة محاولة المداولة</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="min-h-[54px] flex items-center justify-center rounded-[16px] border border-[#d4af37]/40 bg-[#08121e]/80 px-4 py-3">
              <p className="text-xs sm:text-sm font-bold text-[#d4af37] transition-opacity duration-300">
                {phrases[phraseIndex]}
              </p>
            </div>

            <div className="w-full bg-white/15 rounded-full h-1.5 overflow-hidden border border-[#d4af37]/30">
              <div className="bg-gradient-to-r from-[#d4af37] to-[#f3d67a] h-full w-full animate-pulse" />
            </div>
          </>
        )}
      </div>
    </div>
  );
}

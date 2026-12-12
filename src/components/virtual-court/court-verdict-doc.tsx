import { useState } from "react";
import {
  Gavel,
  Printer,
  Copy,
  Check,
  Lock,
  Scale,
  Sparkles,
  TrendingUp,
  RotateCcw,
  ArrowUpRight,
  Send,
  Briefcase,
  BookOpen,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import { useConsultationModal } from "@/hooks/useConsultationModal";
import { evaluateAppealAdmissibility } from "@/lib/virtual-court-readiness";
import type { AppealFilingData, CaseIntakeData, VerdictData } from "@/lib/virtual-court-types";

interface Props {
  verdict: VerdictData;
  caseData: CaseIntakeData;
  onResetCase: () => void;
  onStartAppeal?: (appealFiling: AppealFilingData) => void;
}

const PRESET_APPEAL_GROUNDS = [
  "الخطأ في تطبيق نصوص قانون الإثبات اليمني",
  "القصور في التسبيب وعدم الرد على مستند جوهري",
  "إغفال سماع شهادة الشهود أو طلب اليمين",
  "مخالفة الثابت بالأوراق والمحررات الرسمية",
];

export function CourtVerdictDoc({ verdict, caseData, onResetCase, onStartAppeal }: Props) {
  const [copied, setCopied] = useState(false);
  const [appealOpen, setAppealOpen] = useState(false);
  const [selectedErrors, setSelectedErrors] = useState<string[]>([]);
  const [judgmentNoticeDate, setJudgmentNoticeDate] = useState("");
  const [appealGrounds, setAppealGrounds] = useState("");
  const [appealValidationError, setAppealValidationError] = useState<string | null>(null);
  const [stampPressed, setStampPressed] = useState(false);
  const { openModal } = useConsultationModal();

  const todayFormatted = new Date().toLocaleDateString("ar-YE");

  const handleCopy = async () => {
    const divergenceCopy =
      Array.isArray(verdict.jurisdictionDivergences) && verdict.jurisdictionDivergences.length > 0
        ? `\n\n[ملاحظات الاختلاف التشريعي (صنعاء مقابل عدن)]:\n${verdict.jurisdictionDivergences
            .map((d) => `• ${d.topic}: صنعاء: ${d.sanaaRule} | عدن: ${d.adenRule}`)
            .join("\n")}`
        : "";

    const textToCopy = `باسم الشعب - صك حكم المحكمة الافتراضية
المحكمة: ${verdict.courtName}
رقم القضية: ${verdict.caseNumber}
تاريخ النطق: ${todayFormatted}
النزاع: ${caseData.category}

[الوقائع]:
${verdict.factsSummary}

[الأسباب والتسبيب الشرعي والقانوني]:
${verdict.legalGrounds}

[منطوق الحكم]:
${verdict.verdictRuling}

[المصاريف القضائية وأتعاب المحاماة]:
${verdict.courtCosts || "إلزام الطرف الخاسر بالمصاريف القضائية وأتعاب المحاماة."}${divergenceCopy}

نسبة قوة القضية: ${verdict.strengthScore}%
منصة المستشار القانوني - لمكتب المحامي عصام عبدالله مرفق`;

    try {
      await navigator.clipboard?.writeText(textToCopy);
    } catch {
      // fallback safe in headless env
    }
    setCopied(true);
    toast.success("تم نسخ صك الحكم إلى الحافظة بنجاح");
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePrint = () => {
    setStampPressed(true);
    setTimeout(() => setStampPressed(false), 300);
    window.print();
  };

  const handleOpenLawyerReview = () => {
    const prefilledSummary = `طلب مراجعة صك حكم افتراضي (رقم الصك: ${verdict.caseNumber})
تصنيف النزاع: ${caseData.category}
الصفة: ${caseData.role === "plaintiff" ? "مدعي" : "مدعى عليه"}
مؤشر قوة الموقف القضائي: ${verdict.strengthScore}%

ملخص الوقائع:
${verdict.factsSummary}

منطوق الحكم الاسترشادي:
${verdict.verdictRuling}`;

    openModal({
      caseNumber: verdict.caseNumber,
      source: "virtual_court",
      question: prefilledSummary,
    });
  };

  const toggleAppealErrorPreset = (reason: string) => {
    setSelectedErrors((prev) =>
      prev.includes(reason) ? prev.filter((item) => item !== reason) : [...prev, reason],
    );
    setAppealGrounds((prev) =>
      prev.includes(reason) ? prev : prev ? `${prev}\n• ${reason}` : `• ${reason}`,
    );
  };

  const handleSubmitAppeal = () => {
    const cleanGrounds = appealGrounds.trim();
    const effectiveErrors =
      selectedErrors.length > 0
        ? selectedErrors
        : cleanGrounds.length >= 15
          ? ["مخالفة القانون أو القصور في التسبيب"]
          : [];

    const draftFiling: AppealFilingData = {
      judgmentNoticeDate: judgmentNoticeDate.trim() || undefined,
      allegedErrors: effectiveErrors,
      appealGrounds: cleanGrounds,
    };

    const admissibility = evaluateAppealAdmissibility({
      appealFiling: draftFiling,
      hasFirstInstanceVerdict: true,
    });

    if (!admissibility.admissible) {
      const msg = admissibility.reasons.join(" ");
      setAppealValidationError(`${admissibility.statusLabel}: ${msg}`);
      toast.error(msg);
      return;
    }

    setAppealValidationError(null);
    onStartAppeal?.({ ...draftFiling, admissibility });
    setAppealOpen(false);
  };

  const getStrengthColor = (score: number) => {
    if (score >= 75)
      return "text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/30";
    if (score >= 50)
      return "text-[var(--text-gold)] bg-[var(--gold-wash)] border-[var(--gold-border)]";
    return "text-amber-700 dark:text-amber-400 bg-amber-500/10 border-amber-500/30";
  };

  return (
    <div className="space-y-5 max-w-2xl mx-auto pb-12">
      {/* شريط الإجراءات العلوي */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-[18px] border border-[var(--gold-border)] bg-card shadow-[var(--soft-shadow)] print:hidden">
        <button
          type="button"
          onClick={onResetCase}
          className="flex min-h-[44px] items-center gap-1.5 px-3.5 py-2 rounded-[12px] border border-border text-xs font-bold text-foreground hover:bg-muted/40 active:scale-[0.98] transition-all whitespace-nowrap"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>محاكاة جديدة</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="flex min-h-[44px] items-center gap-1.5 px-3.5 py-2 rounded-[12px] border border-[var(--gold-border)] bg-[var(--gold-wash)] text-xs font-extrabold text-[var(--text-gold)] hover:opacity-90 active:scale-[0.98] transition-all whitespace-nowrap"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>نسخ الصك</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className={`flex min-h-[44px] items-center gap-1.5 px-3.5 py-2 rounded-[12px] bg-[#0D1B2A] text-xs font-black text-[#f7eed5] border border-[var(--gold-border)] hover:opacity-95 shadow-xs transition-all whitespace-nowrap ${
              stampPressed ? "scale-95" : "active:scale-[0.98]"
            }`}
          >
            <Printer className="h-3.5 w-3.5 text-[#d4af37]" />
            <span>طباعة الحكم</span>
          </button>
        </div>
      </div>

      {/* مؤشر قوة الموقف القضائي */}
      <section className="rounded-[22px] border border-[var(--gold-border)] bg-card p-4 sm:p-5 shadow-[var(--soft-shadow)] space-y-3 print:hidden">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[12px] bg-[#0D1B2A] text-[#d4af37]">
              <TrendingUp className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h4 className="text-xs sm:text-sm font-extrabold text-foreground">
                مؤشر قوة الموقف القضائي
              </h4>
              <p className="text-[11px] text-muted-foreground">
                {verdict.isAppeal
                  ? "التقييم بعد إعادة النظر الاستئنافية وسماع المستأنف ضده"
                  : "تقييم فرص رجحان الدعوى أمام القضاء اليمني (صنعاء)"}
              </p>
            </div>
          </div>

          <span
            className={`px-3 py-1 rounded-[12px] border text-xs sm:text-sm font-black tabular-nums shrink-0 ${getStrengthColor(
              verdict.strengthScore,
            )}`}
          >
            {verdict.strengthScore}%
          </span>
        </div>

        <div className="w-full bg-muted/40 rounded-full h-3 p-0.5 overflow-hidden border border-border/50">
          <div
            className="h-full rounded-full bg-gradient-to-l from-[#0D1B2A] via-[#d4af37] to-emerald-500 transition-all duration-700 ease-out"
            style={{ width: `${Math.min(100, Math.max(10, verdict.strengthScore))}%` }}
          />
        </div>

        <p className="text-xs text-muted-foreground leading-relaxed pt-1">
          <strong className="text-foreground">التقييم الفني: </strong>
          {verdict.strengthAnalysis}
        </p>

        {verdict.inspectionWarning && (
          <div className="flex items-start gap-2 rounded-[14px] border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{verdict.inspectionWarning}</span>
          </div>
        )}

        {verdict.recommendations && verdict.recommendations.length > 0 && (
          <div className="rounded-[14px] border border-[var(--gold-border)] bg-[var(--gold-wash)] p-3 text-xs space-y-1">
            <span className="font-extrabold text-[var(--text-gold)]">
              توصيات المحكمة للمرافعة الواقعية:
            </span>
            <ul className="list-disc pr-4 space-y-0.5 text-muted-foreground">
              {verdict.recommendations.map((rec, i) => (
                <li key={i}>{rec}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* مستند صك الحكم القضائي الرسمي */}
      <article
        id="official-verdict-parchment"
        className="rounded-3xl border-2 border-[#C9A24A]/60 bg-[#ffffff] text-[#0F2E36] p-5 sm:p-9 shadow-lg space-y-6 relative overflow-hidden"
      >
        <div className="absolute top-0 inset-x-0 h-2 bg-gradient-to-r from-[#0F2E36] via-[#C9A24A] to-[#0F2E36]" />

        <header className="text-center space-y-2 border-b-2 border-[#C9A24A]/40 pb-5">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#0F2E36]/80 px-1">
            <span>الجمهورية اليمنية</span>
            <span className="text-[#8A691B] font-black">منصة المستشار القانوني</span>
            <span>{verdict.isAppeal ? "الدائرة الاستئنافية" : "القضاء الافتراضي"}</span>
          </div>

          <div className="mx-auto grid h-11 w-11 place-items-center rounded-full border border-[#C9A24A] bg-[#F8F6F0] text-[#0F2E36]">
            <Scale className="h-5 w-5 text-[#C9A24A]" />
          </div>

          <h2 className="text-xl sm:text-2xl font-black text-[#0F2E36] tracking-tight pt-1">
            باسم الشعب
          </h2>
          <h3 className="text-xs sm:text-sm font-bold text-[#8A691B]">
            {verdict.isAppeal
              ? "صك حكم استئنافي استرشادي صادر عن محكمة الاستئناف الافتراضية"
              : "صك حكم قضائي استرشادي صادر عن المحكمة الافتراضية"}
          </h3>
          <p className="text-[11px] text-gray-600">{verdict.courtName}</p>

          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-bold text-gray-700 pt-2 border-t border-gray-200 mt-2 tabular-nums">
            <span>رقم القضية: {verdict.caseNumber}</span>
            <span aria-hidden="true">·</span>
            <span>تاريخ النطق: {todayFormatted}</span>
            <span aria-hidden="true">·</span>
            <span>النزاع: {caseData.category}</span>
          </div>
        </header>

        <section className="bg-[#F8F6F0] rounded-2xl p-3.5 border border-[#C9A24A]/35 text-xs text-gray-800 space-y-1">
          <p>
            <strong className="text-[#0F2E36]">أطراف الخصومة: </strong>
            {Array.isArray(caseData.parties) && caseData.parties.length > 0
              ? caseData.parties
                  .map(
                    (p) =>
                      `${p.name} (${p.side === "plaintiff" ? "مدعي" : "مدعى عليه"} — ${p.capacity})`,
                  )
                  .join(" في مواجهة ")
              : `طرف ${caseData.role === "plaintiff" ? "المدعي" : "المدعى عليه"} (المستخدم الماثل) في مواجهة الطرف الخصم.`}
          </p>
          <p>
            <strong className="text-[#0F2E36]">هيئة الدائرة: </strong>
            {verdict.isAppeal
              ? "الدائرة الاستئنافية لمراجعة تطبيق القانون وتسبيب الأحكام."
              : "فضيلة القاضي الافتراضي لتقييم المنازعات وفق القانون اليمني."}
          </p>
          {verdict.appealAdmissibility && (
            <p>
              <strong className="text-[#0F2E36]">القبول الشكلي للاستئناف: </strong>
              {verdict.appealAdmissibility.statusLabel}
            </p>
          )}
        </section>

        <section className="space-y-1.5 border-b border-gray-100 pb-4">
          <h4 className="text-sm font-black text-[#0F2E36] flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#C9A24A]" aria-hidden="true" />
            <span>أولاً: الوقائع والطلبات الختامية</span>
          </h4>
          <p className="text-xs sm:text-sm leading-relaxed text-gray-800 whitespace-pre-wrap text-justify">
            {verdict.factsSummary}
          </p>
        </section>

        <section className="space-y-2 border-b border-gray-100 pb-4">
          <h4 className="text-sm font-black text-[#0F2E36] flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#C9A24A]" aria-hidden="true" />
            <span>ثانياً: الأسباب والتسبيب الشرعي والقانوني</span>
          </h4>
          <p className="text-xs sm:text-sm leading-relaxed text-gray-800 whitespace-pre-wrap text-justify">
            {verdict.legalGrounds}
          </p>

          {Array.isArray(verdict.verifiedCitations) && verdict.verifiedCitations.length > 0 && (
            <div className="mt-3 rounded-xl border border-[#C9A24A]/40 bg-[#F8F6F0] p-3 space-y-1.5">
              <p className="text-[11px] font-black text-[#8A691B] flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5 shrink-0" />
                <span>الأسانيد التشريعية المعتمدة في الصك:</span>
              </p>
              <ul className="space-y-1 text-[11px] text-[#0D1B2A]">
                {verdict.verifiedCitations.map((c, idx) => (
                  <li key={`${c.lawName}-${c.articleNumber}-${idx}`} className="leading-relaxed">
                    <strong>
                      • المادة ({c.articleNumber}) — {c.lawName}
                    </strong>
                    {c.officialSource ? ` (${c.officialSource})` : ""}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {Array.isArray(verdict.jurisdictionDivergences) &&
            verdict.jurisdictionDivergences.length > 0 && (
              <div className="mt-3 rounded-xl border border-amber-500/45 bg-amber-50 p-3 space-y-1.5 text-[11px] text-amber-950">
                <p className="font-black flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-700 shrink-0" />
                  <span>⚠️ ملاحظة الاختلاف التشريعي (صنعاء مقابل عدن):</span>
                </p>
                {verdict.jurisdictionDivergences.map((div) => (
                  <div key={div.id} className="space-y-0.5 border-t border-amber-200/70 pt-1.5">
                    <p className="font-extrabold">
                      {div.topic} ({div.effectivePeriod})
                    </p>
                    <p>
                      <strong>صنعاء (المرجع الأساسي):</strong> {div.sanaaRule}
                    </p>
                    <p>
                      <strong>عدن (ملاحظة الاختلاف):</strong> {div.adenRule}
                    </p>
                  </div>
                ))}
              </div>
            )}
        </section>

        <section className="space-y-2.5 rounded-2xl bg-[#F8F6F0] p-4 border-2 border-[#C9A24A] text-[#0D1B2A]">
          <h4 className="text-sm font-black text-[#8A691B] flex items-center gap-1.5">
            <Gavel className="h-4 w-4" />
            <span>ثالثاً: منطوق الحكم البات</span>
          </h4>
          <p className="text-xs sm:text-sm font-bold leading-relaxed whitespace-pre-wrap">
            {verdict.verdictRuling}
          </p>
          <p className="text-xs font-bold text-gray-700 border-t border-[#C9A24A]/30 pt-2">
            <strong className="text-[#0D1B2A]">المصاريف وأتعاب المحاماة: </strong>
            {verdict.courtCosts ||
              "إلزام الطرف الخاسر بالمصاريف القضائية وأتعاب المحاماة المعتبرة."}
          </p>
        </section>

        <footer className="pt-5 border-t-2 border-[#C9A24A]/35 flex items-center justify-between text-xs text-gray-600">
          <div className="space-y-1">
            <p className="font-extrabold text-[#0D1B2A]">أمين سر الجلسة</p>
            <p className="text-[10px] text-gray-500">محضر المرافعة الذكي</p>
          </div>

          <div className="border-2 border-[#C9A24A] rounded-full px-3 py-2 text-center text-[#0D1B2A] font-black text-[10px] transform -rotate-6 select-none bg-[#F8F6F0]">
            <span>محكمة المستشار</span>
            <br />
            <span className="text-[#8A691B]">ختم الحكم الاسترشادي</span>
          </div>

          <div className="space-y-1 text-left">
            <p className="font-extrabold text-[#0D1B2A]">قاضي المحكمة</p>
            <p className="text-[10px] text-gray-500">مكتب المحامي عصام عبدالله مرفق</p>
          </div>
        </footer>
      </article>

      {/* مسار الاستئناف الإجرائي الكامل */}
      {onStartAppeal && !verdict.isAppeal && (
        <section className="rounded-[22px] border border-[var(--gold-border)] bg-card p-4 sm:p-5 shadow-[var(--soft-shadow)] space-y-3 print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-xs sm:text-sm font-black text-foreground">
                لم يرضِك منطوق الحكم أو رأيت خطأً في تطبيقه؟
              </h4>
              <p className="text-[11px] text-muted-foreground">
                ارفع عريضة استئناف محددة الأوجه لفتح جلسة استئنافية وسماع المستأنف ضده قبل الحكم.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAppealOpen((v) => !v)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--gold-border)] bg-[var(--gold-wash)] px-3.5 py-2 text-xs font-extrabold text-[var(--text-gold)] hover:opacity-90 active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <Scale className="h-3.5 w-3.5 shrink-0" />
              <span>الاستئناف أمام محكمة الاستئناف</span>
            </button>
          </div>

          {appealOpen && (
            <div className="space-y-3 rounded-[16px] border border-[var(--gold-border)] bg-[var(--gold-wash)] p-3.5">
              <div>
                <label
                  htmlFor="appeal-notice-date"
                  className="block text-[11px] font-extrabold text-foreground mb-1"
                >
                  تاريخ التبليغ أو العلم بالحكم الابتدائي (لفحص الميعاد النظامي — 60 يوماً):
                </label>
                <input
                  id="appeal-notice-date"
                  type="date"
                  value={judgmentNoticeDate}
                  onChange={(e) => setJudgmentNoticeDate(e.target.value)}
                  className="w-full sm:w-auto min-h-[44px] sm:min-h-[40px] rounded-[10px] border border-border bg-card px-3 py-1.5 text-xs text-foreground"
                />
              </div>

              <p className="text-xs font-extrabold text-foreground">
                حدد أوجه الخطأ في الحكم الابتدائي واكتب أسباب الطعن بالاستئناف:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {PRESET_APPEAL_GROUNDS.map((reason) => {
                  const active = selectedErrors.includes(reason);
                  return (
                    <button
                      key={reason}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleAppealErrorPreset(reason)}
                      className={`min-h-[44px] sm:min-h-[36px] rounded-[10px] border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                        active
                          ? "border-[var(--gold-primary)] bg-[#0D1B2A] text-[#d4af37]"
                          : "border-[var(--gold-border)] bg-card text-foreground hover:border-[var(--gold-primary)]"
                      }`}
                    >
                      {active ? "✓ " : "+ "}
                      {reason}
                    </button>
                  );
                })}
              </div>
              <textarea
                rows={3}
                value={appealGrounds}
                onChange={(e) => setAppealGrounds(e.target.value)}
                placeholder="اذكر أوجه مخالفة الحكم للقانون أو ما أغفلته المحكمة من بينات (15 حرفاً على الأقل)..."
                className="w-full rounded-[12px] border border-border bg-card p-2.5 text-xs text-foreground outline-none focus:border-[var(--gold-primary)]"
              />

              {appealValidationError && (
                <p role="alert" className="text-xs font-bold text-destructive">
                  {appealValidationError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAppealOpen(false)}
                  className="min-h-[44px] rounded-[10px] border border-border px-3.5 py-2 text-xs font-bold text-muted-foreground"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={handleSubmitAppeal}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] bg-[#0D1B2A] px-4 py-2 text-xs font-black text-[#f7eed5] border border-[var(--gold-border)] active:scale-[0.98]"
                >
                  <Send className="h-3.5 w-3.5 text-[#d4af37] rotate-180" />
                  <span>تقديم عريضة الاستئناف</span>
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* التحويل المباشر للاستشارة القضائية الحقيقية */}
      <section className="relative rounded-[22px] border border-[var(--gold-border)] bg-card p-5 sm:p-6 shadow-[var(--soft-shadow)] overflow-hidden print:hidden space-y-4">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-[#0D1B2A] text-[#d4af37] shadow-xs">
            <Lock className="h-4.5 w-4.5" />
          </span>
          <div className="min-w-0 space-y-1">
            <h4 className="text-sm sm:text-base font-black text-foreground">
              مراجعة الحكم وتمثيل الدعوى أمام القضاء الفعلي
            </h4>
            <p className="text-xs text-muted-foreground leading-relaxed">
              انقل تفاصيل هذه القضية ورقم الصك ({verdict.caseNumber}) تلقائياً إلى نافذة الاستشارة
              القضائية لمراجعتها مع المحامي عصام عبدالله مرفق.
            </p>
          </div>
        </div>

        <div className="rounded-[14px] border border-dashed border-[var(--gold-border)] bg-[var(--gold-wash)] p-4 text-xs text-muted-foreground space-y-1.5">
          <p className="font-bold text-foreground">ما تشمله المراجعة والتمثيل القانوني:</p>
          <ul className="list-disc pr-4 space-y-1">
            <li>تدقيق أصول البصائر والمحررات وصياغة صحيفة الدعوى أو عريضة الاستئناف الرسمية.</li>
            <li>
              استخلاص الدفوع الشكلية والموضوعية المانعة ومواجهة طعون الخصم أمام المحكمة المختصة.
            </li>
          </ul>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleOpenLawyerReview}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-[14px] bg-[#0D1B2A] px-4 py-3 text-xs sm:text-sm font-black text-[#f7eed5] border border-[var(--gold-border)] shadow-sm hover:opacity-95 active:scale-[0.98] transition-all"
          >
            <Briefcase className="h-4 w-4 text-[#d4af37] shrink-0" />
            <span>مراجعة الحكم مع محامٍ معتمد</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-[#d4af37] shrink-0" />
          </button>

          <button
            type="button"
            onClick={handleOpenLawyerReview}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-[14px] bg-secondary px-4 py-3 text-xs sm:text-sm font-black text-secondary-foreground shadow-sm hover:opacity-95 active:scale-[0.98] transition-all"
          >
            <Sparkles className="h-4 w-4 shrink-0" />
            <span>حجز الجلسة وتوكيل المحامي</span>
          </button>
        </div>
      </section>
    </div>
  );
}

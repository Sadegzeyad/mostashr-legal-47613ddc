import { useEffect, useRef, useState } from "react";
import { Bookmark, Check, Copy, MessageCircle, Printer, RotateCcw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatCalculatorResultSaveError } from "@/lib/approved-calculators";
import { compute, money, validateInputs, type Config, type Result } from "@/lib/calc-engines";
import { scrollToElement, scrollToFirstError, shareOrCopy } from "@/lib/form-feedback";
import {
  FIELD_ERROR_RING,
  FieldErrorText,
  InlineConfirmBox,
  InlineFeedbackBanner,
} from "@/components/ui/action-feedback";
import {
  CalculatorBreakdownTable,
  CalculatorDisclaimerBox,
  CalculatorLegalRefBox,
  type BreakdownRow,
} from "@/components/calculator-shell";

const field =
  "mt-1 min-h-[44px] w-full rounded-xl border border-border bg-background px-3 text-base outline-none transition focus:border-secondary";

export const KIND: Record<string, [string, string]> = {
  formula: ["معادلة محددة", "bg-secondary/15 text-secondary"],
  estimate: [
    "تقدير / نطاق إرشادي",
    "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200",
  ],
  info: ["عناصر تقدير فقط", "bg-muted text-muted-foreground"],
};

export function CalcView({
  title,
  cfg,
  available,
  calcId,
  initialInputs,
}: {
  title: string;
  cfg: Config;
  available: boolean;
  calcId?: string;
  initialInputs?: Record<string, unknown> | null;
}) {
  const [inp, setInp] = useState<Record<string, string>>({});
  const [err, setErr] = useState<Record<string, string>>({});
  const [res, setRes] = useState<Result | null>(null);
  const [withInputs, setWithInputs] = useState(false);

  const [confirmMode, setConfirmMode] = useState<"whatsapp" | "save" | null>(null);
  const [saveBusy, setSaveBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error" | "info";
    title?: string;
    message: string;
    canRetrySave?: boolean;
  } | null>(null);

  const fieldRefs = useRef<Record<string, HTMLElement | null>>({});
  const resultRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!initialInputs || typeof initialInputs !== "object") return;
    const next: Record<string, string> = {};
    for (const [k, v] of Object.entries(initialInputs)) {
      if (v !== null && v !== undefined) {
        next[k] = String(v);
      }
    }
    if (Object.keys(next).length === 0) return;
    setInp(next);
    setErr({});
    const validationErrors = validateInputs(cfg, next);
    if (Object.keys(validationErrors).length === 0) {
      setRes(compute(cfg, next));
    }
    setFeedback({
      tone: "info",
      message: "تم استرجاع مدخلات الحسبة المحفوظة بنجاح.",
    });
  }, [initialInputs, cfg]);

  const run = () => {
    setConfirmMode(null);
    setFeedback(null);
    const e = validateInputs(cfg, inp);
    setErr(e);
    const errKeys = Object.keys(e);
    if (errKeys.length > 0) {
      setRes(null);
      scrollToFirstError(errKeys, fieldRefs.current);
      return;
    }
    const out = compute(cfg, inp);
    setRes(out);
    requestAnimationFrame(() => scrollToElement(resultRef.current, "start"));
  };

  const reset = () => {
    setInp({});
    setErr({});
    setRes(null);
    setConfirmMode(null);
    setFeedback(null);
  };

  const summary = () => {
    if (!res?.ok) return "";
    const ins = withInputs
      ? "\nالمدخلات:\n" +
        cfg.fields
          .map(
            (f) =>
              `${f.label}: ${f.options?.find((o) => o.value === inp[f.key])?.label ?? inp[f.key]}`,
          )
          .join("\n")
      : "";
    return `${title}\n${res.lines.map((l) => `${l.label}: ${l.value}`).join("\n")}${
      res.total !== undefined ? `\n${res.totalLabel ?? "الإجمالي"}: ${money(res.total, cfg)}` : ""
    }${ins}\n(نتيجة تقديرية إرشادية)`;
  };

  const executeWhatsapp = () => {
    setConfirmMode(null);
    window.open(
      "https://wa.me/967770313875?text=" + encodeURIComponent(summary()),
      "_blank",
      "noopener,noreferrer",
    );
  };

  const share = async () => {
    setConfirmMode(null);
    const status = await shareOrCopy(title, summary());
    if (status === "copied") {
      setFeedback({
        tone: "success",
        message: "تم نسخ ملخص الحسبة إلى الحافظة بنجاح.",
      });
    } else if (status === "failed") {
      setFeedback({
        tone: "info",
        message: "يمكنك استخدام زر الطباعة أو الإرسال عبر واتساب لحفظ النتيجة.",
      });
    }
  };

  const executeSave = async () => {
    if (!res?.ok || !calcId) return;
    setSaveBusy(true);
    setFeedback(null);
    try {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) {
        setConfirmMode(null);
        setFeedback({
          tone: "error",
          title: "تسجيل الدخول مطلوب",
          message: "سجّل الدخول من صفحة «حسابي» لحفظ الحسبة في سجلّك الخاص.",
        });
        return;
      }
      const { error } = await supabase.from("calculator_results").insert({
        user_id: u.user.id,
        calculator_id: calcId,
        inputs: inp as never,
        result: res as never,
      });
      if (error) {
        setFeedback({
          tone: "error",
          title: "تعذّر الحفظ",
          message: formatCalculatorResultSaveError(
            error,
            "لم نتمكن من حفظ النتيجة حالياً، لكن مدخلاتك ما زالت محفوظة. يمكنك المحاولة مجدداً.",
          ),
          canRetrySave: true,
        });
      } else {
        setConfirmMode(null);
        setFeedback({
          tone: "success",
          title: "تم الحفظ",
          message: "حُفظت الحسبة ومدخلاتها في حسابك بنجاح.",
        });
      }
    } finally {
      setSaveBusy(false);
    }
  };

  const k = KIND[cfg.kind] ?? (["معادلة محددة", ""] as [string, string]);

  const breakdownRows: BreakdownRow[] =
    res && res.ok
      ? [
          ...res.lines.map((l, i) => ({
            item: l.label,
            basis: res.steps[i] ?? "بند الحساب المعتمد",
            value: l.value,
          })),
          ...res.steps.slice(res.lines.length).map((step, i) => ({
            item: `خطوة إضافية ${res.lines.length + i + 1}`,
            basis: step,
            value: "—",
          })),
          ...(res.total !== undefined && cfg.engine !== "deadline"
            ? [
                {
                  item: res.totalLabel ?? "الإجمالي التقديري",
                  basis: "النتيجة النهائية المحتسبة",
                  value: money(res.total, cfg),
                  highlight: true,
                },
              ]
            : []),
        ]
      : [];

  return (
    <div className="space-y-4">
      <div className="hidden border-b-2 border-secondary pb-2 text-center print:block">
        <p className="text-lg font-bold">منصة المستشار القانونية — صنعاء</p>
        <p className="text-sm">
          {title} · {new Date().toLocaleDateString("ar-YE")}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={`inline-block rounded-lg px-3 py-1 text-xs font-bold ${k[1]}`}>
          {k[0]}
        </span>
      </div>

      {!available ? (
        <div className="rounded-2xl border border-border bg-card p-5 text-center shadow-sm">
          <p className="font-bold">قيد المراجعة — غير متاحة حاليًا</p>
          <p className="mt-1 text-sm text-muted-foreground">
            لم تُعتمد قيم هذه الحاسبة ومراجعها القانونية بعد، فلا نُجري حسابًا آليًا. يمكنك طلب
            مراجعة من المحامي.
          </p>
          <a
            href="https://wa.me/967770313875"
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-secondary px-5 py-2.5 font-bold text-secondary-foreground"
          >
            طلب مراجعة قانونية
          </a>
        </div>
      ) : (
        <>
          <div className="space-y-3.5 rounded-2xl border border-border bg-card p-4 shadow-sm">
            {cfg.fields.map((f) => (
              <label key={f.key} className="block text-sm font-bold">
                <span>
                  {f.label}
                  {f.unit && <span className="font-normal text-muted-foreground"> ({f.unit})</span>}
                </span>
                {f.type === "select" ? (
                  <select
                    ref={(el) => {
                      fieldRefs.current[f.key] = el;
                    }}
                    className={`${field} ${err[f.key] ? FIELD_ERROR_RING : ""}`}
                    aria-invalid={!!err[f.key]}
                    value={inp[f.key] ?? ""}
                    onChange={(e) => {
                      setInp({ ...inp, [f.key]: e.target.value });
                      if (err[f.key]) setErr({ ...err, [f.key]: "" });
                    }}
                  >
                    <option value="">اختر…</option>
                    {f.options?.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    ref={(el) => {
                      fieldRefs.current[f.key] = el;
                    }}
                    className={`${field} tabular-nums ${err[f.key] ? FIELD_ERROR_RING : ""}`}
                    type={f.type === "date" ? "date" : "text"}
                    aria-invalid={!!err[f.key]}
                    inputMode={f.type === "number" ? "decimal" : undefined}
                    placeholder={f.type === "number" ? "مثال: 150000" : undefined}
                    value={inp[f.key] ?? ""}
                    onChange={(e) => {
                      setInp({ ...inp, [f.key]: e.target.value });
                      if (err[f.key]) setErr({ ...err, [f.key]: "" });
                    }}
                  />
                )}
                {f.help && (
                  <span className="mt-1 block text-xs font-normal text-muted-foreground">
                    {f.help}
                  </span>
                )}
                <FieldErrorText message={err[f.key]} />
              </label>
            ))}

            {Object.keys(err).length > 0 && (
              <InlineFeedbackBanner
                tone="error"
                title="يرجى مراجعة المدخلات"
                message="توجد حقول تتطلب التعديل أو الإدخال الصحيح قبل إتمام الحساب."
              />
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={run}
                className="min-h-[48px] rounded-xl bg-secondary px-4 font-bold text-secondary-foreground shadow-xs transition hover:opacity-95"
              >
                احسب
              </button>
              <button
                type="button"
                onClick={reset}
                className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-4 font-bold text-foreground transition hover:bg-muted"
              >
                <RotateCcw className="h-4 w-4" />
                <span>إعادة ضبط</span>
              </button>
            </div>
          </div>

          {res &&
            (res.ok ? (
              <div
                ref={resultRef}
                className="space-y-4 rounded-2xl border-2 border-secondary/40 bg-card p-4 shadow-sm"
              >
                <div className="flex items-center justify-between border-b border-border pb-2.5">
                  <h3 className="text-base font-extrabold text-foreground">النتيجة التقديرية</h3>
                  {res.total !== undefined && cfg.engine !== "deadline" && (
                    <span className="text-base font-extrabold text-secondary tabular-nums">
                      {money(res.total, cfg)}
                    </span>
                  )}
                </div>

                {/* جدول خطوات وتفاصيل الحساب الظاهر دائماً */}
                <CalculatorBreakdownTable rows={breakdownRows} />

                <div className="rounded-xl border border-border bg-background/60 p-3 text-xs">
                  <p className="font-extrabold text-foreground">الافتراضات المعتمدة</p>
                  <ul className="mt-1.5 list-disc space-y-1 pr-5 text-muted-foreground">
                    {cfg.assumptions.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                    {cfg.rounding !== undefined && <li>التقريب إلى {cfg.rounding} منزلة عشرية.</li>}
                  </ul>
                </div>

                <label className="flex min-h-[36px] cursor-pointer items-center gap-2 text-xs font-semibold sm:text-sm print:hidden">
                  <input
                    type="checkbox"
                    checked={withInputs}
                    onChange={(e) => setWithInputs(e.target.checked)}
                    className="h-4 w-4 accent-secondary"
                  />
                  <span>تضمين مدخلاتي عند المشاركة أو التواصل</span>
                </label>

                {feedback && (
                  <InlineFeedbackBanner
                    tone={feedback.tone}
                    title={feedback.title}
                    message={feedback.message}
                    onRetry={feedback.canRetrySave ? executeSave : undefined}
                    onDismiss={() => setFeedback(null)}
                  />
                )}

                {confirmMode === "whatsapp" && (
                  <InlineConfirmBox
                    title="تأكيد إرسال الحسبة للمحامي"
                    message={
                      "سيُرسل ملخص الحسبة" +
                      (withInputs ? " ومدخلاتك" : "") +
                      " إلى المحامي عبر واتساب. هل تريد المتابعة؟"
                    }
                    confirmLabel="فتح واتساب الآن"
                    onConfirm={executeWhatsapp}
                    onCancel={() => setConfirmMode(null)}
                  />
                )}

                {confirmMode === "save" && (
                  <InlineConfirmBox
                    title="حفظ الحسبة في حسابك"
                    message="ستُحفظ مدخلات هذه الحسبة ونتيجتها في سجل حسابك الخاص فقط، ولا يطّلع عليها غيرك."
                    confirmLabel="تأكيد الحفظ"
                    busy={saveBusy}
                    onConfirm={executeSave}
                    onCancel={() => setConfirmMode(null)}
                  />
                )}

                <div className="grid grid-cols-2 gap-2 text-xs font-bold sm:text-sm print:hidden">
                  <button
                    type="button"
                    onClick={() => setConfirmMode("whatsapp")}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-primary px-3 text-primary-foreground transition hover:opacity-95"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>التواصل مع المحامي</span>
                  </button>
                  <button
                    type="button"
                    onClick={share}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3 text-foreground transition hover:bg-muted"
                  >
                    {feedback?.tone === "success" ? (
                      <Check className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                    <span>مشاركة / نسخ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      document.querySelectorAll("details").forEach((d) => (d.open = true));
                      window.print();
                    }}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3 text-foreground transition hover:bg-muted"
                  >
                    <Printer className="h-4 w-4" />
                    <span>تنزيل PDF / طباعة</span>
                  </button>
                  {calcId && (
                    <button
                      type="button"
                      disabled={saveBusy}
                      onClick={() => setConfirmMode("save")}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-secondary/60 bg-background px-3 text-secondary transition hover:bg-secondary/10 disabled:opacity-60"
                    >
                      <Bookmark className="h-4 w-4" />
                      <span>حفظ في حسابي</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div ref={resultRef}>
                <InlineFeedbackBanner tone="error" title="تعذّر الحساب" message={res.error} />
              </div>
            ))}
        </>
      )}

      <CalculatorLegalRefBox title="السند القانوني">
        {cfg.refs.length ? (
          <div className="space-y-3">
            {cfg.refs.map((r, i) => (
              <div key={i} className={i > 0 ? "border-t border-border pt-2.5" : ""}>
                <p className="font-bold text-foreground">
                  {r.law} {r.number && `رقم ${r.number}`} {r.year && `لسنة ${r.year}`} — المادة{" "}
                  {r.article}
                </p>
                <p className="mt-1">{r.text}</p>
                <p className="mt-1 text-[11px] opacity-80">
                  المصدر: {r.source || "—"} · آخر مراجعة: {r.reviewed || cfg.reviewed_at || "—"}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p>لم يُعتمد سند قانوني بعد.</p>
        )}
        {cfg.effective_date && (
          <p className="mt-2 text-[11px] opacity-80">تاريخ سريان القاعدة: {cfg.effective_date}</p>
        )}
      </CalculatorLegalRefBox>

      <CalculatorDisclaimerBox disclaimer={cfg.disclaimer} />
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import { Check, Copy, MessageCircle, Printer, RotateCcw } from "lucide-react";
import { HEIRS, ASSUMPTIONS, solve, type HeirKey, type InhResult } from "@/lib/inheritance-engine";
import { DISCLAIMER } from "@/lib/calc-engines";
import { copyTextSafely, scrollToElement, scrollToFirstError } from "@/lib/form-feedback";
import {
  FIELD_ERROR_RING,
  FieldErrorText,
  InlineConfirmBox,
  InlineFeedbackBanner,
} from "@/components/ui/action-feedback";
import { CalculatorLegalRefBox } from "@/components/calculator-shell";

const fmt = (v: number) => Math.round(v).toLocaleString("ar-YE") + " ريال";
const inp =
  "mt-1 min-h-[44px] w-full rounded-xl border border-border bg-background px-3 text-base outline-none transition focus:border-secondary";

function Stepper({
  k,
  label,
  max,
  v,
  set,
}: {
  k: HeirKey;
  label: string;
  max: number;
  v: number;
  set: (k: HeirKey, n: number) => void;
}) {
  return (
    <div
      className={`flex min-h-[54px] items-center justify-between rounded-xl border p-2.5 transition ${
        v ? "border-secondary bg-secondary/10" : "border-border bg-background"
      }`}
    >
      <span className="text-sm font-bold text-foreground">{label}</span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={"إنقاص " + label}
          onClick={() => set(k, Math.max(0, v - 1))}
          className="grid h-11 w-11 place-items-center rounded-full border border-border bg-card text-lg font-bold transition hover:bg-muted"
        >
          −
        </button>
        <b className="w-7 text-center tabular-nums">{v}</b>
        <button
          type="button"
          aria-label={"زيادة " + label}
          onClick={() => set(k, Math.min(max, v + 1))}
          className="grid h-11 w-11 place-items-center rounded-full bg-primary text-lg font-bold text-primary-foreground transition hover:opacity-90"
        >
          +
        </button>
      </div>
    </div>
  );
}

export function InheritanceCalc({
  initialInputs,
}: {
  initialInputs?: Record<string, unknown> | null;
} = {}) {
  const [h, setH] = useState<Partial<Record<HeirKey, number>>>({});
  const [totalEstate, setTotalEstate] = useState("");
  const [r, setR] = useState<InhResult | null>(null);
  const [err, setErr] = useState("");
  const [fieldErrs, setFieldErrs] = useState<Record<string, string>>({});
  const [confirmWa, setConfirmWa] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<"copied" | "error" | null>(null);

  const heirsRef = useRef<HTMLDivElement | null>(null);
  const resultRef = useRef<HTMLDivElement | null>(null);
  const fieldRefs = useRef<Record<string, HTMLElement | null>>({});

  useEffect(() => {
    if (!initialInputs || typeof initialInputs !== "object") return;
    const validHeirKeys = new Set<string>(HEIRS.map(([key]) => key));
    const nextHeirs: Partial<Record<HeirKey, number>> = {};
    const rawHeirs =
      initialInputs.heirs && typeof initialInputs.heirs === "object"
        ? (initialInputs.heirs as Record<string, unknown>)
        : initialInputs;
    for (const [k, v] of Object.entries(rawHeirs)) {
      if (validHeirKeys.has(k)) {
        const count = Number(v);
        if (Number.isFinite(count) && count >= 0) {
          nextHeirs[k as HeirKey] = Math.floor(count);
        }
      }
    }
    if (Object.keys(nextHeirs).length > 0) {
      setH(nextHeirs);
    }
    const estateVal = initialInputs.totalEstate ?? initialInputs.estate;
    if (estateVal !== undefined && estateVal !== null && String(estateVal).trim() !== "") {
      setTotalEstate(String(estateVal));
    }
  }, [initialInputs]);

  const set = (k: HeirKey, n: number) => {
    const x = { ...h, [k]: n };
    if (k === "husband" && n) x.wives = 0;
    if (k === "wives" && n) x.husband = 0;
    setH(x);
    setR(null);
    setErr("");
    setConfirmWa(false);
    setCopyFeedback(null);
  };

  const num = (s: string) => Number(s.replace(/[,٬\s]/g, "")) || 0;

  const run = () => {
    setConfirmWa(false);
    setCopyFeedback(null);

    const nextFieldErrs: Record<string, string> = {};
    const rawTotal = totalEstate.trim();
    if (rawTotal) {
      const parsed = Number(rawTotal.replace(/[,٬\s]/g, ""));
      if (Number.isNaN(parsed) || parsed < 0) {
        nextFieldErrs.total = "أدخل رقمًا صحيحًا وموجبًا لحقل «قيمة التركة (ريال)».";
      }
    }

    if (Object.keys(nextFieldErrs).length > 0) {
      setFieldErrs(nextFieldErrs);
      setErr("يرجى تصحيح قيمة التركة المدخلة.");
      scrollToFirstError(Object.keys(nextFieldErrs), fieldRefs.current);
      return;
    }

    if (!Object.values(h).some((v) => v)) {
      setErr("اختر وارثًا واحدًا على الأقل لإجراء القسمة الشرعية.");
      setFieldErrs({});
      scrollToElement(heirsRef.current, "center");
      return;
    }

    setErr("");
    setFieldErrs({});
    const solved = solve(h, rawTotal ? { total: num(rawTotal) } : undefined);
    setR(solved);
    requestAnimationFrame(() => scrollToElement(resultRef.current, "start"));
  };

  const reset = () => {
    setH({});
    setTotalEstate("");
    setR(null);
    setErr("");
    setFieldErrs({});
    setConfirmWa(false);
    setCopyFeedback(null);
  };

  const summary = () =>
    r
      ? "مسألة ميراث (تقديرية)\n" +
        `أصل المسألة: ${r.asl}${r.awl ? " (عَول)" : ""}${r.radd ? " (رَد)" : ""}\n` +
        r.shares
          .map(
            (s) =>
              `${s.label} (${s.count}): ${s.sihams} من ${r.asl} (${s.frac[0]}/${s.frac[1]}) — ${s.pct.toFixed(2)}%${s.amount !== undefined ? ` — ${fmt(s.amount)}` : ""}`,
          )
          .join("\n")
      : "";

  const handleCopy = async () => {
    const ok = await copyTextSafely(summary());
    setCopyFeedback(ok ? "copied" : "error");
  };

  const sendWhatsapp = () => {
    setConfirmWa(false);
    window.open(
      "https://wa.me/967770313875?text=" + encodeURIComponent(summary()),
      "_blank",
      "noopener,noreferrer",
    );
  };

  return (
    <section className="space-y-4 overflow-hidden rounded-3xl border border-border bg-card shadow-md">
      <div className="bg-primary p-5 text-primary-foreground">
        <p className="text-xs font-bold text-secondary">
          وفق أحكام الشريعة وقانون الأحوال الشخصية اليمني
        </p>
        <h2 className="mt-1 text-xl font-extrabold">حاسبة المواريث الشرعية</h2>
        <p className="mt-1 text-sm opacity-85">
          تُحسب الأنصبة بالسهام والنسب المئوية، وبالمبالغ عند إدخال قيمة التركة.
        </p>
      </div>

      <div className="space-y-4 px-4 pb-5">
        <div className="space-y-2.5 rounded-2xl border border-border bg-background/60 p-3.5">
          <div>
            <p className="text-sm font-extrabold text-primary dark:text-secondary">
              ١. قيمة التركة (اختياري)
            </p>
            <p className="text-xs text-muted-foreground">
              أدخل قيمة التركة لحساب نصيب كل وارث بالريال.
            </p>
          </div>
          <label className="block text-sm font-bold">
            <span>قيمة التركة (ريال)</span>
            <input
              ref={(el) => {
                fieldRefs.current.total = el;
              }}
              className={`${inp} tabular-nums ${fieldErrs.total ? FIELD_ERROR_RING : ""}`}
              inputMode="decimal"
              placeholder="مثال: 10000000"
              aria-invalid={!!fieldErrs.total}
              value={totalEstate}
              onChange={(x) => {
                setTotalEstate(x.target.value);
                if (fieldErrs.total) setFieldErrs({ ...fieldErrs, total: "" });
                setR(null);
              }}
            />
            <FieldErrorText message={fieldErrs.total} />
          </label>
        </div>

        <div ref={heirsRef} className="space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-extrabold text-primary dark:text-secondary">
              ٢. تحديد الورثة الأحياء
            </p>
            <span className="text-xs text-muted-foreground">
              الإجمالي المختار:{" "}
              <b className="tabular-nums text-foreground">
                {Object.values(h).reduce((acc, v) => acc + (v ?? 0), 0)}
              </b>
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {HEIRS.map(([k, l, max]) => (
              <Stepper key={k} k={k} label={l} max={max} v={h[k] ?? 0} set={set} />
            ))}
          </div>
        </div>

        {err && (
          <InlineFeedbackBanner
            tone="error"
            title="تنبيه المدخلات"
            message={err}
            onDismiss={() => setErr("")}
          />
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={run}
            className="min-h-[48px] rounded-xl bg-secondary px-4 font-bold text-secondary-foreground shadow-xs transition hover:opacity-95"
          >
            احسب الميراث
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

        {r && (
          <div
            ref={resultRef}
            className="space-y-4 rounded-2xl border-2 border-secondary/40 bg-background/80 p-4 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div>
                <h3 className="text-base font-extrabold text-foreground">
                  نتيجة القسمة الشرعية التقديرية
                </h3>
                <p className="text-xs text-muted-foreground">
                  الأنصبة المحسوبة مع جدول التفاصيل الشرعية والحسابية
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5 text-xs font-bold">
                <span className="rounded-lg bg-primary px-3 py-1 text-primary-foreground tabular-nums">
                  أصل المسألة: {r.asl}
                </span>
                {r.awl && (
                  <span className="rounded-lg bg-secondary/20 px-2.5 py-1 text-secondary">
                    عَول
                  </span>
                )}
                {r.radd && (
                  <span className="rounded-lg bg-secondary/20 px-2.5 py-1 text-secondary">رَد</span>
                )}
              </div>
            </div>

            {r.estateLines.length > 0 && (
              <div className="rounded-xl border border-border bg-card">
                <div className="border-b border-border bg-muted/50 px-3 py-2 text-xs font-extrabold text-foreground">
                  ملخص التركة والصافي القابل للتوزيع
                </div>
                <ul className="divide-y divide-border text-sm">
                  {r.estateLines.map((l) => (
                    <li key={l.label} className="flex justify-between px-3 py-2">
                      <span className="text-muted-foreground">{l.label}</span>
                      <b className="tabular-nums text-foreground">{fmt(l.value)}</b>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* جدول التفاصيل الظاهر دائماً داخل بطاقة النتيجة */}
            <div className="space-y-2">
              <p className="text-xs font-extrabold text-primary dark:text-secondary">
                جدول تفاصيل السهام والأنصبة الشرعية
              </p>
              <div className="overflow-x-auto rounded-xl border border-border bg-card">
                <table className="w-full min-w-[480px] text-right text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/60 text-muted-foreground">
                      <th className="px-3 py-2 font-bold">الوارث</th>
                      <th className="px-2 py-2 text-center font-bold">العدد</th>
                      <th className="px-3 py-2 font-bold">السند الشرعي</th>
                      <th className="px-2 py-2 text-center font-bold">السهام / الكسر</th>
                      <th className="px-2 py-2 text-left font-bold">النسبة</th>
                      {r.shares.some((s) => s.amount !== undefined) && (
                        <th className="px-3 py-2 text-left font-bold">النصيب المالي</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {r.shares.map((s) => (
                      <tr key={s.key} className="hover:bg-muted/30">
                        <td className="px-3 py-2.5 font-bold text-foreground">{s.label}</td>
                        <td className="px-2 py-2.5 text-center tabular-nums">{s.count}</td>
                        <td className="px-3 py-2.5 text-xs text-muted-foreground">{s.basis}</td>
                        <td className="px-2 py-2.5 text-center text-xs font-semibold tabular-nums whitespace-nowrap">
                          {s.sihams} / {r.asl} ({s.frac[0]}/{s.frac[1]})
                        </td>
                        <td className="px-2 py-2.5 text-left font-extrabold text-secondary tabular-nums whitespace-nowrap">
                          {s.pct.toFixed(2)}%
                        </td>
                        {r.shares.some((x) => x.amount !== undefined) && (
                          <td className="px-3 py-2.5 text-left tabular-nums whitespace-nowrap">
                            {s.amount !== undefined ? (
                              <div>
                                <b>{fmt(s.amount)}</b>
                                {s.count > 1 && s.each !== undefined && (
                                  <span className="block text-[11px] text-muted-foreground">
                                    للفرد: {fmt(s.each)}
                                  </span>
                                )}
                              </div>
                            ) : (
                              "—"
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* تمثيل بصري سريع للنسب */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {r.shares.map((s) => (
                <div key={s.key} className="rounded-xl border border-border bg-card p-3">
                  <div className="flex items-center justify-between text-xs">
                    <b className="text-foreground">
                      {s.label} {s.count > 1 ? `(${s.count})` : ""}
                    </b>
                    <b className="text-secondary tabular-nums">{s.pct.toFixed(2)}%</b>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full bg-secondary transition-all"
                      style={{ width: `${Math.min(100, s.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {r.blocked.length > 0 && (
              <div className="rounded-xl border border-border bg-muted/60 p-3 text-xs">
                <p className="font-extrabold text-foreground">المحجوبون عن الميراث:</p>
                <div className="mt-1 space-y-1">
                  {r.blocked.map((b) => (
                    <p key={b.label} className="text-muted-foreground">
                      • {b.label} — محجوب بـ {b.by}
                    </p>
                  ))}
                </div>
              </div>
            )}

            {r.notes.length > 0 && (
              <div className="space-y-1 rounded-xl border border-secondary/30 bg-secondary/5 p-3 text-xs text-foreground">
                {r.notes.map((n) => (
                  <p key={n}>• {n}</p>
                ))}
              </div>
            )}

            {copyFeedback === "copied" && (
              <InlineFeedbackBanner
                tone="success"
                message="تم نسخ ملخص مسألة الميراث إلى الحافظة بنجاح."
                onDismiss={() => setCopyFeedback(null)}
              />
            )}
            {copyFeedback === "error" && (
              <InlineFeedbackBanner
                tone="error"
                message="تعذّر الوصول للحافظة؛ يمكنك استخدام زر الطباعة أو الإرسال عبر واتساب."
                onDismiss={() => setCopyFeedback(null)}
              />
            )}

            {confirmWa && (
              <InlineConfirmBox
                title="تأكيد إرسال المسألة عبر واتساب"
                message="سيُفتح تطبيق واتساب لإرسال ملخص هذه المسألة الشرعية (بدون أي أسماء شخصية) إلى المستشار القانوني للمراجعة."
                confirmLabel="فتح واتساب الآن"
                onConfirm={sendWhatsapp}
                onCancel={() => setConfirmWa(false)}
              />
            )}

            <div className="grid grid-cols-1 gap-2 text-xs font-bold sm:grid-cols-3 print:hidden">
              <button
                type="button"
                onClick={() => setConfirmWa(true)}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-primary px-3 text-primary-foreground transition hover:opacity-95"
              >
                <MessageCircle className="h-4 w-4" />
                <span>إرسال للمحامي</span>
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-3 text-foreground transition hover:bg-muted"
              >
                {copyFeedback === "copied" ? (
                  <Check className="h-4 w-4 text-emerald-600" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
                <span>{copyFeedback === "copied" ? "تم النسخ" : "نسخ الملخص"}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  document.querySelectorAll("details").forEach((d) => (d.open = true));
                  window.print();
                }}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-3 text-foreground transition hover:bg-muted"
              >
                <Printer className="h-4 w-4" />
                <span>PDF / طباعة</span>
              </button>
            </div>
          </div>
        )}

        <CalculatorLegalRefBox title="الافتراضات والحدود والسند الشرعي">
          <ul className="list-disc space-y-1 pr-5">
            {ASSUMPTIONS.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
          <p className="mt-2 font-semibold text-foreground">
            السند: قانون الأحوال الشخصية اليمني رقم (20) لسنة 1992م وتعديلاته (أبواب المواريث).
          </p>
        </CalculatorLegalRefBox>

        <p className="rounded-xl border border-secondary/40 bg-secondary/10 p-3 text-xs leading-relaxed">
          ⚠️ {DISCLAIMER}
        </p>
      </div>
    </section>
  );
}

import { useEffect, useState } from "react";
import { Bookmark, BookOpen, Copy, Printer, RotateCcw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InlineFeedbackBanner } from "@/components/ui/action-feedback";
import { computeSimpleAlimony } from "@/lib/simple-alimony";
import { copyTextSafely } from "@/lib/form-feedback";
import { formatCalculatorResultSaveError } from "@/lib/approved-calculators";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

const fieldClass = "h-12 w-full rounded-full border border-border bg-background px-4 text-sm font-normal text-foreground outline-none focus:border-secondary";
const money = (n: number) => `${n.toLocaleString("ar-YE")} ريال يمني`;

export function AlimonyCalc({ initialInputs }: { initialInputs?: Record<string, unknown> | null } = {}) {
  const { user } = useAuth();
  const [income, setIncome] = useState("");
  const [count, setCount] = useState("");
  const [result, setResult] = useState<ReturnType<typeof computeSimpleAlimony>>(null);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error" | "info"; message: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!initialInputs) return;
    const inc = Number(initialInputs['income'] ?? initialInputs['monthlyIncome']);
    const beneficiaries = Number(initialInputs['count'] ?? ((initialInputs['includeWife'] ? 1 : 0) + Number(initialInputs['childrenCount'] ?? 0) + Number(initialInputs['relativesCount'] ?? 0)));
    setIncome(Number.isFinite(inc) ? String(inc) : "");
    setCount(Number.isFinite(beneficiaries) && beneficiaries > 0 ? String(beneficiaries) : "");
    setResult(computeSimpleAlimony(inc, beneficiaries));
  }, [initialInputs]);

  const summary = result ? `حاسبة النفقة — نطاق إرشادي\nالدخل الشهري: ${money(Number(income))}\nعدد المستحقين: ${count}\nالحد الأدنى: ${money(result.min)}\nالحد الأعلى: ${money(result.max)}\nنسب إرشادية داخل التطبيق (12%–20% لكل مستحق)، ليست نسبًا قانونية؛ التقدير النهائي للقاضي.` : "";
  const reset = () => { setIncome(""); setCount(""); setResult(null); setFeedback(null); };
  const save = async () => {
    if (!user || !result || busy) return;
    setBusy(true);
    const { error } = await supabase.from("calculator_results").insert({
      user_id: user.id, calculator_id: "nafaqa", inputs: { income: Number(income), count: Number(count) },
      result: { total: result.min, totalLabel: "الحد الأدنى الإرشادي", lines: [{ label: "النطاق الإرشادي", value: `${money(result.min)} — ${money(result.max)}` }] },
    });
    setBusy(false);
    setFeedback(
      error
        ? { tone: "error", message: formatCalculatorResultSaveError(error, "تعذّر الحفظ؛ أعد المحاولة.") }
        : { tone: "success", message: "حُفظت النتيجة في حساباتي المحفوظة." },
    );
  };

  return <div className="space-y-4 text-card-foreground">
    <form className="space-y-4 rounded-2xl border border-border bg-card p-4 shadow-xs print:hidden" onSubmit={(event) => {
      event.preventDefault();
      const next = computeSimpleAlimony(Number(income), Number(count));
      setResult(next);
      setFeedback(next ? null : { tone: "error", message: "أدخل دخلًا أكبر من صفر وعدد مستحقين صحيحًا لا يقل عن شخص واحد." });
    }}>
      <h2 className="text-sm font-bold text-foreground">تقدير / نطاق إرشادي</h2>
      <label className="block space-y-2">
        <span className="text-sm font-medium">دخل الملزم بالنفقة شهريًا (ريال يمني)</span>
        <input className={fieldClass} type="number" inputMode="decimal" min="0.01" step="any" required placeholder="150000" value={income} onChange={(e) => { setIncome(e.target.value); setResult(null); }} />
        <span className="block text-xs text-muted-foreground">يقدّر القاضي النفقة بحسب حال الملزم.</span>
      </label>
      <label className="block space-y-2">
        <span className="text-sm font-medium">عدد المستحقين (شخص)</span>
        <input className={fieldClass} type="number" inputMode="numeric" min="1" step="1" required placeholder="2" value={count} onChange={(e) => { setCount(e.target.value); setResult(null); }} />
      </label>
      <div className="flex gap-2">
        <Button type="submit" className="h-12 flex-1 rounded-full bg-secondary text-secondary-foreground">احسب</Button>
        <Button type="button" variant="outline" onClick={reset} className="h-12 rounded-full"><RotateCcw className="h-4 w-4" />إعادة ضبط</Button>
      </div>
    </form>
    {feedback && <InlineFeedbackBanner tone={feedback.tone} message={feedback.message} />}
    {result && <section aria-label="نتيجة النفقة" className="space-y-4 rounded-2xl border border-secondary/40 bg-card p-4">
      <h3 className="font-bold">النطاق التقديري الشهري</h3>
      <dl className="grid grid-cols-2 gap-3 text-sm"><div><dt className="text-muted-foreground">الأدنى</dt><dd className="mt-1 font-bold text-foreground">{money(result.min)}</dd></div><div><dt className="text-muted-foreground">الأعلى</dt><dd className="mt-1 font-bold text-foreground">{money(result.max)}</dd></div></dl>
      <p className="text-xs text-muted-foreground">12%–20% لكل مستحق، بحد أقصى الدخل؛ نسب إرشادية للتطبيق وليست نسبًا مقررة في القانون.</p>
      <div className="flex flex-wrap gap-2 print:hidden">
        <Button variant="outline" onClick={async () => { const ok = await copyTextSafely(summary); setFeedback({ tone: ok ? "success" : "error", message: ok ? "تم نسخ النتيجة." : "تعذّر النسخ." }); }}><Copy className="h-4 w-4" />نسخ</Button>
        <Button variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4" />طباعة</Button>
        {user ? <Button variant="outline" disabled={busy} onClick={() => void save()}><Bookmark className="h-4 w-4" />{busy ? "جارٍ الحفظ" : "حفظ"}</Button> : <p className="self-center text-xs text-muted-foreground">سجّل الدخول لحفظ النتيجة.</p>}
      </div>
    </section>}
    <section className="space-y-2 rounded-2xl border border-border bg-card p-4">
      <h3 className="flex items-center gap-2 text-sm font-bold"><BookOpen className="h-4 w-4 text-secondary" />السند القانوني</h3>
      <p className="text-xs leading-6">قانون الأحوال الشخصية رقم 20 لسنة 1992 — المواد 149–151. يقدّر القاضي النفقة بحسب حال الملزم يسارًا وإعسارًا.</p>
      <p className="text-xs text-muted-foreground">مرجع للتحقق: الجريدة الرسمية؛ لم يُوثّق هنا تاريخ سريان حديث أو نسبة حساب ملزمة.</p>
    </section>
    <section className="flex items-start gap-2 rounded-2xl border border-border bg-card p-4 text-xs leading-6">
      <TriangleAlert className="mt-1 h-4 w-4 shrink-0 text-secondary" /><p className="flex-1">النتيجة تقديرية، لا تُعد حكمًا أو فتوى؛ ظروف المستحقين والأسعار والسكن والالتزامات قد تغيّر تقدير المحكمة.</p><span className="text-secondary font-bold">مجانًا</span>
    </section>
  </div>;
}

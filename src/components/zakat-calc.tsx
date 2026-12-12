import { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  Check,
  Coins,
  Copy,
  Printer,
  RotateCcw,
  Scale,
  Sprout,
  Wheat,
} from "lucide-react";
import {
  computeCashTradeZakat,
  computeCropsZakat,
  computeGoldSilverZakat,
  computeLivestockZakat,
  CROPS_NISAB_KG,
  GOLD_NISAB_GRAMS,
  IRRIGATION_META,
  SILVER_NISAB_GRAMS,
  type CalendarYear,
  type CashTradeZakatResult,
  type CropsZakatResult,
  type GoldSilverZakatResult,
  type IrrigationType,
  type LivestockSpecies,
  type LivestockZakatResult,
  type NisabBasis,
  type ZakatCategory,
} from "@/lib/zakat-engine";
import { copyTextSafely, scrollToElement } from "@/lib/form-feedback";
import { supabase } from "@/integrations/supabase/client";
import { formatCalculatorResultSaveError } from "@/lib/approved-calculators";
import {
  CalculatorBreakdownTable,
  CalculatorDisclaimerBox,
  CalculatorHeaderCard,
  CalculatorLegalRefBox,
  type BreakdownRow,
} from "@/components/calculator-shell";
import { InlineFeedbackBanner } from "@/components/ui/action-feedback";

const fieldClass =
  "min-h-[44px] w-full rounded-xl border border-border bg-background px-3 py-2 text-base outline-none transition focus:border-secondary tabular-nums";

const fmtYer = (v: number) => `${Math.round(v).toLocaleString("ar-YE")} ريال`;

const CATEGORY_TABS: Array<{ id: ZakatCategory; label: string; icon: typeof Coins }> = [
  { id: "cash_trade", label: "المال وعروض التجارة", icon: Coins },
  { id: "gold_silver", label: "الذهب والفضة", icon: Scale },
  { id: "crops", label: "الزروع والثمار", icon: Sprout },
  { id: "livestock", label: "الأنعام", icon: Wheat },
];

type ActiveZakatOutput =
  | { kind: "cash_trade"; data: CashTradeZakatResult }
  | { kind: "gold_silver"; data: GoldSilverZakatResult }
  | { kind: "crops"; data: CropsZakatResult }
  | { kind: "livestock"; data: LivestockZakatResult };

export function ZakatCalc({
  initialInputs,
}: {
  initialInputs?: Record<string, unknown> | null;
} = {}) {
  const [category, setCategory] = useState<ZakatCategory>("cash_trade");

  // 1. النقد وعروض التجارة
  const [nisabBasis, setNisabBasis] = useState<NisabBasis>("gold");
  const [gramPriceYer, setGramPriceYer] = useState("");
  const [cash, setCash] = useState("");
  const [tradeGoods, setTradeGoods] = useState("");
  const [receivables, setReceivables] = useState("0");
  const [debts, setDebts] = useState("0");
  const [calendar, setCalendar] = useState<CalendarYear>("hijri");

  // 2. الذهب والفضة
  const [gold24Grams, setGold24Grams] = useState("");
  const [gold21Grams, setGold21Grams] = useState("");
  const [gold18Grams, setGold18Grams] = useState("");
  const [gold24GramPriceYer, setGold24GramPriceYer] = useState("");
  const [silverGrams, setSilverGrams] = useState("");
  const [silverGramPriceYer, setSilverGramPriceYer] = useState("");

  // 3. الزروع والثمار
  const [cropsWeightKg, setCropsWeightKg] = useState("");
  const [irrigation, setIrrigation] = useState<IrrigationType>("natural");
  const [pricePerKgYer, setPricePerKgYer] = useState("");

  // 4. الأنعام
  const [species, setSpecies] = useState<LivestockSpecies>("sheep");
  const [livestockCount, setLivestockCount] = useState("");
  const [freeGrazing, setFreeGrazing] = useState(true);

  const [output, setOutput] = useState<ActiveZakatOutput | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error" | "info";
    message: string;
  } | null>(null);
  const [saveBusy, setSaveBusy] = useState(false);

  const resultRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!initialInputs || typeof initialInputs !== "object") return;
    const savedCategory = initialInputs.category as ZakatCategory | undefined;
    if (
      savedCategory === "cash_trade" ||
      savedCategory === "gold_silver" ||
      savedCategory === "crops" ||
      savedCategory === "livestock"
    ) {
      setCategory(savedCategory);
    }

    if (savedCategory === "gold_silver") {
      setGold24Grams(String(initialInputs.gold24Grams ?? ""));
      setGold21Grams(String(initialInputs.gold21Grams ?? ""));
      setGold18Grams(String(initialInputs.gold18Grams ?? ""));
      setGold24GramPriceYer(String(initialInputs.gold24GramPriceYer ?? ""));
      setSilverGrams(String(initialInputs.silverGrams ?? ""));
      setSilverGramPriceYer(String(initialInputs.silverGramPriceYer ?? ""));
      const cal: CalendarYear = initialInputs.calendar === "gregorian" ? "gregorian" : "hijri";
      setCalendar(cal);
      setOutput({
        kind: "gold_silver",
        data: computeGoldSilverZakat({
          gold24Grams: Number(initialInputs.gold24Grams) || 0,
          gold21Grams: Number(initialInputs.gold21Grams) || 0,
          gold18Grams: Number(initialInputs.gold18Grams) || 0,
          gold24GramPriceYer: Number(initialInputs.gold24GramPriceYer) || 0,
          silverGrams: Number(initialInputs.silverGrams) || 0,
          silverGramPriceYer: Number(initialInputs.silverGramPriceYer) || 0,
          calendar: cal,
        }),
      });
      return;
    }

    if (savedCategory === "crops") {
      const irr: IrrigationType =
        initialInputs.irrigation === "artificial" || initialInputs.irrigation === "mixed"
          ? initialInputs.irrigation
          : "natural";
      setCropsWeightKg(String(initialInputs.weightKg ?? ""));
      setIrrigation(irr);
      setPricePerKgYer(String(initialInputs.pricePerKgYer ?? ""));
      setOutput({
        kind: "crops",
        data: computeCropsZakat({
          weightKg: Number(initialInputs.weightKg) || 0,
          irrigation: irr,
          pricePerKgYer: Number(initialInputs.pricePerKgYer) || 0,
        }),
      });
      return;
    }

    if (savedCategory === "livestock") {
      const sp: LivestockSpecies =
        initialInputs.species === "camels" || initialInputs.species === "cattle"
          ? initialInputs.species
          : "sheep";
      const fg = typeof initialInputs.freeGrazing === "boolean" ? initialInputs.freeGrazing : true;
      setSpecies(sp);
      setLivestockCount(String(initialInputs.count ?? ""));
      setFreeGrazing(fg);
      setOutput({
        kind: "livestock",
        data: computeLivestockZakat({
          species: sp,
          count: Number(initialInputs.count) || 0,
          freeGrazing: fg,
        }),
      });
      return;
    }

    // استرجاع افتراضي لوعاء المال وعروض التجارة
    const savedGramPrice = initialInputs.gramPriceYer;
    const savedCash = initialInputs.cash;
    const savedGoods = initialInputs.tradeGoods ?? initialInputs.goods;
    if (savedGramPrice !== undefined || savedCash !== undefined || savedGoods !== undefined) {
      const basis: NisabBasis = initialInputs.nisabBasis === "silver" ? "silver" : "gold";
      const cal: CalendarYear = initialInputs.calendar === "gregorian" ? "gregorian" : "hijri";
      setNisabBasis(basis);
      setCalendar(cal);
      setGramPriceYer(String(savedGramPrice ?? ""));
      setCash(String(savedCash ?? ""));
      setTradeGoods(String(savedGoods ?? ""));
      setReceivables(String(initialInputs.receivables ?? "0"));
      setDebts(String(initialInputs.debts ?? "0"));
      if (Number(savedGramPrice) > 0) {
        setOutput({
          kind: "cash_trade",
          data: computeCashTradeZakat({
            nisabBasis: basis,
            gramPriceYer: Number(savedGramPrice) || 0,
            cash: Number(savedCash) || 0,
            tradeGoods: Number(savedGoods) || 0,
            receivables: Number(initialInputs.receivables) || 0,
            debts: Number(initialInputs.debts) || 0,
            calendar: cal,
          }),
        });
      }
    }
  }, [initialInputs]);

  const handleCompute = () => {
    setError(null);
    setFeedback(null);

    if (category === "cash_trade") {
      const price = Number(gramPriceYer);
      if (!gramPriceYer.trim() || Number.isNaN(price) || price <= 0) {
        setError(
          `يرجى إدخال سعر جرام ${nisabBasis === "gold" ? "الذهب عيار 24" : "الفضة"} اليوم بالريال اليمني لحساب النصاب الشرعي بدقة.`,
        );
        setOutput(null);
        return;
      }
      const totalEntered =
        (Number(cash) || 0) + (Number(tradeGoods) || 0) + (Number(receivables) || 0);
      if (totalEntered <= 0) {
        setError("يرجى إدخال قيمة النقد أو عروض التجارة أو الديون المرجوة.");
        setOutput(null);
        return;
      }
      const data = computeCashTradeZakat({
        nisabBasis,
        gramPriceYer: price,
        cash: Number(cash) || 0,
        tradeGoods: Number(tradeGoods) || 0,
        receivables: Number(receivables) || 0,
        debts: Number(debts) || 0,
        calendar,
      });
      setOutput({ kind: "cash_trade", data });
    } else if (category === "gold_silver") {
      const gTotal =
        (Number(gold24Grams) || 0) + (Number(gold21Grams) || 0) + (Number(gold18Grams) || 0);
      const sTotal = Number(silverGrams) || 0;
      if (gTotal <= 0 && sTotal <= 0) {
        setError("يرجى إدخال وزن الذهب أو الفضة بالجرام أولاً.");
        setOutput(null);
        return;
      }
      if (gTotal > 0 && (!gold24GramPriceYer.trim() || Number(gold24GramPriceYer) <= 0)) {
        setError("يرجى إدخال سعر جرام الذهب عيار 24 بالريال اليمني لاحتساب قيمة زكاة الذهب.");
        setOutput(null);
        return;
      }
      if (sTotal > 0 && (!silverGramPriceYer.trim() || Number(silverGramPriceYer) <= 0)) {
        setError("يرجى إدخال سعر جرام الفضة بالريال اليمني لاحتساب قيمة زكاة الفضة.");
        setOutput(null);
        return;
      }
      const data = computeGoldSilverZakat({
        gold24Grams: Number(gold24Grams) || 0,
        gold21Grams: Number(gold21Grams) || 0,
        gold18Grams: Number(gold18Grams) || 0,
        gold24GramPriceYer: Number(gold24GramPriceYer) || 0,
        silverGrams: sTotal,
        silverGramPriceYer: Number(silverGramPriceYer) || 0,
        calendar,
      });
      setOutput({ kind: "gold_silver", data });
    } else if (category === "crops") {
      const weight = Number(cropsWeightKg);
      if (!cropsWeightKg.trim() || Number.isNaN(weight) || weight <= 0) {
        setError("يرجى إدخال وزن المحصول بالكيلوجرام (رقم أكبر من الصفر).");
        setOutput(null);
        return;
      }
      const data = computeCropsZakat({
        weightKg: weight,
        irrigation,
        pricePerKgYer: Number(pricePerKgYer) || 0,
      });
      setOutput({ kind: "crops", data });
    } else {
      const cnt = Math.floor(Number(livestockCount));
      if (!livestockCount.trim() || Number.isNaN(cnt) || cnt <= 0) {
        setError("يرجى إدخال عدد رؤوس الأنعام (رقم صحيح أكبر من الصفر).");
        setOutput(null);
        return;
      }
      const data = computeLivestockZakat({
        species,
        count: cnt,
        freeGrazing,
      });
      setOutput({ kind: "livestock", data });
    }

    requestAnimationFrame(() => scrollToElement(resultRef.current, "start"));
  };

  const handleReset = () => {
    setGramPriceYer("");
    setCash("");
    setTradeGoods("");
    setReceivables("0");
    setDebts("0");
    setGold24Grams("");
    setGold21Grams("");
    setGold18Grams("");
    setGold24GramPriceYer("");
    setSilverGrams("");
    setSilverGramPriceYer("");
    setCropsWeightKg("");
    setPricePerKgYer("");
    setLivestockCount("");
    setOutput(null);
    setError(null);
    setFeedback(null);
  };

  const getBreakdownRows = (): BreakdownRow[] => {
    if (!output) return [];
    return output.data.lines.map((line) => ({
      item: line.item,
      basis: line.basis,
      value: line.value,
      highlight: line.highlight,
    }));
  };

  const getHeadline = (): { label: string; value: string; status: string } | null => {
    if (!output) return null;
    if (output.kind === "cash_trade") {
      return {
        label: `زكاة المال وعروض التجارة (${output.data.ratePct}%)`,
        value: output.data.isDue ? fmtYer(output.data.zakatDueYer) : "لا زكاة مستحقة",
        status: output.data.isDue
          ? `بلغ صافي الوعاء النصاب الشرعي (${fmtYer(output.data.nisabYer)})`
          : `لم يبلغ النصاب بعد — يتبقى ${fmtYer(output.data.shortfallYer)} لبلوغ النصاب`,
      };
    }
    if (output.kind === "gold_silver") {
      const anyDue = output.data.goldIsDue || output.data.silverIsDue;
      return {
        label: "إجمالي زكاة الذهب والفضة",
        value: anyDue ? fmtYer(output.data.totalZakatYer) : "لا زكاة مستحقة",
        status: anyDue
          ? `الذهب الصافي: ${output.data.pureGoldGrams} جم · الفضة: ${output.data.silverGrams} جم`
          : `الوزن دون النصاب الشرعي (${GOLD_NISAB_GRAMS} جم ذهب / ${SILVER_NISAB_GRAMS} جم فضة)`,
      };
    }
    if (output.kind === "crops") {
      return {
        label: `زكاة الزروع والثمار (${output.data.ratePct}%)`,
        value: output.data.isDue
          ? output.data.zakatDueYer !== null
            ? `${output.data.zakatDueKg.toLocaleString("ar-YE")} كجم (${fmtYer(output.data.zakatDueYer)})`
            : `${output.data.zakatDueKg.toLocaleString("ar-YE")} كجم`
          : "لا زكاة مستحقة",
        status: output.data.isDue
          ? output.data.rateLabel
          : `المحصول أقل من النصاب الشرعي (${CROPS_NISAB_KG} كجم)`,
      };
    }
    return {
      label: `زكاة ${output.data.speciesLabel}`,
      value: output.data.dueDescription,
      status: output.data.ruleExplanation,
    };
  };

  const buildSummaryText = () => {
    const headline = getHeadline();
    if (!output || !headline) return "";
    return [
      "حاسبة الزكاة الشرعية الشاملة — منصة المستشار القانوني اليمني",
      `${headline.label}: ${headline.value}`,
      headline.status,
      ...output.data.lines.map((l) => `- ${l.item}: ${l.value}`),
    ].join("\n");
  };

  const handleCopy = async () => {
    const ok = await copyTextSafely(buildSummaryText());
    setFeedback(
      ok
        ? { tone: "success", message: "تم نسخ تفاصيل حسبة الزكاة إلى الحافظة بنجاح." }
        : { tone: "error", message: "تعذّر النسخ التلقائي؛ يمكنك الطباعة أو النسخ يدوياً." },
    );
  };

  const handleSave = async () => {
    if (!output || saveBusy) return;
    setSaveBusy(true);
    setFeedback(null);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setFeedback({
          tone: "info",
          message: "سجّل الدخول في حسابك أولاً لحفظ الحسبة والعودة إليها من «حساباتي المحفوظة».",
        });
        return;
      }

      const headline = getHeadline();
      const inputsPayload =
        category === "cash_trade"
          ? {
              category,
              nisabBasis,
              gramPriceYer: Number(gramPriceYer) || 0,
              cash: Number(cash) || 0,
              tradeGoods: Number(tradeGoods) || 0,
              receivables: Number(receivables) || 0,
              debts: Number(debts) || 0,
              calendar,
            }
          : category === "gold_silver"
            ? {
                category,
                gold24Grams: Number(gold24Grams) || 0,
                gold21Grams: Number(gold21Grams) || 0,
                gold18Grams: Number(gold18Grams) || 0,
                gold24GramPriceYer: Number(gold24GramPriceYer) || 0,
                silverGrams: Number(silverGrams) || 0,
                silverGramPriceYer: Number(silverGramPriceYer) || 0,
                calendar,
              }
            : category === "crops"
              ? {
                  category,
                  weightKg: Number(cropsWeightKg) || 0,
                  irrigation,
                  pricePerKgYer: Number(pricePerKgYer) || 0,
                }
              : {
                  category,
                  species,
                  count: Number(livestockCount) || 0,
                  freeGrazing,
                };

      const numericTotal =
        output.kind === "cash_trade"
          ? output.data.zakatDueYer
          : output.kind === "gold_silver"
            ? output.data.totalZakatYer
            : output.kind === "crops"
              ? (output.data.zakatDueYer ?? undefined)
              : undefined;

      const { error: saveErr } = await supabase.from("calculator_results").insert({
        calculator_id: "zakat",
        user_id: user.id,
        inputs: inputsPayload,
        result: {
          ...(numericTotal !== undefined ? { total: numericTotal } : {}),
          totalLabel: headline?.label ?? "الزكاة الواجبة",
          lines: output.data.lines.slice(-3).map((l) => ({ label: l.item, value: l.value })),
        },
      });
      if (saveErr) {
        setFeedback({
          tone: "error",
          message: formatCalculatorResultSaveError(
            saveErr,
            "تعذّر حفظ الحسبة في السحابة حالياً؛ تأكد من الاتصال وأعد المحاولة.",
          ),
        });
        return;
      }
      setFeedback({
        tone: "success",
        message: "تم حفظ حسبة الزكاة بنجاح في قائمة «حساباتي المحفوظة» بحسابك.",
      });
    } catch {
      setFeedback({
        tone: "error",
        message: "تعذّر حفظ الحسبة في السحابة حالياً؛ تأكد من الاتصال وأعد المحاولة.",
      });
    } finally {
      setSaveBusy(false);
    }
  };

  const headline = getHeadline();
  const liveNisabPreview =
    category === "cash_trade" && Number(gramPriceYer) > 0
      ? Math.round(
          (nisabBasis === "gold" ? GOLD_NISAB_GRAMS : SILVER_NISAB_GRAMS) * Number(gramPriceYer),
        )
      : null;

  return (
    <div className="space-y-4">
      <CalculatorHeaderCard
        title="حاسبة الزكاة الشرعية الشاملة"
        subtitle="احسب زكاة المال وعروض التجارة والذهب والفضة (نصاب 85 جم ذهب) والزروع والثمار والأنعام بالريال اليمني بدقة شرعية."
        kicker="قانون الزكاة اليمني والأحكام الشرعية"
      />

      {/* تبويبات الأوعية الزكوية الأربعة */}
      <div
        role="tablist"
        aria-label="أنواع الزكاة"
        className="grid grid-cols-2 gap-2 sm:grid-cols-4 print:hidden"
      >
        {CATEGORY_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = category === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setCategory(tab.id);
                setOutput(null);
                setError(null);
                setFeedback(null);
              }}
              className={`inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-bold transition whitespace-nowrap ${
                active
                  ? "border-secondary bg-secondary text-primary-foreground shadow-xs"
                  : "border-border bg-card text-foreground hover:border-secondary/60"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* نموذج الوعاء المختار */}
      <section className="space-y-4 rounded-2xl border border-border bg-card p-4 shadow-xs">
        {category === "cash_trade" && (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <span className="block text-xs font-bold text-primary dark:text-secondary">
                  معيار احتساب النصاب
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setNisabBasis("gold")}
                    className={`min-h-[44px] rounded-xl border px-3 text-xs font-bold transition ${
                      nisabBasis === "gold"
                        ? "border-secondary bg-secondary/15 text-foreground"
                        : "border-border bg-background text-muted-foreground"
                    }`}
                  >
                    الذهب (85 جم)
                  </button>
                  <button
                    type="button"
                    onClick={() => setNisabBasis("silver")}
                    className={`min-h-[44px] rounded-xl border px-3 text-xs font-bold transition ${
                      nisabBasis === "silver"
                        ? "border-secondary bg-secondary/15 text-foreground"
                        : "border-border bg-background text-muted-foreground"
                    }`}
                  >
                    الفضة (595 جم)
                  </button>
                </div>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-bold text-primary dark:text-secondary">
                  سعر جرام {nisabBasis === "gold" ? "الذهب عيار 24" : "الفضة"} اليوم (ريال يمني){" "}
                  <span className="text-destructive">*</span>
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  value={gramPriceYer}
                  onChange={(e) => {
                    setGramPriceYer(e.target.value);
                    setError(null);
                  }}
                  placeholder={
                    nisabBasis === "gold"
                      ? "أدخل سعر الجرام بالريال"
                      : "أدخل سعر جرام الفضة بالريال"
                  }
                  className={fieldClass}
                />
              </label>
            </div>

            {liveNisabPreview !== null && (
              <p className="rounded-xl border border-secondary/35 bg-secondary/10 px-3 py-2 text-xs font-bold text-foreground tabular-nums">
                قيمة النصاب المحسوبة حالياً ({nisabBasis === "gold" ? "85 جم ذهب" : "595 جم فضة"}):{" "}
                <span className="text-secondary">{fmtYer(liveNisabPreview)}</span>
              </p>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs font-bold text-primary dark:text-secondary">
                  النقد والأرصدة البنكية (ريال)
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  value={cash}
                  onChange={(e) => setCash(e.target.value)}
                  placeholder="0"
                  className={fieldClass}
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-bold text-primary dark:text-secondary">
                  قيمة عروض التجارة والبضائع (ريال)
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  value={tradeGoods}
                  onChange={(e) => setTradeGoods(e.target.value)}
                  placeholder="0"
                  className={fieldClass}
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-bold text-primary dark:text-secondary">
                  الديون المرجو تحصيلها لك (ريال)
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  value={receivables}
                  onChange={(e) => setReceivables(e.target.value)}
                  placeholder="0"
                  className={fieldClass}
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-bold text-primary dark:text-secondary">
                  الديون الحالّة عليك (تُخصم)
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  value={debts}
                  onChange={(e) => setDebts(e.target.value)}
                  placeholder="0"
                  className={fieldClass}
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-muted-foreground">نوع الحول:</span>
              <button
                type="button"
                onClick={() => setCalendar("hijri")}
                className={`min-h-[38px] rounded-lg border px-3 text-xs font-bold ${
                  calendar === "hijri"
                    ? "border-secondary bg-secondary/15 text-foreground"
                    : "border-border bg-background text-muted-foreground"
                }`}
              >
                حول هجري (2.5%)
              </button>
              <button
                type="button"
                onClick={() => setCalendar("gregorian")}
                className={`min-h-[38px] rounded-lg border px-3 text-xs font-bold ${
                  calendar === "gregorian"
                    ? "border-secondary bg-secondary/15 text-foreground"
                    : "border-border bg-background text-muted-foreground"
                }`}
              >
                سنة ميلادية (2.577%)
              </button>
            </div>
          </>
        )}

        {category === "gold_silver" && (
          <>
            <p className="text-xs text-muted-foreground">
              أدخل أوزان الذهب حسب العيار (يُحوَّل تلقائياً لصافي عيار 24 لمقارنته بنصاب 85 جرام)،
              مع إدخال سعر الجرام اليوم بالريال اليمني.
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block space-y-1">
                <span className="text-xs font-bold text-primary dark:text-secondary">
                  ذهب عيار 24 (جرام)
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.1"
                  value={gold24Grams}
                  onChange={(e) => setGold24Grams(e.target.value)}
                  placeholder="0"
                  className={fieldClass}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-bold text-primary dark:text-secondary">
                  ذهب عيار 21 (جرام)
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.1"
                  value={gold21Grams}
                  onChange={(e) => setGold21Grams(e.target.value)}
                  placeholder="0"
                  className={fieldClass}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-bold text-primary dark:text-secondary">
                  ذهب عيار 18 (جرام)
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.1"
                  value={gold18Grams}
                  onChange={(e) => setGold18Grams(e.target.value)}
                  placeholder="0"
                  className={fieldClass}
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block space-y-1">
                <span className="text-xs font-bold text-primary dark:text-secondary">
                  سعر جرام الذهب عيار 24 (ريال)
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  value={gold24GramPriceYer}
                  onChange={(e) => setGold24GramPriceYer(e.target.value)}
                  placeholder="أدخل السعر بالريال"
                  className={fieldClass}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-bold text-primary dark:text-secondary">
                  وزن الفضة الخالصة (جرام)
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.1"
                  value={silverGrams}
                  onChange={(e) => setSilverGrams(e.target.value)}
                  placeholder="0"
                  className={fieldClass}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-bold text-primary dark:text-secondary">
                  سعر جرام الفضة (ريال)
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  value={silverGramPriceYer}
                  onChange={(e) => setSilverGramPriceYer(e.target.value)}
                  placeholder="أدخل السعر بالريال"
                  className={fieldClass}
                />
              </label>
            </div>
          </>
        )}

        {category === "crops" && (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs font-bold text-primary dark:text-secondary">
                  وزن المحصول الصافي (كيلوجرام) <span className="text-destructive">*</span>
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  value={cropsWeightKg}
                  onChange={(e) => setCropsWeightKg(e.target.value)}
                  placeholder="مثال: 1000 (النصاب 653 كجم)"
                  className={fieldClass}
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-bold text-primary dark:text-secondary">
                  سعر الكيلوجرام بالريال اليمني (اختياري)
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  value={pricePerKgYer}
                  onChange={(e) => setPricePerKgYer(e.target.value)}
                  placeholder="لحساب القيمة النقدية التقديرية"
                  className={fieldClass}
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-bold text-primary dark:text-secondary">
                طريقة السقي والري
              </span>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {(["natural", "artificial", "mixed"] as IrrigationType[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setIrrigation(mode)}
                    className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-bold transition ${
                      irrigation === mode
                        ? "border-secondary bg-secondary/15 text-foreground"
                        : "border-border bg-background text-muted-foreground"
                    }`}
                  >
                    {mode === "natural"
                      ? "مطر / عيون (10%)"
                      : mode === "artificial"
                        ? "مضخات / كلفة (5%)"
                        : "سقي مشترك (7.5%)"}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">{IRRIGATION_META[irrigation].basis}</p>
            </div>
          </>
        )}

        {category === "livestock" && (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs font-bold text-primary dark:text-secondary">
                  نوع الأنعام
                </span>
                <select
                  value={species}
                  onChange={(e) => setSpecies(e.target.value as LivestockSpecies)}
                  className={fieldClass}
                >
                  <option value="sheep">الغنم والماعز (النصاب 40 رأساً)</option>
                  <option value="cattle">البقر والجواميس (النصاب 30 رأساً)</option>
                  <option value="camels">الإبل (النصاب 5 رؤوس)</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-bold text-primary dark:text-secondary">
                  عدد الرؤوس <span className="text-destructive">*</span>
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  value={livestockCount}
                  onChange={(e) => setLivestockCount(e.target.value)}
                  placeholder="أدخل العدد الإجمالي"
                  className={fieldClass}
                />
              </label>
            </div>

            <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 text-xs font-bold text-foreground">
              <input
                type="checkbox"
                checked={freeGrazing}
                onChange={(e) => setFreeGrazing(e.target.checked)}
                className="h-4 w-4 accent-[var(--gold-primary)]"
              />
              <span>
                الأنعام سائمة (ترعى المراعي المباحة أكثر الحول وليست للتجارة أو العلف الكامل)
              </span>
            </label>
          </>
        )}

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs font-bold text-destructive"
          >
            {error}
          </p>
        )}

        <div className="flex flex-wrap gap-2 pt-1 print:hidden">
          <button
            type="button"
            onClick={handleCompute}
            className="min-h-[46px] flex-1 rounded-xl bg-secondary px-5 py-2.5 text-sm font-black text-primary-foreground shadow-xs transition hover:opacity-95"
          >
            احسب الزكاة الشرعية
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-4 text-xs font-bold text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="h-4 w-4" />
            <span>إعادة ضبط</span>
          </button>
        </div>
      </section>

      {output && headline && (
        <div ref={resultRef} className="space-y-4">
          <section className="rounded-2xl border border-secondary/40 bg-card p-4 sm:p-5 shadow-xs space-y-4">
            <div className="rounded-xl border border-secondary bg-secondary/10 p-4 text-center space-y-1">
              <span className="block text-xs font-bold text-secondary">{headline.label}</span>
              <strong className="block text-xl font-black text-foreground tabular-nums">
                {headline.value}
              </strong>
              <p className="text-xs text-muted-foreground">{headline.status}</p>
            </div>

            <CalculatorBreakdownTable
              title="جدول تفصيل الوعاء والزكاة المستحقة"
              rows={getBreakdownRows()}
            />

            {feedback && (
              <InlineFeedbackBanner
                tone={feedback.tone}
                message={feedback.message}
                onDismiss={() => setFeedback(null)}
              />
            )}

            <div className="flex flex-wrap gap-2 print:hidden">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3 text-xs font-bold text-foreground hover:border-secondary"
              >
                {feedback?.tone === "success" && feedback.message.includes("نسخ") ? (
                  <Check className="h-4 w-4 text-emerald-600" />
                ) : (
                  <Copy className="h-4 w-4 text-secondary" />
                )}
                <span>نسخ الملخص</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3 text-xs font-bold text-foreground hover:border-secondary"
              >
                <Printer className="h-4 w-4 text-secondary" />
                <span>طباعة / PDF</span>
              </button>

              <button
                type="button"
                disabled={saveBusy}
                onClick={handleSave}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-bold text-primary-foreground hover:opacity-95 disabled:opacity-60"
              >
                <Bookmark className="h-4 w-4 text-secondary" />
                <span>{saveBusy ? "جارٍ الحفظ..." : "حفظ الحسبة"}</span>
              </button>
            </div>
          </section>
        </div>
      )}

      <CalculatorLegalRefBox title="المرجعية الشرعية وقانون الزكاة اليمني رقم 2 لسنة 1999م">
        <ul className="space-y-1.5">
          <li>
            <strong className="text-foreground">النقد وعروض التجارة:</strong> نصاب الذهب 85 جرام
            عيار 24 أو الفضة 595 جرام، ونسبة الزكاة ربع العشر (2.5% للحول الهجري).
          </li>
          <li>
            <strong className="text-foreground">الزروع والثمار:</strong> النصاب خمسة أوسق (≈ 653
            كجم) وتجب يوم الحصاد بنسبة 10% للبعل و5% للسقي المكلف و7.5% للمشترك.
          </li>
          <li>
            <strong className="text-foreground">الأنعام السائمة:</strong> نصاب الإبل 5 رؤوس، البقر
            30 رأساً، والغنم 40 رأساً وفق جدول الفرائض النبوية.
          </li>
        </ul>
      </CalculatorLegalRefBox>

      <CalculatorDisclaimerBox />
    </div>
  );
}

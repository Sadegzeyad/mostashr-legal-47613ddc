import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  Copy,
  Scale,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { KNOW_RIGHTS_SCENARIOS, type LegalScenario } from "@/lib/courts-and-rights-data";

type CloudGuideRow = {
  id: string;
  title: string;
  description: string | null;
  category: string | null;
  badge?: string | null;
};

function mapCloudRowToScenario(row: CloudGuideRow): LegalScenario {
  const rawDesc = (row.description ?? "").trim();
  if (rawDesc.startsWith("{")) {
    try {
      const parsed = JSON.parse(rawDesc) as Partial<LegalScenario>;
      if (parsed && typeof parsed === "object" && parsed.legalRight?.text) {
        return {
          id: row.id,
          title: row.title || parsed.title || "دليل قانوني",
          category: row.category || parsed.category || "حقوق عامة",
          badge: parsed.badge || "دليل محدث",
          summary: parsed.summary || parsed.legalRight.text,
          legalRight: {
            text: parsed.legalRight.text,
            laws: parsed.legalRight.laws || "التشريع اليمني النافذ",
            articles: Array.isArray(parsed.legalRight.articles) ? parsed.legalRight.articles : [],
          },
          commonMistakes: Array.isArray(parsed.commonMistakes) ? parsed.commonMistakes : [],
          nextSteps: Array.isArray(parsed.nextSteps) ? parsed.nextSteps : [],
        };
      }
    } catch {
      // Fall through to plain-text mapping
    }
  }

  const lines = rawDesc
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const summary = lines[0] || "توجيه قانوني موثّق وفق التشريع اليمني النافذ.";
  return {
    id: row.id,
    title: row.title,
    category: row.category || "حقوق قانونية",
    badge: "دليل سحابي",
    summary,
    legalRight: {
      text: rawDesc || summary,
      laws: "التشريع اليمني النافذ",
      articles: lines.length > 1 ? lines.slice(1, 4) : ["يرجى مراجعة النص القانوني المختص."],
    },
    commonMistakes: ["تجاهل توثيق الوقائع والمحررات أو تفويت المواعيد القانونية النظامية."],
    nextSteps: [
      "الاحتفاظ بنسخ واضحة من كافة المستندات والمراسلات ذات الصلة.",
      "طلب استشارة قانونية متخصصة قبل اتخاذ أي إجراء قضائي.",
    ],
  };
}

export function KnowRightsView() {
  const [scenarios, setScenarios] = useState<LegalScenario[]>(KNOW_RIGHTS_SCENARIOS);
  const [selectedScenarioId, setSelectedScenarioId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data, error } = await supabase
          .from("content")
          .select("id,title,description,category")
          .eq("type", "legal_guide")
          .eq("visible", true)
          .order("order_num", { ascending: true });
        if (!active || error || !Array.isArray(data) || data.length === 0) return;
        const mapped = (data as CloudGuideRow[])
          .filter((row) => Boolean(row.title?.trim()))
          .map(mapCloudRowToScenario);
        if (mapped.length > 0) {
          setScenarios(mapped);
        }
      } catch {
        // Keep built-in KNOW_RIGHTS_SCENARIOS fallback seamlessly
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const selectedScenario = scenarios.find((s) => s.id === selectedScenarioId);

  const handleCopy = async (scenario: LegalScenario) => {
    const text = `دليل [اعرف حقك إذا...] — منصة المُستشار القانونية
الموقف: ${scenario.title}

١. حقك القانوني:
${scenario.legalRight.text}
السند القانوني:
${scenario.legalRight.articles.join("\n")}

٢. أخطاء شائعة احذر منها:
${scenario.commonMistakes.map((m, i) => `${i + 1}. ${m}`).join("\n")}

٣. الخطوة التالية الواجب اتخاذها:
${scenario.nextSteps.map((s, i) => `${i + 1}. ${s}`).join("\n")}

مرجعية: ${scenario.legalRight.laws}`;

    if (navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      toast.success("تم نسخ التوجيه والخطوات القانونية للحافظة");
    }
  };

  const handleShare = async (scenario: LegalScenario) => {
    if (navigator.share) {
      await navigator
        .share({
          title: scenario.title,
          text: scenario.summary,
          url: window.location.href,
        })
        .catch(() => {});
    } else {
      await handleCopy(scenario);
    }
  };

  // View 2: تفاصيل الموقف القانوني المختار
  if (selectedScenario) {
    return (
      <div className="space-y-4">
        {/* زر العودة لقائمة المواقف */}
        <button
          type="button"
          onClick={() => setSelectedScenarioId(null)}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-secondary transition hover:opacity-80"
        >
          <ArrowRight className="h-4 w-4" />
          <span>العودة لكافة المواقف القانونية</span>
        </button>

        {/* بطاقة رأس الموقف */}
        <section className="space-y-2 rounded-2xl border border-border bg-card p-5 shadow-[var(--soft-shadow)]">
          <div className="flex items-center gap-2">
            <span className="rounded-lg bg-secondary/15 px-2.5 py-0.5 text-[11px] font-bold text-secondary">
              {selectedScenario.badge}
            </span>
            <span className="text-[11px] text-muted-foreground font-medium">
              تصنيف: {selectedScenario.category}
            </span>
          </div>

          <h2 className="text-lg font-extrabold text-foreground leading-snug">
            {selectedScenario.title}
          </h2>

          <p className="text-xs leading-relaxed text-muted-foreground">
            {selectedScenario.summary}
          </p>
        </section>

        {/* القسم الأول: حقك القانوني مدعوماً بمواد القانون اليمني */}
        <section className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-emerald-100 text-emerald-800">
              <Scale className="h-4 w-4" />
            </span>
            <h3 className="text-sm font-extrabold text-foreground">
              ١. حقك القانوني المكفول في التشريع اليمني
            </h3>
          </div>

          <p className="text-xs font-medium leading-relaxed text-foreground">
            {selectedScenario.legalRight.text}
          </p>

          <div className="space-y-2 rounded-xl bg-background/80 p-3.5 text-xs border border-border/80">
            <p className="font-bold text-secondary">النصوص والمواد القانونية الصريحة:</p>
            <ul className="space-y-1.5">
              {selectedScenario.legalRight.articles.map((art, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 text-muted-foreground leading-relaxed"
                >
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>{art}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* القسم الثاني: أخطاء شائعة احذر منها */}
        <section className="space-y-3 rounded-2xl border border-destructive/20 bg-rose-50/40 dark:bg-rose-950/10 p-5 shadow-sm">
          <div className="flex items-center gap-2 border-b border-destructive/15 pb-3">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-rose-100 text-rose-800">
              <AlertTriangle className="h-4 w-4" />
            </span>
            <h3 className="text-sm font-extrabold text-rose-900 dark:text-rose-300">
              ٢. أخطاء شائعة احذر منها قد تضيّع حقك
            </h3>
          </div>

          <ul className="space-y-2 text-xs">
            {selectedScenario.commonMistakes.map((mistake, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 rounded-xl bg-card/80 p-2.5 text-foreground leading-relaxed border border-border/50"
              >
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                <span>{mistake}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* القسم الثالث: الخطوة التالية الواجب اتخاذها */}
        <section className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-secondary/15 text-secondary">
              <Sparkles className="h-4 w-4" />
            </span>
            <h3 className="text-sm font-extrabold text-foreground">
              ٣. الخطوات العملية المباشرة الواجب اتخاذها
            </h3>
          </div>

          <div className="space-y-2">
            {selectedScenario.nextSteps.map((step, idx) => (
              <div
                key={idx}
                className="flex items-start gap-3 rounded-xl bg-background/60 p-3 text-xs border border-border/60"
              >
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-secondary text-[11px] font-extrabold text-primary-foreground">
                  {idx + 1}
                </span>
                <p className="font-medium text-foreground leading-relaxed">{step}</p>
              </div>
            ))}
          </div>
        </section>

        {/* أزرار المشاركة والنسخ */}
        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => handleCopy(selectedScenario)}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-border bg-card py-2.5 text-xs font-bold text-foreground transition hover:bg-muted/40"
          >
            <Copy className="h-4 w-4 text-secondary" />
            <span>نسخ التوجيه للحافظة</span>
          </button>
          <button
            type="button"
            onClick={() => handleShare(selectedScenario)}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-4 py-2.5 text-xs font-bold text-foreground transition hover:bg-muted/40"
          >
            <Share2 className="h-4 w-4 text-secondary" />
            <span>مشاركة</span>
          </button>
        </div>
      </div>
    );
  }

  // View 1: قائمة المواقف القانونية
  return (
    <div className="space-y-4">
      {/* رأس الخدمة */}
      <section className="rounded-2xl border border-border bg-card p-5 text-center shadow-[var(--soft-shadow)]">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-gold-wash text-secondary">
          <ShieldCheck className="h-9 w-9" />
        </span>
        <span className="mt-3 inline-block rounded-full bg-secondary/10 px-3 py-1 text-xs font-bold text-secondary">
          توجيه فوري للحقوق الإجرائية والمادية
        </span>
        <h2 className="mt-2 text-xl font-extrabold text-foreground">اعرف حقك إذا...</h2>
        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
          اختر الموقف القانوني الذي تواجهه للاطلاع على حقك الصريح في القانون اليمني، والأخطاء التي
          يجب تجنبها، والخطوات العملية الفورية لحماية نفسك.
        </p>
      </section>

      {/* قائمة بطاقات المواقف */}
      <div className="space-y-2.5">
        {scenarios.map((scenario) => (
          <button
            key={scenario.id}
            type="button"
            onClick={() => setSelectedScenarioId(scenario.id)}
            className="group flex w-full items-start justify-between gap-3 rounded-2xl border border-border bg-card p-4 text-right shadow-[var(--soft-shadow)] transition hover:border-secondary hover:shadow-md"
          >
            <div className="space-y-1.5 flex-1">
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-secondary/15 px-2 py-0.5 text-[10px] font-bold text-secondary">
                  {scenario.badge}
                </span>
                <span className="text-[10px] text-muted-foreground">{scenario.category}</span>
              </div>
              <h3 className="text-sm font-extrabold text-foreground group-hover:text-secondary transition-colors leading-snug">
                {scenario.title}
              </h3>
              <p className="line-clamp-2 text-xs text-muted-foreground leading-relaxed">
                {scenario.summary}
              </p>
            </div>
            <div className="mt-2 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-background border border-border text-muted-foreground group-hover:bg-secondary group-hover:text-primary-foreground group-hover:border-secondary transition-colors">
              <ChevronLeft className="h-4 w-4" />
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

export const CALCULATOR_TITLES: Record<string, string> = {
  inheritance: "حاسبة المواريث الشرعية",
  diya: "حاسبة الدية والأروش",
  end_service: "حاسبة مستحقات العامل",
  court_fees: "حاسبة الرسوم القضائية",
  deadlines: "حاسبة مواعيد الطعن",
  nafaqa: "حاسبة النفقة التقديرية",
  zakat: "حاسبة الزكاة الشرعية",
};

const PREFILL_PREFIX = "almostashar:calc_prefill:";

export interface CalculatorPrefillPayload {
  savedId?: string;
  inputs: Record<string, unknown>;
  savedAt?: string;
}

export function saveCalculatorPrefill(calcId: string, payload: CalculatorPrefillPayload): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(`${PREFILL_PREFIX}${calcId}`, JSON.stringify(payload));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function readCalculatorPrefill(calcId: string): CalculatorPrefillPayload | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(`${PREFILL_PREFIX}${calcId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CalculatorPrefillPayload;
    if (
      parsed &&
      typeof parsed === "object" &&
      parsed.inputs &&
      typeof parsed.inputs === "object"
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function clearCalculatorPrefill(calcId: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(`${PREFILL_PREFIX}${calcId}`);
  } catch {
    // Ignore storage errors
  }
}

export function resolveCalculatorTitle(
  calculatorId: string | null | undefined,
  cardTitleMap?: Map<string, string>,
): string {
  if (!calculatorId) return "حاسبة قانونية";
  return (
    CALCULATOR_TITLES[calculatorId] ??
    cardTitleMap?.get(calculatorId) ??
    cardTitleMap?.get(`calc_${calculatorId}`) ??
    `حاسبة (${calculatorId})`
  );
}

export function extractCalculationHighlights(
  inputs: unknown,
  result: unknown,
): {
  headline: string | null;
  lines: Array<{ label: string; value: string }>;
} {
  const lines: Array<{ label: string; value: string }> = [];
  let headline: string | null = null;

  if (result && typeof result === "object" && !Array.isArray(result)) {
    const resObj = result as Record<string, unknown>;
    if (typeof resObj.total === "number" && Number.isFinite(resObj.total)) {
      const totalLabel =
        typeof resObj.totalLabel === "string" && resObj.totalLabel.trim()
          ? resObj.totalLabel
          : "الإجمالي التقديري";
      headline = `${totalLabel}: ${Math.round(resObj.total).toLocaleString("ar-YE")} ريال`;
    } else if (typeof resObj.amount === "number" && Number.isFinite(resObj.amount)) {
      headline = `المستحق التقديري: ${Math.round(resObj.amount).toLocaleString("ar-YE")} ريال`;
    }

    if (Array.isArray(resObj.lines)) {
      for (const item of resObj.lines.slice(0, 3)) {
        if (item && typeof item === "object") {
          const entry = item as Record<string, unknown>;
          if (typeof entry.label === "string" && entry.value !== undefined) {
            lines.push({ label: entry.label, value: String(entry.value) });
          }
        }
      }
    }
  }

  if (lines.length === 0 && inputs && typeof inputs === "object" && !Array.isArray(inputs)) {
    const entries = Object.entries(inputs as Record<string, unknown>).filter(
      ([, v]) => v !== null && v !== undefined && String(v).trim() !== "",
    );
    for (const [k, v] of entries.slice(0, 3)) {
      lines.push({ label: k, value: String(v) });
    }
  }

  return { headline, lines };
}

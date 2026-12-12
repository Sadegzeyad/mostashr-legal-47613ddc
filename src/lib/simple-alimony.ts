/** Application guidance, not statutory percentages. */
export function computeSimpleAlimony(income: number, count: number) {
  if (!Number.isFinite(income) || income <= 0 || !Number.isSafeInteger(count) || count < 1) {
    return null;
  }
  return {
    min: Math.round(Math.min(income, income * 0.12 * count)),
    max: Math.round(Math.min(income, income * 0.20 * count)),
  };
}
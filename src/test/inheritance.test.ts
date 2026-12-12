import { describe, it, expect } from "vitest";
import { solve } from "@/lib/inheritance-engine";
const fr = (r: ReturnType<typeof solve>, k: string) => {
  const s = r.shares.find((x) => x.key === k);
  return s ? s.frac[0] / s.frac[1] : 0;
};

describe("المواريث", () => {
  it("زوجة وابن وبنت: الثمن والباقي 2:1", () => {
    const r = solve({ wives: 1, sons: 1, daughters: 1 });
    expect(fr(r, "wives")).toBeCloseTo(1 / 8);
    expect(fr(r, "sons")).toBeCloseTo(7 / 12);
    expect(fr(r, "daughters")).toBeCloseTo(7 / 24);
    expect(r.asl).toBe(24);
  });
  it("العمرية: زوج وأب وأم", () => {
    const r = solve({ husband: 1, father: 1, mother: 1 });
    expect(fr(r, "husband")).toBeCloseTo(1 / 2);
    expect(fr(r, "mother")).toBeCloseTo(1 / 6);
    expect(fr(r, "father")).toBeCloseTo(1 / 3);
  });
  it("العول: زوج وأختان شقيقتان", () => {
    const r = solve({ husband: 1, fullSisters: 2 });
    expect(r.awl).toBe(true);
    expect(fr(r, "husband")).toBeCloseTo(3 / 7);
  });
  it("الرد: أم وبنت", () => {
    const r = solve({ mother: 1, daughters: 1 });
    expect(r.radd).toBe(true);
    expect(fr(r, "daughters")).toBeCloseTo(3 / 4);
  });
  it("حجب الإخوة بالابن", () => {
    const r = solve({ sons: 1, fullBrothers: 2 });
    expect(fr(r, "fullBrothers")).toBe(0);
    expect(r.blocked.length).toBe(1);
  });
  it("الأخت عصبة مع البنت", () => {
    const r = solve({ daughters: 1, fullSisters: 1, patBrothers: 1 });
    expect(fr(r, "fullSisters")).toBeCloseTo(1 / 2);
    expect(fr(r, "patBrothers")).toBe(0);
  });
  it("تصفية التركة والوصية بالثلث", () => {
    const r = solve({ sons: 2 }, { total: 1200, funeral: 100, debts: 200, will: 900 });
    expect(r.net).toBe(600);
    expect(r.shares[0]?.each).toBe(300);
  });
});

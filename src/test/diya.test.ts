import { describe, it, expect } from "vitest";
import { computeDiya } from "@/lib/diya";

describe("diya", () => {
  it("دية العمد للذكر 5,500,000", () =>
    expect(computeDiya("intentional", "male", "full_diya").amount).toBe(5500000));
  it("دية المرأة في النفس النصف", () =>
    expect(computeDiya("accidental", "female", "full_diya").amount).toBe(800000));
  it("الموضحة 5% من دية الخطأ", () =>
    expect(computeDiya("accidental", "male", "mowdhiha").amount).toBe(80000));
  it("الغرة 5%", () =>
    expect(computeDiya("intentional", "fetus", "full_diya").amount).toBe(275000));
});

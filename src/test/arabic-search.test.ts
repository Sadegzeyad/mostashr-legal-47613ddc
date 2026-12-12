import { describe, expect, it } from "vitest";
import { scoreArabicMatch, searchArabic } from "@/lib/arabic-search";

describe("home Arabic search", () => {
  it("finds المواريث when searching ميراث", () => {
    expect(scoreArabicMatch("ميراث", "حاسبة المواريث الشرعية")).toBeGreaterThan(0);
  });
  it("finds الزكاة when searching الزكاه", () => {
    expect(scoreArabicMatch("الزكاه", "حاسبة الزكاة")).toBeGreaterThan(0);
  });
  it("ignores hamza, alef maqsura and diacritics", () => {
    expect(scoreArabicMatch("اجراءات", "قانون الإجراءاتِ الجزائية")).toBeGreaterThan(0);
    expect(scoreArabicMatch("دعوي", "صحيفة دعوى")).toBeGreaterThan(0);
  });
  it("requires every word to match", () => {
    expect(scoreArabicMatch("عقد ايجار", "عقد بيع")).toBe(0);
  });
  it("ranks exact matches first", () => {
    const items = [
      { key: "a", title: "عقد بيع", text: "" },
      { key: "b", title: "عقد إيجار", text: "" },
    ];
    expect(searchArabic("ايجار", items).map((i) => i.key)).toEqual(["b"]);
  });
});

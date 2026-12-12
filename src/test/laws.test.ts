import { describe, it, expect } from "vitest";
import { DEFAULT_YEMENI_LAWS, LAW_CATEGORIES, filterLaws, LawItem } from "@/lib/laws-data";

describe("Yemeni Laws & Legislation Library (مكتبة القوانين والتشريعات)", () => {
  it("ships no fabricated default laws", () => {
    expect(DEFAULT_YEMENI_LAWS).toHaveLength(0);
  });
  it("verifies all default laws have valid categories and visible status", () => {
    for (const law of DEFAULT_YEMENI_LAWS) {
      expect(["yemeni", "amended"]).toContain(law.category);
      expect(law.title.length).toBeGreaterThan(0);
      expect(law.type).toBe("law");
      expect(law.visible).toBe(true);
    }
  });
  it("excludes hidden laws (visible: false)", () => {
    const sampleLaws: LawItem[] = [
      {
        id: "l1",
        title: "قانون معلن",
        description: "وصف",
        category: "yemeni",
        file_url: "https://example.com/law1.pdf",
        type: "law",
        visible: true,
      },
      {
        id: "l2",
        title: "قانون مسودة مخفي",
        description: "مسودة غير منشورة",
        category: "yemeni",
        file_url: null,
        type: "law",
        visible: false,
      },
    ];

    const results = filterLaws(sampleLaws, "all", "");
    expect(results.length).toBe(1);
    expect(results[0]!.id).toBe("l1");
  });

  it("has correct category labels in Arabic", () => {
    expect(LAW_CATEGORIES.all).toBe("الكل");
    expect(LAW_CATEGORIES.yemeni).toBe("القوانين اليمنية");
    expect(LAW_CATEGORIES.amended).toBe("القوانين اليمنية المعدلة");
  });
});

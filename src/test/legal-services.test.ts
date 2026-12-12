import { describe, expect, it } from "vitest";
import {
  auditContractClauses,
  evaluateDebtPathway,
  LAWSUIT_CONFIGS,
  LAWSUIT_MANDATORY_ELEMENTS,
} from "@/lib/legal-services-data";

describe("خدمة تدقيق العقود (Contract Audit Engine)", () => {
  it("يمنح تقييماً ممتازاً عند توافر جميع البنود الجوهرية (100%)", () => {
    const res = auditContractClauses({
      termination: true,
      penalty: true,
      arbitration: true,
      latent_defects: true,
    });
    expect(res.percentage).toBe(100);
    expect(res.grade).toBe("excellent");
    expect(res.gradeLabel).toContain("محصن ومتوازن");
  });

  it("يمنح تقييماً متوسطاً عند وجود بندين فقط (50%)", () => {
    const res = auditContractClauses({
      termination: true,
      penalty: false,
      arbitration: true,
      latent_defects: false,
    });
    expect(res.percentage).toBe(50);
    expect(res.grade).toBe("medium");
  });

  it("يمنح تقييماً ضعيفاً مع تنبيه بالخطر عند غياب معظم البنود (25%)", () => {
    const res = auditContractClauses({
      termination: false,
      penalty: true,
      arbitration: false,
      latent_defects: false,
    });
    expect(res.percentage).toBe(25);
    expect(res.grade).toBe("vulnerable");
  });
});

describe("خدمة تحصيل الديون والمسار السريع (Debt Pathway Engine)", () => {
  it("يوجه الشيك حال الأداء إلى المسار السريع لأمر الأداء خلال 3 أيام", () => {
    const res = evaluateDebtPathway("cheque", true, true);
    expect(res.track).toBe("fast_track_order");
    expect(res.title).toContain("أمر أداء مستعجل");
    expect(res.durationEstimate).toContain("3 أيام");
    expect(res.legalBasis).toContain("238");
  });

  it("يوجه السند لأمر والإقرار الخطي حال الأداء إلى المسار السريع", () => {
    const resNote = evaluateDebtPathway("promissory_note", true, false);
    expect(resNote.track).toBe("fast_track_order");

    const resAck = evaluateDebtPathway("written_acknowledgment", true, true);
    expect(resAck.track).toBe("fast_track_order");
  });

  it("يوجه الدين الدفتري أو غير حال الأداء إلى مسار الدعوى القضائية العادية", () => {
    const resBook = evaluateDebtPathway("book_debt", true, false);
    expect(resBook.track).toBe("ordinary_lawsuit");
    expect(resBook.legalBasis).toContain("المادة (104");

    const resNotDue = evaluateDebtPathway("cheque", false, false);
    expect(resNotDue.track).toBe("ordinary_lawsuit");
  });
});

describe("خدمة صياغة الدعاوى والطعون (Lawsuits Builder Engine)", () => {
  it("تتضمن التصنيفات الأربعة الرئيسية للدعاوى في اليمن", () => {
    expect(LAWSUIT_CONFIGS.civil).toBeDefined();
    expect(LAWSUIT_CONFIGS.commercial).toBeDefined();
    expect(LAWSUIT_CONFIGS.labor).toBeDefined();
    expect(LAWSUIT_CONFIGS.personal_status).toBeDefined();
  });

  it("تحدد لكل تصنيف محكمته وقانونه ومستنداته الإلزامية", () => {
    expect(LAWSUIT_CONFIGS.civil.applicableLaw).toContain("المرافعات");
    expect(LAWSUIT_CONFIGS.commercial.applicableLaw).toContain("التجارة");
    expect(LAWSUIT_CONFIGS.labor.applicableLaw).toContain("العمل");
    expect(LAWSUIT_CONFIGS.personal_status.applicableLaw).toContain("الأحوال الشخصية");
  });

  it("تتضمن العناصر الإلزامية الخمسة لصحة عريضة الدعوى بموجب المادة 104 مرافعات", () => {
    expect(LAWSUIT_MANDATORY_ELEMENTS.length).toBeGreaterThanOrEqual(5);
  });
});

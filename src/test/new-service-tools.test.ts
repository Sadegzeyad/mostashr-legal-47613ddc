import { describe, expect, it } from "vitest";
import {
  SANA_JUDICIAL_ENTITIES,
  filterJudicialEntities,
  getGoogleMapsUrl,
  isValidYemenCoordinates,
  hasVerifiedMapCoordinates,
  getMissingEntityFields,
  validateJudicialEntityInput,
  mapDbRowToJudicialEntity,
  KNOW_RIGHTS_SCENARIOS,
  calculateDaysUntilHearing,
  determineJurisdiction,
  calculateAppealDeadline,
  DISPUTE_CATEGORIES,
  LEGAL_APPEAL_STAGES_CONFIG,
} from "@/lib/courts-and-rights-data";
import {
  DEFAULT_LAWYERS_CATALOG,
  parseSpecialties,
  filterLawyers,
  buildLawyerWhatsAppUrl,
  mapDbRowToLawyer,
} from "@/lib/lawyers-data";

describe("دليل المحاكم والنيابات (صنعاء وأمانة العاصمة)", () => {
  it("يحتوي على المحاكم والنيابات الرئيسية في صنعاء دون اختلاق إحداثيات غير مؤكدة", () => {
    expect(SANA_JUDICIAL_ENTITIES.length).toBe(15);
    const names = SANA_JUDICIAL_ENTITIES.map((e) => e.name);
    expect(names).toContain("محكمة استئناف أمانة العاصمة");
    expect(names).toContain("المحكمة التجارية الابتدائية بالأمانة");
    expect(names).toContain("نيابة استئناف جنوب أمانة العاصمة");
    // جميع السجلات الأولية غير المؤكدة بمصدر تحمل حالة needs_review ولا تختلق إحداثيات
    expect(SANA_JUDICIAL_ENTITIES.every((e) => e.verificationStatus === "needs_review")).toBe(true);
    expect(SANA_JUDICIAL_ENTITIES.every((e) => !hasVerifiedMapCoordinates(e))).toBe(true);
  });

  it("يقوم بفلترة المحاكم حسب التبويب (ابتدائية، استئناف، تجارية، نيابة)", () => {
    const commercialOnly = filterJudicialEntities(SANA_JUDICIAL_ENTITIES, "commercial", "");
    expect(commercialOnly.length).toBeGreaterThan(0);
    expect(commercialOnly.every((c) => c.type === "commercial")).toBe(true);

    const appealsOnly = filterJudicialEntities(SANA_JUDICIAL_ENTITIES, "appeal", "");
    expect(appealsOnly.length).toBeGreaterThan(0);
    expect(appealsOnly.every((c) => c.type === "appeal")).toBe(true);

    const prosecutionsOnly = filterJudicialEntities(SANA_JUDICIAL_ENTITIES, "prosecution", "");
    expect(prosecutionsOnly.length).toBeGreaterThan(0);
    expect(prosecutionsOnly.every((c) => c.type === "prosecution")).toBe(true);
  });

  it("يدعم الفلترة المتقدمة حسب المحافظة والمديرية والتخصص النوعي", () => {
    const sanaaGov = filterJudicialEntities(SANA_JUDICIAL_ENTITIES, "all", "", {
      governorate: "محافظة صنعاء",
    });
    expect(sanaaGov.length).toBe(3);
    expect(sanaaGov.every((c) => c.governorate === "محافظة صنعاء")).toBe(true);

    const maeenDistrict = filterJudicialEntities(SANA_JUDICIAL_ENTITIES, "all", "", {
      district: "معين",
    });
    expect(maeenDistrict.length).toBe(1);
    expect(maeenDistrict[0]!.id).toBe("west_primary");

    const realEstateSpec = filterJudicialEntities(SANA_JUDICIAL_ENTITIES, "all", "", {
      specialization: "توثيق عقاري",
    });
    expect(realEstateSpec.length).toBeGreaterThan(0);
    expect(realEstateSpec.every((c) => c.specializations.includes("توثيق عقاري"))).toBe(true);
  });

  it("يقوم بالبحث الفوري بالاسم السابق أو الاختصاص المكاني", () => {
    const searchResult = filterJudicialEntities(SANA_JUDICIAL_ENTITIES, "all", "معين");
    expect(searchResult.length).toBeGreaterThan(0);
    expect(searchResult[0]!.previousName).toContain("معين");

    const searchCommercial = filterJudicialEntities(SANA_JUDICIAL_ENTITIES, "all", "شارع بغداد");
    expect(searchCommercial.length).toBeGreaterThan(0);
  });

  it("يتحقق من صحة الإحداثيات الجغرافية ضمن نطاق اليمن ويرفض القيم الخاطئة", () => {
    expect(isValidYemenCoordinates(15.3547, 44.2066)).toBe(true);
    expect(isValidYemenCoordinates(null, null)).toBe(false);
    expect(isValidYemenCoordinates(48.8566, 2.3522)).toBe(false); // خارج اليمن

    const validCheck = validateJudicialEntityInput({
      name: "محكمة استئناف أمانة العاصمة",
      governorate: "أمانة العاصمة",
      district: "الصافية",
      address: "صنعاء — شارع العدل",
      spatialJurisdiction: "كامل أمانة العاصمة",
      latitudeInput: "15.3547",
      longitudeInput: "44.2066",
    });
    expect(validCheck.valid).toBe(true);
    expect(validCheck.latitude).toBe(15.3547);

    const partialCoords = validateJudicialEntityInput({
      name: "محكمة استئناف أمانة العاصمة",
      governorate: "أمانة العاصمة",
      district: "الصافية",
      address: "صنعاء — شارع العدل",
      spatialJurisdiction: "كامل أمانة العاصمة",
      latitudeInput: "15.3547",
      longitudeInput: "",
    });
    expect(partialCoords.valid).toBe(false);
  });

  it("يرصد الحقول الناقصة لتنبيه المشرف ويحول صفوف قاعدة البيانات بدقة", () => {
    const sample = SANA_JUDICIAL_ENTITIES[0]!;
    const missing = getMissingEntityFields(sample);
    expect(missing).toContain("الإحداثيات الجغرافية (الموقع على الخريطة)");
    expect(missing).toContain("مصدر المعلومة أو المرجع الرسمي");

    const mapped = mapDbRowToJudicialEntity({
      id: "test_court",
      name: "محكمة اختبارية",
      entity_type: "commercial",
      governorate: "أمانة العاصمة",
      district: "الوحدة",
      address: "شارع حدة",
      latitude: 15.34,
      longitude: 44.2,
      spatial_jurisdiction: "مديرية الوحدة",
      specializations: ["تجاري"],
      working_hours: "8:30 - 1:30",
      working_hours_status: "verified",
      source_reference: "قرار وزاري",
      verification_status: "verified",
      is_published: true,
      is_archived: false,
      order_num: 1,
    });
    expect(hasVerifiedMapCoordinates(mapped)).toBe(true);
    expect(getMissingEntityFields(mapped).length).toBe(0);
  });

  it("يولد رابط بحث خرائط جوجل المباشر بدقة", () => {
    const url = getGoogleMapsUrl("محكمة استئناف أمانة العاصمة صنعاء");
    expect(url).toContain("https://www.google.com/maps/search/?api=1&query=");
    expect(url).toContain(encodeURIComponent("محكمة استئناف أمانة العاصمة صنعاء"));
  });
});

describe("اعرف حقك إذا... (المواقف القانونية)", () => {
  it("يتضمن المواقف القانونية الواقعية الستة مع استناد قانوني يمني صريح", () => {
    expect(KNOW_RIGHTS_SCENARIOS.length).toBeGreaterThanOrEqual(6);
    KNOW_RIGHTS_SCENARIOS.forEach((scenario) => {
      expect(scenario.title).toBeTruthy();
      expect(scenario.legalRight.text).toBeTruthy();
      expect(scenario.legalRight.articles.length).toBeGreaterThan(0);
      expect(scenario.commonMistakes.length).toBeGreaterThan(0);
      expect(scenario.nextSteps.length).toBeGreaterThan(0);
    });
  });

  it("يحتوي على سيناريو الحيازة والطرد التعسفي وسيناريو الشيك بدون رصيد", () => {
    const eviction = KNOW_RIGHTS_SCENARIOS.find((s) => s.id === "unlawful_eviction");
    expect(eviction).toBeDefined();
    expect(eviction?.legalRight.articles.some((a) => a.includes("1294"))).toBe(true);

    const cheque = KNOW_RIGHTS_SCENARIOS.find((s) => s.id === "bounced_cheque");
    expect(cheque).toBeDefined();
    expect(cheque?.legalRight.articles.some((a) => a.includes("532"))).toBe(true);
  });
});

describe("الملف الرقمي ومتابعة القضايا", () => {
  it("يحسب الأيام المتبقية على الجلسة بدقة وينبه للجلسات العاجلة", () => {
    const today = new Date();
    const todayStr = today.toISOString().split("T")[0]!;
    const todayResult = calculateDaysUntilHearing(todayStr);
    expect(todayResult.isUrgent).toBe(true);
    expect(todayResult.label).toContain("الجلسة اليوم");

    // بعد 10 أيام
    const futureDate = new Date();
    futureDate.setDate(today.getDate() + 10);
    const futureStr = futureDate.toISOString().split("T")[0]!;
    const futureResult = calculateDaysUntilHearing(futureStr);
    expect(futureResult.days).toBe(10);
    expect(futureResult.label).toContain("باقي 10 أيام");
    expect(futureResult.isUrgent).toBe(false);

    // قبل 5 أيام (منقضية)
    const pastDate = new Date();
    pastDate.setDate(today.getDate() - 5);
    const pastStr = pastDate.toISOString().split("T")[0]!;
    const pastResult = calculateDaysUntilHearing(pastStr);
    expect(pastResult.label).toContain("انقضت");
  });
});

describe("نخبة المحامين المعتمدين (LawyersView & AdminLawyers)", () => {
  it("يحلل التخصصات سواء كانت مصفوفة نصوص أو نصاً مفصولاً بفواصل", () => {
    expect(parseSpecialties("عقارات، شركات, تحكيم")).toEqual(["عقارات", "شركات", "تحكيم"]);
    expect(parseSpecialties(["جنائي", "أحوال شخصية، عقارات"])).toEqual([
      "جنائي",
      "أحوال شخصية",
      "عقارات",
    ]);
  });
});

describe("محدد الاختصاص القضائي التفاعلي (Jurisdiction Finder)", () => {
  it("يحتوي على تصنيفات النزاع القانونية اليمنية الأساسية", () => {
    expect(DISPUTE_CATEGORIES.length).toBeGreaterThanOrEqual(7);
    const commercial = DISPUTE_CATEGORIES.find((c) => c.id === "commercial");
    expect(commercial).toBeDefined();
    expect(commercial?.label).toContain("تجاري");
  });

  it("يوجه النزاع التجاري في معين إلى المحكمة التجارية الابتدائية", () => {
    const res = determineJurisdiction("معين", "commercial");
    expect(res?.primaryCourt).toBe("المحكمة التجارية الابتدائية بالأمانة");
    expect(res?.appealCourt?.name).toContain("استئناف أمانة العاصمة");
    expect(res?.legalBasis).toContain("المادة (100)");
  });

  it("يوجه النزاع الإداري إلى الشعبة الإدارية باستئناف الأمانة", () => {
    const res = determineJurisdiction("السبعين", "administrative");
    expect(res?.primaryCourt).toBe("الشعبة الإدارية بمحكمة استئناف أمانة العاصمة");
  });

  it("يوجه النزاع العمالي في سنحان إلى محكمة سنحان وبني بهلول الابتدائية", () => {
    const res = determineJurisdiction("سنحان", "labor");
    expect(res?.primaryCourt).toBe("محكمة سنحان وبني بهلول الابتدائية");
  });

  it("يوجه النزاع العقاري والمدني في الصافية إلى محكمة جنوب الأمانة", () => {
    const res = determineJurisdiction("الصافية", "civil_property");
    expect(res).not.toBeNull();
    expect(res?.primaryCourt).toContain("محكمة جنوب");
    expect(res?.prosecution).toContain("نيابة استئناف جنوب أمانة العاصمة");
  });
});

describe("حاسبة المواعيد والمدد القانونية للطعون والاستئناف (Appeal Deadlines Calculator)", () => {
  it("تتضمن المراحل والمدد المنصوص عليها في قانون المرافعات والإجراءات الجزائية", () => {
    expect(LEGAL_APPEAL_STAGES_CONFIG.appeal_civil.daysAllowed).toBe(30);
    expect(LEGAL_APPEAL_STAGES_CONFIG.appeal_penal.daysAllowed).toBe(15);
    expect(LEGAL_APPEAL_STAGES_CONFIG.cassation_civil.daysAllowed).toBe(40);
    expect(LEGAL_APPEAL_STAGES_CONFIG.cassation_penal.daysAllowed).toBe(30);
    expect(LEGAL_APPEAL_STAGES_CONFIG.default_opposition.daysAllowed).toBe(8);
  });

  it("تحسب الميعاد المتبقي بدقة لحكم صدر اليوم", () => {
    const today = new Date();
    const todayStr = today.toISOString().split("T")[0]!;
    const calc = calculateAppealDeadline(todayStr, "appeal_civil");

    expect(calc).not.toBeNull();
    expect(calc!.stageConfig.daysAllowed).toBe(30);
    expect(calc!.daysRemaining).toBe(30);
    expect(calc!.isExpired).toBe(false);
    expect(calc!.stageConfig.legalArticle).toContain("275");
  });

  it("تحسب الميعاد المنقضي وتصدر تحذيراً بسقوط الحق في الطعن", () => {
    const past = new Date();
    past.setDate(past.getDate() - 35);
    const pastStr = past.toISOString().split("T")[0]!;
    const calc = calculateAppealDeadline(pastStr, "appeal_civil");

    expect(calc).not.toBeNull();
    expect(calc!.isExpired).toBe(true);
    expect(calc!.daysRemaining).toBeLessThan(0);
    expect(calc!.stageConfig.consequenceOfExpiry).toContain("سقوط الحق");
  });

  it("تنبه بالميعاد الحرج عندما يتبقى أقل من 5 أيام", () => {
    const closeDate = new Date();
    closeDate.setDate(closeDate.getDate() - 27);
    const closeStr = closeDate.toISOString().split("T")[0]!;
    const calc = calculateAppealDeadline(closeStr, "appeal_civil");

    expect(calc).not.toBeNull();
    expect(calc!.isExpired).toBe(false);
    expect(calc!.isUrgent).toBe(true);
    expect(calc!.daysRemaining).toBe(3);
  });
});

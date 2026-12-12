import { describe, expect, it } from "vitest";
import {
  CONSULTATION_PRICE,
  isPhoneIdentifier,
  JAWALI_WALLET,
  MAX_FILE_BYTES,
  normalizePhone,
  validateConsultation,
  wordCount,
} from "@/lib/consultation-rules";
describe("Consultation rules", () => {
  it("accepts 700 words and rejects 701", () => {
    expect(
      validateConsultation("اسم كامل", "770313875", Array(700).fill("سؤال").join(" "), 0),
    ).toBeNull();
    expect(
      validateConsultation("اسم كامل", "770313875", Array(701).fill("سؤال").join(" "), 0),
    ).not.toBeNull();
    expect(wordCount("  سؤال\n قانوني  ")).toBe(2);
  });
  it("requires nine digits beginning with 7 and supports Arabic digits", () => {
    expect(normalizePhone("٧٧٠٣١٣٨٧٥")).toBe("770313875");
    const question = Array(10).fill("سؤال").join(" ");
    expect(validateConsultation("اسم كامل", "٧٧٠٣١٣٨٧٥", question, 0)).toBeNull();
    for (const phone of ["670313875", "77031387", "7703138750"])
      expect(validateConsultation("اسم كامل", phone, question, 0)).not.toBeNull();
  });
  it("allows at most five attachments", () => {
    expect(
      validateConsultation("اسم كامل", "770313875", Array(10).fill("سؤال").join(" "), 5),
    ).toBeNull();
    expect(
      validateConsultation("اسم كامل", "770313875", Array(10).fill("سؤال").join(" "), 6),
    ).not.toBeNull();
  });
  it("sets detailed consultation price to 2000 YER", () => {
    expect(CONSULTATION_PRICE).toBe(2000);
  });
  it("requires at least ten words", () => {
    expect(
      validateConsultation("اسم كامل", "770313875", Array(9).fill("سؤال").join(" "), 0),
    ).not.toBeNull();
    expect(
      validateConsultation("اسم كامل", "770313875", Array(10).fill("سؤال").join(" "), 0),
    ).toBeNull();
  });
  it("limits each attachment to 5 MB", () => {
    expect(MAX_FILE_BYTES).toBe(5242880);
  });
  it("detects Yemeni mobile identifiers and rejects emails and bad numbers", () => {
    expect(isPhoneIdentifier("770313875")).toBe(true);
    expect(isPhoneIdentifier("٧٧٠٣١٣٨٧٥")).toBe(true);
    expect(isPhoneIdentifier("user@example.com")).toBe(false);
    expect(isPhoneIdentifier("670313875")).toBe(false);
    expect(isPhoneIdentifier("77031387")).toBe(false);
  });
  it("sets the Jawali wallet number to 770313875", () => {
    expect(JAWALI_WALLET).toBe("770313875");
  });
});

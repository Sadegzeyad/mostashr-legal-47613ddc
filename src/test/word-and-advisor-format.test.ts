import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { extractWordDocumentText, isWordDocumentFile } from "@/lib/word-document-extractor";
import { parseAdvisorMessageBlocks, parseInlineBoldSegments } from "@/lib/advisor-format";
import {
  decodeAdvisorSourcesHeader,
  encodeAdvisorSourcesHeader,
  retrieveUnifiedProjectKnowledge,
} from "@/lib/project-knowledge-rag";
import {
  APPROVED_YEMENI_LEGAL_SOURCES,
  detectSanaaAdenDivergences,
  retrieveVerifiedYemeniStatutes,
  verifyLegalCitations,
} from "@/lib/yemeni-legal-rag";

describe("Word (.doc / .docx) extractor", () => {
  it("accepts .doc/.docx and rejects .pdf", () => {
    expect(isWordDocumentFile({ name: "yemeni-civil-law.docx" })).toBe(true);
    expect(isWordDocumentFile({ name: "yemeni-evidence.doc" })).toBe(true);
    expect(isWordDocumentFile({ name: "law.pdf", type: "application/pdf" })).toBe(false);
  });

  it("extracts Arabic statutory text and footnotes from a valid .docx archive while ignoring tracked deletions", () => {
    const docXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
      <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
        <w:body>
          <w:p><w:r><w:t>المادة (104) من قانون المرافعات اليمني</w:t></w:r></w:p>
          <w:p>
            <w:r><w:t>يجب إبداء الدفوع الشكلية قبل الكلام في الموضوع &amp; وإلا سقط الحق فيها.</w:t></w:r>
            <w:del><w:r><w:delText>نص محذوف غير معتمد</w:delText></w:r></w:del>
          </w:p>
        </w:body>
      </w:document>`;

    const footnotesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
      <w:footnotes xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
        <w:footnote><w:p><w:r><w:t>مرجع: قانون رقم (40) لسنة 2002م.</w:t></w:r></w:p></w:footnote>
      </w:footnotes>`;

    const docxBytes = zipSync({
      "word/document.xml": strToU8(docXml),
      "word/footnotes.xml": strToU8(footnotesXml),
    });

    const res = extractWordDocumentText(docxBytes, "procedures.docx");
    expect(res.format).toBe("docx");
    expect(res.readabilityStatus).toBe("readable");
    expect(res.text).toContain("المادة (104) من قانون المرافعات اليمني");
    expect(res.text).toContain(
      "يجب إبداء الدفوع الشكلية قبل الكلام في الموضوع & وإلا سقط الحق فيها.",
    );
    expect(res.text).toContain("مرجع: قانون رقم (40) لسنة 2002م.");
    expect(res.text).not.toContain("نص محذوف غير معتمد");
  });

  it("extracts Arabic text from RTF saved with .doc extension", () => {
    const rtf =
      "{\\rtf1\\ansi{\\fonttbl{\\f0 Arial;}}\\pard \\u1575?\\u1604?\\u1605?\\u1575?\\u1583?\\u1577? (276) \\u1605?\\u160A?\\u1593?\\u1575?\\u1583? \\u1575?\\u1604?\\u1575?\\u1587?\\u1578?\\u1574?\\u1606?\\u1575?\\u1601? \\u1587?\\u1578?\\u1608?\\u1606? \\u1610?\\u1608?\\u1605?\\u1575?\\u1611?.\\par}";
    const res = extractWordDocumentText(strToU8(rtf), "appeal.doc");
    expect(res.format).toBe("doc_rtf");
    expect(res.readabilityStatus).toBe("readable");
    expect(res.text).toContain("المادة (276)");
    expect(res.text).toContain("ستون");
  });

  it("extracts Arabic UTF-16LE legal text from legacy binary OLE2 .doc buffer", () => {
    const oleHeader = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0x00, 0x00]);
    const arabicSample =
      "المادة (104) من قانون الإثبات اليمني: المحرر الرسمي حجة على الكافة بما دوّن فيه.";
    const utf16 = new Uint8Array(arabicSample.length * 2);
    const view = new DataView(utf16.buffer);
    for (let i = 0; i < arabicSample.length; i += 1) {
      view.setUint16(i * 2, arabicSample.charCodeAt(i), true);
    }
    const merged = new Uint8Array(oleHeader.length + utf16.length);
    merged.set(oleHeader, 0);
    merged.set(utf16, oleHeader.length);

    const res = extractWordDocumentText(merged, "evidence.doc");
    expect(res.format).toBe("doc_binary");
    expect(res.readabilityStatus).toBe("readable");
    expect(res.text).toContain("المادة (104) من قانون الإثبات اليمني");
  });
});

describe("Advisor structured legal formatter & grounded prompt", () => {
  it("parses headings, statutory article blockquotes, lists, bold inline text, and notices", () => {
    const sample = `### الخلاصة القانونية
ميعاد الاستئناف **ستون يوماً** من تاريخ استلام نسخة الحكم.

### السند القانوني ونص المادة
> **المادة (276) من قانون المرافعات اليمني:** «ميعاد الاستئناف ستون يوماً ما لم ينص القانون على خلاف ذلك.»

### الشرح والتطبيق العملي
- يبدأ الميعاد من اليوم التالي لتسلم نسخة الحكم.
- يمتد الميعاد إذا صادف آخر يوم عطلة رسمية.

### الخطوة العملية الموصى بها
1. استلام صورة الحكم المختومة فوراً.
2. قيد عريضة الاستئناف قبل فوات المدة.

⚠️ تنبيه دقة مرجعية: يرجى مراجعة الأصل الرسمي.`;

    const blocks = parseAdvisorMessageBlocks(sample);
    expect(blocks.filter((b) => b.type === "heading")).toHaveLength(4);
    const quote = blocks.find((b) => b.type === "quote");
    expect(quote?.type).toBe("quote");
    if (quote?.type === "quote") {
      expect(quote.lines[0]).toContain("المادة (276)");
    }
    expect(blocks.some((b) => b.type === "ul")).toBe(true);
    expect(blocks.some((b) => b.type === "ol")).toBe(true);
    expect(blocks.some((b) => b.type === "notice")).toBe(true);

    const segs = parseInlineBoldSegments("ميعاد الاستئناف **ستون يوماً** نظاماً.");
    expect(segs).toEqual([
      { text: "ميعاد الاستئناف ", bold: false },
      { text: "ستون يوماً", bold: true },
      { text: " نظاماً.", bold: false },
    ]);
  });

  it("instructs the advisor in RAG contextBlock to quote exact article text and explain it intelligently", () => {
    const rag = retrieveUnifiedProjectKnowledge({
      query: "ما هو ميعاد الاستئناف في قانون المرافعات اليمني؟",
      includeStaticOfficial: true,
      topK: 5,
    });
    expect(rag.contextBlock).toContain("### الخلاصة القانونية");
    expect(rag.contextBlock).toContain("### السند القانوني ونص المادة");
    expect(rag.contextBlock).toContain("### الشرح والتطبيق العملي");
    expect(rag.contextBlock).toContain("### الخطوة العملية الموصى بها");
  });
});

describe("Approved Yemeni official sources, 2020-2025 amendments, and Sana'a/Aden divergences", () => {
  it("registers all 6 official Yemeni legal source tiers", () => {
    expect(APPROVED_YEMENI_LEGAL_SOURCES.length).toBeGreaterThanOrEqual(6);
    expect(APPROVED_YEMENI_LEGAL_SOURCES.some((s) => s.id === "official-gazette")).toBe(true);
    expect(APPROVED_YEMENI_LEGAL_SOURCES.some((s) => s.id === "supreme-court-tech")).toBe(true);
  });

  it("detects Sana'a/Aden divergences across anti-usury, investment 2025, court fees 2025, and currency", () => {
    const ribaDiv = detectSanaaAdenDivergences("حكم الفوائد البنكية والربا في القروض التجارية");
    expect(ribaDiv.some((d) => d.id === "div-riba-banking-2023")).toBe(true);

    const invDiv = detectSanaaAdenDivergences("تراخيص قانون الاستثمار 2025 والسجل التجاري");
    expect(invDiv.some((d) => d.id === "div-investment-2025")).toBe(true);

    const feesDiv = detectSanaaAdenDivergences("حساب الرسوم القضائية عند قيد الدعوى 2025");
    expect(feesDiv.some((d) => d.id === "div-court-fees-2025")).toBe(true);

    const currDiv = detectSanaaAdenDivergences(
      "الوفاء بالدين بالريال الإلكتروني أو الطبعة الجديدة",
    );
    expect(currDiv.some((d) => d.id === "div-currency-settlement-2024")).toBe(true);
  });

  it("injects Sana'a baseline and Aden divergence prompt warnings in both RAG pipelines", () => {
    const courtRag = retrieveVerifiedYemeniStatutes({
      query: "نزاع مصرفي حول فوائد قرض بنكي وشرط الربا",
      category: "تجاري",
    });
    expect(courtRag.divergences.length).toBeGreaterThan(0);
    expect(courtRag.divergencePromptBlock).toContain(
      "⚠️ ملاحظة الاختلاف التشريعي (صنعاء مقابل عدن):",
    );
    expect(courtRag.statuteMatches.some((s) => s.id === "riba-1")).toBe(true);

    const advisorRag = retrieveUnifiedProjectKnowledge({
      query: "ما حكم الفوائد البنكية في قانون منع المعاملات الربوية بصنعاء؟",
      includeStaticOfficial: true,
      topK: 6,
    });
    expect(advisorRag.divergences.length).toBeGreaterThan(0);
    expect(advisorRag.contextBlock).toContain("⚠️ ملاحظة الاختلاف التشريعي (صنعاء مقابل عدن):");

    const encoded = encodeAdvisorSourcesHeader(advisorRag.sources);
    const decoded = decodeAdvisorSourcesHeader(encoded);
    expect(decoded.length).toBeGreaterThan(0);
    expect(decoded.some((s) => Boolean(s.officialSource || s.adenDivergenceNote))).toBe(true);
  });

  it("verifies citations referencing newly added Yemeni statutes without false rejections", () => {
    const bundle = retrieveVerifiedYemeniStatutes({
      query: "قانون منع المعاملات الربوية وقانون الاستثمار الجديد وقانون الأحوال الشخصية",
    });
    const sampleResponse =
      "تُطبق المادة (1) من قانون منع المعاملات الربوية (صنعاء)، والمادة (12) من قانون الاستثمار الجديد، والمادة (139) أحوال شخصية.";
    const verification = verifyLegalCitations(sampleResponse, bundle.citations);
    expect(verification.unverifiedClaims).toHaveLength(0);
    expect(verification.verifiedCitations.length).toBeGreaterThanOrEqual(3);
  });
});

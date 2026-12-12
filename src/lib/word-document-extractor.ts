import { unzipSync } from "fflate";

export const WORD_FILE_ACCEPT =
  ".doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export type WordDocumentFormat = "docx" | "doc_binary" | "doc_rtf" | "doc_html" | "unknown";

export interface WordExtractionResult {
  text: string;
  format: WordDocumentFormat;
  paragraphsCount: number;
  readabilityStatus: "readable" | "partial" | "unreadable";
  note?: string;
}

const MAX_WORD_BYTES = 25 * 1024 * 1024; // 25 MB
const MAX_XML_ENTRY_BYTES = 20 * 1024 * 1024; // 20 MB per XML part (zip-bomb guard)

const WORD_MIME_TYPES = new Set([
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-word",
]);

export function isWordDocumentFile(file: { name: string; type?: string | null }): boolean {
  const lower = (file.name || "").trim().toLowerCase();
  if (lower.endsWith(".docx") || lower.endsWith(".doc")) return true;
  const mime = (file.type || "").trim().toLowerCase();
  return WORD_MIME_TYPES.has(mime);
}

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : "";
    })
    .replace(/&#(\d+);/g, (_, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : "";
    })
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function normalizeExtractedText(raw: string): string {
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(/\u00a0/g, " ")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function extractTextFromWordXml(xml: string): string {
  // استبعاد النصوص المحذوفة في تتبع التغييرات (<w:del>...</w:del>) حتى لا تلوّث النص القانوني المعتمد
  const withoutDeleted = xml.replace(/<w:del\b[^>]*>[\s\S]*?<\/w:del>/g, "");

  // تحويل فواصل الفقرات والأسطر والجداول إلى رموز نصية واضحة قبل إزالة وسوم XML
  const structured = withoutDeleted
    .replace(/<w:tab\b[^>]*\/>/g, " ")
    .replace(/<w:br\b[^>]*\/>/g, "\n")
    .replace(/<w:cr\b[^>]*\/>/g, "\n")
    .replace(/<\/w:tc>/g, " | ")
    .replace(/<\/w:tr>/g, "\n")
    .replace(/<\/w:p>/g, "\n");

  const stripped = structured.replace(/<[^>]+>/g, "");
  return normalizeExtractedText(decodeXmlEntities(stripped));
}

function isZipSignature(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    (bytes[2] === 0x03 || bytes[2] === 0x05 || bytes[2] === 0x07) &&
    (bytes[3] === 0x04 || bytes[3] === 0x06 || bytes[3] === 0x08)
  );
}

function isOle2Signature(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 8 &&
    bytes[0] === 0xd0 &&
    bytes[1] === 0xcf &&
    bytes[2] === 0x11 &&
    bytes[3] === 0xe0 &&
    bytes[4] === 0xa1 &&
    bytes[5] === 0xb1 &&
    bytes[6] === 0x1a &&
    bytes[7] === 0xe1
  );
}

function extractDocxFromZip(bytes: Uint8Array): WordExtractionResult {
  const allowedParts = new Set(["word/document.xml", "word/footnotes.xml", "word/endnotes.xml"]);

  const entries = unzipSync(bytes, {
    filter(file) {
      const name = file.name.toLowerCase();
      if (!allowedParts.has(name)) return false;
      if (file.originalSize > MAX_XML_ENTRY_BYTES) return false;
      return true;
    },
  });

  const decoder = new TextDecoder("utf-8", { fatal: false });
  const sections: string[] = [];

  for (const partName of ["word/document.xml", "word/footnotes.xml", "word/endnotes.xml"]) {
    const matchKey = Object.keys(entries).find((k) => k.toLowerCase() === partName);
    if (!matchKey) continue;
    const rawEntry = entries[matchKey];
    if (!rawEntry || rawEntry.length === 0) continue;
    const xml = decoder.decode(rawEntry);
    const extracted = extractTextFromWordXml(xml);
    if (extracted) sections.push(extracted);
  }

  const combined = normalizeExtractedText(sections.join("\n\n"));
  const paragraphsCount = combined ? combined.split(/\n+/).filter(Boolean).length : 0;

  if (combined.length >= 20) {
    return {
      text: combined,
      format: "docx",
      paragraphsCount,
      readabilityStatus: "readable",
    };
  }

  return {
    text: combined,
    format: "docx",
    paragraphsCount,
    readabilityStatus: combined.length > 0 ? "partial" : "unreadable",
    note: "ملف DOCX لا يحتوي على نص كافٍ قابل للاستخراج (قد يحتوي على صور ممسوحة فقط).",
  };
}

function decodeWindows1256Bytes(bytes: Uint8Array): string {
  try {
    return new TextDecoder("windows-1256", { fatal: false }).decode(bytes);
  } catch {
    return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  }
}

function extractRtfText(rawRtf: string): WordExtractionResult {
  // إزالة مجموعات الترويسة والخطوط والصور في RTF
  let cleaned = rawRtf;
  for (const skipGroup of [
    "fonttbl",
    "colortbl",
    "stylesheet",
    "info",
    "pict",
    "object",
    "listtable",
    "listoverridetable",
    "header",
    "footer",
  ]) {
    const re = new RegExp(`\\{\\\\\\*?\\\\${skipGroup}\\b[^{}]*(?:\\{[^{}]*\\}[^{}]*)*\\}`, "gi");
    cleaned = cleaned.replace(re, "");
  }

  cleaned = cleaned
    .replace(/\\par\b\s?/gi, "\n")
    .replace(/\\line\b\s?/gi, "\n")
    .replace(/\\tab\b\s?/gi, " ");

  // فك ترميز رموز Unicode في RTF (\u1575?)
  cleaned = cleaned.replace(/\\u(-?\d+)\??/g, (_, numStr: string) => {
    let code = Number.parseInt(numStr, 10);
    if (!Number.isFinite(code)) return "";
    if (code < 0) code += 65536;
    return code >= 32 ? String.fromCharCode(code) : "";
  });

  // فك ترميز البايتات الست عشرية المتتالية وفق ترميز Windows-1256 للعربية (\'xx)
  cleaned = cleaned.replace(/(?:\\'[0-9a-fA-F]{2})+/g, (match) => {
    const hexPairs = match.match(/[0-9a-fA-F]{2}/g) ?? [];
    const buf = new Uint8Array(hexPairs.map((h) => Number.parseInt(h, 16)));
    return decodeWindows1256Bytes(buf);
  });

  // إزالة أوامر التحكم والأقواس المتبقية
  cleaned = cleaned
    .replace(/\\[~_-]/g, " ")
    .replace(/\\[a-zA-Z]+-?\d*\s?/g, "")
    .replace(/[{}]/g, "");

  const text = normalizeExtractedText(cleaned);
  const paragraphsCount = text ? text.split(/\n+/).filter(Boolean).length : 0;

  return {
    text,
    format: "doc_rtf",
    paragraphsCount,
    readabilityStatus: text.length >= 20 ? "readable" : text.length > 0 ? "partial" : "unreadable",
  };
}

function extractHtmlDocText(rawHtml: string): WordExtractionResult {
  const withoutScripts = rawHtml
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<\/(?:p|div|li|tr|h[1-6]|blockquote)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:td|th)>/gi, " | ")
    .replace(/<[^>]+>/g, "");

  const text = normalizeExtractedText(decodeXmlEntities(withoutScripts));
  const paragraphsCount = text ? text.split(/\n+/).filter(Boolean).length : 0;

  return {
    text,
    format: "doc_html",
    paragraphsCount,
    readabilityStatus: text.length >= 20 ? "readable" : text.length > 0 ? "partial" : "unreadable",
  };
}

const OLE_METADATA_NOISE_RE =
  /^(?:Root Entry|WordDocument|1Table|0Table|Data|SummaryInformation|DocumentSummaryInformation|CompObj|MsoDataStore|ObjectPool|Normal|Heading\s*\d*|Times New Roman|Arial|Calibri|Tahoma|Simplified Arabic|Traditional Arabic|Courier New|Cambria|Default Paragraph Font|Table Normal|No List|Hyperlink|Microsoft Word|Word\.Document\.\d+|MSWordDoc|bjbj)$/i;

function isReadableLegalChar(code: number): boolean {
  if (code === 0x09 || code === 0x0a || code === 0x0d || code === 0x20) return true;
  // Arabic & Arabic Presentation Forms
  if (code >= 0x0600 && code <= 0x06ff) return true;
  if (code >= 0x0750 && code <= 0x077f) return true;
  if (code >= 0xfb50 && code <= 0xfdff) return true;
  if (code >= 0xfe70 && code <= 0xfefc) return true;
  // Basic printable ASCII
  if (code >= 0x21 && code <= 0x7e) return true;
  // Common punctuation & quotes
  if (code === 0x00ab || code === 0x00bb || code === 0x2013 || code === 0x2014) return true;
  if (code === 0x2018 || code === 0x2019 || code === 0x201c || code === 0x201d || code === 0x2022) {
    return true;
  }
  return false;
}

function hasMeaningfulArabicOrWords(segment: string): boolean {
  const trimmed = segment.trim();
  if (trimmed.length < 4) return false;
  if (OLE_METADATA_NOISE_RE.test(trimmed)) return false;
  const arabicChars = (trimmed.match(/[\u0600-\u06FF]/g) ?? []).length;
  if (arabicChars >= 3) return true;
  const latinWords = (trimmed.match(/[A-Za-z]{3,}/g) ?? []).length;
  return latinWords >= 3 && trimmed.length >= 16;
}

function extractLegacyBinaryDocText(bytes: Uint8Array): WordExtractionResult {
  // مسح مقاطع UTF-16LE في ملفات Word 97-2003 الثنائية (حيث تُخزن النصوص العربية عادةً بترميز UTF-16LE)
  const segments: string[] = [];
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let current = "";

  const flushCurrent = () => {
    if (!current) return;
    const parts = current
      .replace(/\r/g, "\n")
      .split(/\n+/)
      .map((line) => line.replace(/[ \t]{2,}/g, " ").trim())
      .filter(hasMeaningfulArabicOrWords);
    for (const line of parts) {
      if (segments[segments.length - 1] !== line) {
        segments.push(line);
      }
    }
    current = "";
  };

  for (let i = 0; i + 1 < bytes.length; i += 2) {
    const code = view.getUint16(i, true);
    if (isReadableLegalChar(code)) {
      current += code === 0x0d ? "\n" : String.fromCharCode(code);
    } else {
      flushCurrent();
    }
  }
  flushCurrent();

  let combined = normalizeExtractedText(segments.join("\n"));

  // مسار بديل لملفات .doc القديمة بترميز Windows-1256 أحادي البايت إذا لم توجد مقاطع UTF-16LE كافية
  if (combined.length < 40) {
    const win1256 = decodeWindows1256Bytes(bytes);
    let sanitized = "";
    for (let i = 0; i < win1256.length; i += 1) {
      const code = win1256.charCodeAt(i);
      const isCtrl =
        (code >= 0 && code <= 8) ||
        code === 11 ||
        code === 12 ||
        (code >= 14 && code <= 31) ||
        code === 13;
      sanitized += isCtrl ? "\n" : win1256[i];
    }
    const fallbackLines = sanitized
      .split("\n")
      .map((s) => s.replace(/[ \t]{2,}/g, " ").trim())
      .filter(
        (s) => (s.match(/[\u0600-\u06FF]/g) ?? []).length >= 5 && !OLE_METADATA_NOISE_RE.test(s),
      );
    const fallbackText = normalizeExtractedText(fallbackLines.join("\n"));
    if (fallbackText.length > combined.length) {
      combined = fallbackText;
    }
  }

  const paragraphsCount = combined ? combined.split(/\n+/).filter(Boolean).length : 0;

  if (combined.length >= 40) {
    return {
      text: combined,
      format: "doc_binary",
      paragraphsCount,
      readabilityStatus: "readable",
      note: "تم استخراج النص من ملف Word قديم (.doc). يُنصح بمراجعة سريعة أو الحفظ بصيغة .docx لأفضل تنسيق.",
    };
  }

  return {
    text: combined,
    format: "doc_binary",
    paragraphsCount,
    readabilityStatus: combined.length > 0 ? "partial" : "unreadable",
    note: "تعذّر استخراج نص كامل من ملف .doc القديم؛ يُفضّل إعادة حفظه بصيغة .docx من Word لضمان دقة 100%.",
  };
}

/**
 * استخراج النص القانوني العربي من ملفات Word (.docx و .doc) داخل المتصفح بأمان كامل
 * دون الاعتماد على مكتبات خادم أو WASM، مع كشف الصيغة الفعلية من ترويسة الملف.
 */
export function extractWordDocumentText(
  bytes: Uint8Array,
  _fileName?: string,
): WordExtractionResult {
  if (!bytes || bytes.length === 0) {
    return {
      text: "",
      format: "unknown",
      paragraphsCount: 0,
      readabilityStatus: "unreadable",
      note: "الملف فارغ.",
    };
  }

  if (bytes.length > MAX_WORD_BYTES) {
    return {
      text: "",
      format: "unknown",
      paragraphsCount: 0,
      readabilityStatus: "unreadable",
      note: "حجم الملف يتجاوز الحد المسموح (25 ميجابايت).",
    };
  }

  // 1. ملف DOCX حقيقي (أو .doc مخزّن فعلياً بصيغة ZIP/OOXML)
  if (isZipSignature(bytes)) {
    try {
      return extractDocxFromZip(bytes);
    } catch {
      return {
        text: "",
        format: "docx",
        paragraphsCount: 0,
        readabilityStatus: "unreadable",
        note: "تعذّر فك حزمة ملف DOCX؛ تأكد أن الملف غير تالف وغير محمي بكلمة مرور.",
      };
    }
  }

  // 2. فحص الترويسة النصية (RTF أو HTML محفوظ بامتداد .doc)
  const headText = new TextDecoder("utf-8", { fatal: false })
    .decode(bytes.subarray(0, Math.min(bytes.length, 512)))
    .trimStart();

  if (headText.startsWith("{\\rtf")) {
    const fullAscii = new TextDecoder("latin1", { fatal: false }).decode(bytes);
    return extractRtfText(fullAscii);
  }

  if (/^(?:<!doctype\s+html|<html|<meta|<body|mime-version:)/i.test(headText)) {
    const fullHtml = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    return extractHtmlDocText(fullHtml);
  }

  // 3. ملف Word 97-2003 الثنائي (OLE2)
  if (isOle2Signature(bytes)) {
    return extractLegacyBinaryDocText(bytes);
  }

  // 4. محاولة أخيرة كنص UTF-8 خام إذا حُفظ نص عادي بامتداد .doc
  const plain = normalizeExtractedText(new TextDecoder("utf-8", { fatal: false }).decode(bytes));
  if (plain.length >= 20 && (plain.match(/[\u0600-\u06FFA-Za-z]/g) ?? []).length >= 10) {
    return {
      text: plain,
      format: "doc_binary",
      paragraphsCount: plain.split(/\n+/).filter(Boolean).length,
      readabilityStatus: "readable",
    };
  }

  return {
    text: "",
    format: "unknown",
    paragraphsCount: 0,
    readabilityStatus: "unreadable",
    note: "صيغة الملف غير مدعومة؛ يرجى رفع ملف Word بصيغة .docx أو .doc.",
  };
}

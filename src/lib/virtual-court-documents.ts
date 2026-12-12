import type {
  EvidenceReadabilityStatus,
  ExtractedDocumentEntities,
} from "@/lib/virtual-court-types";

export const INSPECTION_LIMITS_NOTICE =
  "حدود الفحص الذكي: يقتصر الفحص الآلي على قراءة النصوص الرقمية أو المرئية واستخلاص التواريخ والمبالغ والتناقضات الظاهرية فقط. يُمنع الاعتماد على الذكاء الاصطناعي وحده لإثبات صحة الأختام أو التواقيع اليدوية أو الجزم بوقوع تزوير، وتُحال أي حالة اشتباه أو حاجة لمضاهاة الخطوط والفحص المادي إلى المحامي المختص والخبرة الجنائية.";

export const MAX_COURT_ATTACHMENT_BYTES = 10 * 1024 * 1024;

export function decodeBase64ToBytes(dataUrlOrBase64: string): Uint8Array {
  const clean = dataUrlOrBase64.replace(/^data:[^;]+;base64,/, "").trim();
  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(clean, "base64"));
  }
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function extractDigitalPdfText(pdfBytes: Uint8Array): Promise<{
  text: string;
  pageCount: number;
  readabilityStatus: EvidenceReadabilityStatus;
}> {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(pdfBytes);
  const result = await extractText(pdf, { mergePages: true });
  const rawText = Array.isArray(result.text) ? result.text.join("\n") : String(result.text || "");
  const cleanText = rawText.split("\0").join("").replace(/\s+/g, " ").trim();
  const meaningfulChars = cleanText.replace(/[^\p{L}\p{N}]/gu, "").length;

  let readabilityStatus: EvidenceReadabilityStatus;
  if (meaningfulChars >= 25) {
    readabilityStatus = "digital_readable";
  } else if (meaningfulChars > 0) {
    readabilityStatus = "unclear_or_partial";
  } else {
    readabilityStatus = "scanned_image";
  }

  return {
    text: rawText.trim(),
    pageCount: result.totalPages ?? 1,
    readabilityStatus,
  };
}

export function extractLocalEntities(text: string): ExtractedDocumentEntities {
  const source = text || "";

  const dateMatches = Array.from(
    new Set([
      ...(source.match(/\b\d{4}[/-]\d{1,2}[/-]\d{1,2}\b/g) || []),
      ...(source.match(/\b\d{1,2}[/-]\d{1,2}[/-]\d{4}\b/g) || []),
      ...(source.match(/(?:14|20)\d{2}\s*[هـم]?(?=$|[\s،.؛:)\]])/g) || []),
    ]),
  ).slice(0, 12);

  const amountMatches = Array.from(
    new Set(
      source.match(
        /\d[\d,.]*\s*(?:ريال\s*يمني|ريال\s*سعودي|ريال|دولار|ر\.ي|ر\.س|\$|USD|YER|SAR)(?=$|[\s،.؛:)\]])/gi,
      ) || [],
    ),
  ).slice(0, 12);

  const nameMatches = Array.from(
    new Set(
      Array.from(
        source.matchAll(
          /(?:المدعي|المدعى عليه|المؤجر|المستأجر|البائع|المشتري|الشاهد|الأستاذ|المحامي|السيد|الأخ)\s*[:/]?\s*([\u0600-\u06FF]{2,}(?:\s+[\u0600-\u06FF]{2,}){1,3})/g,
        ),
      )
        .map((m) => m[1]?.trim())
        .filter((v): v is string => Boolean(v)),
    ),
  ).slice(0, 10);

  let documentType = "مستند قانوني";
  if (/بصيرة|بيع|أرض|عقار/.test(source)) documentType = "وثيقة / بصيرة عقارية";
  else if (/إيجار|مستأجر|مؤجر/.test(source)) documentType = "عقد إيجار";
  else if (/سند|قبض|حوالة|شيك|مخالصة/.test(source)) documentType = "سند مالي / إيصال";
  else if (/حكم|قرار|محكمة/.test(source)) documentType = "محرر قضائي";

  return {
    dates: dateMatches,
    amounts: amountMatches,
    names: nameMatches,
    documentType,
  };
}

export function detectDocumentContradictions(
  documentText: string,
  caseFacts: string,
  entities: ExtractedDocumentEntities,
): string[] {
  const doc = (documentText || "").trim();
  const facts = (caseFacts || "").trim();
  if (!doc || !facts) return [];

  const contradictions: string[] = [];

  if (
    /خالص|تم السداد بالكامل|مخالصة|أبرأ ذمته|استلم كامل/.test(doc) &&
    /لم يسدد|تخلف عن السداد|مماطلة|مدين|لم يدفع/.test(facts)
  ) {
    contradictions.push(
      "تعارض جوهري: المستند يتضمن ما يفيد السداد أو المخالصة بينما وقائع الدعوى تدفع بعدم السداد.",
    );
  }

  if (/باطل|ملغى|مفسوخ|لاغي/.test(doc) && /ساري|ملزم|نافذ/.test(facts)) {
    contradictions.push(
      "تعارض محتمل: وردت في المستند عبارات تشير إلى الفسخ أو الإلغاء خلافاً لما ورد في الوقائع من سريان العقد.",
    );
  }

  const factYears = new Set(facts.match(/\b(?:19|20|14)\d{2}\b/g) || []);
  const docYears = Array.from(new Set(doc.match(/\b(?:19|20|14)\d{2}\b/g) || []));
  if (factYears.size > 0 && docYears.length > 0) {
    const mismatchYears = docYears.filter((y) => !factYears.has(y));
    if (mismatchYears.length > 0 && docYears.every((y) => !factYears.has(y))) {
      contradictions.push(
        `تباين في التواريخ: ورد في المستند تاريخ (${docYears.join("، ")}) يختلف عن السنوات المذكورة في صحيفة الدعوى (${Array.from(factYears).join("، ")}).`,
      );
    }
  }

  const factNums = new Set((facts.match(/\b\d[\d,]{2,}\b/g) || []).map((n) => n.replace(/,/g, "")));
  const docNums = (doc.match(/\b\d[\d,]{2,}\b/g) || []).map((n) => n.replace(/,/g, ""));
  if (factNums.size > 0 && entities.amounts.length > 0 && docNums.length > 0) {
    const overlap = docNums.some((n) => factNums.has(n));
    if (!overlap) {
      contradictions.push(
        `تباين في المبالغ: المبالغ الظاهرة في المستند (${entities.amounts.join("، ")}) لا تطابق الأرقام الواردة في وقائع الدعوى.`,
      );
    }
  }

  return contradictions;
}

export function detectHumanForensicRequirement(text: string, mimeType: string): boolean {
  const combined = `${text || ""} ${mimeType || ""}`;
  if (mimeType.startsWith("image/")) return true;
  return /تزوير|مزور|توقيع|بصمة|ختم|تعميد|مضاهاة|أصل/.test(combined);
}

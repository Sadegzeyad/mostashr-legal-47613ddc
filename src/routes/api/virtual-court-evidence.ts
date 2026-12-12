import { createFileRoute } from "@tanstack/react-router";
import { getRequestUserId } from "@/lib/request-user.server";
import {
  AiGatewayError,
  callLovableGatewayJson,
  checkSlidingRateLimit,
  getClientRateLimitKey,
  getIdempotentResult,
  setIdempotentResult,
} from "@/lib/lovable-ai-gateway";
import {
  INSPECTION_LIMITS_NOTICE,
  MAX_COURT_ATTACHMENT_BYTES,
  decodeBase64ToBytes,
  detectDocumentContradictions,
  detectHumanForensicRequirement,
  extractDigitalPdfText,
  extractLocalEntities,
} from "@/lib/virtual-court-documents";
import { loadServerAiSettings } from "@/lib/ai-server-config";
import { extractWordDocumentText, isWordDocumentFile } from "@/lib/word-document-extractor";
import type {
  EvidenceInspectionResult,
  EvidenceReadabilityStatus,
  ExtractedDocumentEntities,
} from "@/lib/virtual-court-types";

type EvidenceRequestBody = {
  idempotencyKey?: string;
  caseFacts?: string;
  fileName: string;
  mimeType: string;
  base64: string;
};

function decodeTextBytes(bytes: Uint8Array, fileName: string): string {
  let content = new TextDecoder("utf-8").decode(bytes);
  if (content.includes("\uFFFD")) {
    try {
      content = new TextDecoder("windows-1256").decode(bytes);
    } catch {
      // keep utf8 output
    }
  }
  if (fileName.toLowerCase().endsWith(".rtf")) {
    content = content
      .replace(/\\par[d]?/g, "\n")
      .replace(/\{\*?\\[^}]+\}|\\[a-z]+\d*\s?|[{}]/g, "")
      .trim();
  }
  return content.replace(/\r\n/g, "\n").trim();
}

export const Route = createFileRoute("/api/virtual-court-evidence")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const userId = await getRequestUserId(request);
          if (!userId) {
            return new Response(
              JSON.stringify({
                ok: false,
                error: "يرجى تسجيل الدخول لفحص المستندات المرفقة في المحكمة الافتراضية.",
                code: "auth_required",
                retryable: false,
              }),
              {
                status: 401,
                headers: {
                  "Content-Type": "application/json",
                  "Cache-Control": "no-store",
                },
              },
            );
          }

          const clientKey = getClientRateLimitKey(request);
          const userRate = checkSlidingRateLimit(`ev:user:${userId}`, 20, 60_000);
          const ipRate = checkSlidingRateLimit(`ev:ip:${clientKey}`, 20, 60_000);
          if (!userRate.allowed || !ipRate.allowed) {
            const retryAfterSec = Math.max(userRate.retryAfterSec, ipRate.retryAfterSec);
            return new Response(
              JSON.stringify({
                ok: false,
                error: `تم تجاوز الحد المؤقت لفحص المستندات. يرجى الانتظار ${retryAfterSec} ثانية.`,
                retryable: true,
                code: "rate_limited",
              }),
              {
                status: 429,
                headers: {
                  "Content-Type": "application/json",
                  "Retry-After": String(retryAfterSec),
                },
              },
            );
          }

          const body = (await request.json()) as EvidenceRequestBody;
          if (!body?.fileName || !body?.base64) {
            return new Response(
              JSON.stringify({
                ok: false,
                error: "بيانات المستند المرفق غير مكتملة.",
                retryable: false,
              }),
              { status: 400, headers: { "Content-Type": "application/json" } },
            );
          }

          const scopedIdempotencyKey = body.idempotencyKey
            ? `${userId}:${body.idempotencyKey}`
            : undefined;
          const cached = getIdempotentResult<Record<string, unknown>>(scopedIdempotencyKey);
          if (cached) {
            return new Response(JSON.stringify(cached), {
              headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
            });
          }

          const bytes = decodeBase64ToBytes(body.base64);
          if (bytes.byteLength > MAX_COURT_ATTACHMENT_BYTES) {
            return new Response(
              JSON.stringify({
                ok: false,
                error: "حجم الملف يتجاوز الحد الأقصى المسموح به (10 ميجابايت).",
                retryable: false,
              }),
              { status: 413, headers: { "Content-Type": "application/json" } },
            );
          }

          const lowerName = body.fileName.toLowerCase();
          const mimeType = (body.mimeType || "").toLowerCase();
          const caseFacts = body.caseFacts || "";

          // 1. Text files (.txt, .md, .csv, .rtf, text/*) — zero AI cost
          if (mimeType.startsWith("text/") || /\.(txt|md|csv|rtf|log)$/i.test(lowerName)) {
            const extractedText = decodeTextBytes(bytes, body.fileName);
            const entities = extractLocalEntities(extractedText);
            const contradictions = detectDocumentContradictions(extractedText, caseFacts, entities);
            const result: EvidenceInspectionResult = {
              id: `ev_${Date.now()}`,
              fileName: body.fileName,
              mimeType: body.mimeType || "text/plain",
              readabilityStatus: extractedText.length >= 15 ? "text_file" : "unclear_or_partial",
              extractedText: extractedText.slice(0, 6000),
              entities,
              contradictions,
              legalNotes:
                contradictions.length > 0
                  ? `تم استخلاص النص رقمياً ورصد ${contradictions.length} تناقض/تباين ظاهري مع وقائع الدعوى.`
                  : "تم استخلاص النص الرقمي بنجاح، وتخضع الحجية القانونية لتقييم المحكمة وأصل التوقيع.",
              inspectionLimits: INSPECTION_LIMITS_NOTICE,
              requiresHumanExpert: detectHumanForensicRequirement(extractedText, mimeType),
              aiAnalysisStatus: "local_text_only",
              createdAt: new Date().toISOString(),
            };
            const payload = { ok: true, inspection: result };
            setIdempotentResult(scopedIdempotencyKey, payload);
            return new Response(JSON.stringify(payload), {
              headers: { "Content-Type": "application/json" },
            });
          }

          // 1b. Word documents (.doc, .docx) — extracted via zero-WASM OOXML/RTF/OLE2 extractor
          if (isWordDocumentFile({ name: body.fileName, type: body.mimeType })) {
            const wordRes = extractWordDocumentText(bytes, body.fileName);
            const entities = extractLocalEntities(wordRes.text);
            const contradictions = detectDocumentContradictions(wordRes.text, caseFacts, entities);
            const inspection: EvidenceInspectionResult = {
              id: `ev_${Date.now()}`,
              fileName: body.fileName,
              mimeType:
                body.mimeType ||
                (lowerName.endsWith(".doc")
                  ? "application/msword"
                  : "application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
              readabilityStatus:
                wordRes.readabilityStatus === "readable"
                  ? "digital_readable"
                  : wordRes.readabilityStatus === "partial"
                    ? "unclear_or_partial"
                    : "scanned_image",
              extractedText: wordRes.text.slice(0, 6000),
              entities,
              contradictions,
              legalNotes:
                wordRes.readabilityStatus === "readable"
                  ? contradictions.length > 0
                    ? `تم استخلاص نص مستند Word (${wordRes.paragraphsCount} فقرة) ورصد ${contradictions.length} تناقض ظاهري مع وقائع الدعوى.`
                    : `تم استخلاص نص مستند Word (${wordRes.paragraphsCount} فقرة) وفحص التواريخ والمبالغ بنجاح، مع بقاء الحجية لأصل المحرر المعتمد.`
                  : wordRes.note ||
                    "النص المستخرج من ملف Word محدود أو غير واضح؛ يرجى إعادة حفظه بصيغة .docx أو إرفاق صورة واضحة.",
              inspectionLimits: INSPECTION_LIMITS_NOTICE,
              requiresHumanExpert: detectHumanForensicRequirement(wordRes.text, mimeType),
              aiAnalysisStatus: "local_text_only",
              createdAt: new Date().toISOString(),
            };
            const payload = { ok: true, inspection };
            setIdempotentResult(scopedIdempotencyKey, payload);
            return new Response(JSON.stringify(payload), {
              headers: { "Content-Type": "application/json" },
            });
          }

          // 2. PDF processing via unpdf — strictly differentiates digital text vs scanned PDFs
          if (mimeType === "application/pdf" || lowerName.endsWith(".pdf")) {
            const pdfResult = await extractDigitalPdfText(bytes);
            if (pdfResult.readabilityStatus === "scanned_image") {
              const inspection: EvidenceInspectionResult = {
                id: `ev_${Date.now()}`,
                fileName: body.fileName,
                mimeType: "application/pdf",
                readabilityStatus: "scanned_image",
                extractedText: "",
                entities: {
                  dates: [],
                  amounts: [],
                  names: [],
                  documentType: "ملف PDF مصور (بدون نص رقمي)",
                },
                contradictions: [],
                legalNotes: `هذا الملف (${pdfResult.pageCount} صفحة) عبارة عن صور ممسوحة ضوئياً لا تحتوي على طبقة نصية رقمية؛ لم يدّعِ النظام قراءة محتواه الداخلي. يرجى إرفاق صورة واضحة للصفحة المستهدفة أو عرض الأصل على محامٍ مختص.`,
                inspectionLimits: INSPECTION_LIMITS_NOTICE,
                requiresHumanExpert: true,
                aiAnalysisStatus: "local_text_only",
                createdAt: new Date().toISOString(),
              };
              const payload = { ok: true, inspection };
              setIdempotentResult(scopedIdempotencyKey, payload);
              return new Response(JSON.stringify(payload), {
                headers: { "Content-Type": "application/json" },
              });
            }

            const entities = extractLocalEntities(pdfResult.text);
            const contradictions = detectDocumentContradictions(
              pdfResult.text,
              caseFacts,
              entities,
            );
            const inspection: EvidenceInspectionResult = {
              id: `ev_${Date.now()}`,
              fileName: body.fileName,
              mimeType: "application/pdf",
              readabilityStatus: pdfResult.readabilityStatus,
              extractedText: pdfResult.text.slice(0, 6000),
              entities,
              contradictions,
              legalNotes:
                pdfResult.readabilityStatus === "digital_readable"
                  ? `تم استخراج النص الرقمي من ملف PDF (${pdfResult.pageCount} صفحة) وفحص التواريخ والمبالغ والتناقضات الظاهرية.`
                  : "النص المستخرج من ملف PDF جزئي أو محدود الوضوح، ويلزم مراجعة الأصل أو رفع صورة واضحة.",
              inspectionLimits: INSPECTION_LIMITS_NOTICE,
              requiresHumanExpert: detectHumanForensicRequirement(
                pdfResult.text,
                "application/pdf",
              ),
              aiAnalysisStatus: "local_text_only",
              createdAt: new Date().toISOString(),
            };
            const payload = { ok: true, inspection };
            setIdempotentResult(scopedIdempotencyKey, payload);
            return new Response(JSON.stringify(payload), {
              headers: { "Content-Type": "application/json" },
            });
          }

          // 3. Images — Real Vision analysis via Lovable AI Gateway (never fabricated)
          if (mimeType.startsWith("image/") || /\.(png|jpe?g|webp|gif)$/i.test(lowerName)) {
            const { runtime, prompts } = await loadServerAiSettings();
            const imageUrl = body.base64.startsWith("data:")
              ? body.base64
              : `data:${mimeType || "image/jpeg"};base64,${body.base64}`;

            const visionInstructions = `${prompts.courtEvidenceVisionPrompt}

قواعد الإخراج الصارمة:
- انقل النص المقروء فقط ولا تخترع أي عبارة أو تاريخ غير مرئي بوضوح.
- قيّم مستوى الوضوح: "scanned_image" (مقروء جيداً) أو "unclear_or_partial" (ضبابي أو جزئي أو مقطوع).
- استخرج التواريخ والمبالغ والأسماء ونوع المستند.
- قارن البيانات الظاهرة بوقائع الدعوى لرصد أي تناقض ظاهري.
- يُمنع منعاً باتاً الجزم بصحة الأختام أو التوقيعات اليدوية أو إثبات التزوير.

أرجع JSON فقط:
{
  "readabilityStatus": "scanned_image" | "unclear_or_partial",
  "extractedText": "string",
  "entities": { "dates": ["string"], "amounts": ["string"], "names": ["string"], "documentType": "string" },
  "contradictions": ["string"],
  "legalNotes": "string"
}`;

            const { data } = await callLovableGatewayJson<{
              readabilityStatus?: EvidenceReadabilityStatus;
              extractedText?: string;
              entities?: Partial<ExtractedDocumentEntities>;
              contradictions?: string[];
              legalNotes?: string;
            }>({
              task: "vision",
              instructions: visionInstructions,
              input: [
                {
                  role: "user",
                  content: [
                    {
                      type: "input_text",
                      text: `اسم الملف: ${body.fileName}\nملخص وقائع الدعوى للمقارنة:\n${caseFacts.slice(0, 1200) || "غير مرفق"}`,
                    },
                    { type: "input_image", image_url: imageUrl },
                  ],
                },
              ],
              runtime,
              temperature: 0.1,
            });

            const extractedText = (data.extractedText || "").trim();
            const localEntities = extractLocalEntities(extractedText);
            const entities: ExtractedDocumentEntities = {
              dates:
                Array.isArray(data.entities?.dates) && data.entities.dates.length > 0
                  ? data.entities.dates
                  : localEntities.dates,
              amounts:
                Array.isArray(data.entities?.amounts) && data.entities.amounts.length > 0
                  ? data.entities.amounts
                  : localEntities.amounts,
              names:
                Array.isArray(data.entities?.names) && data.entities.names.length > 0
                  ? data.entities.names
                  : localEntities.names,
              documentType: data.entities?.documentType || localEntities.documentType,
            };

            const mergedContradictions = Array.from(
              new Set([
                ...(Array.isArray(data.contradictions) ? data.contradictions : []),
                ...detectDocumentContradictions(extractedText, caseFacts, entities),
              ]),
            );

            const inspection: EvidenceInspectionResult = {
              id: `ev_${Date.now()}`,
              fileName: body.fileName,
              mimeType: body.mimeType || "image/jpeg",
              readabilityStatus:
                data.readabilityStatus === "unclear_or_partial"
                  ? "unclear_or_partial"
                  : "scanned_image",
              extractedText: extractedText.slice(0, 6000),
              entities,
              contradictions: mergedContradictions,
              legalNotes:
                (data.legalNotes || "").trim() ||
                "تم فحص الصورة بصرياً واستخلاص بياناتها الظاهرية مع بقاء صحة الأختام والتواقيع خاضعة للفحص البشري والخبرة.",
              inspectionLimits: INSPECTION_LIMITS_NOTICE,
              requiresHumanExpert: true,
              aiAnalysisStatus: "analyzed",
              createdAt: new Date().toISOString(),
            };

            const payload = { ok: true, inspection };
            setIdempotentResult(scopedIdempotencyKey, payload);
            return new Response(JSON.stringify(payload), {
              headers: { "Content-Type": "application/json" },
            });
          }

          return new Response(
            JSON.stringify({
              ok: false,
              error:
                "نوع الملف غير مدعوم. الأنواع المدعومة: ملفات Word (.docx / .doc)، صور المستندات، والملفات النصية.",
              retryable: false,
            }),
            { status: 400, headers: { "Content-Type": "application/json" } },
          );
        } catch (err) {
          if (err instanceof AiGatewayError) {
            return new Response(
              JSON.stringify({
                ok: false,
                error: err.message,
                code: err.code,
                retryable: err.retryable,
                aiAnalysisStatus: "failed",
              }),
              { status: err.status, headers: { "Content-Type": "application/json" } },
            );
          }
          return new Response(
            JSON.stringify({
              ok: false,
              error: err instanceof Error ? err.message : "تعذّر فحص المستند المرفق.",
              retryable: true,
              aiAnalysisStatus: "failed",
            }),
            { status: 500, headers: { "Content-Type": "application/json" } },
          );
        }
      },
    },
  },
});

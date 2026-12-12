/**
 * مستخرج نصوص ملفات PDF يعمل عبر مكتبة unpdf دون الحاجة لمفاتيح خارجية أو كود محلي معقّد.
 */
export interface PdfExtractionResult {
  text: string;
  totalPages: number;
}

export async function extractPdfTextFromArrayBuffer(
  buffer: ArrayBuffer,
): Promise<PdfExtractionResult> {
  if (!buffer || buffer.byteLength === 0) {
    throw new Error("ملف PDF فارغ أو غير صالح.");
  }

  try {
    const unpdf = await import("unpdf");
    const uint8 = new Uint8Array(buffer);
    const result = await unpdf.extractText(uint8, { mergePages: false });
    const pages = Array.isArray(result.text)
      ? result.text
      : typeof result.text === "string"
        ? [result.text]
        : [];
    const mergedText = pages.join("\n\n=== فاصل صفحة ===\n\n");
    return {
      text: mergedText,
      totalPages: Number(result.totalPages || pages.length || 1),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (/password|encrypted/i.test(msg)) {
      throw new Error("ملف PDF محمي بكلمة مرور ولا يمكن استخراج نصه تلقائياً.");
    }
    throw new Error(`تعذّر استخراج النص من ملف PDF${msg ? `: ${msg}` : "."}`);
  }
}

import { describe, expect, it, vi } from "vitest";
import { advisorAttachmentSchema, validateAdvisorAttachmentFile, isOwnedAdvisorAttachmentPath } from "@/lib/advisor-attachments";
import { buildAdvisorMediaMessages, parseOwnedAdvisorAttachments, detectAdvisorFileType } from "@/lib/advisor-attachments.server";
import { createClient } from "@supabase/supabase-js";
vi.mock("@/lib/pdf-extractor", () => ({ extractPdfTextFromArrayBuffer: async () => ({ text: "نص الدعوى المرفقة", totalPages: 1 }) }));
const attachment = { path: "owner/advisor/file.pdf", name: "claim.pdf", mimeType: "application/pdf" as const, size: 16 };
function testBlob(bytes: Uint8Array): Blob {
  const copy = new Uint8Array(bytes);
  const blob = new Blob([copy.buffer]);
  Object.defineProperty(blob, "arrayBuffer", { value: async () => copy.buffer });
  return blob;
}

describe("advisor attachment constraints and media", () => {
  it("accepts a 10MB PDF and rejects any larger file", () => {
    expect(validateAdvisorAttachmentFile({ size: 10 * 1024 * 1024, type: "application/pdf" })).toBeNull();
    expect(validateAdvisorAttachmentFile({ size: 10 * 1024 * 1024 + 1, type: "application/pdf" })).toContain("10MB");
    expect(advisorAttachmentSchema.safeParse({ ...attachment, size: 10 * 1024 * 1024 + 1 }).success).toBe(false);
  });
  it("accepts JPEG PNG WebP and PDF but rejects scripts and empty files", () => {
    for (const type of ["image/jpeg", "image/png", "image/webp", "application/pdf"]) expect(validateAdvisorAttachmentFile({ size: 100, type })).toBeNull();
    expect(validateAdvisorAttachmentFile({ size: 100, type: "image/svg+xml" })).not.toBeNull();
    expect(validateAdvisorAttachmentFile({ size: 0, type: "application/pdf" })).not.toBeNull();
  });
  it("only permits the signed-in owner's advisor paths", () => {
    expect(isOwnedAdvisorAttachmentPath(attachment.path, "owner")).toBe(true);
    expect(() => parseOwnedAdvisorAttachments([attachment], "other")).toThrow("لا يخص حسابك");
    for (const path of ["owner/advisor/../other.pdf", "owner/advisor/%2e.pdf", "https://evil.example/file"]) expect(isOwnedAdvisorAttachmentPath(path, "owner")).toBe(false);
  });
  it("checks actual file signatures, not the claimed extension", () => {
    expect(detectAdvisorFileType(new TextEncoder().encode("%PDF-1.7 test"))).toBe("application/pdf");
    expect(detectAdvisorFileType(new TextEncoder().encode("<script>test"))).toBeNull();
  });
  it("extracts PDF before inference and keeps evidence separate from the original question", async () => {
    const client = createClient("https://example.test", "publishable");
    const bucket = client.storage.from("consultations");
    vi.spyOn(bucket, "download").mockResolvedValue({ data: testBlob(new TextEncoder().encode("%PDF-1.7 fixture")), error: null });
    vi.spyOn(client.storage, "from").mockReturnValue(bucket);
    const messages = await buildAdvisorMediaMessages([{ role: "user", content: "ما الحكم؟", attachments: [attachment] }], client);
    expect(messages[0]?.content).toBe("ما الحكم؟");
    expect(messages[0]?.parts[1]).toEqual({ text: expect.stringContaining("نص الدعوى المرفقة") });
  });
  it("passes images as multimodal bytes and rejects files exceeding 10MB on the server", async () => {
    const client = createClient("https://example.test", "publishable");
    const image = { ...attachment, path: "owner/advisor/image.jpg", mimeType: "image/jpeg" as const };
    const bucket = client.storage.from("consultations");
    const download = vi.spyOn(bucket, "download").mockResolvedValue({ data: testBlob(new Uint8Array([255, 216, 255, 1])), error: null });
    vi.spyOn(client.storage, "from").mockReturnValue(bucket);
    const messages = await buildAdvisorMediaMessages([{ role: "user", content: "حلل الصورة", attachments: [image] }], client);
    expect(messages[0]?.parts[1]).toEqual({ inlineData: { mimeType: "image/jpeg", data: "/9j/AQ==" } });
    download.mockResolvedValue({ data: new Blob([new Uint8Array(10 * 1024 * 1024 + 1)]), error: null });
    await expect(buildAdvisorMediaMessages([{ role: "user", content: "حلل", attachments: [image] }], client)).rejects.toThrow("10MB");
  });
});
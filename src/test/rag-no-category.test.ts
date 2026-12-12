import { describe, expect, it } from "vitest";
import { retrieveRelevantKnowledge } from "@/lib/rag-engine";

describe("RAG retrieval uses title and content only", () => {
  it("finds a source without a category and omits category from the context", () => {
    const result = retrieveRelevantKnowledge("حجية الورقة الرسمية", [
      { id: "a", title: "قانون الإثبات", category: null, content: "الورقة الرسمية حجة على الكافة.", file_url: null, source_type: null, chunks_count: 1, indexed: true, created_at: null },
    ]);
    expect(result.matches[0]?.sourceId).toBe("a");
    expect(result.contextBlock).toContain("[مرجع RAG #1 — قانون الإثبات]");
  });
});

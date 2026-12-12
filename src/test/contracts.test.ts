import { describe, expect, it } from "vitest";
import {
  AUDITED_YEMENI_CONTRACTS,
  escapeContractText,
  filterContracts,
  type ContractTemplate,
  CONTENT_ROW_DEFAULTS,
} from "@/lib/contracts-data";
import { YEMENI_STATUTE_ARTICLES } from "@/lib/yemeni-legal-rag";
import {
  VIRTUAL_COURT_BENCHMARK_SCENARIOS,
  matchBenchmarkScenario,
} from "@/lib/virtual-court-types";

const template = (title: string, category: string): ContractTemplate => ({
  ...CONTENT_ROW_DEFAULTS,
  id: title,
  title,
  category,
  type: "contract_template",
  description: "مسودة",
  visible: true,
  file_url: null,
  file_size: null,
  downloads_count: 0,
  created_at: null,
});
const items = [
  template("عقد الإيجار", "عقود المنفعة"),
  template("عقد السَّلَم", "عقود الملكية"),
  template("عقد البيع التجاري", "عقود تجارية"),
];
describe("Contract library", () => {
  it("contains 37 audited Yemeni contract templates with preamble, penalty, and arbitration clauses", () => {
    expect(AUDITED_YEMENI_CONTRACTS.length).toBe(37);
    for (const contract of AUDITED_YEMENI_CONTRACTS) {
      expect(contract.description).toContain("الديباجة الشرعية والقانونية المعتمدة");
      expect(contract.description).toContain("البند الأول — موضوع الاتفاق:");
      expect(contract.description).toContain("البند الثاني");
      expect(contract.description).toContain("الشرط الجزائي");
      expect(contract.description).toContain("قانون التحكيم اليمني");
      expect(contract.description).toContain("محاكم أمانة العاصمة صنعاء");
    }
  });
  it("contains structured Yemeni RAG articles with Supreme Court principles", () => {
    expect(YEMENI_STATUTE_ARTICLES.length).toBeGreaterThanOrEqual(30);
    expect(YEMENI_STATUTE_ARTICLES.every((a) => Boolean(a.supremeCourtPrinciple))).toBe(true);
  });
  it("contains 5 calibrated Yemeni Virtual Court benchmark scenarios", () => {
    expect(VIRTUAL_COURT_BENCHMARK_SCENARIOS.length).toBe(5);
    expect(matchBenchmarkScenario("دعوى شفعة عقارية")?.id).toBe("benchmark-preemption-shufaa");
  });
  it("filters by the selected contract category", () => {
    expect(filterContracts(items, "", "عقود المنفعة").map((x) => x.title)).toEqual(["عقد الإيجار"]);
  });
  it("searches Arabic titles regardless of diacritics and hamza", () => {
    expect(filterContracts(items, "ايجار", "all").map((x) => x.title)).toEqual(["عقد الإيجار"]);
    expect(filterContracts(items, "السلم", "all").map((x) => x.title)).toEqual(["عقد السَّلَم"]);
  });
  it("combines category and query without leaking other results", () => {
    expect(filterContracts(items, "البيع", "عقود المنفعة")).toEqual([]);
  });
  it("escapes stored text rather than executing it in printed documents", () => {
    expect(escapeContractText('<script>alert("x")</script>')).toBe(
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;",
    );
  });
});

describe("Official contract sheet", () => {
  it("adds letterhead, reference, watermark and escapes stored text", async () => {
    const { buildContractDocumentHtml } = await import("@/lib/contracts-data");
    const html = buildContractDocumentHtml(
      { ...template("عقد <b>x</b>", "عقود الملكية"), id: "audited-contract-07", description: "البند الأول — موضوع الاتفاق:\n<script>bad()</script>" },
      { logoSrc: "/platform-logo.png" },
    );
    expect(html).toContain("REF-CONTRACT-07");
    expect(html).toContain("لمكتب المحامي عصام عبدالله مرفق وشركائه");
    expect(html).toContain("مسودة استرشادية");
    expect(html).toContain("size:A4 portrait");
    expect(html).not.toContain("<script>bad()");
    expect(html).not.toContain("<b>x</b>");
  });
});

describe("Audited contract sync", () => {
  it("imports only templates whose title is not already stored", async () => {
    const { missingAuditedContracts, AUDITED_YEMENI_CONTRACTS: all } = await import("@/lib/contracts-data");
    expect(missingAuditedContracts([])).toHaveLength(37);
    const rest = missingAuditedContracts([{ title: ` ${all[0]!.title} ` }]);
    expect(rest).toHaveLength(36);
    expect(rest.every((r) => r.type === "contract_template")).toBe(true);
  });
});

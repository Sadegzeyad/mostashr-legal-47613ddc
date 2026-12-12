import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import {
  ACTIVE_CATALOG_CARD_IDS,
  ACTIVE_SECTION_IDS,
  STATIC_CARDS,
  STATIC_SECTIONS,
} from "@/lib/static-catalog";
import { AUDITED_YEMENI_CONTRACTS } from "@/lib/contracts-data";

export type Section = Tables<"sections">;
export type Card = Tables<"cards">;

const opts = { staleTime: 5 * 60_000, refetchOnWindowFocus: true } as const;

export const DELETED_CARD_IDS = new Set([
  "company_setup",
  "partnership",
  "business_support",
  "arbitration",
  "tribal_converter",
  "case_file",
  "ai_advisor",
  "debt_collection",
  "expats",
  "cheque_checker",
  "estates_calc",
  "compensation_calc",
  "tax_calc",
  "forms",
  "contract_drafting",
  "legal_memo",
  "contract_checker",
  "doc_organizer",
  "template_builder",
  "date_calc",
  "ownership_review",
  "sale_contracts",
  "notarization",
  "property_disputes",
  "appeals",
  "execution",
  "trademarks",
  "business_compliance",
  "guides",
  "glossary",
  "my_cases",
  "invoices",
  "faq",
  "about",
  "prosecution_guide",
]);

export const DELETED_CALCULATOR_IDS = new Set([
  "compensation",
  "tax_grievance",
  "estates_calc",
  "compensation_calc",
  "tax_calc",
]);

export function useAppData() {
  const sections = useQuery({
    queryKey: ["sections"],
    queryFn: async () => {
      const { data, error } = await supabase.from("sections").select("*").order("order_num");
      if (error) throw error;
      const filtered = (data || []).filter((s) => ACTIVE_SECTION_IDS.has(s.id));
      return filtered.length > 0 ? filtered : STATIC_SECTIONS;
    },
    placeholderData: STATIC_SECTIONS,
    ...opts,
  });

  const cards = useQuery({
    queryKey: ["cards"],
    queryFn: async () => {
      const { data, error } = await supabase.from("cards").select("*").order("priority");
      if (error) throw error;

      // دمج التعديلات المحفوظة في قاعدة البيانات فوق البطاقات المعتمدة فقط واستبعاد أي بطاقة أخرى
      const dbMap = new Map(
        (data || [])
          .filter((c) => ACTIVE_CATALOG_CARD_IDS.has(c.id) && !DELETED_CARD_IDS.has(c.id))
          .map((c) => [c.id, c]),
      );

      return STATIC_CARDS.map((sc) => {
        const dbCard = dbMap.get(sc.id);
        if (!dbCard) return sc;
        return {
          ...sc,
          title: dbCard.title || sc.title,
          short_title: dbCard.short_title ?? sc.short_title,
          description: dbCard.description ?? sc.description,
          icon: dbCard.icon || sc.icon,
          priority: dbCard.priority ?? sc.priority,
          visible: dbCard.visible ?? sc.visible,
          hidden: dbCard.hidden ?? sc.hidden,
          // الحفاظ على التقسيم الفعلي (الرئيسية مقابل الحاسبات) والمسارات المعتمدة
          section_id: sc.section_id,
          action: sc.action,
        };
      })
        .filter((c) => c.visible !== false && !c.hidden)
        .sort((a, b) => (a.priority ?? 1) - (b.priority ?? 1));
    },
    placeholderData: STATIC_CARDS.filter((c) => c.visible !== false && !c.hidden),
    ...opts,
  });

  const contracts = useQuery({
    queryKey: ["contracts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("content")
        .select("*")
        .eq("type", "contract_template")
        .eq("visible", true)
        .order("created_at")
        .order("title");
      if (error) throw error;
      if (!data || data.length === 0) return AUDITED_YEMENI_CONTRACTS;
      const existingTitles = new Set(data.map((item) => (item.title ?? "").trim()));
      const supplemental = AUDITED_YEMENI_CONTRACTS.filter(
        (item) => !existingTitles.has((item.title ?? "").trim()),
      );
      return [...data, ...supplemental];
    },
    placeholderData: AUDITED_YEMENI_CONTRACTS,
    ...opts,
  });

  return {
    contracts: contracts.data ?? AUDITED_YEMENI_CONTRACTS,
    contractsLoading: contracts.isLoading,
    contractsError: contracts.isError,
    refetchContracts: contracts.refetch,
    sections: sections.data ?? STATIC_SECTIONS,
    cards: cards.data ?? STATIC_CARDS,
    isLoading: sections.isLoading || cards.isLoading,
    isError: sections.isError || cards.isError,
    refetch: () => {
      void sections.refetch();
      void cards.refetch();
    },
  };
}

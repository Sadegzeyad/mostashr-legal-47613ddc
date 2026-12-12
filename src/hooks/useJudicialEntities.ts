import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  SANA_JUDICIAL_ENTITIES,
  mapDbRowToJudicialEntity,
  type JudicialEntity,
  type JudicialEntityDbRow,
} from "@/lib/courts-and-rights-data";

export interface JudicialEntitiesQueryResult {
  entities: JudicialEntity[];
  isLoading: boolean;
  isError: boolean;
  isUsingFallback: boolean;
  fallbackReason: "error" | "empty_db" | null;
  refetch: () => void;
}

export function useJudicialEntities(): JudicialEntitiesQueryResult {
  const query = useQuery({
    queryKey: ["judicial-entities-public"],
    staleTime: 2 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("judicial_entities")
        .select("*")
        .eq("is_published", true)
        .eq("is_archived", false)
        .order("order_num", { ascending: true });

      if (error) {
        throw error;
      }

      return ((data ?? []) as JudicialEntityDbRow[]).map(mapDbRowToJudicialEntity);
    },
  });

  if (query.isError) {
    return {
      entities: SANA_JUDICIAL_ENTITIES.filter((e) => e.isPublished && !e.isArchived),
      isLoading: false,
      isError: true,
      isUsingFallback: true,
      fallbackReason: "error",
      refetch: () => {
        void query.refetch();
      },
    };
  }

  if (query.data && query.data.length > 0) {
    return {
      entities: query.data,
      isLoading: query.isLoading,
      isError: false,
      isUsingFallback: false,
      fallbackReason: null,
      refetch: () => {
        void query.refetch();
      },
    };
  }

  // إذا كانت قاعدة البيانات قيد التحميل أو فارغة قبل الترحيل الأولي
  return {
    entities: query.isLoading
      ? []
      : SANA_JUDICIAL_ENTITIES.filter((e) => e.isPublished && !e.isArchived),
    isLoading: query.isLoading,
    isError: false,
    isUsingFallback: !query.isLoading,
    fallbackReason: query.isLoading ? null : "empty_db",
    refetch: () => {
      void query.refetch();
    },
  };
}

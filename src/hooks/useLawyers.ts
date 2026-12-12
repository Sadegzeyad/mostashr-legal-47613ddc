import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  mapDbRowToLawyer,
  resolveLawyerImageUrl,
  type Lawyer,
  type LawyerDbRow,
} from "@/lib/lawyers-data";

export interface UseLawyersResult {
  lawyers: Lawyer[];
  featuredLawyer: Lawyer | null;
  advisorLawyers: Lawyer[];
  isLoading: boolean;
  isUsingFallback: boolean;
  isError: boolean;
  refetch: () => void;
}

export function useLawyers(): UseLawyersResult {
  const query = useQuery({
    queryKey: ["lawyers-public"],
    staleTime: 1000 * 60 * 5,
    queryFn: async (): Promise<{
      lawyers: Lawyer[];
      fromDatabase: boolean;
    }> => {
      try {
        const { data, error } = await supabase
          .from("lawyers")
          .select("*")
          .eq("is_active", true)
          .order("is_featured", { ascending: false })
          .order("order_num", { ascending: true })
          .order("created_at", { ascending: true });

        if (error) {
          return {
            lawyers: [],
            fromDatabase: false,
          };
        }

        if (!data || data.length === 0) {
          return {
            lawyers: [],
            fromDatabase: false,
          };
        }

        const mapped = await Promise.all(
          (data as LawyerDbRow[]).map(async (row) => {
            const lawyer = mapDbRowToLawyer(row);
            const [resolvedAvatar, resolvedCover] = await Promise.all([
              resolveLawyerImageUrl(lawyer.avatarUrl),
              resolveLawyerImageUrl(lawyer.coverUrl),
            ]);
            return {
              ...lawyer,
              avatarUrl: resolvedAvatar,
              coverUrl: resolvedCover,
            };
          }),
        );

        return {
          lawyers: mapped,
          fromDatabase: true,
        };
      } catch {
        return {
          lawyers: [],
          fromDatabase: false,
        };
      }
    },
  });

  const activeLawyers = query.data?.lawyers ?? [];
  const featuredLawyer = activeLawyers.find((l) => l.isFeatured) ?? activeLawyers[0] ?? null;
  const advisorLawyers = activeLawyers.filter((l) => !featuredLawyer || l.id !== featuredLawyer.id);

  return {
    lawyers: activeLawyers,
    featuredLawyer,
    advisorLawyers,
    isLoading: query.isLoading,
    isUsingFallback: query.data ? !query.data.fromDatabase : false,
    isError: query.isError,
    refetch: () => {
      void query.refetch();
    },
  };
}

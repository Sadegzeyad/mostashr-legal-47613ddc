import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
export type Consultation = Database["public"]["Tables"]["consultations"]["Row"];
export function useConsultations(userId?: string, admin = false) {
  return useQuery({
    queryKey: ["consultations", admin ? "admin" : userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const base = supabase
        .from("consultations")
        .select("*")
        .order("created_at", { ascending: false });
      const { data, error } = await (admin ? base : base.eq("user_id", userId ?? ""));
      if (error) throw error;
      return data;
    },
    refetchInterval: 60_000,
  });
}

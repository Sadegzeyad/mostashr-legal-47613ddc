import { useContext, useState } from "react";
import { QueryClient, QueryClientContext, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AUTH_METHODS_KEY, normalizeAuthMethods } from "@/lib/auth-methods";
export function useAuthMethods() {
  const existing = useContext(QueryClientContext);
  const [fallback] = useState(() => new QueryClient());
  const query = useQuery({ enabled: Boolean(existing), queryKey: [AUTH_METHODS_KEY], queryFn: async () => {
    const { data, error } = await supabase.from("app_settings").select("value").eq("key", AUTH_METHODS_KEY).maybeSingle();
    if (error) throw error;
    return normalizeAuthMethods(data?.value);
  }, refetchInterval: 15000, refetchOnWindowFocus: true }, existing ?? fallback);
  return { methods: normalizeAuthMethods(query.data), ...query };
}

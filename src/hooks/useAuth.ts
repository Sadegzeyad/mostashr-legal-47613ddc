import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!supabase?.auth?.onAuthStateChange) {
      setReady(true);
      return;
    }
    let claimedForUid: string | null = null;
    const tryClaimLegacyIdentity = (nextUser: User | null) => {
      if (!nextUser?.id || claimedForUid === nextUser.id) return;
      if (typeof supabase.rpc !== "function") return;
      claimedForUid = nextUser.id;
      void Promise.resolve(supabase.rpc("claim_legacy_user_identity")).catch(() => undefined);
    };

    const { data } = supabase.auth.onAuthStateChange((_e, s) => {
      const nextUser = s?.user ?? null;
      setUser(nextUser);
      tryClaimLegacyIdentity(nextUser);
    });
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user);
      tryClaimLegacyIdentity(data.user);
      setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  return { user, ready };
}

import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { normalizePhone } from "@/lib/consultation-rules";

export interface UserProfileInfo {
  fullName: string;
  phone: string;
}

export function useUserProfileInfo(): UserProfileInfo {
  const { user } = useAuth();
  const [profilePhone, setProfilePhone] = useState<string>("");

  const metaName =
    ((user?.user_metadata?.["full_name"] ?? user?.user_metadata?.["name"]) as string) || "";
  const metaPhone =
    normalizePhone(((user?.phone ?? user?.user_metadata?.["phone"]) as string) || "") || "";

  useEffect(() => {
    let active = true;
    if (!user?.id) {
      setProfilePhone("");
      return;
    }

    void Promise.resolve(supabase.from("profiles").select("phone").eq("id", user.id).maybeSingle())
      .then(({ data }) => {
        if (!active) return;
        const p = data?.phone ? normalizePhone(String(data.phone)) : "";
        setProfilePhone(p);
      })
      .catch(() => {
        // ignore in offline/mocked tests
      });

    return () => {
      active = false;
    };
  }, [user?.id]);

  return {
    fullName: metaName.trim(),
    phone: profilePhone || metaPhone,
  };
}

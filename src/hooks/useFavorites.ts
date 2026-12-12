import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

const KEY = "almostashar:favorites";
const EVT = "favorites-changed";
const DEFAULT_ITEM_TYPE = "card";

function readLocalFavorites(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(KEY) || "[]");
    if (!Array.isArray(parsed)) return [];
    return Array.from(
      new Set(
        parsed.filter((item): item is string => typeof item === "string" && item.trim().length > 0),
      ),
    );
  } catch {
    return [];
  }
}

function writeLocalFavorites(next: string[]): void {
  if (typeof window === "undefined") return;
  try {
    const unique = Array.from(new Set(next));
    window.localStorage.setItem(KEY, JSON.stringify(unique));
    window.dispatchEvent(new Event(EVT));
  } catch {
    // تجاهل أخطاء مساحة التخزين المحلية
  }
}

export function useFavorites() {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const [ids, setIds] = useState<string[]>([]);
  const [isSynced, setIsSynced] = useState(false);
  const syncedUserRef = useRef<string | null>(null);

  useEffect(() => {
    const syncLocal = () => setIds(readLocalFavorites());
    syncLocal();
    window.addEventListener(EVT, syncLocal);
    window.addEventListener("storage", syncLocal);
    return () => {
      window.removeEventListener(EVT, syncLocal);
      window.removeEventListener("storage", syncLocal);
    };
  }, []);

  // مزامنة سحابية مع جدول user_favorites عند تسجيل الدخول + دمج المفضلة المحلية للزائر تلقائياً
  useEffect(() => {
    if (!userId) {
      syncedUserRef.current = null;
      setIsSynced(false);
      return;
    }

    if (syncedUserRef.current === userId) {
      return;
    }

    let cancelled = false;

    const syncWithCloud = async () => {
      try {
        const localIds = readLocalFavorites();
        const { data, error } = await supabase
          .from("user_favorites")
          .select("item_id, item_type")
          .eq("user_id", userId);

        if (cancelled) return;
        if (error) {
          setIsSynced(false);
          return;
        }

        const cloudIds = (data ?? [])
          .map((row) => row.item_id)
          .filter((item): item is string => typeof item === "string" && item.trim().length > 0);
        const cloudSet = new Set(cloudIds);

        // دمج أي عناصر مفضلة محلية غير موجودة بعد في السحابة داخل حساب المستخدم تلقائياً
        const localOnly = localIds.filter((itemId) => !cloudSet.has(itemId));
        if (localOnly.length > 0) {
          const { error: mergeErr } = await supabase.from("user_favorites").upsert(
            localOnly.map((itemId) => ({
              user_id: userId,
              item_id: itemId,
              item_type: DEFAULT_ITEM_TYPE,
            })),
            { onConflict: "user_id,item_id,item_type", ignoreDuplicates: true },
          );
          if (mergeErr) {
            setIsSynced(false);
          }
        }

        if (cancelled) return;
        const merged = Array.from(new Set([...cloudIds, ...localIds]));
        syncedUserRef.current = userId;
        setIds(merged);
        writeLocalFavorites(merged);
        setIsSynced(true);
      } catch {
        if (!cancelled) {
          setIsSynced(false);
        }
      }
    };

    void syncWithCloud();

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const toggle = useCallback(
    (id: string, itemType: string = DEFAULT_ITEM_TYPE) => {
      const cur = readLocalFavorites();
      const exists = cur.includes(id);
      const next = exists ? cur.filter((x) => x !== id) : [...cur, id];
      setIds(next);
      writeLocalFavorites(next);

      if (!userId) return;

      const syncMutation = exists
        ? supabase.from("user_favorites").delete().eq("user_id", userId).eq("item_id", id)
        : supabase.from("user_favorites").upsert(
            {
              user_id: userId,
              item_id: id,
              item_type: itemType,
            },
            { onConflict: "user_id,item_id,item_type", ignoreDuplicates: true },
          );

      void Promise.resolve(syncMutation)
        .then(({ error }) => {
          if (error) setIsSynced(false);
        })
        .catch(() => {
          setIsSynced(false);
        });
    },
    [userId],
  );

  const has = useCallback((id: string) => ids.includes(id), [ids]);

  return { ids, has, toggle, isSynced };
}

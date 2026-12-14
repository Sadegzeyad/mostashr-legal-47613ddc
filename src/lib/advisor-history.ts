import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import type { AdvisorGroundedSource } from "@/lib/project-knowledge-rag";
import { advisorAttachmentSchema, type AdvisorAttachment } from "@/lib/advisor-attachments";

export type AdvisorMessage = {
  role: "user" | "assistant";
  content: string;
  sources?: AdvisorGroundedSource[];
  attachments?: AdvisorAttachment[];
};

export interface AdvisorSession {
  id: string;
  userId: string | null;
  title: string;
  messages: AdvisorMessage[];
  createdAt: string;
  updatedAt: string;
  syncedCount?: number;
  isRemote?: boolean;
}

const COURT_PREFIX = "[COURT]";
const LEGACY_CHAT_KEY = "almostashar:chat";

export function getAdvisorStorageKey(userId?: string | null): string {
  return `almostashar:advisor_sessions:${userId || "guest"}`;
}

export function buildAdvisorTitle(messages: AdvisorMessage[]): string {
  const firstUser = messages.find((m) => m.role === "user" && m.content.trim());
  const raw = firstUser?.content.trim() || "محادثة مع المستشار";
  return raw.length > 56 ? `${raw.slice(0, 56)}…` : raw;
}

function isUuid(val: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);
}

export function readLocalAdvisorSessions(userId?: string | null): AdvisorSession[] {
  try {
    const key = getAdvisorStorageKey(userId);
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as AdvisorSession[];
    }
    // ترحيل المحادثة القديمة للزائر فقط إذا لم يوجد سجل مسبق
    if (!userId) {
      const legacy = localStorage.getItem(LEGACY_CHAT_KEY);
      if (legacy) {
        const msgs = JSON.parse(legacy) as AdvisorMessage[];
        if (Array.isArray(msgs) && msgs.length > 0) {
          const now = new Date().toISOString();
          const migrated: AdvisorSession = {
            id: `adv_${Date.now()}`,
            userId: null,
            title: buildAdvisorTitle(msgs),
            messages: msgs,
            createdAt: now,
            updatedAt: now,
          };
          writeLocalAdvisorSessions(null, [migrated]);
          localStorage.removeItem(LEGACY_CHAT_KEY);
          return [migrated];
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

export function writeLocalAdvisorSessions(
  userId: string | null | undefined,
  sessions: AdvisorSession[],
): void {
  try {
    const trimmed = [...sessions]
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, 40);
    localStorage.setItem(getAdvisorStorageKey(userId), JSON.stringify(trimmed));
  } catch {
    // ignore storage errors
  }
}

const pendingAdvisorSync = new Map<string, Promise<void>>();

/** يرفع إلى السحابة كل محادثة محفوظة على الجهاز فقط (بما فيها محادثات الزائر قبل تسجيل الدخول). */
export function syncLocalAdvisorSessionsToCloud(userId: string): Promise<void> {
  const inflight = pendingAdvisorSync.get(userId);
  if (inflight) return inflight;
  const run = (async () => {
    const own = readLocalAdvisorSessions(userId);
    const guest = readLocalAdvisorSessions(null);
    const pending = [...own, ...guest].filter(
      (s) => (!s.isRemote || !isUuid(s.id)) && s.messages.some((m) => m.content.trim()),
    );
    for (const session of pending) {
      await saveAdvisorSession(userId, { ...session, userId });
    }
    if (guest.length > 0) writeLocalAdvisorSessions(null, []);
  })()
    .catch(() => undefined)
    .finally(() => pendingAdvisorSync.delete(userId));
  pendingAdvisorSync.set(userId, run);
  return run;
}

export async function loadAdvisorSessions(userId?: string | null): Promise<AdvisorSession[]> {
  if (userId) await syncLocalAdvisorSessionsToCloud(userId);
  const local = readLocalAdvisorSessions(userId);
  if (!userId) return local;

  try {
    const { data: convs, error: convErr } = await supabase
      .from("conversations")
      .select("id, title, created_at, updated_at")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false })
      .limit(30);

    if (convErr || !Array.isArray(convs)) return local;

    const advisorConvs = convs.filter((c) => !String(c.title || "").startsWith(COURT_PREFIX));
    if (advisorConvs.length === 0) return local;

    const ids = advisorConvs.map((c) => c.id);
    const { data: rows } = await supabase
      .from("messages")
      .select("conversation_id, role, content, sources, created_at")
      .in("conversation_id", ids)
      .order("created_at", { ascending: true });

    const byConv = new Map<string, AdvisorMessage[]>();
    if (Array.isArray(rows)) {
      for (const r of rows) {
        if (!r.conversation_id) continue;
        const list = byConv.get(r.conversation_id) ?? [];
        const rawSources = r.sources as { items?: unknown; attachments?: unknown } | null;
        const parsedAttachments = advisorAttachmentSchema.array().safeParse(rawSources?.attachments);
        const parsedSources = Array.isArray(rawSources?.items)
          ? (rawSources.items as AdvisorGroundedSource[])
          : undefined;
        list.push({
          role: r.role === "assistant" ? "assistant" : "user",
          content: String(r.content || ""),
          ...(parsedSources && parsedSources.length > 0 ? { sources: parsedSources } : {}),
          ...(parsedAttachments.success && parsedAttachments.data.length > 0 ? { attachments: parsedAttachments.data } : {}),
        });
        byConv.set(r.conversation_id, list);
      }
    }

    const remoteSessions: AdvisorSession[] = advisorConvs
      .map((c) => {
        const msgs = byConv.get(c.id) ?? [];
        const fallbackLocal = local.find((l) => l.id === c.id);
        const resolvedMsgs = msgs.length > 0 ? msgs : (fallbackLocal?.messages ?? []);
        return {
          id: c.id,
          userId,
          title: c.title || buildAdvisorTitle(resolvedMsgs),
          messages: resolvedMsgs,
          createdAt: c.created_at || new Date().toISOString(),
          updatedAt: c.updated_at || c.created_at || new Date().toISOString(),
          syncedCount: msgs.length,
          isRemote: true,
        };
      })
      .filter((s) => s.messages.length > 0);

    // دمج الجلسات المحلية التي لم تُرفع للسحابة بعد
    const mergedMap = new Map<string, AdvisorSession>();
    for (const s of local) mergedMap.set(s.id, s);
    for (const s of remoteSessions) mergedMap.set(s.id, s);

    const merged = Array.from(mergedMap.values()).sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
    writeLocalAdvisorSessions(userId, merged);
    return merged;
  } catch {
    return local;
  }
}

export async function saveAdvisorSession(
  userId: string | null | undefined,
  session: AdvisorSession,
): Promise<AdvisorSession> {
  const now = new Date().toISOString();
  const title = session.title || buildAdvisorTitle(session.messages);
  let saved: AdvisorSession = {
    ...session,
    userId: userId ?? null,
    title,
    updatedAt: now,
  };

  if (userId) {
    try {
      let convId = saved.id;
      let syncedCount = saved.syncedCount ?? 0;

      if (!saved.isRemote || !isUuid(convId)) {
        const { data: created, error: createErr } = await supabase
          .from("conversations")
          .insert({
            user_id: userId,
            title,
            updated_at: now,
          })
          .select("id")
          .single();

        if (!createErr && created?.id) {
          const oldId = saved.id;
          convId = created.id;
          saved = { ...saved, id: convId, isRemote: true };
          syncedCount = 0;

          // إزالة المعرف المؤقت إن وجد
          const existing = readLocalAdvisorSessions(userId).filter((s) => s.id !== oldId);
          writeLocalAdvisorSessions(userId, [saved, ...existing]);
        }
      } else {
        await supabase
          .from("conversations")
          .update({ title, updated_at: now })
          .eq("id", convId)
          .eq("user_id", userId);
      }

      if (saved.isRemote && isUuid(convId)) {
        const unsynced = saved.messages.slice(syncedCount).filter((m) => m.content.trim());
        if (unsynced.length > 0) {
          const { error: msgErr } = await supabase.from("messages").insert(
            unsynced.map((m) => ({
              conversation_id: convId,
              role: m.role,
              content: m.content,
              verified_article_ids: m.role === "assistant" ? (m.sources ?? []).filter(s=>s.sourceOrigin === "library_law" && isUuid(s.id)).map(s=>s.id) : [],
              sources: {
                kind: "advisor",
                ...(m.sources?.length ? { items: m.sources } : {}),
                ...(m.attachments?.length ? { attachments: m.attachments } : {}),
              } as unknown as Json,
            })),
          );
          if (!msgErr) {
            saved = { ...saved, syncedCount: saved.messages.length };
          }
        }
      }
    } catch {
      // Fallback safely to local per-user storage
    }
  }

  const current = readLocalAdvisorSessions(userId).filter((s) => s.id !== saved.id);
  writeLocalAdvisorSessions(userId, [saved, ...current]);
  return saved;
}

export async function deleteAdvisorSession(
  userId: string | null | undefined,
  sessionId: string,
): Promise<AdvisorSession[]> {
  const next = readLocalAdvisorSessions(userId).filter((s) => s.id !== sessionId);
  writeLocalAdvisorSessions(userId, next);

  if (userId && isUuid(sessionId)) {
    try {
      await supabase.from("messages").delete().eq("conversation_id", sessionId);
      await supabase.from("conversations").delete().eq("id", sessionId).eq("user_id", userId);
    } catch {
      // ignore remote deletion failure
    }
  }

  return next;
}

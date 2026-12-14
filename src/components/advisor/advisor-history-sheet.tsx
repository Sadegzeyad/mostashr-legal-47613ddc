import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { History, MessageSquarePlus, Search, Trash2, X, Pencil } from "lucide-react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import type { AdvisorSession } from "@/lib/advisor-history";

interface AdvisorHistoryProps {
  sessions: AdvisorSession[];
  activeSessionId: string | null;
  loading: boolean;
  userEmail?: string | null;
  isLoggedIn: boolean;
  onSelect: (session: AdvisorSession) => void;
  onNewChat: () => void;
  onDelete: (sessionId: string) => Promise<void> | void;
  onClose?: () => void;
  onRename?: (session: AdvisorSession, title: string) => Promise<void>;
  busy?: boolean;
}

function formatSessionDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("ar-YE", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export function AdvisorHistoryList({
  sessions,
  activeSessionId,
  loading,
  userEmail,
  isLoggedIn,
  onSelect,
  onNewChat,
  onDelete,
  onClose,
  onRename,
  busy = false,
}: AdvisorHistoryProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [query, setQuery] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.messages.some((m) => m.content.toLowerCase().includes(q)),
    );
  }, [sessions, query]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* الترويسة */}
      <div className="flex items-center justify-between gap-1.5 border-b border-border/70 px-3 py-2.5 sm:px-4 sm:py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <h2 className="truncate text-xs! sm:text-sm! leading-tight! font-extrabold text-foreground">
              محادثاتك
            </h2>
            <span className="text-[11px] font-semibold text-muted-foreground tabular-nums">
              ({sessions.length})
            </span>
          </div>
          <p className="mt-0.5 truncate text-[10px] sm:text-[11px] text-muted-foreground">
            {isLoggedIn ? userEmail || "محفوظ بحسابك" : "محفوظ على جهازك"}
          </p>
        </div>

        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق سجل المحادثات"
            className="grid min-h-[44px] min-w-[44px] sm:min-h-[42px] sm:min-w-[42px] shrink-0 place-items-center rounded-[10px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-primary)]"
          >
            <X className="h-4 w-4 sm:h-5 sm:w-5" />
          </button>
        ) : null}
      </div>

      {/* البحث داخل السجل */}
      <div className="px-2.5 pt-2.5 pb-1.5 sm:px-3.5 sm:pt-3 sm:pb-2">
        <label className="relative block">
          <span className="sr-only">بحث في سجل المحادثات</span>
          <Search className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="بحث في السجل…"
            className="min-h-[40px] w-full rounded-[10px] border border-border/80 bg-background pr-8 pl-2.5 text-[11px] sm:text-xs text-foreground placeholder:text-muted-foreground focus-visible:border-[var(--gold-primary)] focus-visible:outline-none"
          />
        </label>
      </div>

      {!isLoggedIn ? (
        <div className="mx-2.5 mb-2 flex flex-col gap-1 rounded-[10px] bg-[var(--gold-wash)] px-2.5 py-2 text-[10px] sm:mx-3.5 sm:flex-row sm:items-center sm:justify-between sm:text-[11px]">
          <span className="text-muted-foreground leading-snug">سجّل لمزامنة استشاراتك</span>
          <Link
            to="/account"
            className="shrink-0 whitespace-nowrap font-bold text-[var(--gold-primary)] underline-offset-4 hover:underline"
          >
            تسجيل الدخول
          </Link>
        </div>
      ) : null}

      {/* قائمة المحادثات الطولية */}
      <div className="min-h-0 flex-1 overflow-y-auto px-1.5 py-1 sm:px-2">
        {loading ? (
          <div className="space-y-2 p-1.5">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-14 animate-pulse rounded-[10px] bg-muted/60" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-2.5 py-10 text-center">
            <History className="h-7 w-7 text-muted-foreground/50" />
            <p className="mt-2 text-[11px] sm:text-xs font-bold text-foreground">
              {query.trim() ? "لا توجد نتائج" : "لا يوجد سجل بعد"}
            </p>
            <p className="mt-1 text-[10px] sm:text-[11px] leading-snug text-muted-foreground">
              {query.trim() ? "جرّب كلمة بحث أخرى." : "تُحفظ استشاراتك تلقائياً هنا."}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border/50">
            {filtered.map((s, index) => {
              const isActive = activeSessionId === s.id;
              const isConfirming = confirmDeleteId === s.id;
              const sourcesCount = s.messages.reduce((acc, m) => acc + (m.sources?.length ?? 0), 0);

              return (
                <li key={s.id} className="py-1">
                  {index === 0 || formatSessionDate(filtered[index - 1]?.updatedAt ?? "").split("،")[0] !== formatSessionDate(s.updatedAt).split("،")[0] ? <p className="px-2 pb-1 pt-3 text-[11px] font-semibold text-text-gold">{new Date(s.updatedAt).toLocaleDateString("ar-YE", { day: "numeric", month: "long", year: "numeric" })}</p> : null}
                  {editingId === s.id ? <form className="space-y-2 p-2" onSubmit={(event) => { event.preventDefault(); if (!onRename || !newTitle.trim()) return; setSaving(true); setSaveError(""); void onRename(s, newTitle.trim()).then(() => setEditingId(null)).catch(() => setSaveError("تعذّر حفظ الاسم. حاول مجدداً.")).finally(() => setSaving(false)); }}><input autoFocus aria-label="اسم المحادثة" maxLength={120} value={newTitle} onChange={(event) => setNewTitle(event.target.value)} className="min-h-11 w-full rounded-lg border border-border bg-background px-2 text-sm" /><div className="flex gap-2"><button disabled={saving || !newTitle.trim()} className="min-h-10 rounded-lg bg-primary px-3 text-xs text-primary-foreground">حفظ الاسم</button><button type="button" disabled={saving} onClick={() => setEditingId(null)} className="min-h-10 px-2 text-xs">إلغاء</button></div>{saveError ? <p role="alert" className="text-xs text-destructive">{saveError}</p> : null}</form> : null}
                  <div
                    className={`rounded-[10px] px-2 py-2 transition-colors ${
                      isActive ? "bg-[var(--gold-wash)]" : "hover:bg-muted/50"
                    }`}
                  >
                    <div className="flex items-start gap-1">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setConfirmDeleteId(null);
                          onSelect(s);
                        }}
                        className="min-h-[44px] sm:min-h-[40px] min-w-0 flex-1 text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-primary)] rounded-[8px] px-0.5"
                      >
                        <p
                          className={`line-clamp-2 text-sm leading-relaxed break-words ${
                            isActive
                              ? "font-extrabold text-[var(--gold-primary)]"
                              : "font-bold text-foreground"
                          }`}
                        >
                          {s.title}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] text-muted-foreground tabular-nums">
                          <span>{s.messages.length} رسالة</span>
                          {sourcesCount > 0 ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{sourcesCount} مرجع</span>
                            </>
                          ) : null}
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{formatSessionDate(s.updatedAt)}</span>
                        </div>
                      </button>

                      {onRename ? <button type="button" disabled={busy || saving} aria-label={`إعادة تسمية ${s.title}`} onClick={() => { setEditingId(s.id); setNewTitle(s.title); setSaveError(""); }} className="grid h-10 w-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted disabled:opacity-40"><Pencil className="h-3.5 w-3.5" /></button> : null}
                      {!isConfirming ? (
                        <button
                          type="button"
                          disabled={busy || saving}
                          onClick={() => setConfirmDeleteId(s.id)}
                          aria-label={`حذف محادثة ${s.title}`}
                          className="grid h-11 w-11 sm:h-8 sm:w-8 shrink-0 place-items-center rounded-[8px] text-muted-foreground/70 transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </div>

                    {isConfirming ? (
                      <div className="mt-1.5 flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={busy || saving}
                          onClick={() => {
                            setConfirmDeleteId(null);
                            void onDelete(s.id);
                          }}
                          className="min-h-[44px] sm:min-h-[32px] rounded-[8px] bg-destructive px-2.5 text-[10px] font-bold text-destructive-foreground whitespace-nowrap"
                        >
                          تأكيد الحذف
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[44px] sm:min-h-[32px] rounded-[8px] border border-border px-2 text-[10px] font-semibold text-muted-foreground whitespace-nowrap"
                        >
                          إلغاء
                        </button>
                      </div>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* زر المحادثة الجديدة المثبت في الأسفل */}
      <div className="border-t border-border/70 p-2.5 sm:p-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setConfirmDeleteId(null);
            onNewChat();
          }}
          className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-[10px] bg-secondary px-3 text-[11px] sm:text-xs font-extrabold text-secondary-foreground shadow-xs transition-transform active:scale-[0.98] hover:opacity-95 whitespace-nowrap"
        >
          <MessageSquarePlus className="h-4 w-4 shrink-0" />
          <span>محادثة جديدة</span>
        </button>
      </div>
    </div>
  );
}

export function AdvisorHistorySheet({
  open,
  onClose,
  ...rest
}: AdvisorHistoryProps & { open: boolean; onClose: () => void }) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-foreground/40 backdrop-blur-sm" />
        <DialogPrimitive.Content dir="rtl" className="fixed inset-y-0 right-0 z-50 flex h-dvh w-[min(88vw,340px)] flex-col border-l border-border bg-card shadow-2xl outline-none data-[state=open]:animate-in data-[state=open]:slide-in-from-right motion-reduce:animate-none">
          <DialogPrimitive.Title className="sr-only">سجل محادثات المساعد</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">ابحث في استشاراتك السابقة أو ابدأ محادثة جديدة.</DialogPrimitive.Description>
          <AdvisorHistoryList {...rest} onClose={onClose} />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

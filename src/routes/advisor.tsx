import { authJsonHeaders } from "@/lib/auth-headers";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  PanelRight,
  BookOpen,
  Scale,
  ChevronDown,
  ArrowRight,
  X,
  Download,
  History,
  Loader2,
  Plus,
  RefreshCcw,
  Sparkles,
  Square,
} from "lucide-react";
import { downloadText } from "@/components/side-drawer";
import {
  AdvisorHistorySheet,
  AdvisorHistoryList,
} from "@/components/advisor/advisor-history-sheet";
import { AdvisorAssistantCard } from "@/components/advisor/advisor-message-view";
import { AdvisorSourcesSheet } from "@/components/advisor/advisor-sources-sheet";
import { useAuth } from "@/hooks/useAuth";
import {
  buildAdvisorTitle,
  deleteAdvisorSession,
  loadAdvisorSessions,
  saveAdvisorSession,
  type AdvisorMessage,
  type AdvisorSession,
} from "@/lib/advisor-history";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { AdvisorAttachmentView } from "@/components/advisor/advisor-attachment-view";
import { validateAdvisorAttachmentFile, type AdvisorAttachment } from "@/lib/advisor-attachments";
import { compressImageClient } from "@/lib/image-upload";
import {
  AI_EMPTY_ANSWER_USER_MESSAGE,
  normalizeAdvisorMode,
  type AdvisorAnswerMode,
} from "@/lib/ai-config";
import {
  ADVISOR_SOURCES_HEADER,
  decodeAdvisorSourcesHeader,
  type AdvisorGroundedSource,
} from "@/lib/project-knowledge-rag";

const ADVISOR_MODE_STORAGE_KEY = "almostashar_advisor_mode";

const meta = (t: string, d: string) => [
  { title: t },
  { name: "description", content: d },
  { property: "og:title", content: t },
  { property: "og:description", content: d },
  { property: "og:type", content: "website" },
  { name: "twitter:card", content: "summary" },
];

export const Route = createFileRoute("/advisor")({
  head: () => ({
    meta: meta(
      "المستشار الذكي — المُستشار",
      "اسأل المستشار الذكي عن القوانين اليمنية واحصل على إجابة فورية موثقة بنصوص المواد.",
    ),
  }),
  component: Advisor,
});

const QUICK_OFFICIAL_QUESTIONS = [
  "ما هي مواعيد الطعن بالاستئناف والنقض وفق قانون المرافعات اليمني؟",
  "ما حكم الفوائد البنكية والربوية وفق قانون صنعاء وهل يختلف في عدن؟",
  "كيف تُحسب الرسوم القضائية في صنعاء وفق قرار مجلس القضاء 41 لسنة 2025؟",
  "ما أبرز حوافز قانون الاستثمار الجديد 2025 في صنعاء ومزايا السجل التجاري؟",
] as const;

export function Advisor() {
  const { user, ready } = useAuth();
  const userId = user?.id ?? null;

  const [sessions, setSessions] = useState<AdvisorSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [sidebarExpanded, setSidebarExpanded] = useState(true);
  const [awayFromBottom, setAwayFromBottom] = useState(false);
  const scrollArea = useRef<HTMLDivElement>(null);
  const followLatest = useRef(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const [activeSources, setActiveSources] = useState<AdvisorGroundedSource[] | null>(null);
  const [advisorMode, setAdvisorMode] = useState<AdvisorAnswerMode>("citizen");
  useEffect(() => {
    try { setAdvisorMode(normalizeAdvisorMode(window.localStorage.getItem(ADVISOR_MODE_STORAGE_KEY))); } catch { /* optional preference */ }
  }, []);

  const [msgs, setMsgs] = useState<AdvisorMessage[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [attachment, setAttachment] = useState<AdvisorAttachment | null>(null);
  const [uploading, setUploading] = useState(false);
  const [attachmentError, setAttachmentError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  function stopGenerating() {
    abortRef.current?.abort();
  }

  function regenerateLast() {
    if (busy) return;
    let idx = -1;
    for (let k = msgs.length - 1; k >= 0; k--) if (msgs[k]?.role === "user") { idx = k; break; }
    if (idx < 0) return;
    const previous = msgs[idx];
    if (!previous) return;
    const q = previous.content;
    setMsgs(msgs.slice(0, idx));
    setTimeout(() => void send(q, msgs.slice(0, idx), previous.attachments), 0);
  }



  useEffect(() => {
    if (!ready) return;
    let active = true;
    setLoadingHistory(true);
    setMsgs([]);
    setActiveSessionId(null);

    const metaMode = (user?.user_metadata as Record<string, unknown> | undefined)?.["advisor_mode"];
    if (metaMode === "citizen" || metaMode === "lawyer") {
      setAdvisorMode(metaMode);
      try {
        window.localStorage.setItem(ADVISOR_MODE_STORAGE_KEY, metaMode);
      } catch {
        // ignore storage error
      }
    }

    void loadAdvisorSessions(userId).then((loaded) => {
      if (!active) return;
      setSessions(loaded);
      setLoadingHistory(false);
    });

    return () => {
      active = false;
    };
  }, [ready, userId, user?.user_metadata]);

  function handleChangeAdvisorMode(nextMode: AdvisorAnswerMode) {
    setAdvisorMode(nextMode);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(ADVISOR_MODE_STORAGE_KEY, nextMode);
      } catch {
        // ignore
      }
    }
    if (user?.id && supabase?.auth?.updateUser) {
      void Promise.resolve(
        supabase.auth.updateUser({
          data: { advisor_mode: nextMode },
        }),
      ).catch(() => undefined);
    }
  }

  useEffect(() => {
    const area = scrollArea.current;
    if (area && followLatest.current) area.scrollTop = area.scrollHeight;
  }, [msgs, busy]);

  function jumpToLatest() {
    followLatest.current = true;
    setAwayFromBottom(false);
    const area = scrollArea.current;
    if (area) area.scrollTop = area.scrollHeight;
  }

  // إغلاق قائمة الخيارات عند النقر خارجها
  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [menuOpen]);

  // ضبط ارتفاع مربع الكتابة تلقائياً بسلاسة حتى 4 أسطر
  useEffect(() => {
    const el = input.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [text]);

  function startNewChat() {
    if (busy || uploading) return;
    setAttachment(null);
    setAttachmentError("");
    setActiveSessionId(null);
    setMsgs([]);
    setHistoryOpen(false);
    setMenuOpen(false);
    setActiveSources(null);
    input.current?.focus();
  }

  function handleSelectSession(session: AdvisorSession) {
    if (busy || uploading) return;
    setAttachment(null);
    setAttachmentError("");
    setActiveSessionId(session.id);
    setMsgs(session.messages);
    setHistoryOpen(false);
    setMenuOpen(false);
    setActiveSources(null);
  }

  async function handleDeleteSession(sessionId: string) {
    const remaining = await deleteAdvisorSession(userId, sessionId);
    setSessions(remaining);
    if (activeSessionId === sessionId) {
      setActiveSessionId(null);
      setMsgs([]);
    }
  }

  async function persistCompletedTurn(finalMsgs: AdvisorMessage[]) {
    if (finalMsgs.length === 0) return;
    const existing = activeSessionId ? sessions.find((s) => s.id === activeSessionId) : undefined;
    const now = new Date().toISOString();

    const draft: AdvisorSession = existing
      ? {
          ...existing,
          messages: finalMsgs,
          updatedAt: now,
        }
      : {
          id: `adv_${Date.now()}`,
          userId,
          title: buildAdvisorTitle(finalMsgs),
          messages: finalMsgs,
          createdAt: now,
          updatedAt: now,
        };

    const saved = await saveAdvisorSession(userId, draft);
    setActiveSessionId(saved.id);
    setSessions((prev) => {
      const filtered = prev.filter((s) => s.id !== draft.id && s.id !== saved.id);
      return [saved, ...filtered];
    });
  }

  async function uploadAttachment(file: File) {
    setAttachmentError("");
    if (!userId) { setAttachmentError("يرجى تسجيل الدخول لإرفاق الملفات."); return; }
    const invalid = validateAdvisorAttachmentFile(file);
    if (invalid) { setAttachmentError(invalid); return; }
    setUploading(true);
    try {
      const prepared = file.type.startsWith("image/") ? await compressImageClient(file) : file;
      const path = `${userId}/advisor/${crypto.randomUUID()}.${prepared.type === "application/pdf" ? "pdf" : prepared.type.split("/")[1]}`;
      const { error } = await supabase.storage.from("consultations").upload(path, prepared, { contentType: prepared.type, upsert: false });
      if (error) throw new Error("تعذّر رفع المرفق؛ تحقق من اتصالك ثم حاول مجدداً.");
      setAttachment({ path, name: file.name.slice(0, 200), mimeType: prepared.type as AdvisorAttachment["mimeType"], size: prepared.size });
    } catch (error) {
      setAttachmentError(error instanceof Error ? error.message : "تعذّر رفع المرفق.");
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  async function send(overrideQuestion?: string, baseMsgs?: AdvisorMessage[], repeatedAttachments?: AdvisorAttachment[]) {
    const attachments = repeatedAttachments ?? (attachment ? [attachment] : []);
    const q = (overrideQuestion ?? text).trim() || (attachments.length ? "حلّل المرفق من الناحية القانونية اليمنية." : "");
    if (!q || busy || uploading) return;
    followLatest.current = true;
    setAwayFromBottom(false);
    const next: AdvisorMessage[] = [...(baseMsgs ?? msgs), { role: "user", content: q, ...(attachments.length ? { attachments } : {}) }];
    setMsgs([...next, { role: "assistant", content: "" }]);
    setText("");
    setAttachment(null);
    setBusy(true);
    let finalMsgs: AdvisorMessage[] = next;

    try {
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      const r = await fetch("/api/chat", {
        method: "POST",
        signal: ctrl.signal,
        headers: await authJsonHeaders(),
        body: JSON.stringify({
          mode: advisorMode,
          messages: next.map((m) => ({ role: m.role, content: m.content, ...(m.attachments?.length ? { attachments: m.attachments } : {}) })),
        }),
      });
      if (!r.ok || !r.body) {
        const rawErr = (await r.text().catch(() => "")) || "";
        const stripped = rawErr
          .replace(/<[^>]+>/g, " ")
          .replace(/\s+/g, " ")
          .trim();
        const looksHtml = /<!doctype|<html/i.test(rawErr);
        throw new Error(
          looksHtml || !stripped
            ? `تعذر الاتصال بخدمة المستشار (${r.status}). يرجى التحقق من تسجيل الدخول وإعدادات الذكاء الاصطناعي.`
            : stripped.slice(0, 320),
        );
      }
      const groundedSources = decodeAdvisorSourcesHeader(r.headers.get(ADVISOR_SOURCES_HEADER));
      const reader = r.body.getReader();
      const dec = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += dec.decode(value, { stream: true });
        finalMsgs = [
          ...next,
          {
            role: "assistant",
            content: acc,
            ...(groundedSources.length > 0 ? { sources: groundedSources } : {}),
          },
        ];
        setMsgs(finalMsgs);
      }
      if (!acc.trim()) {
        finalMsgs = [
          ...next,
          {
            role: "assistant",
            content: AI_EMPTY_ANSWER_USER_MESSAGE,
            ...(groundedSources.length > 0 ? { sources: groundedSources } : {}),
          },
        ];
        setMsgs(finalMsgs);
      }
      await persistCompletedTurn(finalMsgs);
    } catch (e) {
      if ((e as Error).name === "AbortError") {
        setMsgs(finalMsgs);
        await persistCompletedTurn(finalMsgs);
        return;
      }
      finalMsgs = [
        ...next,
        {
          role: "assistant",
          content: "⚠️ " + ((e as Error).message || "حدث خطأ، حاول مجددًا."),
        },
      ];
      setMsgs(finalMsgs);
      await persistCompletedTurn(finalMsgs);
    } finally {
      abortRef.current = null;
      setBusy(false);
      input.current?.focus();
    }
  }

  const historyProps = {
    sessions,
    activeSessionId,
    loading: loadingHistory,
    userEmail: user?.email,
    isLoggedIn: Boolean(user),
    onSelect: handleSelectSession,
    onNewChat: startNewChat,
    onDelete: handleDeleteSession,
    busy: busy || uploading,
    onRename: async (session: AdvisorSession, title: string) => {
      const saved = await saveAdvisorSession(userId, { ...session, title });
      setSessions((previous) => previous.map((item) => item.id === session.id ? saved : item));
    },
  };

  const inChat = msgs.length > 0;

  return (
    <div className="flex h-[100dvh] overflow-hidden bg-background" dir="rtl">
      {sidebarExpanded ? <aside aria-label="قائمة محادثات المستشار" className="hidden h-full w-72 shrink-0 border-l border-border bg-card lg:flex lg:flex-col print:hidden">
        <div className="flex items-center gap-3 border-b border-border px-5 py-5"><Scale className="h-6 w-6 text-secondary" /><div><p className="font-bold">المُستشار</p><p className="text-xs text-muted-foreground">مساحتك للاستشارات القانونية</p></div></div>
        <div className="min-h-0 flex-1"><AdvisorHistoryList {...historyProps} /></div>
      </aside> : null}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
      <header className="flex shrink-0 items-center justify-between gap-1 border-b border-border/60 bg-card px-2 sm:px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 print:hidden">
        <div className="flex items-center gap-1.5">
          <Button asChild variant="ghost" size="icon" className="h-9 w-9 rounded-full" title="العودة إلى الرئيسية">
            <Link to="/" aria-label="العودة إلى الرئيسية"><ArrowRight className="h-4 w-4" /></Link>
          </Button>
          <button type="button" onClick={() => setSidebarExpanded(!sidebarExpanded)} aria-label={sidebarExpanded ? "طي القائمة الجانبية" : "إظهار القائمة الجانبية"} aria-expanded={sidebarExpanded} className="hidden h-10 w-10 items-center justify-center rounded-xl hover:bg-muted lg:flex"><PanelRight className="h-5 w-5" /></button>
          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            className="flex h-10 w-10 items-center justify-center rounded-xl transition hover:bg-muted lg:hidden"
            aria-label="سجل محادثات المساعد"
          >
            <History className="h-4 w-4 text-muted-foreground" />
          </button>
          {msgs.length > 0 ? (
            <button
              type="button"
              onClick={() =>
                downloadText(
                  "استشارة",
                  msgs.map((m) => `${m.role === "user" ? "أنا" : "المستشار"}: ${m.content}`).join("\n\n"),
                )
              }
              className="flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-muted"
              aria-label="تصدير كنص"
            >
              <Download className="h-4 w-4 text-muted-foreground" />
            </button>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <div role="group" aria-label="وضع الإجابة القانونية" className="inline-flex items-center rounded-full bg-muted p-0.5 text-[11px]">
            {(["citizen", "lawyer"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={advisorMode === mode}
                onClick={() => handleChangeAdvisorMode(mode)}
                className={`rounded-full px-2.5 py-1 font-semibold transition ${advisorMode === mode ? "bg-background text-foreground shadow-xs" : "text-muted-foreground"}`}
              >
                {mode === "citizen" ? "مواطن" : "محامٍ"}
              </button>
            ))}
          </div>
          <span className="text-sm font-bold text-foreground sm:text-base">المستشار الذكي</span>
        </div>
      </header>

      <main className="mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col overflow-hidden px-3 sm:px-8">
        {!inChat ? (
          <div className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-2 py-6 text-center sm:justify-center">
            <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-gold-border bg-gold-wash shadow-sm">
              <Sparkles className="h-8 w-8 text-primary" />
            </div>
            <span className="mb-3 rounded-full border border-border bg-card px-3 py-1 text-[11px] font-semibold text-text-gold">فهم قانوني · مصادر قابلة للمراجعة</span>
            <h1 className="mb-3 text-2xl font-bold leading-relaxed text-foreground sm:text-4xl">سؤالك القانوني،<br /><span className="text-text-gold">بداية الطريق إلى حقك.</span></h1>
            <p className="max-w-md text-sm text-muted-foreground">
              اشرح موقفك أو اطلب نص مادة. راجع المصادر التي يستند إليها الرد قبل اتخاذ أي إجراء.
            </p>
            <div className="mt-6 grid w-full max-w-2xl gap-3 sm:grid-cols-2">
              {QUICK_OFFICIAL_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void send(q)}
                  className="group flex items-start gap-3 rounded-2xl border border-border bg-card px-4 py-4 text-right text-sm leading-6 text-foreground shadow-xs transition hover:border-secondary hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <BookOpen className="mt-1 h-4 w-4 shrink-0 text-secondary" /><span>{q}</span>
                </button>
              ))}
            </div>
            {sessions.length > 0 ? (
              <button
                type="button"
                onClick={() => setHistoryOpen(true)}
                className="mt-4 text-xs text-primary hover:underline"
              >
                استعراض سجل محادثاتك السابقة ({sessions.length})
              </button>
            ) : null}
          </div>
        ) : (
          <div className="relative flex min-h-0 flex-1 flex-col">
            <div className="flex items-center justify-between py-2 print:hidden">
              <button
                type="button"
                onClick={startNewChat}
                className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <Plus className="h-4 w-4" />
                محادثة جديدة
              </button>
            </div>
            <div ref={scrollArea} onScroll={(event) => { const area = event.currentTarget; const away = area.scrollHeight - area.scrollTop - area.clientHeight > 80; followLatest.current = !away; setAwayFromBottom(away); }} className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain py-2 pb-4">
              {msgs.map((m, i) =>
                m.role === "user" ? (
                  <div key={i} className="flex justify-start">
                    <div className="max-w-[90%] whitespace-pre-wrap rounded-2xl rounded-tr-sm border border-border bg-accent px-4 py-3 sm:max-w-[80%] text-[14px] leading-relaxed text-foreground">
                      {m.attachments?.map((item) => <AdvisorAttachmentView key={item.path} attachment={item} />)}
                      {m.content}
                    </div>
                  </div>
                ) : (
                  <div key={i} className="flex flex-col gap-1">
                    {m.content ? (
                      <AdvisorAssistantCard
                        content={m.content}
                        sources={m.sources}
                        onOpenSources={(list) => setActiveSources(list)}
                      />
                    ) : (
                      <div className="flex items-center gap-2 px-1 py-1">
                        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                        <span role="status" className="text-sm text-muted-foreground">أراجع سؤالك ومصادره القانونية…</span>
                      </div>
                    )}
                    {m.content && !(busy && i === msgs.length - 1) ? (
                      <div className="flex items-center gap-1 self-end px-1 print:hidden">
                        {i === msgs.length - 1 ? (
                          <button
                            type="button"
                            onClick={regenerateLast}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground"
                          >
                            <RefreshCcw className="h-3 w-3" /> إعادة
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                ),
              )}
              {busy ? (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={stopGenerating}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1 text-xs"
                  >
                    <Square className="h-3 w-3" /> إيقاف التوليد
                  </button>
                </div>
              ) : null}
              <div ref={end} />
            </div>
            {awayFromBottom ? <button type="button" onClick={jumpToLatest} className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-xs shadow-md"><ChevronDown className="h-4 w-4" />آخر الرد</button> : null}
          </div>
        )}
      </main>

      <div
        className="mx-auto w-full max-w-4xl shrink-0 bg-background px-3 pt-3 sm:px-8 pb-[max(0.75rem,env(safe-area-inset-bottom))] print:hidden"
      >
        <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" aria-label="اختيار مرفق للسؤال" onChange={(event) => { const file = event.target.files?.[0]; if (file) void uploadAttachment(file); }} />
        {attachmentError ? <p role="alert" className="mb-2 text-sm text-destructive">{attachmentError}</p> : null}
        {attachment ? <div className="mb-2 flex items-center gap-2"><AdvisorAttachmentView attachment={attachment} /><Button variant="ghost" size="icon" aria-label="إزالة المرفق" disabled={busy} onClick={() => setAttachment(null)}><X className="h-4 w-4" /></Button></div> : null}
        <div className="flex items-end gap-1 rounded-2xl border border-border bg-card px-2 py-2 shadow-sm focus-within:border-secondary focus-within:ring-2 focus-within:ring-secondary/15">
          <Button
            variant="ghost" size="icon"
            onClick={() => fileInput.current?.click()}
            disabled={busy || uploading}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-background"
            aria-label="إرفاق صورة أو PDF" title="إرفاق صورة أو PDF"
          >
            {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Plus className="h-5 w-5" />}
          </Button>
          <textarea
            ref={input}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send();
              }
            }}
            aria-label="اكتب سؤالك القانوني"
            placeholder="اكتب سؤالك أو تفاصيل موقفك…"
            rows={1}
            dir="rtl"
            className="max-h-32 min-h-[40px] min-w-0 flex-1 resize-none border-0 bg-transparent px-2 py-2 text-base text-foreground outline-hidden placeholder:text-muted-foreground"
          />
          <button
            type="button"
            onClick={() => busy ? stopGenerating() : void send()}
            disabled={!busy && (uploading || (!text.trim() && !attachment))}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-30"
            aria-label={busy ? "إيقاف الإجابة" : "إرسال السؤال"}
          >
            {busy ? <Square className="h-4 w-4" /> : <ArrowUp className="h-5 w-5" />}
          </button>
        </div>
        <p className="mt-2 text-center text-[10px] leading-4 text-muted-foreground">الإجابة استرشادية. تحقق من المصادر واستشر محامياً قبل اتخاذ القرار.</p>
      </div>
      </div>

      <AdvisorHistorySheet open={historyOpen} onClose={() => setHistoryOpen(false)} {...historyProps} />
      <AdvisorSourcesSheet
        open={Boolean(activeSources && activeSources.length > 0)}
        sources={activeSources ?? []}
        onClose={() => setActiveSources(null)}
      />
    </div>
  );
}

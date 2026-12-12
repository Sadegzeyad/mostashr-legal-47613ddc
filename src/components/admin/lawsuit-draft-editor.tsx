import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { FileText, Loader2, Save, Send, Sparkles } from "lucide-react";
import { manageLawsuitDraft } from "@/lib/lawsuit-drafts.functions";
import { Button } from "@/components/ui/button";

export function LawsuitDraftEditor({ requestId }: { requestId: string }) {
  const call = useServerFn(manageLawsuitDraft);
  const [open, setOpen] = useState(false);
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [confirmAction, setConfirmAction] = useState<"generate" | "publish" | null>(null);
  async function run(action: "load" | "generate" | "save" | "publish", confirmed = false) {
    if (busy) return;
    if (action === "generate" && content.trim() && !confirmed) {
      setConfirmAction("generate");
      return;
    }
    setBusy(true); setError(false); setMessage("");
    try {
      const result = await call({ data: { requestId, action, content } });
      setContent(result.content); setMessage(result.message); setOpen(true); setConfirmAction(null);
    } catch (e) { setError(true); setMessage(e instanceof Error ? e.message : "تعذر إتمام العملية."); }
    finally { setBusy(false); }
  }
  return <section className="space-y-3 border-t border-border pt-3">
    <Button variant="outline" disabled={busy} onClick={() => void run("load")}><FileText />مسودة المحامي الداخلية</Button>
    {open && <>
      <label className="block space-y-2 text-xs font-bold">مسودة الصياغة<textarea aria-label="مسودة الصياغة الداخلية" value={content} onChange={e => { setContent(e.target.value); setConfirmAction(null); }} rows={12} className="w-full rounded-md border border-input bg-background p-3 text-foreground leading-relaxed" /></label>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" disabled={busy} onClick={() => void run("generate")}>{busy ? <Loader2 className="animate-spin" /> : <Sparkles />}توليد مسودة العريضة بالذكاء الاصطناعي</Button>
        <Button variant="outline" disabled={busy || !content.trim()} onClick={() => void run("save")}><Save />حفظ داخلي</Button>
        <Button variant="outline" disabled={busy || !content.trim()} onClick={() => setConfirmAction("publish")}><Send />اعتماد ومشاركة مع العميل</Button>
      </div>
      {confirmAction === "generate" && <div className="flex flex-wrap items-center gap-2"><span className="text-xs">استبدال النص الحالي بمسودة جديدة؟</span><Button disabled={busy} onClick={() => void run("generate", true)}>تأكيد الاستبدال</Button><Button variant="ghost" onClick={() => setConfirmAction(null)}>إلغاء</Button></div>}
      {confirmAction === "publish" && <div className="flex flex-wrap items-center gap-2"><span className="text-xs">هل راجعت الصياغة وتوافق على إتاحتها للعميل؟</span><Button disabled={busy} onClick={() => void run("publish", true)}>تأكيد الاعتماد</Button><Button variant="ghost" onClick={() => setConfirmAction(null)}>إلغاء</Button></div>}
    </>}
    {message && <p role={error ? "alert" : "status"} className={error ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>{message}</p>}
  </section>;
}
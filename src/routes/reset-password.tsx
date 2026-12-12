import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Lock, CheckCircle2, AlertCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "تعيين كلمة مرور جديدة — المُستشار" },
      {
        name: "description",
        content: "إعادة تعيين كلمة المرور لحسابك في منصة المُستشار القانونية.",
      },
      { property: "og:title", content: "تعيين كلمة مرور جديدة — المُستشار" },
      {
        property: "og:description",
        content: "إعادة تعيين كلمة المرور لحسابك في منصة المُستشار القانونية.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((e) => {
      if (e === "PASSWORD_RECOVERY" || e === "SIGNED_IN") setReady(true);
    });
    supabase.auth.getSession().then(({ data: d }) => d.session && setReady(true));
    return () => data.subscription.unsubscribe();
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (password.length < 6) return setMsg({ ok: false, text: "كلمة المرور ٦ خانات على الأقل." });
    if (password !== confirm) return setMsg({ ok: false, text: "كلمتا المرور غير متطابقتين." });
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return setMsg({ ok: false, text: "تعذّر تحديث كلمة المرور. اطلب رابطًا جديدًا." });
    setMsg({ ok: true, text: "تم تعيين كلمة المرور بنجاح." });
    setTimeout(() => void navigate({ to: "/account", replace: true }), 1200);
  };

  return (
    <div className="mx-auto max-w-md p-4 pb-28 pt-10">
      <form
        onSubmit={submit}
        className="space-y-3 rounded-2xl border border-[var(--gold-border)] bg-card p-6 shadow-sm"
      >
        <div className="flex items-center gap-2 pb-2">
          <Lock className="h-5 w-5 text-[var(--gold-primary)]" />
          <h1 className="text-lg font-black">تعيين كلمة مرور جديدة</h1>
        </div>
        {!ready && (
          <p className="text-xs text-muted-foreground">
            افتح هذه الصفحة من رابط الاستعادة المرسل إلى بريدك الإلكتروني.
          </p>
        )}
        {msg && (
          <div
            className={`flex items-center gap-2 rounded-xl p-3 text-xs ${msg.ok ? "bg-emerald-500/10 text-emerald-700" : "bg-destructive/10 text-destructive"}`}
          >
            {msg.ok ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
            <span>{msg.text}</span>
          </div>
        )}
        <input
          type="password"
          dir="ltr"
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="كلمة المرور الجديدة"
          className="h-11 w-full rounded-xl border border-[var(--gold-border)] bg-[var(--bg-input)] px-3 text-sm outline-none"
        />
        <input
          type="password"
          dir="ltr"
          required
          minLength={6}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="تأكيد كلمة المرور"
          className="h-11 w-full rounded-xl border border-[var(--gold-border)] bg-[var(--bg-input)] px-3 text-sm outline-none"
        />
        <button
          type="submit"
          disabled={busy || !ready}
          className="h-11 w-full rounded-xl bg-[var(--gold-primary)] text-sm font-bold text-primary-foreground disabled:opacity-50"
        >
          {busy ? "جارٍ الحفظ..." : "حفظ كلمة المرور"}
        </button>
      </form>
    </div>
  );
}

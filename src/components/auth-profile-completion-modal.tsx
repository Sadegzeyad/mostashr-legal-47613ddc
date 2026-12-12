import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { requiresSocialProfileCompletion } from "@/lib/auth-methods";
import { isPhoneIdentifier, normalizePhone } from "@/lib/consultation-rules";
import { Button } from "@/components/ui/button";
export function AuthProfileCompletionModal() {
  const { user } = useAuth(); const qc = useQueryClient();
  const provider = user?.app_metadata?.["provider"];
  const social = provider === "google" || provider === "apple";
  const profile = useQuery({ queryKey: ["social-profile-completion", user?.id], enabled: Boolean(user && social), queryFn: async () => {
    if (!user) return null;
    const { data, error } = await supabase.from("profiles").select("full_name,email,phone").eq("id", user.id).maybeSingle();
    if (error) throw error; return data;
  } });
  const metadataName = String(user?.user_metadata?.["full_name"] ?? user?.user_metadata?.["name"] ?? "");
  const [name, setName] = useState(""); const [phone, setPhone] = useState(""); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  useEffect(() => { setName(profile.data?.full_name ?? metadataName); setPhone(""); setError(""); }, [profile.data?.full_name, metadataName, user?.id]);
  if (!user || !social || profile.isPending || (!profile.isError && !requiresSocialProfileCompletion(provider, profile.data?.phone))) return null;
  async function save(e: React.FormEvent) {
    e.preventDefault(); if (!user || busy) return;
    if (!name.trim()) { setError("الاسم الكامل مطلوب."); return; }
    if (!isPhoneIdentifier(phone)) { setError("رقم الجوال يجب أن يتكون من ٩ أرقام ويبدأ بالرقم ٧."); return; }
    setBusy(true); setError("");
    try {
      const value = { id: user.id, full_name: name.trim(), email: user.email ?? null, phone: normalizePhone(phone) };
      const { data, error: err } = await supabase.from("profiles").upsert(value).select("full_name,email,phone").single();
      if (err || !data) throw new Error(); qc.setQueryData(["social-profile-completion", user.id], data); await qc.invalidateQueries({ queryKey: ["user-profile"] });
    } catch { setError("تعذر حفظ بياناتك؛ أعد المحاولة."); } finally { setBusy(false); }
  }
  return <div className="fixed inset-0 z-[10000] grid place-items-center bg-background/90 p-4 backdrop-blur-sm" dir="rtl"><form onSubmit={e => void save(e)} noValidate role="dialog" aria-modal="true" aria-labelledby="completion-title" className="w-full max-w-md space-y-4 rounded-lg border border-gold-border bg-card p-5 shadow-xl"><h2 id="completion-title" className="text-lg font-bold text-text-gold">استكمال بيانات الحساب للانضمام لمنصة المُستشار</h2>{profile.isError ? <><p role="alert" className="text-sm text-destructive">تعذر قراءة بيانات الحساب.</p><Button type="button" onClick={() => void profile.refetch()}>إعادة المحاولة</Button></> : <><label className="block space-y-1 text-sm">الاسم الكامل<input value={name} onChange={e => setName(e.target.value)} className="w-full rounded-lg border border-input bg-background p-3" /></label><label className="block space-y-1 text-sm">البريد الإلكتروني<input readOnly value={user.email ?? profile.data?.email ?? ""} dir="ltr" className="w-full rounded-lg border border-input bg-background p-3 text-muted-foreground" /></label><label className="block space-y-1 text-sm">رقم الجوال<div className="flex items-center gap-2" dir="ltr"><span className="shrink-0 text-sm">🇾🇪 +967</span><input aria-label="رقم الجوال لاستكمال الحساب" type="tel" inputMode="numeric" maxLength={9} value={phone} onChange={e => { setPhone(e.target.value); setError(""); }} className="min-w-0 flex-1 rounded-lg border border-input bg-background p-3" /></div></label>{error && <p role="alert" className="text-sm text-destructive">{error}</p>}<Button type="submit" disabled={busy} className="w-full">{busy ? "جارٍ الحفظ…" : "حفظ بيانات الحساب"}</Button></>}</form></div>;
}

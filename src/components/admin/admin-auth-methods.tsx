import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuthMethods } from "@/hooks/useAuthMethods";
import { AUTH_METHODS_KEY, type AuthMethods } from "@/lib/auth-methods";
import { Button } from "@/components/ui/button";
import { AdminPanel } from "./admin-ui";
export function AdminAuthMethods() {
  const query = useAuthMethods();
  const qc = useQueryClient();
  const [methods, setMethods] = useState(query.methods);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  useEffect(() => {
    if (query.data) setMethods(query.data);
  }, [query.data]);
  async function save() {
    setBusy(true);
    setFeedback("");
    try {
      const { error } = await supabase
        .from("app_settings")
        .upsert({ key: AUTH_METHODS_KEY, value: methods, updated_at: new Date().toISOString() });
      if (error) throw error;
      qc.setQueryData([AUTH_METHODS_KEY], methods);
      await qc.invalidateQueries({ queryKey: [AUTH_METHODS_KEY] });
      setFeedback("تم حفظ طرق الدخول.");
    } catch {
      setFeedback("تعذر حفظ طرق الدخول؛ تحقق من الصلاحيات ثم أعد المحاولة.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <AdminPanel title="إعدادات المصادقة والدخول">
      <div className="grid gap-2.5 sm:grid-cols-2">
        {(
          Object.entries({
            phone: "تفعيل تسجيل الدخول برقم الهاتف",
            email: "تفعيل تسجيل الدخول بالبريد الإلكتروني",
            google: "تفعيل زر الدخول عبر Google",
            apple: "تفعيل زر الدخول عبر Apple",
          }) as [keyof AuthMethods, string][]
        ).map(([key, label]) => (
          <label
            key={key}
            className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-lg border border-border bg-background px-3 py-2.5 text-sm font-medium transition-colors hover:bg-muted/40"
          >
            <input
              type="checkbox"
              className="size-4 shrink-0 accent-primary"
              checked={methods[key]}
              onChange={(e) => setMethods((prev) => ({ ...prev, [key]: e.target.checked }))}
            />
            <span>{label}</span>
          </label>
        ))}
      </div>
      <Button
        className="mt-4 min-h-[44px] w-full sm:min-h-0 sm:w-auto"
        disabled={busy}
        onClick={() => void save()}
      >
        {busy ? "جارٍ الحفظ…" : "حفظ طرق الدخول"}
      </Button>
      {feedback && (
        <p role="status" className="mt-2 text-xs text-muted-foreground">
          {feedback}
        </p>
      )}
    </AdminPanel>
  );
}

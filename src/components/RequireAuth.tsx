import type { ReactNode } from "react";
import { useAuth } from "@/hooks/useAuth";
import { AuthScreen } from "@/components/AuthScreen";

/** يمنع غير المسجلين من رؤية المحتوى ويعرض شاشة الدخول مكانه، ثم يعود لنفس الصفحة بعد الدخول. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  if (!ready)
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--gold-primary)] border-t-transparent" />
      </div>
    );
  if (!user) return <AuthScreen />;
  return <>{children}</>;
}

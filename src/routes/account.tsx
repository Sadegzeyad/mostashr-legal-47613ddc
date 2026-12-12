import { useState, useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Phone, Calendar, Laptop, Shield } from "lucide-react";
import { User, Lock, Mail, CheckCircle2, AlertCircle, LogOut } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { AuthScreen } from "@/components/AuthScreen";
import { UserOrdersAndConsultationsSection } from "@/routes/my-services";

export const Route = createFileRoute("/account")({
  head: () => ({
    meta: [
      { title: "حسابي — المُستشار" },
      {
        name: "description",
        content: "إدارة الحساب والملف الشخصي وطلباتك واستشاراتك في منصة المُستشار القانونية.",
      },
      { property: "og:title", content: "حسابي — المُستشار" },
      {
        property: "og:description",
        content: "إدارة الحساب والملف الشخصي وطلباتك واستشاراتك في منصة المُستشار القانونية.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AccountPage,
});

function ProfileView() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [profile, setProfile] = useState<{
    full_name: string | null;
    phone: string | null;
    created_at: string | null;
  } | null>(null);
  useEffect(() => {
    if (!user) return;
    void supabase
      .from("profiles")
      .select("full_name, phone, created_at")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => setProfile(data ?? null));
  }, [user]);
  const currentName =
    ((user?.user_metadata?.["full_name"] ?? user?.user_metadata?.["name"]) as string) ||
    profile?.full_name ||
    "";
  const [name, setName] = useState(currentName);
  const [password, setPassword] = useState("");
  const [nameLoading, setNameLoading] = useState(false);
  const [passLoading, setPassLoading] = useState(false);
  const [nameMessage, setNameMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [passMessage, setPassMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [sessions, setSessions] = useState<
    Array<{
      id: string;
      device_label: string | null;
      user_agent: string | null;
      last_seen_at: string;
      expires_at: string;
    }>
  >([]);
  const [globalSigningOut, setGlobalSigningOut] = useState(false);

  useEffect(() => {
    if (!user) return;
    let active = true;
    void (async () => {
      try {
        const { data } = await supabase
          .from("user_sessions")
          .select("id, device_label, user_agent, last_seen_at, expires_at")
          .eq("user_id", user.id)
          .is("revoked_at", null)
          .order("last_seen_at", { ascending: false })
          .limit(20);
        if (active && Array.isArray(data)) {
          setSessions(data);
        }
      } catch {
        // ignore if user_sessions not populated yet
      }
    })();
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (currentName) {
      setName(currentName);
    }
  }, [currentName]);

  const handleUpdateName = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || !user) return;
    setNameLoading(true);
    setNameMessage(null);

    const [authRes, profileRes] = await Promise.all([
      supabase.auth.updateUser({
        data: { full_name: trimmed },
      }),
      supabase
        .from("profiles")
        .update({
          full_name: trimmed,
        })
        .eq("id", user.id),
    ]);

    if (authRes.error || profileRes.error) {
      setNameMessage({
        type: "error",
        text: "تعذّر حفظ الاسم ومزامنته مع الملف الشخصي. حاول مجدداً.",
      });
    } else {
      setProfile((prev) =>
        prev
          ? { ...prev, full_name: trimmed }
          : { full_name: trimmed, phone: null, created_at: null },
      );
      void queryClient.invalidateQueries({ queryKey: ["admin-crm"] });
      void queryClient.invalidateQueries({ queryKey: ["user-profile-info"] });
      setNameMessage({ type: "success", text: "تم تحديث الاسم ومزامنته مع ملفك الشخصي بنجاح." });
    }
    setNameLoading(false);
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password || password.length < 6) {
      setPassMessage({ type: "error", text: "كلمة المرور يجب أن تكون ٦ أحرف على الأقل." });
      return;
    }
    setPassLoading(true);
    setPassMessage(null);

    const { error } = await supabase.auth.updateUser({
      password: password,
    });

    if (error) {
      setPassMessage({ type: "error", text: "تعذّر تحديث كلمة المرور. حاول مجدداً." });
    } else {
      setPassMessage({ type: "success", text: "تم تحديث كلمة المرور بنجاح." });
      setPassword("");
    }
    setPassLoading(false);
  };

  const handleSignOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/account", replace: true });
  };

  const handleGlobalSignOut = async () => {
    if (globalSigningOut) return;
    setGlobalSigningOut(true);
    try {
      if (user?.id) {
        await supabase
          .from("user_sessions")
          .update({ revoked_at: new Date().toISOString() })
          .eq("user_id", user.id)
          .is("revoked_at", null);
      }
      await queryClient.cancelQueries();
      queryClient.clear();
      await supabase.auth.signOut({ scope: "global" });
      void navigate({ to: "/account", replace: true });
    } finally {
      setGlobalSigningOut(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg space-y-5 p-4 sm:p-6 pb-28">
      {/* 1. الترحيب باسم المستخدم من قاعدة البيانات */}
      <section className="rounded-3xl border border-[var(--gold-border)] bg-card p-6 text-center shadow-sm space-y-2">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[var(--gold-wash)] border border-[var(--gold-border)] text-[var(--gold-primary)]">
          <User className="h-8 w-8" />
        </div>
        <h1 className="text-xl sm:text-2xl font-black text-foreground">
          مرحبًا بك، {name || user?.email?.split("@")[0] || "عزيزي المستشار"}
        </h1>
        {/* 2. البيانات الأساسية: البريد الإلكتروني */}
        <div
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--gold-border)] bg-[var(--bg-input)] px-3 py-1 text-xs text-muted-foreground"
          dir="ltr"
        >
          <Mail className="h-3.5 w-3.5 text-[var(--gold-primary)]" />
          <span>{user?.email}</span>
        </div>
        <div className="flex flex-wrap justify-center gap-2 text-xs text-muted-foreground">
          {profile?.phone && (
            <span className="inline-flex items-center gap-1" dir="ltr">
              <Phone className="h-3.5 w-3.5 text-[var(--gold-primary)]" />
              {profile.phone}
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5 text-[var(--gold-primary)]" />
            عضو منذ{" "}
            {new Date(profile?.created_at ?? user?.created_at ?? Date.now()).toLocaleDateString(
              "ar-YE",
            )}
          </span>
          {user?.app_metadata?.["provider"] && user.app_metadata["provider"] !== "email" && (
            <span>
              عبر {String(user.app_metadata["provider"]) === "google" ? "Google" : "Apple"}
            </span>
          )}
        </div>
      </section>

      {/* 2. قسم طلباتي واستشاراتي المدمج داخل حسابي */}
      <UserOrdersAndConsultationsSection />

      {/* 3. تغيير الاسم */}
      <section className="rounded-3xl border border-[var(--gold-border)] bg-card p-5 sm:p-6 shadow-sm space-y-3.5">
        <div className="flex items-center gap-2 border-b border-border/70 pb-2.5">
          <User className="h-4 w-4 text-[var(--gold-primary)]" />
          <h2 className="text-sm font-bold text-foreground">تغيير الاسم</h2>
        </div>

        {nameMessage && (
          <div
            className={`flex items-center gap-2 rounded-xl p-3 text-xs ${
              nameMessage.type === "success"
                ? "border border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
                : "border border-red-500/40 bg-red-500/10 text-red-400"
            }`}
          >
            {nameMessage.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{nameMessage.text}</span>
          </div>
        )}

        <form onSubmit={handleUpdateName} className="space-y-3">
          <div className="space-y-1">
            <label
              htmlFor="nameInput"
              className="block text-xs font-semibold text-muted-foreground"
            >
              الاسم الكامل
            </label>
            <input
              id="nameInput"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="اكتب اسمك الكامل"
              className="h-11 w-full rounded-xl border border-[var(--gold-border)] bg-[var(--bg-input)] px-3 text-xs sm:text-sm text-foreground outline-none focus:border-[var(--gold-primary)] transition"
            />
          </div>
          <button
            type="submit"
            disabled={nameLoading || name === currentName}
            className="w-full h-11 rounded-xl bg-[var(--gold-primary)] font-bold text-[#050a15] hover:opacity-95 active:scale-[0.98] transition disabled:opacity-50 text-xs sm:text-sm cursor-pointer shadow-xs"
          >
            {nameLoading ? "جارٍ الحفظ..." : "حفظ الاسم"}
          </button>
        </form>
      </section>

      {/* 4. إعادة تعيين كلمة المرور */}
      <section className="rounded-3xl border border-[var(--gold-border)] bg-card p-5 sm:p-6 shadow-sm space-y-3.5">
        <div className="flex items-center gap-2 border-b border-border/70 pb-2.5">
          <Lock className="h-4 w-4 text-[var(--gold-primary)]" />
          <h2 className="text-sm font-bold text-foreground">إعادة تعيين كلمة المرور</h2>
        </div>

        {passMessage && (
          <div
            className={`flex items-center gap-2 rounded-xl p-3 text-xs ${
              passMessage.type === "success"
                ? "border border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
                : "border border-red-500/40 bg-red-500/10 text-red-400"
            }`}
          >
            {passMessage.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{passMessage.text}</span>
          </div>
        )}

        <form onSubmit={handleUpdatePassword} className="space-y-3">
          <div className="space-y-1">
            <label
              htmlFor="passwordInput"
              className="block text-xs font-semibold text-muted-foreground"
            >
              كلمة المرور الجديدة
            </label>
            <input
              id="passwordInput"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="٦ أحرف أو أرقام على الأقل"
              dir="ltr"
              className="h-11 w-full rounded-xl border border-[var(--gold-border)] bg-[var(--bg-input)] px-3 text-xs sm:text-sm text-foreground outline-none focus:border-[var(--gold-primary)] transition"
            />
          </div>
          <button
            type="submit"
            disabled={passLoading || !password}
            className="w-full h-11 rounded-xl bg-[var(--gold-primary)] font-bold text-[#050a15] hover:opacity-95 active:scale-[0.98] transition disabled:opacity-50 text-xs sm:text-sm cursor-pointer shadow-xs"
          >
            {passLoading ? "جارٍ الحفظ..." : "حفظ كلمة المرور"}
          </button>
        </form>
      </section>

      {/* 5. الجلسات النشطة والأمان (user_sessions) */}
      <section className="rounded-3xl border border-[var(--gold-border)] bg-card p-5 sm:p-6 shadow-sm space-y-3.5">
        <div className="flex items-center justify-between gap-2 border-b border-border/70 pb-2.5">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-[var(--gold-primary)]" />
            <h2 className="text-sm font-bold text-foreground">الجلسات النشطة والأمان</h2>
          </div>
          <span className="text-[11px] font-bold text-muted-foreground tabular-nums">
            {sessions.length > 0 ? `${sessions.length} جلسة` : "الجلسة الحالية"}
          </span>
        </div>

        {sessions.length > 0 ? (
          <ul className="space-y-2">
            {sessions.map((s) => (
              <li
                key={s.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-[var(--bg-input)]/50 px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Laptop className="h-4 w-4 shrink-0 text-[var(--gold-primary)]" />
                  <div className="min-w-0">
                    <p className="font-bold text-foreground truncate">
                      {s.device_label || s.user_agent?.slice(0, 48) || "متصفح موثق"}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      آخر نشاط: {new Date(s.last_seen_at).toLocaleString("ar-YE")}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs leading-relaxed text-muted-foreground">
            أنت متصل حالياً من هذا المتصفح. يمكنك إنهاء جميع الجلسات المفتوحة على كافة أجهزتك بضغطة واحدة.
          </p>
        )}

        <button
          type="button"
          disabled={globalSigningOut}
          onClick={() => void handleGlobalSignOut()}
          className="w-full min-h-[44px] rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs font-bold text-amber-600 dark:text-amber-300 hover:bg-amber-500/20 transition cursor-pointer disabled:opacity-60"
        >
          {globalSigningOut ? "جارٍ إنهاء جميع الجلسات..." : "تسجيل الخروج من جميع الأجهزة"}
        </button>
      </section>

      {/* 6. تسجيل الخروج (زر أحمر واضح في الأسفل) */}
      <section className="pt-2">
        <button
          type="button"
          onClick={handleSignOut}
          className="w-full h-12 rounded-xl border-2 border-red-500/60 bg-red-500/10 font-bold text-red-400 hover:bg-red-500 hover:text-white transition flex items-center justify-center gap-2 text-sm cursor-pointer active:scale-[0.98]"
        >
          <LogOut className="h-4 w-4" />
          <span>تسجيل الخروج</span>
        </button>
      </section>
    </div>
  );
}

function AccountPage() {
  const { user, ready } = useAuth();
  const navigate = useNavigate();

  if (!ready) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--gold-primary)] border-t-transparent" />
      </div>
    );
  }

  // في حال غير مسجل الدخول، تظهر شاشة الدخول والاشتراك المدمجة مع التوجيه للرئيسية عند النجاح
  if (!user) {
    return <AuthScreen onSuccess={() => void navigate({ to: "/" })} />;
  }

  // في حال مسجل الدخول، تظهر صفحة الملف الشخصي المحددة بالخيارات الخمسة
  return <ProfileView />;
}

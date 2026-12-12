import { useAuthMethods } from "@/hooks/useAuthMethods";
import { passwordStrength } from "@/lib/auth-methods";
import { authIssue, type AuthErrorField } from "@/lib/auth-errors";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import {
  Mail,
  Lock,
  User,
  Phone,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Scale,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { isPhoneIdentifier, normalizePhone } from "@/lib/consultation-rules";
import { BrandEmblem } from "@/components/BrandEmblem";
import { DEFAULT_PLATFORM_IDENTITY, usePlatformIdentity } from "@/lib/brand-logo";

interface AuthScreenProps {
  onSuccess?: () => void;
  compact?: boolean;
  actionLabel?: string;
  initialMode?: "login" | "signup" | "forgot";
  showCloseButton?: boolean;
  onClose?: () => void;
}

export function AuthScreen({
  onSuccess,
  compact = false,
  actionLabel,
  initialMode = "login",
  showCloseButton = false,
  onClose,
}: AuthScreenProps) {
  const { methods } = useAuthMethods();
  const { data: identity } = usePlatformIdentity();
  const platformName = identity?.name || DEFAULT_PLATFORM_IDENTITY.name;
  const platformSubtitle = identity?.subtitle || DEFAULT_PLATFORM_IDENTITY.subtitle;

  const [mode, setMode] = useState<"login" | "signup" | "forgot">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const passwordScore = passwordStrength(password);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<AuthErrorField, string>>>({});
  const showIssue = (error: unknown) => {
    const issue = authIssue(error);
    if (issue.field) setFieldErrors({ [issue.field]: issue.message });
    else setErrorMessage(issue.message);
  };
  const clearField = (field: AuthErrorField) => setFieldErrors(prev => { const next = { ...prev }; delete next[field]; return next; });
  const inputClass = "min-h-11 w-full rounded-lg border border-input bg-background pr-10 pl-3.5 text-sm text-foreground placeholder:text-muted-foreground outline-none transition focus:border-secondary focus:ring-2 focus:ring-secondary/20 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20";

  const handleOAuth = async (provider: "google" | "apple") => {
    if (!methods[provider]) return;
    setErrorMessage("");
    setFieldErrors({});
    setSuccessMessage("");
    setLoading(true);
    try {
      {
        const result = await lovable.auth.signInWithOAuth(provider, {
          redirect_uri: window.location.origin,
        });
        if (result.error) {
          setErrorMessage(
            "تعذّر تسجيل الدخول عبر " +
              (provider === "google" ? "Google" : "Apple") +
              ". حاول مجددًا.",
          );
          return;
        }
        if (result.redirected) return;
        setSuccessMessage("تم تسجيل الدخول بنجاح.");
        onSuccess?.();
        return;
      }

    } catch {
      setErrorMessage("حدث خطأ أثناء الاتصال بمزود الدخول.");
    } finally {
      setLoading(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setFieldErrors({});
    setSuccessMessage("");
    setLoading(true);

    const invalid: Partial<Record<AuthErrorField, string>> = {};
    if (mode === "signup" && !fullName.trim()) invalid.fullName = "الاسم الكامل مطلوب.";
    if (mode !== "login" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) invalid.email = "أدخل بريداً إلكترونياً صحيحاً.";
    if (mode === "signup" && !isPhoneIdentifier(phone)) invalid.phone = "رقم الجوال يجب أن يتكون من ٩ أرقام ويبدأ بالرقم ٧.";
    if (mode !== "forgot" && password.length < 6) invalid.password = "كلمة المرور يجب ألا تقل عن ٦ خانات.";
    if (Object.keys(invalid).length) { setFieldErrors(invalid); setLoading(false); return; }

    try {
      if (mode === "login") {
        const cleanIdentifier = email.trim();
        const isPhone =
          !cleanIdentifier.includes("@") &&
          (isPhoneIdentifier(cleanIdentifier) ||
            /^\+?\d{7,15}$/.test(cleanIdentifier.replace(/[\s-]/g, "")));

        if (isPhone && !methods.phone) { setFieldErrors({ email: "الدخول برقم الهاتف غير متاح؛ استخدم البريد الإلكتروني." }); return; }
        if (!isPhone && !methods.email) { setFieldErrors({ email: "الدخول بالبريد غير متاح؛ استخدم رقم الجوال." }); return; }
        if (isPhone) {
          try {
            const { phoneSignIn } = await import("@/lib/phone-auth.functions");
            const result = await phoneSignIn({
              data: {
                phone: normalizePhone(cleanIdentifier),
                password,
              },
            });
            if (result && result.access_token && result.refresh_token) {
              await supabase.auth.setSession({
                access_token: result.access_token,
                refresh_token: result.refresh_token,
              });
              setSuccessMessage("تم تسجيل الدخول بنجاح.");
              if (onSuccess) onSuccess();
              return;
            }
          } catch (phoneErr: unknown) {
            showIssue(phoneErr);
            return;
          }
        }

        const { error } = await supabase.auth.signInWithPassword({
          email: cleanIdentifier,
          password,
        });

        if (error) {
          showIssue(error);
        } else {
          setSuccessMessage("تم تسجيل الدخول بنجاح.");
          if (onSuccess) {
            onSuccess();
          }
        }
      } else if (mode === "signup") {
        if (!isPhoneIdentifier(phone)) {
          setFieldErrors({ phone: "رقم الجوال يجب أن يتكون من ٩ أرقام ويبدأ بالرقم ٧." });
          setLoading(false);
          return;
        }

        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo:
              typeof window !== "undefined" ? window.location.origin + "/account" : undefined,
            data: {
              full_name: fullName.trim(),
              phone: normalizePhone(phone),
            },
          },
        });

        if (error) {
          showIssue(error);
        } else if (data.session) {
          setSuccessMessage("تم إنشاء الحساب وتسجيل الدخول بنجاح!");
          if (onSuccess) {
            onSuccess();
          }
        } else {
          setSuccessMessage("تم إنشاء الحساب بنجاح! يرجى مراجعة بريدك الإلكتروني لتأكيد التسجيل.");
        }
      } else if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo:
            typeof window !== "undefined" ? window.location.origin + "/reset-password" : undefined,
        });

        if (error) {
          showIssue(error);
        } else {
          setSuccessMessage("تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني بنجاح.");
        }
      }
    } catch (error) {
      showIssue(error);
    } finally {
      setLoading(false);
    }
  };

  const trimmedIdentifier = email.trim();
  const isPhoneInput =
    mode === "login" &&
    !trimmedIdentifier.includes("@") &&
    trimmedIdentifier.length > 0 &&
    (/^[+\d٠-٩۰-۹]/.test(trimmedIdentifier) || isPhoneIdentifier(trimmedIdentifier)) &&
    !/[a-zA-Z]/.test(trimmedIdentifier);

  return (
    <div
      role="region"
      aria-label="شاشة تسجيل الدخول والاشتراك"
      className={(compact ? "" : "auth-royal-bg min-h-dvh pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] ") + "relative flex w-full flex-col items-center justify-center overflow-x-hidden bg-background px-4 py-6 sm:px-6 text-foreground  transition-colors duration-300"}
    >
      {/* زر إغلاق اختياري عند الاستدعاء كنافذة */}
      {showCloseButton && onClose && (
        <Button
          type="button"
          onClick={onClose}
          aria-label="إغلاق"
          className="absolute top-2.5 left-2.5 z-20 grid h-11 w-11 place-items-center rounded-full border border-gold-border  bg-card  text-foreground  shadow-xs hover:bg-card  transition cursor-pointer"
        >
          ✕
        </Button>
      )}

      {/* ================= البطاقة المدمجة للجوال (متوافقة مع الوضعين الفاتح والداكن) ================= */}
      <div className="relative z-10 w-full max-w-[460px] animate-in fade-in slide-in-from-bottom-3 duration-500">
        {/* ترويسة مدمجة بارتفاع ≤60px تضمن بقاء الحقول مرئية فوق لوحة المفاتيح */}
        <header data-testid="auth-compact-header" className="mb-6 flex flex-col items-center text-center select-none">
          <div className="grid h-20 w-20 place-items-center rounded-full border border-gold-primary bg-card shadow-[0_0_35px_var(--gold-wash)]">
            <BrandEmblem imgClassName="h-14 w-14 object-contain" fallback={<Scale className="h-10 w-10 text-text-gold" />} />
          </div>
          <h1 className="mt-3 text-xl sm:text-2xl font-black text-text-gold">{platformName}</h1>
          <p className="mt-1 text-sm text-muted-foreground">دليلك القانوني في اليمن</p>
          <p className="mt-1 text-xs font-bold text-muted-foreground">{platformSubtitle}</p>
        </header>

        <form
          noValidate
          onSubmit={handleAuthSubmit}
          data-testid="auth-royal-card"
          className="rounded-[1.6rem] border border-gold-border bg-card p-5 sm:p-6 shadow-lg space-y-4 transition-colors"
        >
          {/* التبويب المزدوج (Segmented Tabs) للتبديل بين الدخول والاشتراك */}
          {mode !== "forgot" && (
            <div role="tablist" aria-label="طريقة الدخول" className="grid grid-cols-2 gap-1 rounded-2xl border border-gold-border bg-background p-1 select-none">
                            <Button
                variant="ghost"
                type="button"
                role="tab"
                aria-selected={mode === "login"}
                onClick={() => {
                  setMode("login"); setFieldErrors({});
                  setErrorMessage("");
                  setSuccessMessage("");
                }}
                className={`min-h-12 rounded-xl text-sm sm:text-base font-extrabold transition-all duration-300 cursor-pointer whitespace-nowrap ${
                  mode === "login"
                    ? "bg-gradient-to-l from-text-gold to-gold-primary text-primary-foreground shadow-xs hover:bg-gold-primary hover:text-primary-foreground"
                    : "bg-transparent text-muted-foreground hover:bg-gold-wash hover:text-foreground"
                }`}
              >
                تسجيل الدخول
              </Button>
              <Button
                variant="ghost"
                type="button"
                role="tab"
                aria-selected={mode === "signup"}
                onClick={() => {
                  setMode("signup"); setFieldErrors({});
                  setErrorMessage("");
                  setSuccessMessage("");
                }}
                className={`min-h-12 rounded-xl text-sm sm:text-base font-extrabold transition-all duration-300 cursor-pointer whitespace-nowrap ${
                  mode === "signup"
                    ? "bg-gradient-to-l from-text-gold to-gold-primary text-primary-foreground shadow-xs hover:bg-gold-primary hover:text-primary-foreground"
                    : "bg-transparent text-muted-foreground hover:bg-gold-wash hover:text-foreground"
                }`}
              >
                إنشاء حساب
              </Button>
            </div>
          )}

          <div className="text-center">
            <h2 className="text-2xl font-black text-text-gold">{mode === "login" ? "مرحباً بعودتك" : mode === "signup" ? "أنشئ حسابك الآن" : "استعادة كلمة المرور"}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{mode === "login" ? "سجل دخولك للوصول إلى خدماتك القانونية" : mode === "signup" ? "انضم إلى منصة المستشار واستفد من خدماتنا القانونية" : "أدخل بريدك الإلكتروني لاستعادة الوصول إلى حسابك"}</p>
          </div>
          {/* رسائل التنبيه والنجاح */}
          {errorMessage && (
            <div
              role="alert"
              className="animate-in fade-in duration-200 flex items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-2.5 text-xs font-medium text-destructive"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-destructive" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="animate-in fade-in duration-200 flex items-center gap-2 rounded-xl border border-emerald-200 dark:border-emerald-500/35 bg-emerald-50 dark:bg-emerald-950/50 p-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-200"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* أزرار الدخول السريع Google و Apple أفقياً في صف واحد */}
          {mode !== "forgot" && (methods.google || methods.apple) && (
            <div className="space-y-2">
              <div data-testid="oauth-buttons-row" className="grid grid-cols-2 gap-2">
                {methods.google && <Button
                  type="button"
                  disabled={loading}
                  aria-label="المتابعة باستخدام Google"
                  onClick={() => void handleOAuth("google")}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-gold-border  bg-card  px-2.5 text-xs sm:text-sm font-bold text-foreground  transition hover:border-gold-border  hover:bg-card  disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <svg
                    aria-hidden="true"
                    width="17"
                    height="17"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    className="shrink-0"
                  >
                    <path
                      fill="#4285F4"
                      d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                    />
                  </svg>
                  <span>Google</span>
                </Button>}
                {methods.apple && <Button
                  type="button"
                  disabled={loading}
                  aria-label="المتابعة باستخدام Apple"
                  onClick={() => void handleOAuth("apple")}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-gold-border  bg-card  px-2.5 text-xs sm:text-sm font-bold text-foreground  transition hover:border-gold-border  hover:bg-card  disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <svg
                    aria-hidden="true"
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    className="-mt-0.5 shrink-0"
                  >
                    <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43Zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45Z" />
                  </svg>
                  <span>Apple</span>
                </Button>}
              </div>
              <div className="flex items-center gap-2 text-foreground font-medium text-foreground ">
                <div className="h-px flex-1 bg-card " />
                <span>{methods.email && methods.phone ? "أو بالبريد أو الهاتف" : methods.email ? "أو بالبريد الإلكتروني" : methods.phone ? "أو برقم الهاتف" : ""}</span>
                <div className="h-px flex-1 bg-card " />
              </div>
            </div>
          )}

          {(methods.email || methods.phone || mode !== "login") && <>
          {/* حقل الاسم الكامل (في وضع الاشتراك فقط) */}
          {mode === "signup" && (
            <>
            <div className="relative">
              <input
                type="text"
                required
                value={fullName}
                aria-label={{"fullName": "الاسم الكامل", "email": "البريد الإلكتروني أو رقم الهاتف", "phone": "رقم الجوال", "password": "كلمة المرور"}["fullName"]}
                aria-invalid={Boolean(fieldErrors.fullName)}
                aria-describedby={fieldErrors.fullName ? "auth-fullName-error" : undefined}
                onChange={(e) => { setFullName(e.target.value); clearField("fullName"); } }
                placeholder="الاسم الكامل"
                className={inputClass}
              />
              <User className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground " />
            </div>
          {fieldErrors.fullName && <p id="auth-fullName-error" role="alert" className="text-xs text-destructive leading-relaxed">{fieldErrors.fullName}</p>}
            </>
          )}

          {/* حقل البريد الإلكتروني أو رقم الهاتف مع أيقونة ديناميكية */}
          <div className="relative">
            <input
              type={mode === "login" ? "text" : "email"}
              required
              value={email}
                aria-label={mode === "login" ? methods.email && methods.phone ? "البريد الإلكتروني أو رقم الهاتف" : methods.email ? "البريد الإلكتروني" : "رقم الجوال" : "البريد الإلكتروني"}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? "auth-email-error" : undefined}
              onChange={(e) => { setEmail(e.target.value); clearField("email"); } }
              placeholder={
                mode === "login" ? methods.email && methods.phone ? "البريد الإلكتروني أو رقم الهاتف" : methods.email ? "البريد الإلكتروني" : "رقم الجوال" : "البريد الإلكتروني"
              }
              dir="ltr"
              className={inputClass}
            />
            {isPhoneInput ? (
              <Phone
                data-testid="identifier-phone-icon"
                className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground  transition-colors"
              />
            ) : (
              <Mail
                data-testid="identifier-mail-icon"
                className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground  transition-colors"
              />
            )}
          </div>
          {fieldErrors.email && <p id="auth-email-error" role="alert" className="text-xs text-destructive leading-relaxed">{fieldErrors.email}</p>}

          {/* حقل رقم الجوال (في وضع الاشتراك فقط) */}
          {mode === "signup" && (
            <>
            <div className="relative">
              <input
                type="tel"
                inputMode="numeric"
                required
                maxLength={9}
                value={phone}
                aria-label={{"fullName": "الاسم الكامل", "email": "البريد الإلكتروني أو رقم الهاتف", "phone": "رقم الجوال", "password": "كلمة المرور"}["phone"]}
                aria-invalid={Boolean(fieldErrors.phone)}
                aria-describedby={fieldErrors.phone ? "auth-phone-error" : undefined}
                onChange={(e) => { setPhone(e.target.value); clearField("phone"); } }
                placeholder="رقم الجوال (7xxxxxxxx)"
                dir="ltr"
                className={inputClass + " pl-24"}
              />
              <span dir="ltr" className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">🇾🇪 +967</span>
              <Phone className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground " />
            </div>
          {fieldErrors.phone && <p id="auth-phone-error" role="alert" className="text-xs text-destructive leading-relaxed">{fieldErrors.phone}</p>}
            </>
          )}

          {/* حقل كلمة المرور مع أيقونة القفل وزر الإظهار */}
          {mode !== "forgot" && (
            <>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                value={password}
                aria-label={{"fullName": "الاسم الكامل", "email": "البريد الإلكتروني أو رقم الهاتف", "phone": "رقم الجوال", "password": "كلمة المرور"}["password"]}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={fieldErrors.password ? "auth-password-error" : undefined}
                onChange={(e) => { setPassword(e.target.value); clearField("password"); } }
                placeholder="كلمة المرور"
                dir="ltr"
                className={inputClass + " pl-11"}
              />
              <Lock className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground " />
              <Button
                variant="ghost"
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute left-0.5 top-1/2 -translate-y-1/2 grid h-10 w-10 place-items-center rounded-lg text-foreground  hover:bg-card  hover:text-foreground  transition cursor-pointer"
                aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
            </div>
          {fieldErrors.password && <p id="auth-password-error" role="alert" className="text-xs text-destructive leading-relaxed">{fieldErrors.password}</p>}
            </>
          )}

          {mode === "signup" && <div role="meter" aria-label="قوة كلمة المرور" aria-valuemin={0} aria-valuemax={4} aria-valuenow={passwordScore} className="space-y-1"><div className="grid grid-cols-4 gap-1">{[1,2,3,4].map(n => <span key={n} className={`h-1.5 rounded-full ${n <= passwordScore ? passwordScore < 2 ? "bg-destructive" : "bg-primary" : "bg-muted"}`} />)}</div><p className="text-xs text-muted-foreground">{password ? ["ضعيفة", "ضعيفة", "متوسطة", "جيدة", "قوية"][passwordScore] : "قوة كلمة المرور"}</p></div>}
          {/* الزر الرئيسي الذهبي الملكي */}
          <Button
            type="submit"
            disabled={loading}
            className="w-full min-h-[44px] rounded-lg bg-primary text-primary-foreground    font-extrabold text-foreground shadow-sm hover:opacity-95 active:scale-[0.98] transition cursor-pointer disabled:opacity-50 text-sm"
          >
            {loading
              ? "جارٍ المعالجة..."
              : mode === "login"
                ? actionLabel || "تسجيل الدخول"
                : mode === "signup"
                  ? "إنشاء الحساب"
                  : "إرسال رابط الاستعادة"}
          </Button>

          {/* رابط استعادة كلمة المرور أو العودة للدخول */}
          <div className="flex items-center justify-center pt-0.5">
            {mode === "login" && methods.email ? (
              <Button
                variant="ghost"
                type="button"
                onClick={() => {
                  setMode("forgot"); setFieldErrors({});
                  setErrorMessage("");
                  setSuccessMessage("");
                }}
                className="inline-flex min-h-[40px] items-center px-3 text-xs text-foreground  hover:text-foreground  transition font-semibold cursor-pointer"
              >
                نسيت كلمة المرور؟
              </Button>
            ) : mode === "forgot" ? (
              <Button
                type="button"
                onClick={() => {
                  setMode("login"); setFieldErrors({});
                  setErrorMessage("");
                  setSuccessMessage("");
                }}
                className="inline-flex min-h-[40px] items-center px-3 text-xs text-foreground  hover:text-foreground  transition font-semibold cursor-pointer"
              >
                العودة إلى تسجيل الدخول
              </Button>
            ) : null}
          </div>
          </>}
        </form>

        {/* سطر ثقة موجز أسفل البطاقة */}
        <p className="mt-2.5 text-center text-foreground font-medium text-foreground ">
          استشارات قانونية موثوقة .. ومصادر قانونية دقيقة
        </p>
      </div>
    </div>
  );
}

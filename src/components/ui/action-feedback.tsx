import type { ReactNode } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, Info, Loader2, RotateCw, X } from "lucide-react";

export type FeedbackTone = "success" | "error" | "warning" | "info";

export const FIELD_ERROR_RING =
  "border-destructive ring-2 ring-destructive/20 focus:border-destructive";

const TONE_MAP: Record<
  FeedbackTone,
  { wrap: string; iconWrap: string; text: string; Icon: typeof CheckCircle2 }
> = {
  success: {
    wrap: "border-emerald-600/35 bg-emerald-500/10 text-emerald-950 dark:text-emerald-100",
    iconWrap: "bg-emerald-600 text-white",
    text: "text-emerald-800 dark:text-emerald-200",
    Icon: CheckCircle2,
  },
  error: {
    wrap: "border-destructive/45 bg-destructive/10 text-foreground",
    iconWrap: "bg-destructive text-destructive-foreground",
    text: "text-destructive",
    Icon: AlertCircle,
  },
  warning: {
    wrap: "border-amber-500/45 bg-amber-500/10 text-foreground",
    iconWrap: "bg-amber-600 text-white",
    text: "text-amber-800 dark:text-amber-200",
    Icon: AlertTriangle,
  },
  info: {
    wrap: "border-secondary/45 bg-secondary/10 text-foreground",
    iconWrap: "bg-secondary text-primary-foreground",
    text: "text-secondary",
    Icon: Info,
  },
};

export function InlineFeedbackBanner({
  tone,
  title,
  message,
  onRetry,
  retryLabel = "إعادة المحاولة",
  onDismiss,
  className = "",
  children,
}: {
  tone: FeedbackTone;
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  onDismiss?: () => void;
  className?: string;
  children?: ReactNode;
}) {
  const cfg = TONE_MAP[tone];
  const Icon = cfg.Icon;

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      aria-live={tone === "error" ? "assertive" : "polite"}
      className={`rounded-2xl border p-3.5 text-sm shadow-xs transition-all ${cfg.wrap} ${className}`}
    >
      <div className="flex items-start gap-3">
        <span
          className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-xl ${cfg.iconWrap}`}
        >
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          {title && <p className={`text-xs font-extrabold ${cfg.text}`}>{title}</p>}
          <p className="text-xs leading-relaxed font-medium">{message}</p>
          {children}
          {(onRetry || onDismiss) && (
            <div className="flex flex-wrap items-center gap-2 pt-1.5">
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-current/25 bg-card px-3 py-1.5 text-xs font-bold text-foreground transition hover:bg-muted"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  <span>{retryLabel}</span>
                </button>
              )}
              {onDismiss && (
                <button
                  type="button"
                  onClick={onDismiss}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted"
                >
                  <span>إغلاق</span>
                </button>
              )}
            </div>
          )}
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="إغلاق التنبيه"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}

export function InlineConfirmBox({
  title = "تأكيد الإجراء",
  message,
  confirmLabel = "تأكيد ومتابعة",
  cancelLabel = "إلغاء",
  tone = "primary",
  busy = false,
  onConfirm,
  onCancel,
}: {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "primary" | "danger";
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div
      role="region"
      aria-label={title}
      className={`rounded-2xl border p-3.5 text-sm shadow-xs ${
        tone === "danger"
          ? "border-destructive/40 bg-destructive/10"
          : "border-secondary/45 bg-secondary/10"
      }`}
    >
      <p
        className={`text-xs font-extrabold ${
          tone === "danger" ? "text-destructive" : "text-secondary"
        }`}
      >
        {title}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-foreground">{message}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={onConfirm}
          className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition disabled:opacity-60 ${
            tone === "danger"
              ? "bg-destructive text-destructive-foreground"
              : "bg-secondary text-primary-foreground"
          }`}
        >
          {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          <span>{busy ? "جارٍ التنفيذ..." : confirmLabel}</span>
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
          className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-border bg-card px-4 py-2 text-xs font-bold text-foreground transition hover:bg-muted disabled:opacity-60"
        >
          {cancelLabel}
        </button>
      </div>
    </div>
  );
}

export function FieldErrorText({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="mt-1 flex items-center gap-1 text-xs font-semibold text-destructive">
      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
      <span>{message}</span>
    </p>
  );
}

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { AlertTriangle, Check, Loader2, Save, Search, X } from "lucide-react";
import { InlineFeedbackBanner, type FeedbackTone } from "@/components/ui/action-feedback";

export const ADMIN_INPUT_CLS =
  "w-full min-h-[44px] md:min-h-[38px] rounded-xl md:rounded-lg border border-border bg-background px-3 py-2 text-sm md:text-xs text-foreground placeholder:text-muted-foreground/70 outline-none transition-colors focus:border-[#C9A24A] focus:ring-2 focus:ring-[#C9A24A]/15";

export const ADMIN_SELECT_CLS =
  "w-full min-h-[44px] md:min-h-[38px] rounded-xl md:rounded-lg border border-border bg-background px-3 py-2 text-sm md:text-xs text-foreground outline-none transition-colors focus:border-[#C9A24A] focus:ring-2 focus:ring-[#C9A24A]/15";

export const ADMIN_TEXTAREA_CLS =
  "w-full rounded-xl md:rounded-lg border border-border bg-background px-3 py-2.5 text-sm md:text-xs text-foreground placeholder:text-muted-foreground/70 outline-none transition-colors focus:border-[#C9A24A] focus:ring-2 focus:ring-[#C9A24A]/15";

export const ADMIN_BTN_PRIMARY_CLS =
  "inline-flex min-h-[44px] md:min-h-[38px] items-center justify-center gap-1.5 rounded-xl md:rounded-lg bg-[#0F2E36] px-3.5 py-2 text-xs font-bold text-[#C9A24A] border border-[#C9A24A]/30 transition-all hover:bg-[#163C46] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed";

export const ADMIN_BTN_SECONDARY_CLS =
  "inline-flex min-h-[44px] md:min-h-[38px] items-center justify-center gap-1.5 rounded-xl md:rounded-lg border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground transition-all hover:bg-muted/70 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed";

export const ADMIN_BTN_DANGER_CLS =
  "inline-flex min-h-[44px] md:min-h-[38px] items-center justify-center gap-1.5 rounded-xl md:rounded-lg border border-red-600/25 bg-red-600/10 px-3 py-2 text-xs font-bold text-red-700 dark:text-red-400 transition-all hover:bg-red-600/15 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed";

export const ADMIN_SELECTED_CARD_CLS =
  "border-[#C9A24A] ring-2 ring-[#C9A24A]/50 bg-[#0F2E36]/[0.05] dark:bg-[#C9A24A]/[0.12]";

export const ADMIN_SELECTED_ROW_CLS =
  "bg-[#0F2E36]/[0.06] dark:bg-[#C9A24A]/12 ring-1 ring-inset ring-[#C9A24A]/60";

export function scrollWorkspaceIntoView(
  el: HTMLElement | null | undefined,
  block: ScrollLogicalPosition = "start",
) {
  if (!el || typeof el.scrollIntoView !== "function") return;
  const prefersReduced =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  try {
    el.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth", block });
  } catch {
    el.scrollIntoView();
  }
}

export function useScrollIntoViewOnChange(
  triggerKey: string | number | null | undefined,
  ref: RefObject<HTMLElement | null>,
  enabled = true,
) {
  const prevKeyRef = useRef<string | number | null | undefined>(null);

  useEffect(() => {
    const active = enabled && triggerKey !== null && triggerKey !== undefined && triggerKey !== "";
    if (!active) {
      prevKeyRef.current = null;
      return;
    }
    if (prevKeyRef.current !== triggerKey) {
      prevKeyRef.current = triggerKey;
      scrollWorkspaceIntoView(ref.current, "start");
    }
  }, [triggerKey, enabled, ref]);
}

export function AdminSelectedIndicator({
  label = "مختار حالياً · العرض بالأسفل",
  className = "",
}: {
  label?: string;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 text-[11px] font-extrabold text-[#0F2E36] dark:text-[#C9A24A] ${className}`}
    >
      <Check className="h-3.5 w-3.5 shrink-0 text-[#C9A24A]" />
      <span>{label}</span>
    </span>
  );
}

export type AdminKpiTone = "default" | "gold" | "success" | "warning" | "danger";

export interface AdminKpiItem {
  id?: string;
  label: string;
  value: string | number;
  hint?: string;
  icon?: ReactNode;
  tone?: AdminKpiTone;
  active?: boolean;
  onClick?: () => void;
}

const KPI_TONE_CLS: Record<AdminKpiTone, string> = {
  default: "text-foreground",
  gold: "text-[#0F2E36] dark:text-[#C9A24A]",
  success: "text-emerald-700 dark:text-emerald-400",
  warning: "text-amber-700 dark:text-amber-400",
  danger: "text-red-700 dark:text-red-400",
};

export function AdminKpiStrip({
  items,
  columns,
  className = "",
}: {
  items: AdminKpiItem[];
  columns?: 2 | 3 | 4 | 5;
  className?: string;
}) {
  const colsCls =
    columns === 2
      ? "grid-cols-2"
      : columns === 3
        ? "grid-cols-1 sm:grid-cols-3"
        : columns === 5
          ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5"
          : "grid-cols-2 lg:grid-cols-4";

  return (
    <div
      className={`grid ${colsCls} gap-px overflow-hidden rounded-xl border border-border bg-border ${className}`}
    >
      {items.map((item, idx) => {
        const key = item.id ?? `${item.label}-${idx}`;
        const interactive = typeof item.onClick === "function";
        const content = (
          <div className="flex h-full flex-col justify-between gap-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-muted-foreground">
              <span className="truncate">{item.label}</span>
              {item.icon ? <span className="shrink-0 opacity-75">{item.icon}</span> : null}
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span
                className={`text-xl font-extrabold tracking-tight tabular-nums ${
                  KPI_TONE_CLS[item.tone ?? "default"]
                }`}
              >
                {item.value}
              </span>
              {item.hint ? (
                <span className="truncate text-[11px] text-muted-foreground tabular-nums">
                  {item.hint}
                </span>
              ) : null}
            </div>
          </div>
        );

        if (interactive) {
          return (
            <button
              key={key}
              type="button"
              onClick={item.onClick}
              aria-pressed={Boolean(item.active)}
              className={`min-h-[76px] bg-card px-3.5 sm:px-4 py-3 text-right transition-colors hover:bg-muted/40 active:bg-muted/60 ${
                item.active
                  ? "bg-[#0F2E36]/[0.04] ring-1 ring-inset ring-[#C9A24A]/60 dark:bg-[#C9A24A]/10"
                  : ""
              }`}
            >
              {content}
            </button>
          );
        }

        return (
          <div key={key} className="min-h-[76px] bg-card px-3.5 sm:px-4 py-3">
            {content}
          </div>
        );
      })}
    </div>
  );
}

export function AdminPanel({
  title,
  subtitle,
  actions,
  children,
  className = "",
  noPadding = false,
}: {
  title?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  noPadding?: boolean;
}) {
  return (
    <section
      className={`min-w-0 overflow-hidden rounded-xl border border-border bg-card ${className}`}
    >
      {title || subtitle || actions ? (
        <header className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5 sm:gap-3 border-b border-border bg-muted/25 px-3.5 sm:px-4 py-3">
          <div className="min-w-0">
            {title ? (
              <h3 className="text-sm font-bold text-foreground break-words">{title}</h3>
            ) : null}
            {subtitle ? (
              <p className="mt-0.5 text-xs sm:text-[11px] leading-relaxed text-muted-foreground">
                {subtitle}
              </p>
            ) : null}
          </div>
          {actions ? (
            <div className="flex flex-wrap items-center gap-2 min-w-0">{actions}</div>
          ) : null}
        </header>
      ) : null}
      <div className={noPadding ? "min-w-0" : "min-w-0 p-3.5 sm:p-4"}>{children}</div>
    </section>
  );
}

export function AdminToolbar({
  searchValue,
  onSearchChange,
  searchPlaceholder = "بحث...",
  searchAriaLabel,
  onClearSearch,
  clearLabel = "مسح",
  filters,
  actions,
  className = "",
}: {
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  searchAriaLabel?: string;
  onClearSearch?: () => void;
  clearLabel?: string;
  filters?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  const showSearch = typeof onSearchChange === "function";

  return (
    <div
      className={`flex flex-col gap-3 rounded-2xl border border-border bg-card p-3 sm:p-3.5 min-w-0 ${className}`}
    >
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5 min-w-0">
        {showSearch ? (
          <div className="relative w-full sm:w-auto sm:min-w-[220px] sm:flex-1">
            <Search
              size={14}
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="text"
              value={searchValue ?? ""}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchAriaLabel ?? searchPlaceholder}
              className="w-full min-h-[44px] md:min-h-[38px] rounded-xl md:rounded-lg border border-border bg-background py-2 pr-9 pl-16 text-sm md:text-xs text-foreground placeholder:text-muted-foreground/70 outline-none transition-colors focus:border-[#C9A24A] focus:ring-2 focus:ring-[#C9A24A]/15"
            />
            {searchValue ? (
              <button
                type="button"
                onClick={() => {
                  if (onClearSearch) {
                    onClearSearch();
                  } else {
                    onSearchChange("");
                  }
                }}
                className="absolute left-2 top-1/2 inline-flex min-h-[32px] -translate-y-1/2 items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X size={11} />
                <span>{clearLabel}</span>
              </button>
            ) : null}
          </div>
        ) : null}

        {actions ? (
          <div className="flex w-full sm:w-auto max-w-full flex-wrap items-center gap-2 min-w-0">
            {actions}
          </div>
        ) : null}
      </div>

      {filters ? (
        <div className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-2.5 min-w-0">
          {filters}
        </div>
      ) : null}
    </div>
  );
}

export function AdminSplitWorkspace({
  hasDetail,
  master,
  detail,
  detailTriggerKey,
  selectedTitle,
  onClose,
  variant = "drawer",
  className = "",
}: {
  hasDetail: boolean;
  master: ReactNode;
  detail?: ReactNode;
  detailTriggerKey?: string | number | null;
  selectedTitle?: string;
  onClose?: () => void;
  variant?: "drawer" | "inline";
  className?: string;
}) {
  const effectiveKey = hasDetail && detail ? (detailTriggerKey ?? "__open__") : null;
  const [dismissedKey, setDismissedKey] = useState<string | number | null>(null);

  useEffect(() => {
    if (!hasDetail) {
      setDismissedKey(null);
    }
  }, [hasDetail]);

  const isDrawerOpen = Boolean(hasDetail && detail && dismissedKey !== effectiveKey);

  useEffect(() => {
    if (!isDrawerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDismissedKey(effectiveKey);
        onClose?.();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isDrawerOpen, effectiveKey, onClose]);

  const handleClose = () => {
    setDismissedKey(effectiveKey);
    onClose?.();
  };

  if (variant === "inline") {
    return (
      <div className={`min-w-0 space-y-4 ${className}`}>
        <div className="min-w-0">{master}</div>

        {isDrawerOpen ? (
          <section
            data-workspace-panel="open"
            aria-label={selectedTitle ? `تفاصيل: ${selectedTitle}` : "تفاصيل السجل"}
            className="min-w-0 overflow-hidden rounded-xl border border-[#C9A24A]/45 bg-background shadow-sm"
          >
            <header className="flex items-center justify-between gap-3 border-b border-border bg-card px-4 py-3">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-extrabold text-foreground">
                  {selectedTitle || "تفاصيل السجل"}
                </h3>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-xl sm:rounded-lg border border-border bg-background px-3.5 py-1.5 text-xs font-bold text-foreground transition-colors hover:bg-muted shrink-0"
              >
                <X className="h-4 w-4" />
                <span>إغلاق</span>
              </button>
            </header>
            <div className="p-3.5 sm:p-5">{detail}</div>
          </section>
        ) : null}
      </div>
    );
  }

  return (
    <div className={`min-w-0 ${className}`}>
      <div className="min-w-0">{master}</div>

      {isDrawerOpen ? (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs"
          onClick={handleClose}
        >
          <section
            role="dialog"
            aria-modal="true"
            data-workspace-panel="open"
            aria-label={selectedTitle ? `تفاصيل: ${selectedTitle}` : "تفاصيل السجل"}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full sm:max-w-xl lg:max-w-2xl flex-col border-r border-border bg-background shadow-2xl"
          >
            <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-border bg-card px-4 py-3">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-extrabold text-foreground">
                  {selectedTitle || "تفاصيل السجل"}
                </h3>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-xl sm:rounded-lg border border-border bg-background px-3.5 py-1.5 text-xs font-bold text-foreground transition-colors hover:bg-muted shrink-0"
              >
                <X className="h-4 w-4" />
                <span>إغلاق</span>
              </button>
            </header>

            <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
              {detail}
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}

export function AdminInlineConfirm({
  message,
  confirmLabel = "تأكيد الحذف",
  cancelLabel = "إلغاء",
  tone = "danger",
  busy = false,
  onConfirm,
  onCancel,
  className = "",
}: {
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "warning" | "primary";
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  className?: string;
}) {
  const toneBox =
    tone === "primary"
      ? "border-[#C9A24A]/40 bg-[#0F2E36]/5 dark:bg-[#C9A24A]/10"
      : tone === "warning"
        ? "border-amber-500/35 bg-amber-500/10"
        : "border-red-500/35 bg-red-500/10";

  const confirmBtnCls =
    tone === "primary"
      ? ADMIN_BTN_PRIMARY_CLS
      : tone === "warning"
        ? "inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-amber-700 disabled:opacity-50"
        : "inline-flex items-center justify-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-red-700 disabled:opacity-50";

  return (
    <div
      role="alert"
      className={`flex flex-wrap items-center justify-between gap-2.5 rounded-lg border px-3 py-2.5 text-xs ${toneBox} ${className}`}
    >
      <div className="flex items-center gap-2 font-medium text-foreground">
        <AlertTriangle
          size={14}
          className={
            tone === "primary"
              ? "shrink-0 text-[#C9A24A]"
              : tone === "warning"
                ? "shrink-0 text-amber-600 dark:text-amber-400"
                : "shrink-0 text-red-600 dark:text-red-400"
          }
        />
        <span>{message}</span>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
          className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-50"
        >
          {cancelLabel}
        </button>
        <button type="button" disabled={busy} onClick={onConfirm} className={confirmBtnCls}>
          {busy ? <Loader2 size={12} className="animate-spin" /> : null}
          <span>{confirmLabel}</span>
        </button>
      </div>
    </div>
  );
}

export function AdminStatusText({
  label,
  tone = "neutral",
  icon,
}: {
  label: string;
  tone?: "neutral" | "success" | "warning" | "danger" | "gold";
  icon?: ReactNode;
}) {
  const toneCls =
    tone === "success"
      ? "text-emerald-700 dark:text-emerald-400"
      : tone === "warning"
        ? "text-amber-700 dark:text-amber-400"
        : tone === "danger"
          ? "text-red-700 dark:text-red-400"
          : tone === "gold"
            ? "text-[#0F2E36] dark:text-[#C9A24A]"
            : "text-muted-foreground";

  const dotCls =
    tone === "success"
      ? "bg-emerald-600 dark:bg-emerald-400"
      : tone === "warning"
        ? "bg-amber-600 dark:bg-amber-400"
        : tone === "danger"
          ? "bg-red-600 dark:bg-red-400"
          : tone === "gold"
            ? "bg-[#C9A24A]"
            : "bg-muted-foreground/60";

  return (
    <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold ${toneCls}`}>
      {icon ?? (
        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotCls}`} aria-hidden="true" />
      )}
      <span>{label}</span>
    </span>
  );
}

export function AdminEmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed border-border bg-card/60 px-6 py-12 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-muted/40 text-muted-foreground">
        {icon}
      </div>
      <div className="space-y-1">
        <p className="text-sm font-bold text-foreground">{title}</p>
        {description ? (
          <p className="mx-auto max-w-md text-xs text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}

export interface AdminFormFeedback {
  tone: FeedbackTone;
  title?: string;
  message: string;
  onRetry?: () => void;
  onDismiss?: () => void;
}

export function AdminStickyFormBar({
  feedback,
  saveLabel = "حفظ التعديلات",
  savingLabel = "جارٍ الحفظ...",
  cancelLabel = "إلغاء",
  isSaving = false,
  saveType = "button",
  onSave,
  onCancel,
  extraActions,
  className = "",
}: {
  feedback?: AdminFormFeedback | null;
  saveLabel?: string;
  savingLabel?: string;
  cancelLabel?: string;
  isSaving?: boolean;
  saveType?: "button" | "submit";
  onSave?: () => void;
  onCancel: () => void;
  extraActions?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`sticky bottom-0 z-10 space-y-2.5 border-t border-border bg-card/95 px-4 py-3 backdrop-blur-sm ${className}`}
    >
      {feedback ? (
        <InlineFeedbackBanner
          tone={feedback.tone}
          title={feedback.title}
          message={feedback.message}
          onRetry={feedback.onRetry}
          onDismiss={feedback.onDismiss}
        />
      ) : null}

      <div className="flex flex-wrap items-center justify-end gap-2">
        {extraActions}
        <button
          type="button"
          disabled={isSaving}
          onClick={onCancel}
          className={ADMIN_BTN_SECONDARY_CLS}
        >
          {cancelLabel}
        </button>
        <button
          type={saveType}
          disabled={isSaving}
          onClick={saveType === "button" ? onSave : undefined}
          className={ADMIN_BTN_PRIMARY_CLS}
        >
          {isSaving ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Save className="h-3.5 w-3.5" />
          )}
          <span>{isSaving ? savingLabel : saveLabel}</span>
        </button>
      </div>
    </div>
  );
}

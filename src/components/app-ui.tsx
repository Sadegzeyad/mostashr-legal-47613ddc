import { Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Heart, Inbox, RotateCw, X } from "lucide-react";
import type { ReactNode } from "react";
import type { Card } from "@/hooks/useAppData";
import { getIcon } from "@/lib/icons";

export function ServiceCard({
  card,
  onRemove,
  compact,
}: {
  card: Card;
  onRemove?: () => void;
  compact?: boolean;
}) {
  const Icon = getIcon(card.icon);
  return (
    <div className="relative">
      <Link
        to="/service/$id"
        params={{ id: card.id }}
        className="flex h-full flex-col rounded-2xl border border-border bg-card p-3 shadow-[var(--soft-shadow)] transition hover:border-secondary"
      >
        <div className="mb-2 flex items-start justify-between gap-2">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-gold-wash text-secondary">
            <Icon className="h-4 w-4" />
          </span>
          {card.badge && (
            <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">
              {card.badge}
            </span>
          )}
        </div>
        <h3
          className={`font-bold leading-snug text-foreground ${compact ? "text-[12px]" : "text-[13px]"}`}
        >
          {card.title}
        </h3>
        {!compact && (
          <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
            {card.description}
          </p>
        )}
        <span className="mt-auto flex items-center gap-1 pt-2 text-[11px] font-bold text-secondary">
          دخول <ArrowLeft className="h-3 w-3" />
        </span>
      </Link>
      {onRemove && (
        <button
          onClick={onRemove}
          aria-label="حذف من المفضلة"
          className="absolute left-2 bottom-2 grid h-7 w-7 place-items-center rounded-full bg-muted text-destructive"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="h-[150px] animate-pulse rounded-2xl border border-border bg-card p-3.5">
      <div className="h-10 w-10 rounded-xl bg-muted" />
      <div className="mt-3 h-4 w-2/3 rounded bg-muted" />
      <div className="mt-2 h-3 w-full rounded bg-muted" />
    </div>
  );
}

export function SkeletonGrid() {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: 6 }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  );
}

export function SectionHeader({
  title,
  description,
  icon,
}: {
  title: string;
  description?: string | null;
  icon?: string | null;
}) {
  const Icon = getIcon(icon);
  return (
    <div className="mb-3 flex items-start gap-2.5">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-secondary">
        <Icon className="h-5 w-5" />
      </span>
      <div>
        <h2 className="!text-base !leading-snug font-bold">{title}</h2>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
      </div>
    </div>
  );
}

export function FilterPills({
  items,
  active,
  onChange,
}: {
  items: { id: string; label: string }[];
  active: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
      {items.map((it) => (
        <button
          key={it.id}
          onClick={() => onChange(it.id)}
          className={`shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium transition ${
            active === it.id
              ? "border-secondary bg-secondary text-primary-foreground"
              : "border-border bg-card text-muted-foreground"
          }`}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  text,
  onRetry,
  icon,
}: {
  title: string;
  text?: string;
  onRetry?: () => void;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-card px-6 py-10 text-center">
      <span className="text-secondary">{icon ?? <Inbox className="h-10 w-10" />}</span>
      <h3 className="font-bold">{title}</h3>
      {text && <p className="text-sm text-muted-foreground">{text}</p>}
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-2 flex items-center gap-2 rounded-full bg-secondary px-5 py-2 text-sm font-bold text-primary-foreground"
        >
          <RotateCw className="h-4 w-4" /> إعادة المحاولة
        </button>
      )}
    </div>
  );
}

export function PageHeader({
  title,
  back = true,
  fallbackTo = "/",
  action,
}: {
  title: string;
  back?: boolean;
  fallbackTo?: string;
  action?: ReactNode;
}) {
  const router = useRouter();
  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.history.back();
    } else {
      router.navigate({ to: fallbackTo as never });
    }
  };
  return (
    <div
      className="sticky top-14 sm:top-16 z-20 flex items-center justify-between border-b border-[var(--gold-border)] px-4 py-2.5 shadow-2xs transition-colors duration-300"
      style={{ backgroundColor: "var(--bg-header)" }}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {back && (
          <button
            type="button"
            aria-label="رجوع"
            title="رجوع"
            onClick={handleBack}
            className="flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[var(--bg-card)] px-2.5 text-xs font-bold text-foreground border border-[var(--gold-border)] hover:bg-[var(--gold-wash)] hover:border-[var(--gold-primary)] transition-colors shadow-2xs shrink-0"
          >
            <ArrowRight className="h-4 w-4 text-[var(--gold-primary)]" />
            <span>رجوع</span>
          </button>
        )}
        <h1 className="text-xs sm:text-sm font-extrabold text-foreground truncate">{title}</h1>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function FavIcon({ active }: { active: boolean }) {
  return <Heart className={`h-4 w-4 ${active ? "fill-current" : ""}`} />;
}

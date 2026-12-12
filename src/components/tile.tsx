import { Link } from "@tanstack/react-router";
import { getIcon } from "@/lib/icons";

const cls =
  "luxury-card flex aspect-square flex-col items-center justify-center gap-2 p-2.5 text-center active:scale-95 transition-transform duration-200";

export function Tile({
  to,
  id,
  icon,
  label,
  onClick,
}: {
  to?: "/section/$id" | "/service/$id" | "/virtual-court" | "/feedback" | string | undefined;
  id: string;
  icon?: string | null;
  label: string;
  onClick?: (() => void) | undefined;
}) {
  const Icon = getIcon(icon);

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cls}>
        <div className="gold-icon-ring">
          <Icon className="h-6 w-6 stroke-[1.9]" />
        </div>
        <span className="text-[12px] sm:text-[13px] font-bold leading-tight text-[var(--text-gold)] line-clamp-2 px-1">
          {label}
        </span>
      </button>
    );
  }

  if (to && to.startsWith("/") && !to.includes("$id")) {
    return (
      <Link to={to as never} className={cls}>
        <div className="gold-icon-ring">
          <Icon className="h-6 w-6 stroke-[1.9]" />
        </div>
        <span className="text-[12px] sm:text-[13px] font-bold leading-tight text-[var(--text-gold)] line-clamp-2 px-1">
          {label}
        </span>
      </Link>
    );
  }

  return (
    <Link to={(to || "/service/$id") as "/service/$id"} params={{ id }} className={cls}>
      <div className="gold-icon-ring">
        <Icon className="h-6 w-6 stroke-[1.9]" />
      </div>
      <span className="text-[12px] sm:text-[13px] font-bold leading-tight text-[var(--text-gold)] line-clamp-2 px-1">
        {label}
      </span>
    </Link>
  );
}

export function TileSkeleton() {
  return (
    <div className="grid grid-cols-3 gap-3">
      {Array.from({ length: 9 }).map((_, i) => (
        <div
          key={i}
          className="aspect-square animate-pulse rounded-2xl bg-card border border-[var(--gold-border)] shadow-xs"
        />
      ))}
    </div>
  );
}

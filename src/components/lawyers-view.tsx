import { useMemo, useState } from "react";
import { RefreshCw, Scale } from "lucide-react";
import { useLawyers } from "@/hooks/useLawyers";
import type { Lawyer } from "@/lib/lawyers-data";

function LawyerAvatar({ lawyer }: { lawyer: Lawyer }) {
  const [imgError, setImgError] = useState(false);

  const initials = useMemo(() => {
    const clean = lawyer.name.replace(/^(المحامي|المستشار|القاضي|الدكتور|الأستاذ)\s+/g, "").trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`;
    }
    return clean.slice(0, 2) || "م";
  }, [lawyer.name]);

  if (lawyer.avatarUrl && !imgError) {
    return (
      <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-2 border-[#C9A24A] bg-[#0F2E36] shadow-md">
        <img
          src={lawyer.avatarUrl}
          alt={lawyer.name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div className="relative flex h-20 w-20 shrink-0 flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-[#C9A24A] bg-gradient-to-br from-[#122846] via-[#0F2E36] to-[#08151d] text-[#f3d79b] shadow-md">
      <Scale className="mb-0.5 h-6 w-6 text-[#C9A24A]" />
      <span className="text-xs font-extrabold">{initials}</span>
    </div>
  );
}

function LawyerCover({ lawyer }: { lawyer: Lawyer }) {
  const [coverError, setCoverError] = useState(false);

  return (
    <div className="relative h-28 w-full overflow-hidden bg-gradient-to-r from-[#0b192c] via-[#0F2E36] to-[#132a4a]">
      {lawyer.coverUrl && !coverError ? (
        <img
          src={lawyer.coverUrl}
          alt={`غلاف ${lawyer.name}`}
          referrerPolicy="no-referrer"
          onError={() => setCoverError(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="absolute inset-0 opacity-25 bg-[radial-gradient(#C9A24A_1px,transparent_1px)] [background-size:14px_14px]" />
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 to-transparent" />
    </div>
  );
}

export function LawyersView() {
  const { lawyers, isLoading, isError, refetch } = useLawyers();

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="h-64 animate-pulse rounded-2xl border border-border bg-card" />
        <div className="h-64 animate-pulse rounded-2xl border border-border bg-card" />
      </div>
    );
  }

  if (isError || lawyers.length === 0) {
    return (
      <section className="rounded-2xl border border-border bg-card p-6 text-center shadow-[var(--soft-shadow)] space-y-3">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary/15 text-secondary">
          <Scale className="h-7 w-7" />
        </div>
        <p className="text-sm font-bold text-foreground">جاري تحديث واعتماد جدول المحامين المعتمدين لدى المنصة</p>
        <button
          type="button"
          onClick={refetch}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-border bg-background px-4 py-2 text-xs font-bold text-foreground hover:border-secondary"
        >
          <RefreshCw className="h-3.5 w-3.5 text-secondary" />
          <span>إعادة المحاولة</span>
        </button>
      </section>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {lawyers.map((lawyer) => (
        <article
          key={lawyer.id}
          className="overflow-hidden rounded-2xl border border-[var(--gold-border)] bg-card shadow-[var(--soft-shadow)]"
        >
          <LawyerCover lawyer={lawyer} />

          <div className="px-4 pb-5">
            <div className="-mt-10 flex justify-start">
              <LawyerAvatar lawyer={lawyer} />
            </div>

            <h2 className="mt-3 text-base font-extrabold text-foreground">{lawyer.name}</h2>

            {lawyer.bio && (
              <p className="mt-2 whitespace-pre-line text-xs sm:text-[13px] leading-relaxed text-muted-foreground">
                {lawyer.bio}
              </p>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}

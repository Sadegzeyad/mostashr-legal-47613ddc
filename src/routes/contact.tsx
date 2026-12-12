import { createFileRoute } from "@tanstack/react-router";
import {
  Building2,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Share2,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/app-ui";
import { WHATSAPP } from "@/components/side-drawer";
import {
  SOCIAL_PLATFORM_LABELS,
  cleanTelHref,
  cleanWhatsappUrl,
  useContactInfo,
  type SocialPlatform,
} from "@/lib/contact-info";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "تواصل معنا وعناوين المكتب — المُستشار" },
      {
        name: "description",
        content: "أرقام التواصل، روابط مواقع التواصل الاجتماعي، وعنوان مكتب المحامي وساعات العمل.",
      },
      { property: "og:title", content: "تواصل معنا وعناوين المكتب — المُستشار" },
      {
        property: "og:description",
        content: "أرقام التواصل، روابط مواقع التواصل الاجتماعي، وعنوان مكتب المحامي وساعات العمل.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Contact,
});

function SocialBrandIcon({ platform }: { platform: SocialPlatform }) {
  switch (platform) {
    case "whatsapp":
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
          <path d="M12.04 2a9.9 9.9 0 0 0-8.52 14.95L2 22l5.2-1.36A9.9 9.9 0 1 0 12.04 2Zm5.78 14.07c-.24.68-1.38 1.29-1.92 1.37-.5.07-1.14.1-1.84-.12-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.9-4.27-5.05-4.47-.15-.2-1.2-1.6-1.2-3.05 0-1.45.76-2.17 1.03-2.46.27-.3.59-.37.78-.37h.56c.18 0 .42-.07.66.5.24.58.83 2.02.9 2.17.07.15.12.33.02.53-.1.2-.15.32-.3.5-.15.17-.31.39-.45.52-.15.15-.3.31-.13.61.18.3.78 1.29 1.68 2.09 1.15 1.03 2.13 1.35 2.43 1.5.3.15.48.13.65-.08.18-.2.75-.87.95-1.17.2-.3.4-.25.67-.15.27.1 1.72.81 2.02.96.3.15.5.22.57.35.07.13.07.74-.17 1.42Z" />
        </svg>
      );
    case "facebook":
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
          <path d="M13.5 22v-8h2.7l.4-3.1h-3.1V8.9c0-.9.25-1.5 1.54-1.5H16.7V4.6c-.29-.04-1.27-.12-2.42-.12-2.4 0-4.04 1.46-4.04 4.15v2.31H7.5V14h2.74v8h3.26Z" />
        </svg>
      );
    case "twitter":
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
        </svg>
      );
    case "instagram":
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
          <path d="M7.8 2h8.4A5.8 5.8 0 0 1 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8A5.8 5.8 0 0 1 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2Zm-.2 2A3.6 3.6 0 0 0 4 7.6v8.8A3.6 3.6 0 0 0 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6A3.6 3.6 0 0 0 16.4 4H7.6Zm9.65 1.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5ZM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z" />
        </svg>
      );
    case "youtube":
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
          <path d="M21.58 7.19a2.75 2.75 0 0 0-1.94-1.95C17.93 4.75 12 4.75 12 4.75s-5.93 0-7.64.49A2.75 2.75 0 0 0 2.42 7.2 28.6 28.6 0 0 0 2 12a28.6 28.6 0 0 0 .42 4.81 2.75 2.75 0 0 0 1.94 1.95c1.71.49 7.64.49 7.64.49s5.93 0 7.64-.49a2.75 2.75 0 0 0 1.94-1.95A28.6 28.6 0 0 0 22 12a28.6 28.6 0 0 0-.42-4.81ZM10 15.25v-6.5L15.6 12 10 15.25Z" />
        </svg>
      );
    case "telegram":
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
          <path d="M20.665 3.717 2.935 10.554c-1.21.486-1.203 1.161-.222 1.462l4.552 1.42 10.532-6.645c.498-.303.953-.14.579.192l-8.533 7.701-.314 4.692c.46 0 .663-.211.921-.46l2.211-2.15 4.599 3.397c.848.467 1.457.227 1.668-.785l3.019-14.228c.309-1.239-.473-1.8-1.282-1.434Z" />
        </svg>
      );
    case "tiktok":
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
          <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1.04-.1Z" />
        </svg>
      );
    default:
      return <Globe className="h-5 w-5" aria-hidden="true" />;
  }
}

const SOCIAL_COLOR_CLASS: Record<SocialPlatform, string> = {
  whatsapp: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/25",
  facebook: "text-blue-600 dark:text-blue-400 bg-blue-500/10 border-blue-500/25",
  twitter: "text-foreground bg-muted/50 border-border",
  instagram: "text-pink-600 dark:text-pink-400 bg-pink-500/10 border-pink-500/25",
  youtube: "text-red-600 dark:text-red-400 bg-red-500/10 border-red-500/25",
  telegram: "text-sky-600 dark:text-sky-400 bg-sky-500/10 border-sky-500/25",
  tiktok: "text-foreground bg-muted/50 border-border",
  website: "text-[var(--gold-primary)] bg-[var(--gold-wash)] border-[var(--gold-border)]",
};

export function Contact() {
  const { data: contact } = useContactInfo();
  const [name, setName] = useState("");
  const [msg, setMsg] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activePhones = contact.phones.filter((p) => p.isActive !== false && p.number.trim());
  const activeSocials = contact.socials.filter((s) => s.isActive !== false && s.url.trim());
  const primaryWa = contact.whatsappPrimary || WHATSAPP;
  const waMessage = `السلام عليكم، أنا ${name.trim() || "موكل"}.\n${msg.trim()}`;
  const waHref = cleanWhatsappUrl(primaryWa, waMessage);

  const mapsHref =
    contact.mapsUrl?.trim() ||
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(contact.officeAddress)}`;

  const copyPhone = async (id: string, number: string) => {
    try {
      await navigator.clipboard.writeText(number);
      setCopiedId(id);
      toast.success("تم نسخ رقم التواصل");
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1800);
    } catch {
      toast.error("تعذّر النسخ تلقائياً");
    }
  };

  const inputCls =
    "w-full rounded-xl border border-border bg-background p-3 text-sm text-foreground outline-none focus:border-[var(--gold-primary)] transition-colors";

  return (
    <div className="min-h-screen pb-28">
      <PageHeader title="تواصل معنا" />
      <main className="mx-auto max-w-xl space-y-4 p-4">
        {/* 1. بطاقة عنوان المكتب وساعات العمل */}
        <section
          aria-label="عنوان المكتب"
          className="rounded-2xl border border-[var(--gold-border)] bg-card p-4 sm:p-5 shadow-sm space-y-3"
        >
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-[var(--gold-border)] bg-[var(--gold-wash)] text-[var(--gold-primary)]">
              <Building2 className="h-5 w-5" />
            </span>
            <div className="min-w-0 space-y-1">
              <span className="inline-block text-[11px] font-bold text-[var(--gold-primary)]">
                عنوان المكتب والمقر الرئيسي
              </span>
              <h2 className="text-sm sm:text-base font-extrabold text-foreground leading-snug">
                {contact.officeTitle}
              </h2>
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-border bg-background/70 p-3 text-xs">
            <div className="flex items-start gap-2 text-foreground">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--gold-primary)]" />
              <span className="leading-relaxed font-semibold">{contact.officeAddress}</span>
            </div>
            {contact.workingHours?.trim() && (
              <div className="flex items-start gap-2 text-muted-foreground">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--gold-primary)]" />
                <span className="leading-relaxed">{contact.workingHours}</span>
              </div>
            )}
            {contact.email?.trim() && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Mail className="h-4 w-4 shrink-0 text-[var(--gold-primary)]" />
                <a
                  href={`mailto:${contact.email.trim()}`}
                  dir="ltr"
                  className="font-semibold text-foreground hover:text-[var(--gold-primary)] transition-colors"
                >
                  {contact.email.trim()}
                </a>
              </div>
            )}
          </div>

          <a
            href={mapsHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[var(--gold-border)] bg-[var(--gold-wash)] px-4 py-2.5 text-xs font-extrabold text-[var(--gold-primary)] hover:border-[var(--gold-primary)] transition-colors"
          >
            <Navigation className="h-4 w-4" />
            <span>فتح موقع المكتب على الخريطة</span>
            <ExternalLink className="h-3.5 w-3.5 opacity-80" />
          </a>
        </section>

        {/* 2. بطاقة أرقام التواصل */}
        {activePhones.length > 0 && (
          <section
            aria-label="أرقام التواصل"
            className="rounded-2xl border border-[var(--gold-border)] bg-card p-4 sm:p-5 shadow-sm space-y-3"
          >
            <div className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-[var(--gold-primary)]" />
              <h2 className="text-sm font-extrabold text-foreground">أرقام التواصل المباشر</h2>
            </div>

            <div className="space-y-2.5">
              {activePhones.map((phone) => (
                <div
                  key={phone.id}
                  className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-border bg-background/70 p-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-[11px] font-bold text-muted-foreground">{phone.label}</p>
                    <a
                      href={cleanTelHref(phone.number)}
                      dir="ltr"
                      className="inline-block text-sm font-extrabold text-foreground hover:text-[var(--gold-primary)] tabular-nums"
                    >
                      {phone.number}
                    </a>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <a
                      href={cleanTelHref(phone.number)}
                      aria-label={`اتصال بـ ${phone.number}`}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[var(--gold-primary)] px-3 text-xs font-extrabold text-[#050a15] hover:opacity-95 transition-opacity"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      <span>اتصال</span>
                    </a>
                    {phone.isWhatsapp && (
                      <a
                        href={cleanWhatsappUrl(phone.number)}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`مراسلة واتساب ${phone.number}`}
                        className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 text-xs font-extrabold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/20 transition-colors"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>واتساب</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => void copyPhone(phone.id, phone.number)}
                      aria-label={`نسخ الرقم ${phone.number}`}
                      className="grid h-10 w-10 place-items-center rounded-xl border border-border bg-card text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {copiedId === phone.id ? (
                        <Check className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 3. بطاقة مواقع التواصل الاجتماعي */}
        {activeSocials.length > 0 && (
          <section
            aria-label="مواقع التواصل الاجتماعي"
            className="rounded-2xl border border-[var(--gold-border)] bg-card p-4 sm:p-5 shadow-sm space-y-3"
          >
            <div className="flex items-center gap-2">
              <Share2 className="h-4 w-4 text-[var(--gold-primary)]" />
              <h2 className="text-sm font-extrabold text-foreground">
                منصات ومواقع التواصل الاجتماعي
              </h2>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {activeSocials.map((soc) => {
                const label = soc.label?.trim() || SOCIAL_PLATFORM_LABELS[soc.platform];
                return (
                  <a
                    key={soc.id}
                    href={soc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`flex min-h-12 items-center gap-2.5 rounded-xl border p-2.5 text-xs font-extrabold transition-transform active:scale-[0.98] hover:opacity-90 ${SOCIAL_COLOR_CLASS[soc.platform] ?? SOCIAL_COLOR_CLASS.website}`}
                  >
                    <span className="shrink-0">
                      <SocialBrandIcon platform={soc.platform} />
                    </span>
                    <span className="truncate">{label}</span>
                  </a>
                );
              })}
            </div>
          </section>
        )}

        {/* 4. نموذج المراسلة المباشرة عبر واتساب */}
        <section className="space-y-3 rounded-2xl border border-[var(--gold-border)] bg-card p-4 sm:p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <MessageCircle className="h-4 w-4 text-[var(--gold-primary)]" />
            <h2 className="text-sm font-extrabold text-foreground">راسل المحامي عبر واتساب</h2>
          </div>
          <input
            className={inputCls}
            placeholder="اسمك الكامل"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <textarea
            className={inputCls}
            rows={4}
            placeholder="اكتب رسالتك أو موضوع الاستشارة..."
            value={msg}
            onChange={(e) => setMsg(e.target.value)}
          />
          {msg.trim() ? (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--gold-primary)] font-extrabold text-[#050a15] shadow-xs hover:opacity-95 transition-opacity"
            >
              <MessageCircle className="h-5 w-5" />
              <span>إرسال عبر واتساب</span>
            </a>
          ) : (
            <button
              type="button"
              disabled
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--gold-primary)] font-extrabold text-[#050a15] opacity-50"
            >
              <MessageCircle className="h-5 w-5" />
              <span>إرسال عبر واتساب</span>
            </button>
          )}
        </section>
      </main>
    </div>
  );
}

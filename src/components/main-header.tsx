import { Link } from "@tanstack/react-router";
import { BrandEmblem } from "@/components/BrandEmblem";
import { BellLink, SideDrawer } from "@/components/side-drawer";
import { DEFAULT_PLATFORM_IDENTITY, usePlatformIdentity } from "@/lib/brand-logo";

export function MainHeader() {
  const { data: identity } = usePlatformIdentity();
  const platformName = identity?.name || DEFAULT_PLATFORM_IDENTITY.name;
  const platformSubtitle = identity?.subtitle || DEFAULT_PLATFORM_IDENTITY.subtitle;

  return (
    <header
      className="fixed top-0 inset-x-0 z-40 min-h-[60px] sm:min-h-[68px] border-b border-[var(--gold-border)] shadow-xs transition-colors duration-300"
      style={{ backgroundColor: "var(--bg-header)" }}
    >
      <div className="mx-auto flex min-h-[60px] sm:min-h-[68px] max-w-2xl items-center justify-between px-2.5 sm:px-4 py-1.5 gap-2 sm:gap-3">
        {/* زر القائمة الجانبية في أقصى اليمين */}
        <div className="flex items-center shrink-0">
          <SideDrawer />
        </div>

        {/* شعار المنصة البارز واسم المنصة الرئيسي والفرعي بتناسق رأسي وأفقي */}
        <Link
          to="/"
          aria-label={`${platformName} - الرئيسية`}
          title={`${platformName} - ${platformSubtitle}`}
          className="flex flex-1 items-center justify-center gap-2.5 sm:gap-3 min-w-0 overflow-hidden hover:opacity-95 transition-opacity"
        >
          {/* إطار الشعار المكبّر والواضح */}
          <span
            data-testid="header-brand-emblem-box"
            className="grid h-14 w-14 sm:h-16 sm:w-16 shrink-0 place-items-center overflow-hidden rounded-2xl border border-[var(--gold-border)]/70 bg-[var(--gold-wash)]/45 p-0.5 text-[var(--gold-primary)] shadow-xs"
          >
            <BrandEmblem
              className="h-7 w-7 sm:h-8 sm:w-8 stroke-[2.2]"
              imgClassName="h-full w-full object-contain"
            />
          </span>

          {/* العنوان الرئيسي في سطر واحد صارم والعنوان الفرعي أسفله بتدرج خط متوازن */}
          <div className="flex flex-1 flex-col text-right min-w-0 overflow-hidden leading-tight justify-center">
            <span
              className="block max-w-full font-black text-[var(--gold-primary)] tracking-normal whitespace-nowrap overflow-hidden text-ellipsis text-xs sm:text-base"
            >
              {platformName}
            </span>
            <span
              className="block max-w-full font-bold text-muted-foreground tracking-normal whitespace-nowrap overflow-hidden text-ellipsis mt-0.5 text-[10px] sm:text-xs"
            >
              {platformSubtitle}
            </span>
          </div>
        </Link>

        {/* جرس الإشعارات في الجانب الآخر (أقصى اليسار) */}
        <div className="flex items-center shrink-0">
          <BellLink />
        </div>
      </div>
    </header>
  );
}

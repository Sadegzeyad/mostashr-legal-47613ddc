import { render, screen } from "@testing-library/react";
import { QueryClient } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ path: "/advisor" }));
vi.mock("@tanstack/react-router", () => ({
  createRootRouteWithContext: () => () => ({ useRouteContext: () => ({ queryClient: new QueryClient() }) }),
  useRouterState: () => state.path,
  Outlet: () => <main>page</main>,
  Link: () => null, useRouter: () => ({}), HeadContent: () => null, Scripts: () => null,
}));
vi.mock("@/components/main-header", () => ({ MainHeader: () => <header aria-label="public-header" /> }));
vi.mock("@/components/bottom-nav", () => ({ BottomNav: () => <nav aria-label="public-bottom-nav" /> }));
vi.mock("@/components/news-ticker", () => ({ NewsTickerBar: () => <div aria-label="public-ticker" /> }));
vi.mock("@/components/consultation-widget", () => ({ ConsultationWidget: () => <div aria-label="public-widget" /> }));
vi.mock("@/components/auth-profile-completion-modal", () => ({ AuthProfileCompletionModal: () => null }));
vi.mock("@/components/SplashScreen", () => ({ SplashScreen: () => null }));
vi.mock("@/components/OnboardingScreens", () => ({ OnboardingScreens: () => null }));
vi.mock("@/components/LovableBadgeGuard", () => ({ LovableBadgeGuard: () => null }));
vi.mock("@/components/ui/sonner", () => ({ Toaster: () => null }));
vi.mock("@/lib/brand-logo", () => ({ useBrandLogo: () => ({}), usePlatformIdentity: () => ({}) }));
import { RootComponent } from "@/routes/__root";

describe("advisor fullscreen isolation", () => {
  beforeEach(() => { state.path = "/advisor"; });
  it.each(["/advisor", "/advisor/history"])("hides public chrome on %s", (path) => {
    state.path = path; render(<RootComponent />);
    for (const name of ["public-header", "public-bottom-nav", "public-ticker", "public-widget"]) expect(screen.queryByLabelText(name)).not.toBeInTheDocument();
  });
  it("keeps header and bottom navigation on the home page", () => {
    state.path = "/"; render(<RootComponent />);
    expect(screen.getByLabelText("public-header")).toBeInTheDocument();
    expect(screen.getByLabelText("public-bottom-nav")).toBeInTheDocument();
  });
});
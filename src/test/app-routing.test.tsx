import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });
  it("matches the standalone contract library", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(router.matchRoutes("/contracts").at(-1)?.routeId).toBe("/contracts");
  });
  it("matches all 6 newly extracted standalone legal service routes", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(router.matchRoutes("/courts").at(-1)?.routeId).toBe("/courts");
    expect(router.matchRoutes("/know-rights").at(-1)?.routeId).toBe("/know-rights");
    expect(router.matchRoutes("/lawsuits").at(-1)?.routeId).toBe("/lawsuits");
    expect(router.matchRoutes("/supreme-court").at(-1)?.routeId).toBe("/supreme-court");
    expect(router.matchRoutes("/lawyers").at(-1)?.routeId).toBe("/lawyers");
    expect(router.matchRoutes("/media").at(-1)?.routeId).toBe("/media");
    expect(router.matchRoutes("/appointments").at(-1)?.routeId).toBe("/appointments");
  });
});

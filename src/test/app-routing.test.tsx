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

  it("registers the identity setup route", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/identity");

    expect(matches.at(-1)?.routeId).toBe("/identity");
  });

  it("registers the contextual check-in route", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/check-in");

    expect(matches.at(-1)?.routeId).toBe("/check-in");
  });

  it("registers the public competition portal route", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/public/competitions/myc-2027");

    expect(matches.at(-1)?.routeId).toBe("/public/competitions/$competitionId");
  });

  it("registers the competition oversight detail route", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/competitions/oversight/myc-2027");

    expect(matches.at(-1)?.routeId).toBe("/competitions/oversight/$competitionId");
  });

  it("registers the Federation and AI Assistant preview routes", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    expect(router.matchRoutes("/federation").at(-1)?.routeId).toBe("/federation");
    expect(router.matchRoutes("/assistant").at(-1)?.routeId).toBe("/assistant");
  });

  it("registers the live Attendance route", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    expect(router.matchRoutes("/attendance").at(-1)?.routeId).toBe("/attendance");
  });

  it("registers separate onboarding, organization registration, and organization workspace routes", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    expect(router.matchRoutes("/onboarding").at(-1)?.routeId).toBe("/onboarding");
    expect(router.matchRoutes("/organization-registration").at(-1)?.routeId).toBe(
      "/organization-registration",
    );
    expect(
      router
        .matchRoutes("/organization-workspace/11111111-1111-1111-1111-111111111111")
        .at(-1)?.routeId,
    ).toBe("/organization-workspace/$orgId");
  });

  it("registers organization and role reviewer queues under the association workspace", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    expect(
      router.matchRoutes("/association/organization-registrations").at(-1)?.routeId,
    ).toBe("/association/organization-registrations");
    expect(router.matchRoutes("/association/role-applications").at(-1)?.routeId).toBe(
      "/association/role-applications",
    );
  });
});

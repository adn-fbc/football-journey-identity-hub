import { describe, expect, it } from "vitest";
import {
  canApproveOpportunityApplication,
  canBrowseOpportunities,
  canHostViewApplication,
  canReviewOpportunityApplications,
} from "@/lib/opportunities-access";

describe("opportunities access", () => {
  it("allows families to browse and only organization admins to review applications", () => {
    expect(canBrowseOpportunities("player")).toBe(true);
    expect(canBrowseOpportunities("parent")).toBe(true);
    expect(canBrowseOpportunities("org_admin")).toBe(false);
    expect(canReviewOpportunityApplications("org_admin")).toBe(true);
    expect(canReviewOpportunityApplications("parent")).toBe(false);
    expect(canReviewOpportunityApplications("scout")).toBe(false);
  });

  it("keeps pending applications hidden from hosts until the guardian approves", () => {
    const application = {
      id: "application-pending",
      opportunityId: "opportunity-1",
      playerId: "p-123",
      playerName: "Muhammad Rizky Pratama",
      footballId: "FID-000123",
      guardianId: "g-1",
      status: "awaiting_guardian_approval" as const,
      appliedAt: "2027-01-01T10:00:00+08:00",
      sharedSections: ["football_profile"],
      guardianApproved: false,
    };

    expect(canApproveOpportunityApplication("parent", application, "g-1")).toBe(true);
    expect(canApproveOpportunityApplication("parent", application, "g-other")).toBe(false);
    expect(canHostViewApplication("org_admin", application)).toBe(false);
    expect(
      canHostViewApplication("org_admin", {
        ...application,
        status: "under_review",
        guardianApproved: true,
      }),
    ).toBe(true);
    expect(
      canHostViewApplication("parent", {
        ...application,
        status: "under_review",
        guardianApproved: true,
      }),
    ).toBe(false);
  });
});

import type { RoleId } from "@/config/roles";
import type { OpportunityApplication } from "@/data/opportunities-mock";

export function canBrowseOpportunities(role: RoleId) {
  return role === "player" || role === "parent";
}

export function canReviewOpportunityApplications(role: RoleId) {
  return role === "org_admin";
}

export function canApproveOpportunityApplication(
  role: RoleId,
  application: OpportunityApplication,
  guardianId?: string,
) {
  return (
    role === "parent" &&
    application.status === "awaiting_guardian_approval" &&
    application.guardianId === guardianId
  );
}

export function canHostViewApplication(
  role: RoleId,
  application: Pick<OpportunityApplication, "guardianApproved" | "status">,
) {
  return role === "org_admin" && application.guardianApproved === true;
}

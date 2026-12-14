import { getReferenceDate } from "@/data/repository";
import {
  OPPORTUNITIES,
  OPPORTUNITY_APPLICATIONS,
  type Opportunity,
  type OpportunityApplication,
} from "@/data/opportunities-mock";

export type { Opportunity, OpportunityApplication } from "@/data/opportunities-mock";

let opportunities = OPPORTUNITIES.map((opportunity) => ({
  ...opportunity,
  requirements: [...opportunity.requirements],
}));
let applications = OPPORTUNITY_APPLICATIONS.map((application) => ({
  ...application,
  sharedSections: [...application.sharedSections],
}));

export interface OpportunityFilters {
  type?: Opportunity["type"];
  ageCategory?: Opportunity["ageCategory"];
  search?: string;
}

export function getOpportunities(filters: OpportunityFilters = {}): Opportunity[] {
  const search = filters.search?.trim().toLocaleLowerCase("id-ID");
  return opportunities
    .filter((opportunity) => !filters.type || opportunity.type === filters.type)
    .filter(
      (opportunity) => !filters.ageCategory || opportunity.ageCategory === filters.ageCategory,
    )
    .filter(
      (opportunity) =>
        !search ||
        `${opportunity.title} ${opportunity.organizationName} ${opportunity.location}`
          .toLocaleLowerCase("id-ID")
          .includes(search),
    )
    .map((opportunity) => ({ ...opportunity, requirements: [...opportunity.requirements] }));
}

export function getOpportunityById(id: string): Opportunity | undefined {
  const opportunity = opportunities.find((item) => item.id === id);
  return opportunity ? { ...opportunity, requirements: [...opportunity.requirements] } : undefined;
}

export function getApplicationsForPlayer(playerId: string): OpportunityApplication[] {
  return applications
    .filter((application) => application.playerId === playerId)
    .map((application) => ({ ...application, sharedSections: [...application.sharedSections] }));
}

export function getApplicationsForGuardian(guardianId: string): OpportunityApplication[] {
  return applications
    .filter((application) => application.guardianId === guardianId)
    .map((application) => ({ ...application, sharedSections: [...application.sharedSections] }));
}

export type HostOpportunityApplication = Omit<OpportunityApplication, "guardianId">;

export function getApplicationsForHost(organizationId: string): HostOpportunityApplication[] {
  const hostOpportunityIds = new Set(
    opportunities
      .filter((opportunity) => opportunity.organizationId === organizationId)
      .map((opportunity) => opportunity.id),
  );
  return applications
    .filter((application) => hostOpportunityIds.has(application.opportunityId))
    .filter((application) => application.guardianApproved === true)
    .map(({ guardianId: _guardianId, ...application }) => ({
      ...application,
      sharedSections: [...application.sharedSections],
    }));
}

export type SubmitApplicationInput = {
  opportunityId: string;
  playerId: string;
  playerName: string;
  footballId: string;
  guardianId: string;
  birthYear: number;
  sharedSections: string[];
};

export type SubmitApplicationResult =
  | { ok: true; application: OpportunityApplication }
  | {
      ok: false;
      reason:
        | "opportunity_not_found"
        | "invalid_application"
        | "not_eligible"
        | "at_capacity"
        | "deadline_passed"
        | "duplicate_application";
    };

export function submitApplication(input: SubmitApplicationInput): SubmitApplicationResult {
  const opportunity = opportunities.find((item) => item.id === input.opportunityId);
  if (!opportunity) return { ok: false, reason: "opportunity_not_found" };
  if (
    !input.playerId.trim() ||
    !input.playerName.trim() ||
    !input.footballId.trim() ||
    !input.guardianId.trim() ||
    input.sharedSections.length === 0
  ) {
    return { ok: false, reason: "invalid_application" };
  }
  if (input.birthYear < opportunity.birthYearMin || input.birthYear > opportunity.birthYearMax) {
    return { ok: false, reason: "not_eligible" };
  }
  if (opportunity.applicantCount >= opportunity.quota) return { ok: false, reason: "at_capacity" };
  if (opportunity.deadline < getReferenceDate()) return { ok: false, reason: "deadline_passed" };
  if (
    applications.some(
      (application) =>
        application.opportunityId === input.opportunityId &&
        application.playerId === input.playerId,
    )
  ) {
    return { ok: false, reason: "duplicate_application" };
  }

  const referenceYear = new Date(getReferenceDate()).getFullYear();
  const isMinor = referenceYear - input.birthYear < 18;
  const application: OpportunityApplication = {
    id: `application-${input.opportunityId}-${input.playerId}-${Date.now()}`,
    opportunityId: input.opportunityId,
    playerId: input.playerId,
    playerName: input.playerName,
    footballId: input.footballId,
    guardianId: input.guardianId,
    status: isMinor ? "awaiting_guardian_approval" : "under_review",
    appliedAt: new Date().toISOString(),
    sharedSections: [...new Set(input.sharedSections)],
    guardianApproved: !isMinor,
  };
  applications = [...applications, application];
  opportunities = opportunities.map((item) =>
    item.id === opportunity.id ? { ...item, applicantCount: item.applicantCount + 1 } : item,
  );
  return {
    ok: true,
    application: { ...application, sharedSections: [...application.sharedSections] },
  };
}

export type GuardianDecisionResult =
  | { ok: true; application: OpportunityApplication }
  | { ok: false; reason: "application_not_found" | "forbidden" | "not_awaiting_guardian" };

export function decideGuardianApproval(
  applicationId: string,
  approve: boolean,
  guardianId: string,
): GuardianDecisionResult {
  const application = applications.find((item) => item.id === applicationId);
  if (!application) return { ok: false, reason: "application_not_found" };
  if (application.guardianId !== guardianId) return { ok: false, reason: "forbidden" };
  if (application.status !== "awaiting_guardian_approval")
    return { ok: false, reason: "not_awaiting_guardian" };
  const updated: OpportunityApplication = {
    ...application,
    status: approve ? "under_review" : "declined",
    guardianApproved: approve,
  };
  applications = applications.map((item) => (item.id === applicationId ? updated : item));
  return { ok: true, application: { ...updated, sharedSections: [...updated.sharedSections] } };
}

import { createMiddleware } from "@tanstack/react-start";
import type { RoleId } from "@/config/roles";
import type { AuthenticatedActor } from "../integrations/supabase/auth-boundary";

export type PlayerDataCategory =
  | "profile"
  | "affiliations"
  | "journey"
  | "matches"
  | "schedule"
  | "attendance"
  | "development"
  | "achievements"
  | "registrations"
  | "payments"
  | "notifications"
  | "sensitive_records";

export type DocumentCategory =
  | "birth_certificate"
  | "family_card"
  | "medical_clearance"
  | "competition_player_card"
  | "school_enrolment_letter";

export type DocumentView = "status" | "metadata" | "content";
export type DocumentPurpose =
  | "self_service"
  | "guardian_care"
  | "identity_verification"
  | "eligibility_check"
  | "competition_entry";
type AuthorizationDataCategory = PlayerDataCategory | DocumentCategory;

export type AuthorizationPermission =
  | "organization.read"
  | `player.${PlayerDataCategory}.read`
  | `document.${DocumentCategory}.${DocumentView}.read`
  | "team.read"
  | "team.roster.manage"
  | "competition.read"
  | "competition.manage"
  | "competition.export"
  | "competition.oversight"
  | "membership.review"
  | "membership.kta.read"
  | "match.read"
  | "attendance.check_in.write";

export type AuthorizationRequest =
  | { resource: "organization"; action: "read"; organizationId: string }
  | {
      resource: "player";
      action: "read";
      playerId: string;
      category: PlayerDataCategory;
      organizationId?: string;
      teamId?: string;
    }
  | {
      resource: "document";
      action: "read_status" | "read_metadata" | "read_content";
      playerId: string;
      category: DocumentCategory;
      purpose: DocumentPurpose;
      organizationId?: string;
      teamId?: string;
      competitionId?: string;
    }
  | { resource: "team"; action: "read" | "roster.manage"; teamId: string; organizationId: string }
  | {
      resource: "competition";
      action: "read" | "manage" | "export" | "oversight";
      competitionId: string;
      organizationId: string;
      teamId?: string;
    }
  | { resource: "membership"; action: "review" | "kta.read"; organizationId: string }
  | {
      resource: "match";
      action: "read";
      matchId: string;
      organizationId: string;
      teamId?: string;
      competitionId?: string;
    }
  | {
      resource: "attendance";
      action: "check_in";
      playerId: string;
      organizationId: string;
      teamId: string;
    };

export interface TrustedPermissionGrant {
  role: RoleId;
  permission: AuthorizationPermission;
  status: "active" | "inactive" | "revoked";
  organizationId?: string;
  playerId?: string;
  teamId?: string;
  competitionId?: string;
  matchId?: string;
  category?: AuthorizationDataCategory;
  documentView?: DocumentView;
  relationshipVerified?: boolean;
  purpose?: string;
  effectiveFrom?: string;
  effectiveTo?: string;
  revokedAt?: string;
}

export interface TrustedAuthorizationSnapshot {
  grants: readonly TrustedPermissionGrant[];
}

export interface TrustedAuthorizationSource {
  /** Resolve memberships, assignments, affiliations, and consent from server-trusted records only. */
  loadForUser(userId: string): Promise<TrustedAuthorizationSnapshot | null>;
}

const ROLE_PERMISSIONS: Record<RoleId, readonly AuthorizationPermission[]> = {
  player: [
    "player.profile.read",
    "player.affiliations.read",
    "player.journey.read",
    "player.matches.read",
    "player.schedule.read",
    "player.attendance.read",
    "player.development.read",
    "player.achievements.read",
    "match.read",
    "attendance.check_in.write",
  ],
  parent: [
    "player.profile.read",
    "player.affiliations.read",
    "player.journey.read",
    "player.matches.read",
    "player.schedule.read",
    "player.attendance.read",
    "player.registrations.read",
    "player.payments.read",
    "player.notifications.read",
  ],
  coach: [
    "team.read",
    "player.profile.read",
    "player.affiliations.read",
    "player.journey.read",
    "player.matches.read",
    "player.schedule.read",
    "player.attendance.read",
    "player.development.read",
    "competition.read",
    "match.read",
    "attendance.check_in.write",
  ],
  org_admin: [
    "organization.read",
    "player.profile.read",
    "player.affiliations.read",
    "team.read",
    "team.roster.manage",
    "competition.read",
  ],
  competition_organizer: [
    "competition.read",
    "competition.manage",
    "competition.export",
    "match.read",
  ],
  referee: ["match.read"],
  association: [
    "organization.read",
    "competition.oversight",
    "membership.review",
    "membership.kta.read",
  ],
  scout: [],
};

type DocumentRolePolicy = Partial<
  Record<RoleId, Partial<Record<DocumentView, readonly DocumentPurpose[]>>>
>;

const SELF_SERVICE_DOCUMENT_VIEWS: Partial<Record<DocumentView, readonly DocumentPurpose[]>> = {
  status: ["self_service"],
  metadata: ["self_service"],
  content: ["self_service"],
};

const GUARDIAN_DOCUMENT_VIEWS: Partial<Record<DocumentView, readonly DocumentPurpose[]>> = {
  status: ["guardian_care"],
  metadata: ["guardian_care"],
  content: ["guardian_care"],
};

const DOCUMENT_ACCESS_POLICY: Record<DocumentCategory, DocumentRolePolicy> = {
  birth_certificate: {
    player: SELF_SERVICE_DOCUMENT_VIEWS,
    parent: GUARDIAN_DOCUMENT_VIEWS,
    association: { status: ["identity_verification"] },
  },
  family_card: {
    player: SELF_SERVICE_DOCUMENT_VIEWS,
    parent: GUARDIAN_DOCUMENT_VIEWS,
    association: { status: ["identity_verification"] },
  },
  medical_clearance: {
    player: SELF_SERVICE_DOCUMENT_VIEWS,
    parent: GUARDIAN_DOCUMENT_VIEWS,
    coach: { status: ["eligibility_check"] },
    org_admin: { status: ["eligibility_check"] },
  },
  competition_player_card: {
    player: SELF_SERVICE_DOCUMENT_VIEWS,
    parent: GUARDIAN_DOCUMENT_VIEWS,
    competition_organizer: { status: ["competition_entry"] },
  },
  school_enrolment_letter: {
    player: SELF_SERVICE_DOCUMENT_VIEWS,
    parent: GUARDIAN_DOCUMENT_VIEWS,
  },
} satisfies Record<DocumentCategory, DocumentRolePolicy>;

export interface AuthorizationService {
  authorize(actor: AuthenticatedActor | undefined, request: AuthorizationRequest): Promise<void>;
}

function response(status: number, message: string): Response {
  return new Response(message, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

function unauthorized(): never {
  throw response(401, "Unauthorized");
}

function forbidden(): never {
  throw response(403, "Forbidden");
}

function sourceUnavailable(): never {
  throw response(503, "Trusted authorization source unavailable");
}

function permissionFor(request: AuthorizationRequest): AuthorizationPermission | undefined {
  switch (request.resource) {
    case "organization":
      return request.action === "read" ? "organization.read" : undefined;
    case "player":
      return request.action === "read" ? `player.${request.category}.read` : undefined;
    case "document": {
      const view = request.action.slice("read_".length) as DocumentView;
      return `document.${request.category}.${view}.read`;
    }
    case "team":
      return request.action === "read" ? "team.read" : "team.roster.manage";
    case "competition":
      return `competition.${request.action}`;
    case "membership":
      return `membership.${request.action}`;
    case "match":
      return request.action === "read" ? "match.read" : undefined;
    case "attendance":
      return request.action === "check_in" ? "attendance.check_in.write" : undefined;
  }
}

function hasRequiredScope(request: AuthorizationRequest, role: RoleId): boolean {
  switch (request.resource) {
    case "organization":
    case "membership":
      return Boolean(request.organizationId.trim());
    case "player":
      return Boolean(
        request.playerId.trim() &&
        (role !== "org_admin" || request.organizationId?.trim()) &&
        (role !== "coach" || (request.organizationId?.trim() && request.teamId?.trim())),
      );
    case "document":
      return Boolean(
        request.playerId.trim() &&
        ((role !== "org_admin" && role !== "coach" && role !== "association") ||
          request.organizationId?.trim()) &&
        (role !== "coach" || request.teamId?.trim()) &&
        (role !== "competition_organizer" || request.competitionId?.trim()),
      );
    case "team":
      return Boolean(request.teamId.trim() && request.organizationId.trim());
    case "competition":
      return Boolean(
        request.competitionId.trim() &&
        request.organizationId.trim() &&
        (role !== "coach" || request.teamId?.trim()),
      );
    case "match":
      return Boolean(
        request.matchId.trim() &&
        request.organizationId.trim() &&
        ((role !== "coach" && role !== "referee") || request.teamId?.trim()),
      );
    case "attendance":
      return Boolean(
        request.playerId.trim() && request.organizationId.trim() && request.teamId.trim(),
      );
  }
}

function scopeMatches(grant: TrustedPermissionGrant, request: AuthorizationRequest): boolean {
  const keys = ["organizationId", "playerId", "teamId", "competitionId", "matchId"] as const;
  const requestedScopes: Record<(typeof keys)[number], string | undefined> = {
    organizationId: "organizationId" in request ? request.organizationId : undefined,
    playerId: "playerId" in request ? request.playerId : undefined,
    teamId: "teamId" in request ? request.teamId : undefined,
    competitionId: "competitionId" in request ? request.competitionId : undefined,
    matchId: "matchId" in request ? request.matchId : undefined,
  };

  for (const key of keys) {
    const requestedValue = requestedScopes[key];
    if (requestedValue !== undefined && grant[key] !== requestedValue) return false;
  }

  if (request.resource === "player" && grant.category !== request.category) return false;
  if (
    request.resource === "document" &&
    (grant.category !== request.category ||
      grant.documentView !== request.action.slice("read_".length) ||
      grant.purpose !== request.purpose)
  ) {
    return false;
  }
  return true;
}

function roleMayUsePermission(
  grant: TrustedPermissionGrant,
  request: AuthorizationRequest,
  permission: AuthorizationPermission,
): boolean {
  if (request.resource !== "document") {
    return ROLE_PERMISSIONS[grant.role]?.includes(permission) === true;
  }

  const view = request.action.slice("read_".length) as DocumentView;
  return (
    DOCUMENT_ACCESS_POLICY[request.category][grant.role]?.[view]?.includes(request.purpose) === true
  );
}

function isValidGrant(grant: TrustedPermissionGrant, now: Date): boolean {
  if (grant.status !== "active" || grant.revokedAt) return false;
  const today = now.toISOString().slice(0, 10);
  if (
    grant.effectiveFrom &&
    (!isCalendarDate(grant.effectiveFrom) || grant.effectiveFrom > today)
  ) {
    return false;
  }
  if (grant.effectiveTo && (!isCalendarDate(grant.effectiveTo) || grant.effectiveTo < today)) {
    return false;
  }
  if (grant.role === "parent") {
    return Boolean(
      grant.relationshipVerified &&
      grant.purpose?.trim() &&
      grant.category &&
      grant.category !== "sensitive_records" &&
      grant.effectiveFrom,
    );
  }
  if (grant.role === "player") return grant.relationshipVerified === true;
  return true;
}

function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

export function createAuthorizationService(
  source: TrustedAuthorizationSource,
  now: () => Date = () => new Date(),
): AuthorizationService {
  return {
    async authorize(actor, request) {
      if (!actor || typeof actor.userId !== "string" || !actor.userId.trim()) return unauthorized();

      let snapshot: TrustedAuthorizationSnapshot | null;
      try {
        snapshot = await source.loadForUser(actor.userId);
      } catch {
        return sourceUnavailable();
      }
      if (!snapshot) return forbidden();

      const permission = permissionFor(request);
      if (!permission) return forbidden();

      const allowed = snapshot.grants.some(
        (grant) =>
          roleMayUsePermission(grant, request, permission) &&
          grant.permission === permission &&
          hasRequiredScope(request, grant.role) &&
          scopeMatches(grant, request) &&
          isValidGrant(grant, now()),
      );
      if (!allowed) return forbidden();
    },
  };
}

const unconfiguredSource: TrustedAuthorizationSource = {
  async loadForUser() {
    throw new Error("No trusted organization membership source is configured");
  },
};

export const authorizationService = createAuthorizationService(unconfiguredSource);

function actorFromContext(context: unknown): AuthenticatedActor | undefined {
  if (typeof context !== "object" || context === null || !("auth" in context)) return undefined;
  const auth = (context as { auth?: unknown }).auth;
  if (typeof auth !== "object" || auth === null || !("userId" in auth)) return undefined;
  const userId = (auth as { userId?: unknown }).userId;
  return typeof userId === "string" ? { userId } : undefined;
}

export async function authorizeServerContext(
  context: unknown,
  request: AuthorizationRequest,
  service: AuthorizationService = authorizationService,
): Promise<void> {
  await service.authorize(actorFromContext(context), request);
}

export function requirePermission(
  requestForData: AuthorizationRequest | ((data: unknown) => AuthorizationRequest),
  service: AuthorizationService = authorizationService,
) {
  return createMiddleware({ type: "function" }).server(async ({ context, data, next }) => {
    const request = typeof requestForData === "function" ? requestForData(data) : requestForData;
    await authorizeServerContext(context, request, service);
    return next();
  });
}

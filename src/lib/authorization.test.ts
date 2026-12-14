import { describe, expect, it, vi } from "vitest";
import {
  authorizeServerContext,
  createAuthorizationService,
  type AuthorizationRequest,
  type TrustedAuthorizationSource,
  type TrustedPermissionGrant,
} from "./authorization.server";

const TODAY = new Date("2026-11-14T12:00:00.000Z");

type GrantOverrides = Omit<Partial<TrustedPermissionGrant>, "organizationId"> & {
  organizationId?: string | undefined;
};

function grant(overrides: GrantOverrides = {}): TrustedPermissionGrant {
  const { organizationId: overrideOrganizationId, ...otherOverrides } = overrides;
  const merged: TrustedPermissionGrant = {
    role: "org_admin",
    permission: "organization.read",
    status: "active",
    organizationId: overrideOrganizationId ?? "org-a",
    ...otherOverrides,
  };
  if ("organizationId" in overrides && overrideOrganizationId === undefined) {
    const { organizationId: _organizationId, ...withoutOrganizationId } = merged;
    return withoutOrganizationId;
  }
  return merged;
}

function createService(grants: TrustedPermissionGrant[], userId = "auth-user-1") {
  const source: TrustedAuthorizationSource = {
    loadForUser: vi.fn(async (requestedUserId) =>
      requestedUserId === userId ? { grants } : { grants: [] },
    ),
  };
  return {
    source,
    service: createAuthorizationService(source, () => TODAY),
  };
}

async function expectStatus(action: Promise<unknown>, status: number) {
  const error = await action.then(
    () => undefined,
    (caught: unknown) => caught,
  );
  expect(error).toBeInstanceOf(Response);
  expect((error as Response).status).toBe(status);
}

describe("server authorization service", () => {
  it("denies an unauthenticated server context with 401", async () => {
    const { service } = createService([grant()]);
    await expectStatus(
      service.authorize(undefined, {
        resource: "organization",
        action: "read",
        organizationId: "org-a",
      }),
      401,
    );
  });

  it("denies an authenticated user with no organization membership", async () => {
    const { service } = createService([]);
    await expectStatus(
      service.authorize(
        { userId: "auth-user-1" },
        {
          resource: "organization",
          action: "read",
          organizationId: "org-a",
        },
      ),
      403,
    );
  });

  it("allows an active organization member only in their assigned organization", async () => {
    const { service } = createService([grant()]);
    await expect(
      service.authorize(
        { userId: "auth-user-1" },
        {
          resource: "organization",
          action: "read",
          organizationId: "org-a",
        },
      ),
    ).resolves.toBeUndefined();
    await expectStatus(
      service.authorize(
        { userId: "auth-user-1" },
        {
          resource: "organization",
          action: "read",
          organizationId: "org-b",
        },
      ),
      403,
    );
  });

  it("denies a role that is not permitted even if the source returns a mismatched grant", async () => {
    const { service } = createService([grant({ role: "coach", permission: "organization.read" })]);
    await expectStatus(
      service.authorize(
        { userId: "auth-user-1" },
        {
          resource: "organization",
          action: "read",
          organizationId: "org-a",
        },
      ),
      403,
    );
  });

  it("does not accept a client-selected organization in place of trusted membership", async () => {
    const { service, source } = createService([grant()]);
    const request = {
      resource: "organization",
      action: "read",
      organizationId: "org-b",
    } satisfies AuthorizationRequest;

    await expectStatus(
      authorizeServerContext({ auth: { userId: "auth-user-1" }, ...request }, request, service),
      403,
    );
    expect(source.loadForUser).toHaveBeenCalledWith("auth-user-1");
  });

  it("denies access to a player outside the authenticated user's player scope", async () => {
    const { service } = createService([
      grant({
        role: "player",
        permission: "player.profile.read",
        organizationId: undefined,
        playerId: "player-1",
        category: "profile",
        relationshipVerified: true,
      }),
    ]);
    await expectStatus(
      service.authorize(
        { userId: "auth-user-1" },
        {
          resource: "player",
          action: "read",
          playerId: "player-2",
          category: "profile",
        },
      ),
      403,
    );
  });

  it("denies document content to organization admins while allowing scoped status", async () => {
    const { service } = createService([
      grant({
        permission: "document.medical_clearance.status.read",
        playerId: "player-1",
        category: "medical_clearance",
        documentView: "status",
        purpose: "eligibility_check",
      }),
      grant({
        permission: "document.medical_clearance.content.read",
        playerId: "player-1",
        category: "medical_clearance",
        documentView: "content",
        purpose: "eligibility_check",
      }),
    ]);
    await expect(
      service.authorize(
        { userId: "auth-user-1" },
        {
          resource: "document",
          action: "read_status",
          playerId: "player-1",
          category: "medical_clearance",
          purpose: "eligibility_check",
          organizationId: "org-a",
        },
      ),
    ).resolves.toBeUndefined();
    await expectStatus(
      service.authorize(
        { userId: "auth-user-1" },
        {
          resource: "document",
          action: "read_content",
          playerId: "player-1",
          category: "medical_clearance",
          purpose: "eligibility_check",
          organizationId: "org-a",
        },
      ),
      403,
    );
    await expectStatus(
      service.authorize(
        { userId: "auth-user-1" },
        {
          resource: "document",
          action: "read_status",
          playerId: "player-1",
          category: "birth_certificate",
          purpose: "eligibility_check",
          organizationId: "org-a",
        },
      ),
      403,
    );
  });

  it("allows a player self-service document view only for their own scoped grant", async () => {
    const { service } = createService([
      grant({
        role: "player",
        permission: "document.school_enrolment_letter.content.read",
        organizationId: undefined,
        playerId: "player-1",
        category: "school_enrolment_letter",
        documentView: "content",
        purpose: "self_service",
        relationshipVerified: true,
      }),
    ]);
    await expect(
      service.authorize(
        { userId: "auth-user-1" },
        {
          resource: "document",
          action: "read_content",
          playerId: "player-1",
          category: "school_enrolment_letter",
          purpose: "self_service",
        },
      ),
    ).resolves.toBeUndefined();
    await expectStatus(
      service.authorize(
        { userId: "auth-user-1" },
        {
          resource: "document",
          action: "read_content",
          playerId: "player-2",
          category: "school_enrolment_letter",
          purpose: "self_service",
        },
      ),
      403,
    );
  });

  it("limits Association document access to identity verification status", async () => {
    const { service } = createService([
      grant({
        role: "association",
        permission: "document.birth_certificate.status.read",
        playerId: "player-1",
        category: "birth_certificate",
        documentView: "status",
        purpose: "identity_verification",
      }),
    ]);
    await expect(
      service.authorize(
        { userId: "auth-user-1" },
        {
          resource: "document",
          action: "read_status",
          playerId: "player-1",
          category: "birth_certificate",
          purpose: "identity_verification",
          organizationId: "org-a",
        },
      ),
    ).resolves.toBeUndefined();
    await expectStatus(
      service.authorize(
        { userId: "auth-user-1" },
        {
          resource: "document",
          action: "read_status",
          playerId: "player-1",
          category: "medical_clearance",
          purpose: "identity_verification",
          organizationId: "org-a",
        },
      ),
      403,
    );
  });

  it("requires a verified, current guardian grant for a specific document category", async () => {
    const { service } = createService([
      grant({
        role: "parent",
        permission: "document.birth_certificate.content.read",
        organizationId: undefined,
        playerId: "player-1",
        category: "birth_certificate",
        documentView: "content",
        purpose: "guardian_care",
        relationshipVerified: true,
        effectiveFrom: "2026-01-01",
        effectiveTo: "2026-12-31",
      }),
    ]);
    await expect(
      service.authorize(
        { userId: "auth-user-1" },
        {
          resource: "document",
          action: "read_content",
          playerId: "player-1",
          category: "birth_certificate",
          purpose: "guardian_care",
        },
      ),
    ).resolves.toBeUndefined();
    await expectStatus(
      service.authorize(
        { userId: "auth-user-1" },
        {
          resource: "document",
          action: "read_content",
          playerId: "player-1",
          category: "family_card",
          purpose: "guardian_care",
        },
      ),
      403,
    );
  });

  it("denies revoked document grants", async () => {
    const { service } = createService([
      grant({
        role: "parent",
        permission: "document.family_card.metadata.read",
        organizationId: undefined,
        playerId: "player-1",
        category: "family_card",
        documentView: "metadata",
        purpose: "guardian_care",
        relationshipVerified: true,
        status: "revoked",
        revokedAt: "2026-11-01",
        effectiveFrom: "2026-01-01",
      }),
    ]);
    await expectStatus(
      service.authorize(
        { userId: "auth-user-1" },
        {
          resource: "document",
          action: "read_metadata",
          playerId: "player-1",
          category: "family_card",
          purpose: "guardian_care",
        },
      ),
      403,
    );
  });

  it("denies organization admins document access across organizations", async () => {
    const { service } = createService([
      grant({
        permission: "document.medical_clearance.status.read",
        playerId: "player-1",
        category: "medical_clearance",
        documentView: "status",
        purpose: "eligibility_check",
      }),
    ]);
    await expectStatus(
      service.authorize(
        { userId: "auth-user-1" },
        {
          resource: "document",
          action: "read_status",
          playerId: "player-1",
          category: "medical_clearance",
          purpose: "eligibility_check",
          organizationId: "org-b",
        },
      ),
      403,
    );
  });

  it("limits coach and competition organizer access to their operational document categories", async () => {
    const { service } = createService([
      grant({
        role: "coach",
        permission: "document.medical_clearance.status.read",
        playerId: "player-1",
        category: "medical_clearance",
        documentView: "status",
        purpose: "eligibility_check",
        teamId: "team-a",
      }),
      grant({
        role: "competition_organizer",
        permission: "document.competition_player_card.status.read",
        playerId: "player-1",
        category: "competition_player_card",
        documentView: "status",
        purpose: "competition_entry",
        competitionId: "cup-a",
      }),
    ]);
    await expect(
      service.authorize(
        { userId: "auth-user-1" },
        {
          resource: "document",
          action: "read_status",
          playerId: "player-1",
          category: "medical_clearance",
          purpose: "eligibility_check",
          organizationId: "org-a",
          teamId: "team-a",
        },
      ),
    ).resolves.toBeUndefined();
    await expect(
      service.authorize(
        { userId: "auth-user-1" },
        {
          resource: "document",
          action: "read_status",
          playerId: "player-1",
          category: "competition_player_card",
          purpose: "competition_entry",
          organizationId: "org-a",
          competitionId: "cup-a",
        },
      ),
    ).resolves.toBeUndefined();
  });

  it("denies cross-tenant team access even when the caller changes organization ID", async () => {
    const { service } = createService([
      grant({
        role: "coach",
        permission: "team.read",
        teamId: "team-a",
      }),
    ]);
    await expectStatus(
      service.authorize(
        { userId: "auth-user-1" },
        {
          resource: "team",
          action: "read",
          teamId: "team-a",
          organizationId: "org-b",
        },
      ),
      403,
    );
  });

  it("allows a guardian only for a verified, current, purpose-bound category grant", async () => {
    const { service } = createService([
      grant({
        role: "parent",
        permission: "player.payments.read",
        organizationId: undefined,
        playerId: "player-1",
        category: "payments",
        relationshipVerified: true,
        purpose: "Guardian payment view",
        effectiveFrom: "2026-01-01",
        effectiveTo: "2026-12-31",
      }),
    ]);
    await expect(
      service.authorize(
        { userId: "auth-user-1" },
        {
          resource: "player",
          action: "read",
          playerId: "player-1",
          category: "payments",
        },
      ),
    ).resolves.toBeUndefined();
  });

  it("returns 503 instead of granting when no trusted membership source is configured", async () => {
    await expectStatus(
      createAuthorizationService(
        {
          async loadForUser() {
            throw new Error("membership storage unavailable");
          },
        },
        () => TODAY,
      ).authorize(
        { userId: "auth-user-1" },
        {
          resource: "organization",
          action: "read",
          organizationId: "org-a",
        },
      ),
      503,
    );
  });
});

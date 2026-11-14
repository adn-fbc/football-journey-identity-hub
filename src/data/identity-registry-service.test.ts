import { describe, expect, it } from "vitest";
import type { Team } from "@/data/types";
import {
  createMockIdentityRegistryService as createIdentityRegistryService,
  type MockIdentityRegistryOptions,
  SYNTHETIC_ISSUANCE_APPLICATIONS,
} from "@/data/mock-identity-registry";
import {
  assignPlayerToTeam,
  getPlayer,
  getWorkspaceActor,
  listPlayerAffiliations,
  removePlayerFromTeam,
} from "@/data/repository";
import { teams } from "@/data/mock";

const reviewer = "synthetic-identity-reviewer";
const recoveryRequester = "synthetic-recovery-requester";
const authorizedActions: NonNullable<MockIdentityRegistryOptions["authorizedActions"]> = {
  [reviewer]: [
    "identity.read",
    "identity.issue",
    "identity.transition",
    "identity.review.resolve",
    "identity.recovery.approve",
  ],
  [recoveryRequester]: ["identity.read", "identity.recovery.request"],
};

function createMockIdentityRegistryService(options: MockIdentityRegistryOptions = {}) {
  return createIdentityRegistryService({
    authorizedActions,
    verifiedRecoveryProofs: ["proof-synthetic-recovery-approved"],
    ...options,
  });
}

describe("FootballIdentityRegistryService issuance", () => {
  it("issues a generated identifier only after the stored prerequisites pass", async () => {
    const { adapter, service } = createMockIdentityRegistryService();
    const result = await service.issueIdentity(
      { applicationId: "application-synthetic-clear", reasonCode: "approved_application" },
      reviewer,
    );

    expect(result).toMatchObject({
      ok: true,
      value: {
        playerId: "player-synthetic-new",
        footballId: "NFI-TEST-GENERATED-000001",
        status: "active",
      },
    });
    expect(adapter.getGeneratedIdCount()).toBe(1);
    expect(
      (await adapter.listAuditEvents("player-synthetic-new")).map((event) => event.type),
    ).toEqual(["identity_pending", "identity_verified", "identity_issued"]);
  });

  it("rejects duplicate values through the repository uniqueness operation and retries the generator", async () => {
    const { adapter, service } = createMockIdentityRegistryService({
      generatedFootballIds: ["NFI-TEST-COLLISION-0001", "NFI-TEST-UNIQUE-0001"],
    });

    const result = await service.issueIdentity(
      { applicationId: "application-synthetic-clear", reasonCode: "approved_application" },
      reviewer,
    );

    expect(result).toMatchObject({ ok: true, value: { footballId: "NFI-TEST-UNIQUE-0001" } });
    expect(adapter.getGeneratedIdCount()).toBe(2);
    expect(await adapter.getIdentityByPlayer("player-synthetic-existing")).toMatchObject({
      footballId: "NFI-TEST-COLLISION-0001",
      status: "active",
    });
  });

  it("returns a clear collision error when every generated candidate already exists", async () => {
    const { adapter, service } = createMockIdentityRegistryService({
      generatedFootballIds: [
        "NFI-TEST-COLLISION-0001",
        "NFI-TEST-COLLISION-0001",
        "NFI-TEST-COLLISION-0001",
      ],
    });

    await expect(
      service.issueIdentity(
        { applicationId: "application-synthetic-clear", reasonCode: "approved_application" },
        reviewer,
      ),
    ).resolves.toMatchObject({ ok: false, error: { code: "identifier_collision" } });
    const identity = await adapter.getIdentityByPlayer("player-synthetic-new");
    expect(identity?.status).toBe("verified");
    expect(identity).not.toHaveProperty("footballId");
  });

  it("allows only one concurrent issuance to store the same synthetic ID in the mock instance", async () => {
    const clearApplication = SYNTHETIC_ISSUANCE_APPLICATIONS.find(
      (application) => application.id === "application-synthetic-clear",
    )!;
    const { adapter, service } = createMockIdentityRegistryService({
      applications: [
        { ...clearApplication, id: "application-concurrent-a", playerId: "player-concurrent-a" },
        { ...clearApplication, id: "application-concurrent-b", playerId: "player-concurrent-b" },
      ],
      generatedFootballIds: Array(6).fill("NFI-TEST-CONCURRENT-0001"),
    });

    const results = await Promise.all([
      service.issueIdentity(
        { applicationId: "application-concurrent-a", reasonCode: "approved_application" },
        reviewer,
      ),
      service.issueIdentity(
        { applicationId: "application-concurrent-b", reasonCode: "approved_application" },
        reviewer,
      ),
    ]);
    const identities = await Promise.all([
      adapter.getIdentityByPlayer("player-concurrent-a"),
      adapter.getIdentityByPlayer("player-concurrent-b"),
    ]);

    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(identities.filter((identity) => identity?.status === "active")).toHaveLength(1);
    expect(identities.filter((identity) => identity?.status === "verified")).toHaveLength(1);
    expect(
      identities.filter((identity) => identity?.footballId === "NFI-TEST-CONCURRENT-0001"),
    ).toHaveLength(1);
  });

  it("sends duplicate candidates to review without creating or merging an identity", async () => {
    const { adapter, service } = createMockIdentityRegistryService();

    await expect(
      service.issueIdentity(
        { applicationId: "application-synthetic-conflict", reasonCode: "duplicate_signal" },
        reviewer,
      ),
    ).resolves.toMatchObject({ ok: false, error: { code: "identity_conflict" } });

    const identity = await adapter.getIdentityByPlayer("player-synthetic-conflict");
    expect(identity?.status).toBe("under_review");
    expect(identity).not.toHaveProperty("footballId");
    expect(identity).not.toHaveProperty("mergedIntoPlayerId");
    expect(adapter.getGeneratedIdCount()).toBe(0);
  });

  it("denies unauthorized issuance before reading the application or generating an ID", async () => {
    const { adapter, service } = createMockIdentityRegistryService();

    await expect(
      service.issueIdentity(
        { applicationId: "application-synthetic-clear", reasonCode: "organization_request" },
        "synthetic-organization-admin",
      ),
    ).resolves.toMatchObject({ ok: false, error: { code: "forbidden" } });

    expect(adapter.getGeneratedIdCount()).toBe(0);
    expect(await adapter.getIdentityByPlayer("player-synthetic-new")).toBeUndefined();
  });
});

describe("Football identity lifecycle and account recovery", () => {
  it("preserves the same ID across a player's historical organization change", async () => {
    const { service } = createMockIdentityRegistryService();
    const before = await service.getIdentityByPlayer("p-123", reviewer);
    const affiliations = listPlayerAffiliations("p-123");

    expect(affiliations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ organizationId: "alpha", status: "ended" }),
        expect.objectContaining({ organizationId: "garuda", status: "active" }),
      ]),
    );

    const after = await service.getIdentityByPlayer("p-123", reviewer);
    expect(before).toMatchObject({ ok: true, value: { footballId: "NFI-TEST-LEGACY-0001" } });
    expect(after).toEqual(before);
  });

  it("preserves the ID when an authorized roster operation moves the player between teams", async () => {
    const { service } = createMockIdentityRegistryService();
    const secondTeam: Team = {
      id: "test-garuda-u10-second",
      name: "Synthetic Garuda U10 B",
      orgId: "garuda",
      ageCategory: "U10",
      season: "test",
      coach: "Synthetic Coach",
      record: { w: 0, d: 0, l: 0 },
      status: "active",
    };
    const firstTeamActor = getWorkspaceActor("org_admin", "garuda-u10");
    const secondTeamActor = getWorkspaceActor("org_admin", secondTeam.id);
    const before = await service.getIdentityByPlayer("p-148", reviewer);
    teams.push(secondTeam);

    try {
      expect(assignPlayerToTeam("p-148", "garuda-u10", firstTeamActor)).toBe(true);
      expect(assignPlayerToTeam("p-148", secondTeam.id, secondTeamActor)).toBe(true);
      expect(getPlayer("p-148")?.teamId).toBe(secondTeam.id);
      expect(listPlayerAffiliations("p-148")).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ teamId: "garuda-u10", status: "ended" }),
          expect.objectContaining({ teamId: secondTeam.id, status: "active" }),
        ]),
      );
      expect(await service.getIdentityByPlayer("p-148", reviewer)).toEqual(before);
    } finally {
      if (getPlayer("p-148")?.teamId === secondTeam.id) {
        removePlayerFromTeam("p-148", secondTeam.id, secondTeamActor);
      }
      const teamIndex = teams.indexOf(secondTeam);
      if (teamIndex >= 0) teams.splice(teamIndex, 1);
    }
  });

  it("validates lifecycle transitions and requires a resolution reference", async () => {
    const { service } = createMockIdentityRegistryService();
    await service.transitionIdentity({
      playerId: "p-148",
      target: "under_review",
      actorId: reviewer,
      reasonCode: "synthetic-review",
    });

    await expect(
      service.transitionIdentity({
        playerId: "p-148",
        target: "retired",
        actorId: reviewer,
        reasonCode: "correction",
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "resolution_reference_required" } });
    await expect(
      service.transitionIdentity({
        playerId: "p-148",
        target: "merged",
        actorId: reviewer,
        reasonCode: "duplicate",
        resolutionReference: "resolution-synthetic-001",
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "merge_not_supported" } });
    await expect(
      service.transitionIdentity({
        playerId: "player-synthetic-new",
        target: "active",
        actorId: reviewer,
        reasonCode: "skip_review",
        resolutionReference: "resolution-synthetic-002",
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "identity_not_found" } });
  });

  it("runs recovery through an audited pending state without changing the Football ID", async () => {
    const { adapter, service } = createMockIdentityRegistryService();
    const before = await service.getIdentityByPlayer("p-148", reviewer);

    const requested = await service.requestRecovery(
      { playerId: "p-148", reasonCode: "lost-account-access" },
      recoveryRequester,
    );
    expect(requested).toMatchObject({
      ok: true,
      value: {
        status: "active",
        accountLinkStatus: "recovery_pending",
        footballId: "NFI-TEST-LEGACY-0002",
      },
    });

    const completed = await service.completeRecovery(
      {
        playerId: "p-148",
        reasonCode: "verified-account-recovery",
        proofReference: "proof-synthetic-recovery-approved",
      },
      reviewer,
    );
    expect(completed).toMatchObject({
      ok: true,
      value: { status: "active", accountLinkStatus: "linked", footballId: "NFI-TEST-LEGACY-0002" },
    });
    expect(completed.ok && before.ok && completed.value.footballId).toBe(
      before.ok && before.value.footballId,
    );
    expect((await adapter.listAuditEvents("p-148")).map((event) => event.type)).toContain(
      "account_recovery_completed",
    );
  });

  it("does not complete recovery with an unverified proof reference", async () => {
    const { service } = createMockIdentityRegistryService();
    await service.requestRecovery(
      { playerId: "p-148", reasonCode: "lost-account-access" },
      recoveryRequester,
    );

    await expect(
      service.completeRecovery(
        { playerId: "p-148", reasonCode: "attempt", proofReference: "unverified-proof" },
        reviewer,
      ),
    ).resolves.toMatchObject({ ok: false, error: { code: "recovery_proof_invalid" } });
  });
});

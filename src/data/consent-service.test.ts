import { describe, expect, it } from "vitest";
import type { ConsentScope } from "@/data/consent-service-contract";
import { createMockConsentService } from "@/data/mock-consent-service";

const guardianId = "guardian-synthetic-consent";
const playerId = "player-synthetic-consent";
const actorId = "synthetic-consent-grantor";
const fixedNow = "2026-11-14T12:00:00.000Z";

function createService(options: { relationshipVerified?: boolean; authorizedActor?: string } = {}) {
  const invalidator = undefined;
  return createMockConsentService({
    authorizedActorByGuardian: {
      [guardianId]: options.authorizedActor ?? actorId,
    },
    relationshipVerifier: {
      isVerifiedGuardian: async () => options.relationshipVerified ?? true,
    },
    clock: { now: () => fixedNow },
    invalidator,
  });
}

function grantInput(
  overrides: Partial<ConsentScope> & {
    actorId?: string;
    purpose?: string;
    expiresAt?: string;
  } = {},
) {
  return {
    guardianId,
    playerId,
    actorId,
    purposeCode: "synthetic_competition_media",
    purpose: "Synthetic competition media preview",
    category: "media" as const,
    recipient: { type: "competition" as const, id: "competition-synthetic-001" },
    action: "publish" as const,
    expiresAt: "2026-12-14T23:59:59.999Z",
    reasonCode: "synthetic-explicit-choice",
    ...overrides,
  };
}

describe("GuardianConsentService", () => {
  it("starts with no active grants and denies without an explicit scoped grant", async () => {
    const { service, repository } = createService();
    expect(await repository.listGrants(guardianId, playerId)).toEqual([]);
    await expect(
      service.evaluate({
        guardianId,
        playerId,
        purposeCode: "synthetic_competition_media",
        category: "media",
        recipient: { type: "competition", id: "competition-synthetic-001" },
        action: "publish",
      }),
    ).resolves.toEqual({ allowed: false, reason: "no_grant" });
  });

  it("never grants sensitive records through the generic consent service", async () => {
    const { service } = createService();
    await expect(
      service.grant(
        grantInput({
          category: "sensitive_records",
          purposeCode: "synthetic_sensitive_access",
          purpose: "Synthetic forbidden category test",
        }),
      ),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "sensitive_category_denied" },
    });
  });

  it("creates a scoped grant with an audit event and invalidates matching access", async () => {
    const { service, repository, invalidator } = createService();
    const result = await service.grant(grantInput());

    expect(result).toMatchObject({
      ok: true,
      value: {
        guardianId,
        playerId,
        purposeCode: "synthetic_competition_media",
        category: "media",
        recipient: { type: "competition", id: "competition-synthetic-001" },
        action: "publish",
        status: "active",
        expiresAt: "2026-12-14T23:59:59.999Z",
      },
    });
    if (!result.ok) throw new Error("Expected a synthetic grant");
    expect(await repository.listAuditEvents(result.value.id)).toMatchObject([
      {
        action: "grant.created",
        actorId,
        occurredAt: fixedNow,
        reasonCode: "synthetic-explicit-choice",
        toStatus: "active",
      },
    ]);
    expect(
      invalidator.getRevision({
        guardianId,
        playerId,
        purposeCode: result.value.purposeCode,
        category: result.value.category,
        recipient: result.value.recipient,
        action: result.value.action,
      }),
    ).toBe(1);
    expect(
      await service.evaluate({
        guardianId,
        playerId,
        purposeCode: result.value.purposeCode,
        category: result.value.category,
        recipient: result.value.recipient,
        action: result.value.action,
      }),
    ).toMatchObject({ allowed: true, grant: { id: result.value.id } });
  });

  it("denies the grant after its expiry time", async () => {
    const { service } = createService();
    const granted = await service.grant(grantInput({ expiresAt: "2026-11-15T00:00:00.000Z" }));
    if (!granted.ok) throw new Error("Expected a grant before expiry");

    await expect(
      service.evaluate(
        {
          guardianId,
          playerId,
          purposeCode: granted.value.purposeCode,
          category: granted.value.category,
          recipient: granted.value.recipient,
          action: granted.value.action,
        },
        "2026-11-16T00:00:00.000Z",
      ),
    ).resolves.toEqual({ allowed: false, reason: "grant_expired" });
  });

  it("revokes without deleting grant history and invalidates the related recipient scope", async () => {
    const { service, repository, invalidator } = createService();
    const granted = await service.grant(grantInput());
    if (!granted.ok) throw new Error("Expected a synthetic grant");

    const revoked = await service.revoke({
      grantId: granted.value.id,
      guardianId,
      playerId,
      actorId,
      reasonCode: "synthetic-revocation",
    });
    expect(revoked).toMatchObject({ ok: true, value: { status: "revoked", version: 2 } });
    expect(await repository.getGrant(granted.value.id)).toMatchObject({ status: "revoked" });
    expect(await repository.listAuditEvents(granted.value.id)).toMatchObject([
      { action: "grant.created", toStatus: "active" },
      {
        action: "grant.revoked",
        fromStatus: "active",
        toStatus: "revoked",
        actorId,
        reasonCode: "synthetic-revocation",
      },
    ]);
    expect(
      invalidator.getRevision({
        guardianId,
        playerId,
        purposeCode: granted.value.purposeCode,
        category: granted.value.category,
        recipient: granted.value.recipient,
        action: granted.value.action,
      }),
    ).toBe(2);
    await expect(
      service.evaluate({
        guardianId,
        playerId,
        purposeCode: granted.value.purposeCode,
        category: granted.value.category,
        recipient: granted.value.recipient,
        action: granted.value.action,
      }),
    ).resolves.toEqual({ allowed: false, reason: "grant_revoked" });
  });

  it("denies grants from a suspended or otherwise unverified guardian relationship", async () => {
    const { service } = createService({ relationshipVerified: false });
    await expect(service.grant(grantInput())).resolves.toMatchObject({
      ok: false,
      error: { code: "invalid_relationship" },
    });
  });

  it("denies when relationship verification is unavailable", async () => {
    const { service } = createService({ relationshipVerified: false });
    await expect(
      service.evaluate({
        guardianId,
        playerId,
        purposeCode: "synthetic_competition_media",
        category: "media",
        recipient: { type: "competition", id: "competition-synthetic-001" },
        action: "publish",
      }),
    ).resolves.toEqual({ allowed: false, reason: "invalid_relationship" });
  });

  it("rejects a missing purpose", async () => {
    const { service } = createService();
    await expect(service.grant(grantInput({ purpose: "  " }))).resolves.toMatchObject({
      ok: false,
      error: { code: "invalid_request" },
    });
  });

  it("rejects an expiry that is not in the future", async () => {
    const { service } = createService();
    await expect(
      service.grant(grantInput({ expiresAt: "2026-11-14T11:59:59.999Z" })),
    ).resolves.toMatchObject({ ok: false, error: { code: "invalid_expiry" } });
  });

  it("does not allow a grant to authorize a different recipient", async () => {
    const { service } = createService();
    const granted = await service.grant(grantInput());
    if (!granted.ok) throw new Error("Expected a synthetic grant");

    await expect(
      service.evaluate({
        guardianId,
        playerId,
        purposeCode: granted.value.purposeCode,
        category: granted.value.category,
        recipient: { type: "competition", id: "competition-synthetic-other" },
        action: granted.value.action,
      }),
    ).resolves.toEqual({ allowed: false, reason: "wrong_recipient" });
  });

  it("denies unauthorized grant and revocation attempts", async () => {
    const { service } = createService();
    await expect(
      service.grant(grantInput({ actorId: "synthetic-unauthorized-actor" })),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "forbidden" },
    });
    const granted = await service.grant(grantInput());
    if (!granted.ok) throw new Error("Expected a synthetic grant");
    await expect(
      service.revoke({
        grantId: granted.value.id,
        guardianId,
        playerId,
        actorId: "synthetic-unauthorized-actor",
        reasonCode: "unauthorized-revoke",
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "forbidden" } });
  });

  it("requires exact action and purpose as well as an exact recipient", async () => {
    const { service } = createService();
    const granted = await service.grant(grantInput());
    if (!granted.ok) throw new Error("Expected a synthetic grant");
    const base: ConsentScope = {
      guardianId,
      playerId,
      purposeCode: granted.value.purposeCode,
      category: granted.value.category,
      recipient: granted.value.recipient,
      action: granted.value.action,
    };

    await expect(service.evaluate({ ...base, purposeCode: "another_purpose" })).resolves.toEqual({
      allowed: false,
      reason: "wrong_purpose",
    });
    await expect(service.evaluate({ ...base, action: "read" })).resolves.toEqual({
      allowed: false,
      reason: "wrong_action",
    });
  });
});

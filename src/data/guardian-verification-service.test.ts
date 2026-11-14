import { describe, expect, it } from "vitest";
import type { GuardianVerificationAction } from "@/data/guardian-verification-contract";
import { getGuardianAccessDecision } from "@/data/repository";
import { createMockGuardianVerificationService } from "@/data/mock-guardian-verification";
import { isAuditedGuardianVerification } from "@/data/guardian-verification-service";

const claimant = "synthetic-guardian-claimant";
const reviewer = "synthetic-independent-reviewer";
const coordinator = "synthetic-verification-coordinator";
const disputeReporter = "synthetic-dispute-reporter";
const relationship = { guardianId: "guardian-synthetic-001", playerId: "player-synthetic-001" };

const authorizedActions: Record<string, GuardianVerificationAction[]> = {
  [claimant]: ["guardian.relationship.submit"],
  [coordinator]: ["guardian.relationship.queue"],
  [reviewer]: [
    "guardian.relationship.review",
    "guardian.relationship.verify",
    "guardian.relationship.reject",
    "guardian.relationship.suspend",
    "guardian.relationship.revoke",
    "guardian.relationship.replace",
  ],
  [disputeReporter]: ["guardian.relationship.dispute"],
};

function createWorkflow() {
  return createMockGuardianVerificationService({
    authorizedActions,
    approvedEvidenceReferences: ["evidence-synthetic-001", "evidence-synthetic-002"],
  });
}

async function submitAndQueue(service: ReturnType<typeof createWorkflow>["service"]) {
  const submitted = await service.submitRelationship({
    ...relationship,
    actorId: claimant,
    reasonCode: "synthetic-relationship-claim",
  });
  if (!submitted.ok) throw new Error("Expected synthetic claim submission to succeed");
  const queued = await service.queueVerification({
    ...relationship,
    actorId: coordinator,
    reasonCode: "synthetic-review-queue",
  });
  if (!queued.ok) throw new Error("Expected synthetic claim to enter verification pending");
  return queued.value;
}

async function reviewEvidence(
  service: ReturnType<typeof createWorkflow>["service"],
  evidenceReference = "evidence-synthetic-001",
) {
  const review = await service.beginEvidenceReview({
    ...relationship,
    actorId: reviewer,
    reasonCode: "synthetic-evidence-review",
    evidenceReference,
  });
  if (!review.ok) throw new Error("Expected synthetic evidence review to start");
  return review.value;
}

describe("GuardianVerificationService lifecycle", () => {
  it("submits, queues, reviews and verifies with an independent reviewer and complete audit events", async () => {
    const { repository, service } = createWorkflow();
    await submitAndQueue(service);
    await reviewEvidence(service);
    const result = await service.decideVerification({
      ...relationship,
      actorId: reviewer,
      reasonCode: "synthetic-verification-approved",
      decision: "verified",
    });

    expect(result).toMatchObject({
      ok: true,
      value: { status: "verified", reviewerActorId: reviewer },
    });
    const events = await repository.listAuditEvents(result.ok ? result.value.id : "");
    expect(events.map((event) => event.toStatus)).toEqual([
      "submitted",
      "verification_pending",
      "evidence_review",
      "verified",
    ]);
    expect(events.every((event) => event.actorId && event.occurredAt && event.reasonCode)).toBe(
      true,
    );
    expect(events.at(-1)).toMatchObject({ evidenceReference: "evidence-synthetic-001" });
  });

  it("supports rejection, dispute, renewed evidence review, and verification", async () => {
    const { repository, service } = createWorkflow();
    await submitAndQueue(service);
    await reviewEvidence(service);
    const rejected = await service.decideVerification({
      ...relationship,
      actorId: reviewer,
      reasonCode: "synthetic-evidence-insufficient",
      decision: "rejected",
    });
    expect(rejected).toMatchObject({ ok: true, value: { status: "rejected" } });

    const disputed = await service.disputeRelationship({
      ...relationship,
      actorId: disputeReporter,
      reasonCode: "synthetic-review-dispute",
    });
    expect(disputed).toMatchObject({
      ok: true,
      value: { status: "disputed", disputedFromStatus: "rejected" },
    });
    await reviewEvidence(service, "evidence-synthetic-002");
    const verified = await service.decideVerification({
      ...relationship,
      actorId: reviewer,
      reasonCode: "synthetic-dispute-resolved",
      decision: "verified",
    });

    expect(verified).toMatchObject({ ok: true, value: { status: "verified" } });
    expect(
      (await repository.listAuditEvents(verified.ok ? verified.value.id : "")).map(
        (event) => event.toStatus,
      ),
    ).toEqual([
      "submitted",
      "verification_pending",
      "evidence_review",
      "rejected",
      "disputed",
      "evidence_review",
      "verified",
    ]);
  });

  it("requires evidence review and an authorized independent reviewer", async () => {
    const { service } = createWorkflow();
    await submitAndQueue(service);

    await expect(
      service.decideVerification({
        ...relationship,
        actorId: reviewer,
        reasonCode: "skip-evidence-review",
        decision: "verified",
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "invalid_transition" } });

    await reviewEvidence(service);
    await expect(
      service.decideVerification({
        ...relationship,
        actorId: claimant,
        reasonCode: "self-approval-attempt",
        decision: "verified",
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "forbidden" } });
  });

  it("rejects an authorized claimant attempting to review their own claim", async () => {
    const { service } = createMockGuardianVerificationService({
      authorizedActions: {
        ...authorizedActions,
        [claimant]: [
          "guardian.relationship.submit",
          "guardian.relationship.review",
          "guardian.relationship.verify",
        ],
      },
      approvedEvidenceReferences: ["evidence-synthetic-001"],
    });
    await submitAndQueue(service);
    await reviewEvidence(service);

    await expect(
      service.decideVerification({
        ...relationship,
        actorId: claimant,
        reasonCode: "self-review-attempt",
        decision: "verified",
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "independent_reviewer_required" } });
  });

  it("does not accept an evidence reference outside the synthetic allowlist", async () => {
    const { service } = createWorkflow();
    await submitAndQueue(service);
    await expect(
      service.beginEvidenceReview({
        ...relationship,
        actorId: reviewer,
        reasonCode: "unapproved-evidence",
        evidenceReference: "real-document-path-not-allowed",
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "evidence_reference_not_approved" } });
  });

  it("suspends and revokes a verified relationship with actor/time/reason audit", async () => {
    const { repository, service } = createWorkflow();
    await submitAndQueue(service);
    await reviewEvidence(service);
    await service.decideVerification({
      ...relationship,
      actorId: reviewer,
      reasonCode: "synthetic-verification-approved",
      decision: "verified",
    });

    const suspended = await service.suspendRelationship({
      ...relationship,
      actorId: reviewer,
      reasonCode: "synthetic-authority-review",
    });
    expect(suspended).toMatchObject({ ok: true, value: { status: "suspended" } });
    const revoked = await service.revokeRelationship({
      ...relationship,
      actorId: reviewer,
      reasonCode: "synthetic-authority-revoked",
    });
    expect(revoked).toMatchObject({ ok: true, value: { status: "revoked" } });
    expect(
      (await repository.listAuditEvents(revoked.ok ? revoked.value.id : "")).slice(-2),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          toStatus: "suspended",
          actorId: reviewer,
          reasonCode: "synthetic-authority-review",
        }),
        expect.objectContaining({
          toStatus: "revoked",
          actorId: reviewer,
          reasonCode: "synthetic-authority-revoked",
        }),
      ]),
    );
  });

  it("replaces a relationship without carrying verification to the replacement guardian", async () => {
    const { repository, service } = createWorkflow();
    await submitAndQueue(service);
    await reviewEvidence(service);
    const verified = await service.decideVerification({
      ...relationship,
      actorId: reviewer,
      reasonCode: "synthetic-verification-approved",
      decision: "verified",
    });
    if (!verified.ok) throw new Error("Expected the old relationship to be verified");

    const replaced = await service.replaceRelationship({
      ...relationship,
      actorId: reviewer,
      replacementGuardianId: "guardian-synthetic-002",
      reasonCode: "synthetic-guardian-replacement",
    });
    expect(replaced).toMatchObject({
      ok: true,
      value: { status: "replaced", replacedByRelationshipId: expect.any(String) },
    });
    expect(
      await repository.getRecord(relationship.guardianId, relationship.playerId),
    ).toMatchObject({
      status: "replaced",
      replacedByRelationshipId: replaced.ok ? replaced.value.replacedByRelationshipId : undefined,
    });
    expect(
      await repository.getRecord("guardian-synthetic-002", relationship.playerId),
    ).toMatchObject({
      status: "submitted",
      replacesRelationshipId: verified.value.id,
    });
    expect(
      repository.hasAuditedVerifiedRelationship("guardian-synthetic-002", relationship.playerId),
    ).toBe(false);
  });

  it("denies submission when no verification actor is explicitly authorized", async () => {
    const { repository, service } = createMockGuardianVerificationService();
    await expect(
      service.submitRelationship({
        ...relationship,
        actorId: claimant,
        reasonCode: "unauthorized-claim",
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "forbidden" } });
    expect(
      await repository.getRecord(relationship.guardianId, relationship.playerId),
    ).toBeUndefined();
  });
});

describe("Guardian relationship access boundary", () => {
  it("does not trust a verified relationship fixture without an audited workflow", async () => {
    const { repository } = createMockGuardianVerificationService();

    expect(
      isAuditedGuardianVerification(
        "verified",
        relationship.guardianId,
        relationship.playerId,
        repository,
      ),
    ).toBe(false);
    expect(getGuardianAccessDecision("g-1", "p-148", "profile")).toEqual({
      allowed: false,
      reason: "relationship_unverified",
    });
  });

  it("allows only the synthetic existing relationships with a complete independent audit chain", () => {
    expect(getGuardianAccessDecision("g-1", "p-123", "profile").allowed).toBe(true);
    expect(getGuardianAccessDecision("g-1", "p-125", "profile").allowed).toBe(true);
  });
});

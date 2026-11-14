import type {
  GuardianEvidenceVerifier,
  GuardianVerificationAction,
  GuardianVerificationAuthorization,
  GuardianVerificationClock,
  GuardianVerificationErrorCode,
  GuardianVerificationRecord,
  GuardianVerificationRepository,
  GuardianVerificationResult,
  GuardianVerificationStatus,
} from "@/data/guardian-verification-contract";

export interface GuardianVerificationServiceDependencies {
  repository: GuardianVerificationRepository;
  authorization: GuardianVerificationAuthorization;
  evidenceVerifier: GuardianEvidenceVerifier;
  clock: GuardianVerificationClock;
}

function failure<T>(
  code: GuardianVerificationErrorCode,
  message: string,
): GuardianVerificationResult<T> {
  return { ok: false, error: { code, message } };
}

export function isAuditedGuardianVerification(
  relationshipStatus: string | undefined,
  guardianId: string,
  playerId: string,
  repository: GuardianVerificationRepository,
): boolean {
  const snapshot = repository.getAccessSnapshot(guardianId, playerId);
  return (
    relationshipStatus === "verified" &&
    snapshot.status === "verified" &&
    snapshot.verifiedWithAudit
  );
}

export class GuardianVerificationService {
  constructor(private readonly dependencies: GuardianVerificationServiceDependencies) {}

  async submitRelationship(input: {
    guardianId: string;
    playerId: string;
    actorId: string;
    reasonCode: string;
  }): Promise<GuardianVerificationResult<GuardianVerificationRecord>> {
    if (!input.guardianId.trim() || !input.playerId.trim() || !input.reasonCode.trim()) {
      return failure("invalid_request", "Guardian, player, and reason references are required.");
    }
    if (!(await this.isAuthorized(input, "guardian.relationship.submit"))) {
      return failure("forbidden", "This actor cannot submit this relationship claim.");
    }
    try {
      const result = await this.dependencies.repository.submitClaim({
        ...input,
        occurredAt: this.dependencies.clock.now(),
      });
      return result.ok ? { ok: true, value: result.value } : this.mapStoreError(result.code);
    } catch {
      return failure("unexpected", "Relationship claim could not be submitted.");
    }
  }

  async queueVerification(input: {
    guardianId: string;
    playerId: string;
    actorId: string;
    reasonCode: string;
  }): Promise<GuardianVerificationResult<GuardianVerificationRecord>> {
    return this.transition(
      input,
      "guardian.relationship.queue",
      ["submitted"],
      "verification_pending",
    );
  }

  async beginEvidenceReview(input: {
    guardianId: string;
    playerId: string;
    actorId: string;
    reasonCode: string;
    evidenceReference: string;
  }): Promise<GuardianVerificationResult<GuardianVerificationRecord>> {
    if (!input.evidenceReference.trim()) {
      return failure("evidence_reference_required", "A synthetic evidence reference is required.");
    }
    if (!(await this.isAuthorized(input, "guardian.relationship.review"))) {
      return failure("forbidden", "This actor cannot review this relationship claim.");
    }
    if (
      !(await this.dependencies.evidenceVerifier.isApprovedEvidenceReference(
        input.evidenceReference,
      ))
    ) {
      return failure(
        "evidence_reference_not_approved",
        "The evidence reference is not approved for this synthetic workflow.",
      );
    }
    return this.transition(
      input,
      "guardian.relationship.review",
      ["verification_pending", "disputed"],
      "evidence_review",
      {
        evidenceReference: input.evidenceReference,
      },
    );
  }

  async decideVerification(input: {
    guardianId: string;
    playerId: string;
    actorId: string;
    reasonCode: string;
    decision: "verified" | "rejected";
  }): Promise<GuardianVerificationResult<GuardianVerificationRecord>> {
    const action =
      input.decision === "verified"
        ? "guardian.relationship.verify"
        : "guardian.relationship.reject";
    if (!(await this.isAuthorized(input, action))) {
      return failure("forbidden", "This actor cannot decide this relationship review.");
    }
    const existing = await this.dependencies.repository.getRecord(input.guardianId, input.playerId);
    if (!existing) return failure("relationship_not_found", "Relationship claim was not found.");
    if (existing.status !== "evidence_review" || !existing.evidenceReference) {
      return failure(
        "invalid_transition",
        "An evidence review with a recorded reference is required.",
      );
    }
    if (input.decision === "verified" && input.actorId === existing.submittedBy) {
      return failure(
        "independent_reviewer_required",
        "The claimant cannot verify their own relationship.",
      );
    }
    return this.transition(input, action, ["evidence_review"], input.decision, {
      evidenceReference: existing.evidenceReference,
      reviewerActorId: input.actorId,
    });
  }

  async disputeRelationship(input: {
    guardianId: string;
    playerId: string;
    actorId: string;
    reasonCode: string;
  }): Promise<GuardianVerificationResult<GuardianVerificationRecord>> {
    if (!(await this.isAuthorized(input, "guardian.relationship.dispute"))) {
      return failure("forbidden", "This actor cannot dispute this relationship claim.");
    }
    const record = await this.dependencies.repository.getRecord(input.guardianId, input.playerId);
    if (!record) return failure("relationship_not_found", "Relationship claim was not found.");
    if (record.status !== "verified" && record.status !== "rejected") {
      return failure("invalid_transition", "Only a verified or rejected claim can be disputed.");
    }
    return this.transition(input, "guardian.relationship.dispute", [record.status], "disputed", {
      disputedFromStatus: record.status,
    });
  }

  async suspendRelationship(input: {
    guardianId: string;
    playerId: string;
    actorId: string;
    reasonCode: string;
  }): Promise<GuardianVerificationResult<GuardianVerificationRecord>> {
    return this.transition(
      input,
      "guardian.relationship.suspend",
      ["verified", "evidence_review", "disputed"],
      "suspended",
    );
  }

  async revokeRelationship(input: {
    guardianId: string;
    playerId: string;
    actorId: string;
    reasonCode: string;
  }): Promise<GuardianVerificationResult<GuardianVerificationRecord>> {
    return this.transition(
      input,
      "guardian.relationship.revoke",
      ["verified", "rejected", "suspended", "disputed"],
      "revoked",
    );
  }

  async replaceRelationship(input: {
    guardianId: string;
    playerId: string;
    actorId: string;
    replacementGuardianId: string;
    reasonCode: string;
  }): Promise<GuardianVerificationResult<GuardianVerificationRecord>> {
    if (!input.replacementGuardianId.trim() || input.replacementGuardianId === input.guardianId) {
      return failure("invalid_request", "A different replacement guardian is required.");
    }
    if (!(await this.isAuthorized(input, "guardian.relationship.replace"))) {
      return failure("forbidden", "This actor cannot replace this relationship claim.");
    }
    const existing = await this.dependencies.repository.getRecord(input.guardianId, input.playerId);
    if (!existing) return failure("relationship_not_found", "Relationship claim was not found.");
    if (
      existing.status !== "verified" &&
      existing.status !== "suspended" &&
      existing.status !== "disputed"
    ) {
      return failure("replacement_not_allowed", "This relationship is not in a replaceable state.");
    }
    try {
      const result = await this.dependencies.repository.replaceRelationship({
        relationshipId: existing.id,
        expectedVersion: existing.version,
        replacementGuardianId: input.replacementGuardianId,
        actorId: input.actorId,
        occurredAt: this.dependencies.clock.now(),
        reasonCode: input.reasonCode,
      });
      return result.ok ? { ok: true, value: result.value } : this.mapStoreError(result.code);
    } catch {
      return failure("unexpected", "Relationship replacement could not be completed.");
    }
  }

  private async transition(
    input: { guardianId: string; playerId: string; actorId: string; reasonCode: string },
    action: GuardianVerificationAction,
    fromStatuses: GuardianVerificationStatus[],
    toStatus: GuardianVerificationStatus,
    extras: {
      evidenceReference?: string | undefined;
      reviewerActorId?: string | undefined;
      disputedFromStatus?: "verified" | "rejected" | undefined;
    } = {},
  ): Promise<GuardianVerificationResult<GuardianVerificationRecord>> {
    if (!input.reasonCode.trim()) return failure("invalid_request", "A reason code is required.");
    if (!(await this.isAuthorized(input, action))) {
      return failure("forbidden", "This actor cannot perform this relationship transition.");
    }
    const existing = await this.dependencies.repository.getRecord(input.guardianId, input.playerId);
    if (!existing) return failure("relationship_not_found", "Relationship claim was not found.");
    try {
      const result = await this.dependencies.repository.transition({
        relationshipId: existing.id,
        expectedVersion: existing.version,
        fromStatuses,
        toStatus,
        actorId: input.actorId,
        occurredAt: this.dependencies.clock.now(),
        reasonCode: input.reasonCode,
        ...extras,
      });
      return result.ok ? { ok: true, value: result.value } : this.mapStoreError(result.code);
    } catch {
      return failure("unexpected", "Relationship transition could not be completed.");
    }
  }

  private isAuthorized(
    input: { guardianId: string; playerId: string; actorId: string },
    action: GuardianVerificationAction,
  ) {
    return this.dependencies.authorization.authorize(
      input.actorId,
      action,
      input.guardianId,
      input.playerId,
    );
  }

  private mapStoreError<T>(code: string): GuardianVerificationResult<T> {
    if (code === "not_found")
      return failure("relationship_not_found", "Relationship claim was not found.");
    if (code === "already_exists")
      return failure("relationship_already_exists", "A relationship claim already exists.");
    if (code === "version_conflict")
      return failure("concurrent_change", "Relationship state changed during this operation.");
    if (code === "replacement_exists")
      return failure(
        "relationship_replacement_exists",
        "A replacement relationship is already linked.",
      );
    return failure(
      "invalid_transition",
      "The relationship repository rejected this state transition.",
    );
  }
}

export type GuardianVerificationStatus =
  | "submitted"
  | "verification_pending"
  | "evidence_review"
  | "verified"
  | "rejected"
  | "disputed"
  | "replaced"
  | "suspended"
  | "revoked";

export type GuardianVerificationAction =
  | "guardian.relationship.submit"
  | "guardian.relationship.queue"
  | "guardian.relationship.review"
  | "guardian.relationship.verify"
  | "guardian.relationship.reject"
  | "guardian.relationship.dispute"
  | "guardian.relationship.suspend"
  | "guardian.relationship.revoke"
  | "guardian.relationship.replace";

export interface GuardianVerificationRecord {
  id: string;
  guardianId: string;
  playerId: string;
  status: GuardianVerificationStatus;
  submittedBy: string;
  submittedAt: string;
  updatedAt: string;
  reasonCode: string;
  evidenceReference?: string | undefined;
  reviewerActorId?: string | undefined;
  disputedFromStatus?: "verified" | "rejected" | undefined;
  replacedByRelationshipId?: string | undefined;
  replacesRelationshipId?: string | undefined;
  version: number;
}

export interface GuardianVerificationAuditEvent {
  id: string;
  relationshipId: string;
  fromStatus?: GuardianVerificationStatus | undefined;
  toStatus: GuardianVerificationStatus;
  actorId: string;
  occurredAt: string;
  reasonCode: string;
  evidenceReference?: string | undefined;
  relatedRelationshipId?: string | undefined;
}

export type GuardianVerificationStoreError =
  "not_found" | "already_exists" | "version_conflict" | "invalid_state" | "replacement_exists";

export type GuardianVerificationStoreResult<T> =
  { ok: true; value: T } | { ok: false; code: GuardianVerificationStoreError };

export interface GuardianVerificationRepository {
  getRecord(guardianId: string, playerId: string): Promise<GuardianVerificationRecord | undefined>;
  getAccessSnapshot(
    guardianId: string,
    playerId: string,
  ): {
    status?: GuardianVerificationStatus | undefined;
    verifiedWithAudit: boolean;
  };
  submitClaim(input: {
    guardianId: string;
    playerId: string;
    actorId: string;
    occurredAt: string;
    reasonCode: string;
  }): Promise<GuardianVerificationStoreResult<GuardianVerificationRecord>>;
  transition(input: {
    relationshipId: string;
    expectedVersion: number;
    fromStatuses: GuardianVerificationStatus[];
    toStatus: GuardianVerificationStatus;
    actorId: string;
    occurredAt: string;
    reasonCode: string;
    evidenceReference?: string | undefined;
    reviewerActorId?: string | undefined;
    disputedFromStatus?: "verified" | "rejected" | undefined;
  }): Promise<GuardianVerificationStoreResult<GuardianVerificationRecord>>;
  replaceRelationship(input: {
    relationshipId: string;
    expectedVersion: number;
    replacementGuardianId: string;
    actorId: string;
    occurredAt: string;
    reasonCode: string;
  }): Promise<GuardianVerificationStoreResult<GuardianVerificationRecord>>;
  listAuditEvents(relationshipId: string): Promise<GuardianVerificationAuditEvent[]>;
  hasAuditedVerifiedRelationship(guardianId: string, playerId: string): boolean;
}

export interface GuardianVerificationAuthorization {
  authorize(
    actorId: string,
    action: GuardianVerificationAction,
    guardianId: string,
    playerId: string,
  ): Promise<boolean>;
}

export interface GuardianEvidenceVerifier {
  isApprovedEvidenceReference(reference: string): Promise<boolean>;
}

export interface GuardianVerificationClock {
  now(): string;
}

export type GuardianVerificationErrorCode =
  | "forbidden"
  | "invalid_request"
  | "relationship_not_found"
  | "relationship_already_exists"
  | "invalid_transition"
  | "evidence_reference_required"
  | "evidence_reference_not_approved"
  | "independent_reviewer_required"
  | "replacement_not_allowed"
  | "relationship_replacement_exists"
  | "concurrent_change"
  | "unexpected";

export type GuardianVerificationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: { code: GuardianVerificationErrorCode; message: string } };

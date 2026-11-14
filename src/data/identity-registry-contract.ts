export type FootballIdentityStatus =
  "pending" | "verified" | "active" | "under_review" | "suspended" | "merged" | "retired";

export type AccountLinkStatus = "unlinked" | "linked" | "recovery_pending" | "revoked";

export type IdentityAction =
  | "identity.read"
  | "identity.issue"
  | "identity.transition"
  | "identity.review.resolve"
  | "identity.recovery.request"
  | "identity.recovery.approve";

export interface PlayerIdentityRecord {
  playerId: string;
  footballId?: string | undefined;
  status: FootballIdentityStatus;
  accountLinkStatus: AccountLinkStatus;
  activeRecoveryCaseId?: string | undefined;
  issuanceApplicationId?: string | undefined;
  reviewReturnStatus?: FootballIdentityStatus | undefined;
  mergedIntoPlayerId?: string | undefined;
  version: number;
}

export interface IdentityIssuanceApplication {
  id: string;
  playerId: string;
  personPlayerRelationship: "confirmed" | "unresolved";
  applicationStatus: "approved" | "pending" | "rejected";
  identityVerification: "verified" | "pending" | "inconsistent";
  ageCheck: "not_required" | "passed" | "pending";
  duplicateCheck: "clear" | "pending" | "conflict";
  issuanceApproval: "approved" | "pending";
}

export type IdentityAuditEventType =
  | "identity_pending"
  | "identity_verified"
  | "identity_issued"
  | "identity_under_review"
  | "identity_suspended"
  | "identity_resumed"
  | "identity_retired"
  | "identity_review_resolved"
  | "account_recovery_requested"
  | "account_recovery_completed";

export interface IdentityAuditInput {
  type: IdentityAuditEventType;
  actorId: string;
  reasonCode: string;
  referenceId?: string | undefined;
}

export interface IdentityAuditEvent extends IdentityAuditInput {
  id: string;
  playerId: string;
  occurredAt: string;
}

export type IdentityStoreErrorCode =
  | "not_found"
  | "player_identity_exists"
  | "football_id_conflict"
  | "version_conflict"
  | "invalid_state"
  | "recovery_not_pending";

export type IdentityStoreResult<T> =
  { ok: true; value: T } | { ok: false; code: IdentityStoreErrorCode };

export interface IdentityRegistryRepository {
  getIssuanceApplication(applicationId: string): Promise<IdentityIssuanceApplication | undefined>;
  getIdentityByPlayer(playerId: string): Promise<PlayerIdentityRecord | undefined>;
  ensurePending(
    playerId: string,
    applicationId: string,
    audit: IdentityAuditInput,
  ): Promise<IdentityStoreResult<PlayerIdentityRecord>>;
  transitionStatus(input: {
    playerId: string;
    expectedVersion: number;
    nextStatus: FootballIdentityStatus;
    audit: IdentityAuditInput;
    resolutionReference?: string | undefined;
  }): Promise<IdentityStoreResult<PlayerIdentityRecord>>;
  issueIfUnique(input: {
    playerId: string;
    expectedVersion: number;
    footballId: string;
    applicationId: string;
    audit: IdentityAuditInput;
  }): Promise<IdentityStoreResult<PlayerIdentityRecord>>;
  requestRecovery(input: {
    playerId: string;
    expectedVersion: number;
    audit: IdentityAuditInput;
  }): Promise<IdentityStoreResult<PlayerIdentityRecord>>;
  completeRecovery(input: {
    playerId: string;
    expectedVersion: number;
    recoveryCaseId: string;
    proofReference: string;
    audit: IdentityAuditInput;
  }): Promise<IdentityStoreResult<PlayerIdentityRecord>>;
  listAuditEvents(playerId: string): Promise<IdentityAuditEvent[]>;
}

export interface IdentityAuthorizationPort {
  authorize(actorId: string, action: IdentityAction, resourceId: string): Promise<boolean>;
}

export interface DuplicateDetectionPort {
  findPotentialDuplicatePlayerIds(applicationId: string): Promise<string[]>;
}

export interface RecoveryProofPort {
  verifyRecoveryProof(
    playerId: string,
    recoveryCaseId: string,
    proofReference: string,
  ): Promise<boolean>;
}

export interface OpaqueFootballIdGenerator {
  next(): string | Promise<string>;
}

export type IdentityServiceErrorCode =
  | "forbidden"
  | "invalid_request"
  | "application_not_found"
  | "identity_not_found"
  | "identity_already_exists"
  | "prerequisites_incomplete"
  | "identity_conflict"
  | "identifier_collision"
  | "invalid_identifier"
  | "invalid_transition"
  | "merge_not_supported"
  | "resolution_reference_required"
  | "recovery_not_available"
  | "recovery_proof_invalid"
  | "concurrent_change"
  | "unexpected";

export type IdentityServiceResult<T> =
  | { ok: true; value: T; replayed?: boolean | undefined }
  | { ok: false; error: { code: IdentityServiceErrorCode; message: string } };

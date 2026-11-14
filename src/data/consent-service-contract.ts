import type { GuardianDataCategory } from "@/data/types";

export type ConsentRecipientType = "organization" | "competition" | "scout" | "channel";
export type ConsentAction =
  "read" | "discover" | "request_contact" | "publish" | "publish_stats" | "export";
export type ConsentGrantStatus = "active" | "suspended" | "revoked";
export type ConsentAuditAction = "grant.created" | "grant.suspended" | "grant.revoked";

export interface ConsentRecipient {
  type: ConsentRecipientType;
  id: string;
}

export interface ConsentScope {
  guardianId: string;
  playerId: string;
  purposeCode: string;
  category: GuardianDataCategory;
  recipient: ConsentRecipient;
  action: ConsentAction;
}

export interface ConsentGrantRecord extends ConsentScope {
  id: string;
  purpose: string;
  grantedBy: string;
  grantReasonCode: string;
  effectiveFrom: string;
  expiresAt: string;
  status: ConsentGrantStatus;
  grantedAt: string;
  revokedAt?: string | undefined;
  version: number;
}

export interface ConsentAuditEvent {
  id: string;
  grantId: string;
  guardianId: string;
  playerId: string;
  action: ConsentAuditAction;
  actorId: string;
  occurredAt: string;
  reasonCode: string;
  fromStatus?: ConsentGrantStatus | undefined;
  toStatus: ConsentGrantStatus;
  version: number;
  recipient: ConsentRecipient;
  category: GuardianDataCategory;
  purposeCode: string;
  actionScope: ConsentAction;
}

export type ConsentStoreError =
  "not_found" | "already_active" | "version_conflict" | "invalid_status";

export type ConsentStoreResult<T> = { ok: true; value: T } | { ok: false; code: ConsentStoreError };

export interface ConsentRepository {
  createGrant(input: ConsentGrantRecord): Promise<ConsentStoreResult<ConsentGrantRecord>>;
  getGrant(grantId: string): Promise<ConsentGrantRecord | undefined>;
  listGrants(guardianId: string, playerId: string): Promise<ConsentGrantRecord[]>;
  transitionGrant(input: {
    grantId: string;
    expectedVersion: number;
    status: "suspended" | "revoked";
    actorId: string;
    occurredAt: string;
    reasonCode: string;
  }): Promise<ConsentStoreResult<ConsentGrantRecord>>;
  listAuditEvents(grantId: string): Promise<ConsentAuditEvent[]>;
}

export type ConsentMutationAction =
  "consent.read" | "consent.grant" | "consent.suspend" | "consent.revoke";

export interface ConsentAuthorizationPort {
  authorize(
    actorId: string,
    action: ConsentMutationAction,
    guardianId: string,
    playerId: string,
  ): Promise<boolean>;
}

export interface ConsentRelationshipVerifier {
  isVerifiedGuardian(guardianId: string, playerId: string): boolean | Promise<boolean>;
}

export interface ConsentClock {
  now(): string;
}

export interface ConsentAccessInvalidator {
  invalidate(input: ConsentScope & { reason: "grant_changed" }): void | Promise<void>;
}

export type ConsentDecisionReason =
  | "no_grant"
  | "invalid_relationship"
  | "wrong_recipient"
  | "wrong_purpose"
  | "wrong_action"
  | "grant_suspended"
  | "grant_revoked"
  | "grant_expired"
  | "grant_not_started"
  | "sensitive_category_denied";

export type ConsentDecision =
  { allowed: true; grant: ConsentGrantRecord } | { allowed: false; reason: ConsentDecisionReason };

export type ConsentServiceErrorCode =
  | "forbidden"
  | "invalid_request"
  | "invalid_relationship"
  | "sensitive_category_denied"
  | "grant_not_found"
  | "grant_already_active"
  | "grant_not_active"
  | "invalid_expiry"
  | "concurrent_change"
  | "unexpected";

export type ConsentServiceResult<T> =
  { ok: true; value: T } | { ok: false; error: { code: ConsentServiceErrorCode; message: string } };

import type {
  ConsentAccessInvalidator,
  ConsentAction,
  ConsentAuditEvent,
  ConsentAuthorizationPort,
  ConsentClock,
  ConsentGrantRecord,
  ConsentRecipient,
  ConsentRepository,
  ConsentScope,
  ConsentServiceResult,
  ConsentStoreResult,
  ConsentRelationshipVerifier,
} from "@/data/consent-service-contract";
import { guardians } from "@/data/mock";
import { mockGuardianVerificationRepository } from "@/data/mock-guardian-verification";
import { GuardianConsentService } from "@/data/consent-service";

export class MockConsentRepository implements ConsentRepository {
  private readonly grants = new Map<string, ConsentGrantRecord>();
  private readonly auditEvents: ConsentAuditEvent[] = [];
  private nextGrantId = 1;
  private nextEventId = 1;

  async createGrant(input: ConsentGrantRecord): Promise<ConsentStoreResult<ConsentGrantRecord>> {
    const now = Date.parse(input.grantedAt);
    const activeDuplicate = [...this.grants.values()].some(
      (record) =>
        sameScope(record, input) &&
        record.status === "active" &&
        Date.parse(record.expiresAt) > now,
    );
    if (activeDuplicate) return { ok: false, code: "already_active" };

    const record = {
      ...input,
      id: `consent-mock-${String(this.nextGrantId++).padStart(6, "0")}`,
      recipient: { ...input.recipient },
    };
    this.grants.set(record.id, record);
    this.appendEvent(
      record,
      "grant.created",
      record.grantedBy,
      record.grantedAt,
      record.grantReasonCode,
      undefined,
      "active",
    );
    return { ok: true, value: cloneGrant(record) };
  }

  async getGrant(grantId: string) {
    const record = this.grants.get(grantId);
    return record ? cloneGrant(record) : undefined;
  }

  async listGrants(guardianId: string, playerId: string) {
    return [...this.grants.values()]
      .filter((record) => record.guardianId === guardianId && record.playerId === playerId)
      .map(cloneGrant)
      .sort((left, right) => left.grantedAt.localeCompare(right.grantedAt));
  }

  async transitionGrant(input: {
    grantId: string;
    expectedVersion: number;
    status: "suspended" | "revoked";
    actorId: string;
    occurredAt: string;
    reasonCode: string;
  }): Promise<ConsentStoreResult<ConsentGrantRecord>> {
    const record = this.grants.get(input.grantId);
    if (!record) return { ok: false, code: "not_found" };
    if (record.version !== input.expectedVersion) return { ok: false, code: "version_conflict" };
    if (record.status !== "active") return { ok: false, code: "invalid_status" };

    const oldStatus = record.status;
    record.status = input.status;
    record.version++;
    if (input.status === "revoked") record.revokedAt = input.occurredAt;
    this.appendEvent(
      record,
      input.status === "revoked" ? "grant.revoked" : "grant.suspended",
      input.actorId,
      input.occurredAt,
      input.reasonCode,
      oldStatus,
      input.status,
    );
    return { ok: true, value: cloneGrant(record) };
  }

  async listAuditEvents(grantId: string) {
    return this.auditEvents
      .filter((event) => event.grantId === grantId)
      .map((event) => ({ ...event, recipient: { ...event.recipient } }));
  }

  private appendEvent(
    grant: ConsentGrantRecord,
    action: ConsentAuditEvent["action"],
    actorId: string,
    occurredAt: string,
    reasonCode: string,
    fromStatus: ConsentGrantRecord["status"] | undefined,
    toStatus: ConsentGrantRecord["status"],
  ) {
    this.auditEvents.push({
      id: `consent-event-mock-${String(this.nextEventId++).padStart(6, "0")}`,
      grantId: grant.id,
      guardianId: grant.guardianId,
      playerId: grant.playerId,
      action,
      actorId,
      occurredAt,
      reasonCode,
      fromStatus,
      toStatus,
      version: grant.version,
      recipient: { ...grant.recipient },
      category: grant.category,
      purposeCode: grant.purposeCode,
      actionScope: grant.action,
    });
  }
}

export class MockConsentAccessInvalidator implements ConsentAccessInvalidator {
  private readonly scopeRevisions = new Map<string, number>();
  private readonly events: Array<{
    guardianId: string;
    playerId: string;
    purposeCode: string;
    recipient: ConsentRecipient;
    category: ConsentGrantRecord["category"];
    action: ConsentAction;
    reason: "grant_changed";
  }> = [];

  invalidate(input: ConsentScope & { reason: "grant_changed" }) {
    const key = invalidationKey(input);
    this.scopeRevisions.set(key, (this.scopeRevisions.get(key) ?? 0) + 1);
    this.events.push({ ...input, recipient: { ...input.recipient } });
  }

  getRevision(scope: ConsentScope) {
    return this.scopeRevisions.get(invalidationKey(scope)) ?? 0;
  }

  listInvalidations() {
    return this.events.map((event) => ({ ...event, recipient: { ...event.recipient } }));
  }
}

interface MockConsentOptions {
  repository?: ConsentRepository | undefined;
  invalidator?: MockConsentAccessInvalidator | undefined;
  authorizedActorByGuardian?: Record<string, string> | undefined;
  relationshipVerifier?: ConsentRelationshipVerifier | undefined;
  clock?: ConsentClock | undefined;
}

export function createMockConsentService(options: MockConsentOptions = {}) {
  const repository = options.repository ?? new MockConsentRepository();
  const invalidator = options.invalidator ?? new MockConsentAccessInvalidator();
  const authorizedActorByGuardian = options.authorizedActorByGuardian ?? {};
  const authorization: ConsentAuthorizationPort = {
    async authorize(actorId, _action, guardianId, playerId) {
      return Boolean(
        guardianId.trim() && playerId.trim() && authorizedActorByGuardian[guardianId] === actorId,
      );
    },
  };
  const relationshipVerifier = options.relationshipVerifier ?? {
    isVerifiedGuardian: (guardianId: string, playerId: string) =>
      mockGuardianVerificationRepository.getAccessSnapshot(guardianId, playerId).status ===
        "verified" &&
      mockGuardianVerificationRepository.getAccessSnapshot(guardianId, playerId).verifiedWithAudit,
  };
  const service = new GuardianConsentService({
    repository,
    invalidator,
    authorization,
    relationshipVerifier,
    clock: options.clock ?? { now: () => new Date().toISOString() },
  });
  return { repository, invalidator, service };
}

const defaultGuardianActor = guardians[0];
const defaultMockConsent = createMockConsentService({
  authorizedActorByGuardian: defaultGuardianActor
    ? { [defaultGuardianActor.id]: defaultGuardianActor.footballId }
    : {},
});

export const mockConsentRepository = defaultMockConsent.repository;
export const mockConsentInvalidator = defaultMockConsent.invalidator;
export const mockGuardianConsentService = defaultMockConsent.service;

function sameScope(left: ConsentScope, right: ConsentScope) {
  return (
    left.guardianId === right.guardianId &&
    left.playerId === right.playerId &&
    left.purposeCode === right.purposeCode &&
    left.category === right.category &&
    left.recipient.type === right.recipient.type &&
    left.recipient.id === right.recipient.id &&
    left.action === right.action
  );
}

function cloneGrant(record: ConsentGrantRecord): ConsentGrantRecord {
  return { ...record, recipient: { ...record.recipient } };
}

function invalidationKey(scope: ConsentScope) {
  return [
    scope.guardianId,
    scope.playerId,
    scope.purposeCode,
    scope.category,
    scope.recipient.type,
    scope.recipient.id,
    scope.action,
  ].join("\u0000");
}

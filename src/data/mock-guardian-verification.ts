import type {
  GuardianVerificationAction,
  GuardianVerificationAuditEvent,
  GuardianVerificationAuthorization,
  GuardianVerificationRecord,
  GuardianVerificationRepository,
  GuardianVerificationStatus,
  GuardianVerificationStoreResult,
} from "@/data/guardian-verification-contract";
import { GuardianVerificationService } from "@/data/guardian-verification-service";

export const SYNTHETIC_GUARDIAN_VERIFICATION_RECORDS: GuardianVerificationRecord[] = [
  {
    id: "relationship-synthetic-p123",
    guardianId: "g-1",
    playerId: "p-123",
    status: "verified",
    submittedBy: "synthetic-claimant-p123",
    submittedAt: "2026-01-10T09:00:00.000Z",
    updatedAt: "2026-01-12T11:00:00.000Z",
    reasonCode: "synthetic_fixture_only",
    evidenceReference: "evidence-synthetic-p123",
    reviewerActorId: "synthetic-reviewer-p12",
    version: 4,
  },
  {
    id: "relationship-synthetic-p125",
    guardianId: "g-1",
    playerId: "p-125",
    status: "verified",
    submittedBy: "synthetic-claimant-p125",
    submittedAt: "2026-01-10T09:00:00.000Z",
    updatedAt: "2026-01-12T11:00:00.000Z",
    reasonCode: "synthetic_fixture_only",
    evidenceReference: "evidence-synthetic-p125",
    reviewerActorId: "synthetic-reviewer-p12",
    version: 4,
  },
];

export const SYNTHETIC_GUARDIAN_VERIFICATION_EVENTS: GuardianVerificationAuditEvent[] =
  SYNTHETIC_GUARDIAN_VERIFICATION_RECORDS.flatMap((record) => [
    {
      id: `${record.id}-event-submitted`,
      relationshipId: record.id,
      toStatus: "submitted" as const,
      actorId: record.submittedBy,
      occurredAt: record.submittedAt,
      reasonCode: "synthetic_fixture_only",
    },
    {
      id: `${record.id}-event-pending`,
      relationshipId: record.id,
      fromStatus: "submitted" as const,
      toStatus: "verification_pending" as const,
      actorId: "synthetic-review-coordinator",
      occurredAt: "2026-01-10T09:05:00.000Z",
      reasonCode: "synthetic_fixture_only",
    },
    {
      id: `${record.id}-event-review`,
      relationshipId: record.id,
      fromStatus: "verification_pending" as const,
      toStatus: "evidence_review" as const,
      actorId: "synthetic-reviewer-p12",
      occurredAt: "2026-01-11T10:00:00.000Z",
      reasonCode: "synthetic_fixture_only",
      evidenceReference: record.evidenceReference,
    },
    {
      id: `${record.id}-event-verified`,
      relationshipId: record.id,
      fromStatus: "evidence_review" as const,
      toStatus: "verified" as const,
      actorId: record.reviewerActorId!,
      occurredAt: record.updatedAt,
      reasonCode: "synthetic_fixture_only",
      evidenceReference: record.evidenceReference,
    },
  ]);

export interface MockGuardianVerificationOptions {
  records?: GuardianVerificationRecord[] | undefined;
  auditEvents?: GuardianVerificationAuditEvent[] | undefined;
  authorizedActions?: Record<string, GuardianVerificationAction[]> | undefined;
  approvedEvidenceReferences?: string[] | undefined;
}

export class MockGuardianVerificationAdapter
  implements GuardianVerificationRepository, GuardianVerificationAuthorization
{
  private readonly records = new Map<string, GuardianVerificationRecord>();
  private readonly recordsById = new Map<string, GuardianVerificationRecord>();
  private readonly events: GuardianVerificationAuditEvent[];
  private readonly actorActions: Map<string, Set<GuardianVerificationAction>>;
  private readonly approvedEvidenceReferences: Set<string>;
  private nextRecordId = 1;
  private nextEventId = 1;

  constructor(options: MockGuardianVerificationOptions = {}) {
    this.events = (options.auditEvents ?? []).map((event) => ({ ...event }));
    for (const record of options.records ?? []) {
      const copy = { ...record };
      this.records.set(this.relationshipKey(copy.guardianId, copy.playerId), copy);
      this.recordsById.set(copy.id, copy);
    }
    this.actorActions = new Map(
      Object.entries(options.authorizedActions ?? {}).map(([actorId, actions]) => [
        actorId,
        new Set(actions),
      ]),
    );
    this.approvedEvidenceReferences = new Set(options.approvedEvidenceReferences ?? []);
  }

  async authorize(actorId: string, action: GuardianVerificationAction): Promise<boolean> {
    return this.actorActions.get(actorId)?.has(action) ?? false;
  }

  async isApprovedEvidenceReference(reference: string): Promise<boolean> {
    return this.approvedEvidenceReferences.has(reference);
  }

  async getRecord(guardianId: string, playerId: string) {
    const record = this.records.get(this.relationshipKey(guardianId, playerId));
    return record ? { ...record } : undefined;
  }

  getAccessSnapshot(guardianId: string, playerId: string) {
    const record = this.records.get(this.relationshipKey(guardianId, playerId));
    return {
      status: record?.status,
      verifiedWithAudit: this.hasAuditedVerifiedRelationship(guardianId, playerId),
    };
  }

  async submitClaim(input: {
    guardianId: string;
    playerId: string;
    actorId: string;
    occurredAt: string;
    reasonCode: string;
  }): Promise<GuardianVerificationStoreResult<GuardianVerificationRecord>> {
    const key = this.relationshipKey(input.guardianId, input.playerId);
    if (this.records.has(key)) return { ok: false, code: "already_exists" };
    const record: GuardianVerificationRecord = {
      id: `relationship-synthetic-new-${String(this.nextRecordId++).padStart(4, "0")}`,
      guardianId: input.guardianId,
      playerId: input.playerId,
      status: "submitted",
      submittedBy: input.actorId,
      submittedAt: input.occurredAt,
      updatedAt: input.occurredAt,
      reasonCode: input.reasonCode,
      version: 0,
    };
    this.records.set(key, record);
    this.recordsById.set(record.id, record);
    this.appendEvent(
      record,
      undefined,
      "submitted",
      input.actorId,
      input.occurredAt,
      input.reasonCode,
    );
    return { ok: true, value: { ...record } };
  }

  async transition(input: {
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
  }): Promise<GuardianVerificationStoreResult<GuardianVerificationRecord>> {
    const record = this.recordsById.get(input.relationshipId);
    if (!record) return { ok: false, code: "not_found" };
    if (record.version !== input.expectedVersion) return { ok: false, code: "version_conflict" };
    if (!input.fromStatuses.includes(record.status)) return { ok: false, code: "invalid_state" };
    if (
      input.toStatus === "verified" &&
      (!input.reviewerActorId ||
        input.reviewerActorId === record.submittedBy ||
        !input.evidenceReference)
    ) {
      return { ok: false, code: "invalid_state" };
    }

    const previousStatus = record.status;
    record.status = input.toStatus;
    record.updatedAt = input.occurredAt;
    record.reasonCode = input.reasonCode;
    record.evidenceReference = input.evidenceReference ?? record.evidenceReference;
    record.reviewerActorId = input.reviewerActorId ?? record.reviewerActorId;
    record.disputedFromStatus = input.disputedFromStatus;
    record.version++;
    this.appendEvent(
      record,
      previousStatus,
      input.toStatus,
      input.actorId,
      input.occurredAt,
      input.reasonCode,
      input.evidenceReference,
    );
    return { ok: true, value: { ...record } };
  }

  async replaceRelationship(input: {
    relationshipId: string;
    expectedVersion: number;
    replacementGuardianId: string;
    actorId: string;
    occurredAt: string;
    reasonCode: string;
  }): Promise<GuardianVerificationStoreResult<GuardianVerificationRecord>> {
    const previous = this.recordsById.get(input.relationshipId);
    if (!previous) return { ok: false, code: "not_found" };
    if (previous.version !== input.expectedVersion) return { ok: false, code: "version_conflict" };
    if (this.records.has(this.relationshipKey(input.replacementGuardianId, previous.playerId))) {
      return { ok: false, code: "replacement_exists" };
    }
    if (
      !(["verified", "suspended", "disputed"] as GuardianVerificationStatus[]).includes(
        previous.status,
      )
    ) {
      return { ok: false, code: "invalid_state" };
    }

    const replacement: GuardianVerificationRecord = {
      id: `relationship-synthetic-new-${String(this.nextRecordId++).padStart(4, "0")}`,
      guardianId: input.replacementGuardianId,
      playerId: previous.playerId,
      status: "submitted",
      submittedBy: input.actorId,
      submittedAt: input.occurredAt,
      updatedAt: input.occurredAt,
      reasonCode: input.reasonCode,
      replacesRelationshipId: previous.id,
      version: 0,
    };
    const oldStatus = previous.status;
    previous.status = "replaced";
    previous.updatedAt = input.occurredAt;
    previous.reasonCode = input.reasonCode;
    previous.replacedByRelationshipId = replacement.id;
    previous.version++;
    this.records.set(
      this.relationshipKey(replacement.guardianId, replacement.playerId),
      replacement,
    );
    this.recordsById.set(replacement.id, replacement);
    this.appendEvent(
      previous,
      oldStatus,
      "replaced",
      input.actorId,
      input.occurredAt,
      input.reasonCode,
      undefined,
      replacement.id,
    );
    this.appendEvent(
      replacement,
      undefined,
      "submitted",
      input.actorId,
      input.occurredAt,
      input.reasonCode,
      undefined,
      previous.id,
    );
    return { ok: true, value: { ...previous } };
  }

  async listAuditEvents(relationshipId: string): Promise<GuardianVerificationAuditEvent[]> {
    return this.events
      .filter((event) => event.relationshipId === relationshipId)
      .map((event) => ({ ...event }));
  }

  hasAuditedVerifiedRelationship(guardianId: string, playerId: string): boolean {
    const record = this.records.get(this.relationshipKey(guardianId, playerId));
    if (!record || record.status !== "verified" || !record.reviewerActorId) return false;
    const events = this.events.filter((event) => event.relationshipId === record.id);
    const submitted = events.find((event) => event.toStatus === "submitted");
    const evidenceReview = [...events]
      .reverse()
      .find((event) => event.toStatus === "evidence_review");
    const verified = [...events].reverse().find((event) => event.toStatus === "verified");
    const latestTransition = events.at(-1);
    return Boolean(
      submitted &&
      evidenceReview &&
      verified &&
      latestTransition?.toStatus === "verified" &&
      verified.actorId !== submitted.actorId &&
      Boolean(verified.evidenceReference) &&
      verified.actorId === record.reviewerActorId,
    );
  }

  private relationshipKey(guardianId: string, playerId: string) {
    return `${guardianId}\u0000${playerId}`;
  }

  private appendEvent(
    record: GuardianVerificationRecord,
    fromStatus: GuardianVerificationStatus | undefined,
    toStatus: GuardianVerificationStatus,
    actorId: string,
    occurredAt: string,
    reasonCode: string,
    evidenceReference?: string,
    relatedRelationshipId?: string,
  ) {
    this.events.push({
      id: `guardian-verification-event-${String(this.nextEventId++).padStart(5, "0")}`,
      relationshipId: record.id,
      fromStatus,
      toStatus,
      actorId,
      occurredAt,
      reasonCode,
      evidenceReference,
      relatedRelationshipId,
    });
  }
}

export function createMockGuardianVerificationService(
  options: MockGuardianVerificationOptions = {},
) {
  const repository = new MockGuardianVerificationAdapter(options);
  return {
    repository,
    service: new GuardianVerificationService({
      repository,
      authorization: repository,
      evidenceVerifier: repository,
      clock: { now: () => "2026-11-14T12:00:00.000Z" },
    }),
  };
}

const defaultMockVerification = createMockGuardianVerificationService({
  records: SYNTHETIC_GUARDIAN_VERIFICATION_RECORDS,
  auditEvents: SYNTHETIC_GUARDIAN_VERIFICATION_EVENTS,
});

export const mockGuardianVerificationRepository = defaultMockVerification.repository;
export const mockGuardianVerificationService = defaultMockVerification.service;

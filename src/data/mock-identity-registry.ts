import type {
  DuplicateDetectionPort,
  FootballIdentityStatus,
  IdentityAction,
  IdentityAuditEvent,
  IdentityAuditInput,
  IdentityAuthorizationPort,
  IdentityIssuanceApplication,
  IdentityRegistryRepository,
  IdentityStoreResult,
  OpaqueFootballIdGenerator,
  PlayerIdentityRecord,
  RecoveryProofPort,
} from "@/data/identity-registry-contract";
import { FootballIdentityRegistryService } from "@/data/identity-registry-service";

export const SYNTHETIC_ISSUANCE_APPLICATIONS: IdentityIssuanceApplication[] = [
  {
    id: "application-synthetic-clear",
    playerId: "player-synthetic-new",
    personPlayerRelationship: "confirmed",
    applicationStatus: "approved",
    identityVerification: "verified",
    ageCheck: "not_required",
    duplicateCheck: "clear",
    issuanceApproval: "approved",
  },
  {
    id: "application-synthetic-conflict",
    playerId: "player-synthetic-conflict",
    personPlayerRelationship: "confirmed",
    applicationStatus: "approved",
    identityVerification: "verified",
    ageCheck: "not_required",
    duplicateCheck: "pending",
    issuanceApproval: "approved",
  },
];

export const SYNTHETIC_IDENTITY_RECORDS: PlayerIdentityRecord[] = [
  {
    playerId: "p-123",
    footballId: "NFI-TEST-LEGACY-0001",
    status: "active",
    accountLinkStatus: "linked",
    version: 1,
    issuanceApplicationId: "application-fixture-p123",
  },
  {
    playerId: "p-148",
    footballId: "NFI-TEST-LEGACY-0002",
    status: "active",
    accountLinkStatus: "linked",
    version: 1,
    issuanceApplicationId: "application-fixture-p148",
  },
  {
    playerId: "player-synthetic-existing",
    footballId: "NFI-TEST-COLLISION-0001",
    status: "active",
    accountLinkStatus: "unlinked",
    version: 1,
    issuanceApplicationId: "application-fixture-existing",
  },
];

export interface MockIdentityRegistryOptions {
  applications?: IdentityIssuanceApplication[] | undefined;
  identities?: PlayerIdentityRecord[] | undefined;
  duplicatePlayerIdsByApplication?: Record<string, string[]> | undefined;
  generatedFootballIds?: string[] | undefined;
  authorizedActions?: Record<string, IdentityAction[]> | undefined;
  verifiedRecoveryProofs?: string[] | undefined;
}

export class MockIdentityRegistryAdapter
  implements
    IdentityRegistryRepository,
    IdentityAuthorizationPort,
    DuplicateDetectionPort,
    RecoveryProofPort,
    OpaqueFootballIdGenerator
{
  private readonly applications = new Map<string, IdentityIssuanceApplication>();
  private readonly identities = new Map<string, PlayerIdentityRecord>();
  private readonly duplicatePlayerIdsByApplication: Record<string, string[]>;
  private readonly authorizedActions: Map<string, Set<IdentityAction>>;
  private readonly verifiedRecoveryProofs: Set<string>;
  private readonly generatedFootballIds: string[];
  private readonly auditEvents: IdentityAuditEvent[] = [];
  private nextGeneratedId = 1;
  private generatedIdCalls = 0;
  private nextRecoveryCase = 1;
  private nextAuditEvent = 1;
  private readonly fixedTime = "2026-11-14T00:00:00.000Z";

  constructor(options: MockIdentityRegistryOptions = {}) {
    for (const application of options.applications ?? SYNTHETIC_ISSUANCE_APPLICATIONS) {
      this.applications.set(application.id, { ...application });
    }
    for (const identity of options.identities ?? SYNTHETIC_IDENTITY_RECORDS) {
      this.identities.set(identity.playerId, { ...identity });
    }
    this.duplicatePlayerIdsByApplication = options.duplicatePlayerIdsByApplication ?? {
      "application-synthetic-conflict": ["player-synthetic-existing"],
    };
    this.generatedFootballIds = [...(options.generatedFootballIds ?? [])];
    this.authorizedActions = new Map(
      Object.entries(options.authorizedActions ?? {}).map(([actorId, actions]) => [
        actorId,
        new Set(actions),
      ]),
    );
    this.verifiedRecoveryProofs = new Set(options.verifiedRecoveryProofs ?? []);
  }

  async authorize(actorId: string, action: IdentityAction, _resourceId: string): Promise<boolean> {
    return this.authorizedActions.get(actorId)?.has(action) ?? false;
  }

  async verifyRecoveryProof(
    _playerId: string,
    _recoveryCaseId: string,
    proofReference: string,
  ): Promise<boolean> {
    return this.verifiedRecoveryProofs.has(proofReference);
  }

  async findPotentialDuplicatePlayerIds(applicationId: string): Promise<string[]> {
    return [...(this.duplicatePlayerIdsByApplication[applicationId] ?? [])];
  }

  next(): string {
    this.generatedIdCalls++;
    if (this.generatedFootballIds.length > 0) {
      return this.generatedFootballIds.shift()!;
    }
    return `NFI-TEST-GENERATED-${String(this.nextGeneratedId++).padStart(6, "0")}`;
  }

  getGeneratedIdCount() {
    return this.generatedIdCalls;
  }

  async getIssuanceApplication(applicationId: string) {
    const application = this.applications.get(applicationId);
    return application ? { ...application } : undefined;
  }

  async getIdentityByPlayer(playerId: string) {
    const identity = this.identities.get(playerId);
    return identity ? { ...identity } : undefined;
  }

  async ensurePending(
    playerId: string,
    applicationId: string,
    audit: IdentityAuditInput,
  ): Promise<IdentityStoreResult<PlayerIdentityRecord>> {
    const existing = this.identities.get(playerId);
    if (existing) return { ok: true, value: { ...existing } };
    const identity: PlayerIdentityRecord = {
      playerId,
      status: "pending",
      accountLinkStatus: "unlinked",
      issuanceApplicationId: applicationId,
      version: 0,
    };
    this.identities.set(playerId, identity);
    this.appendAudit(playerId, audit);
    return { ok: true, value: { ...identity } };
  }

  async transitionStatus(input: {
    playerId: string;
    expectedVersion: number;
    nextStatus: FootballIdentityStatus;
    audit: IdentityAuditInput;
    resolutionReference?: string | undefined;
  }): Promise<IdentityStoreResult<PlayerIdentityRecord>> {
    const current = this.identities.get(input.playerId);
    if (!current) return { ok: false, code: "not_found" };
    if (current.version !== input.expectedVersion) return { ok: false, code: "version_conflict" };
    if (input.nextStatus === "merged") return { ok: false, code: "invalid_state" };

    const reviewReturnStatus =
      input.nextStatus === "under_review"
        ? current.status
        : current.status === "under_review"
          ? undefined
          : current.reviewReturnStatus;
    const updated: PlayerIdentityRecord = {
      ...current,
      status: input.nextStatus,
      reviewReturnStatus,
      version: current.version + 1,
    };
    this.identities.set(input.playerId, updated);
    this.appendAudit(input.playerId, input.audit);
    return { ok: true, value: { ...updated } };
  }

  async issueIfUnique(input: {
    playerId: string;
    expectedVersion: number;
    footballId: string;
    applicationId: string;
    audit: IdentityAuditInput;
  }): Promise<IdentityStoreResult<PlayerIdentityRecord>> {
    const current = this.identities.get(input.playerId);
    if (!current) return { ok: false, code: "not_found" };
    if (current.version !== input.expectedVersion) return { ok: false, code: "version_conflict" };
    if (current.status !== "verified") return { ok: false, code: "invalid_state" };
    if (current.footballId) return { ok: false, code: "player_identity_exists" };

    const normalizedCandidate = normalizeForMockUniqueness(input.footballId);
    if (
      [...this.identities.values()].some(
        (identity) =>
          identity.footballId !== undefined &&
          normalizeForMockUniqueness(identity.footballId) === normalizedCandidate,
      )
    ) {
      return { ok: false, code: "football_id_conflict" };
    }

    // This synchronous check-and-insert is atomic only inside this one mock instance/process.
    const issued: PlayerIdentityRecord = {
      ...current,
      footballId: input.footballId,
      status: "active",
      issuanceApplicationId: input.applicationId,
      reviewReturnStatus: undefined,
      version: current.version + 1,
    };
    this.identities.set(input.playerId, issued);
    this.appendAudit(input.playerId, input.audit);
    return { ok: true, value: { ...issued } };
  }

  async requestRecovery(input: {
    playerId: string;
    expectedVersion: number;
    audit: IdentityAuditInput;
  }): Promise<IdentityStoreResult<PlayerIdentityRecord>> {
    const current = this.identities.get(input.playerId);
    if (!current) return { ok: false, code: "not_found" };
    if (current.version !== input.expectedVersion) return { ok: false, code: "version_conflict" };
    if (current.accountLinkStatus !== "linked") return { ok: false, code: "invalid_state" };

    const recoveryCaseId = `recovery-test-${String(this.nextRecoveryCase++).padStart(4, "0")}`;
    const updated: PlayerIdentityRecord = {
      ...current,
      accountLinkStatus: "recovery_pending",
      activeRecoveryCaseId: recoveryCaseId,
      version: current.version + 1,
    };
    this.identities.set(input.playerId, updated);
    this.appendAudit(input.playerId, { ...input.audit, referenceId: recoveryCaseId });
    return { ok: true, value: { ...updated } };
  }

  async completeRecovery(input: {
    playerId: string;
    expectedVersion: number;
    recoveryCaseId: string;
    proofReference: string;
    audit: IdentityAuditInput;
  }): Promise<IdentityStoreResult<PlayerIdentityRecord>> {
    const current = this.identities.get(input.playerId);
    if (!current) return { ok: false, code: "not_found" };
    if (current.version !== input.expectedVersion) return { ok: false, code: "version_conflict" };
    if (
      current.accountLinkStatus !== "recovery_pending" ||
      current.activeRecoveryCaseId !== input.recoveryCaseId
    ) {
      return { ok: false, code: "recovery_not_pending" };
    }

    const updated: PlayerIdentityRecord = {
      ...current,
      accountLinkStatus: "linked",
      activeRecoveryCaseId: undefined,
      version: current.version + 1,
    };
    this.identities.set(input.playerId, updated);
    this.appendAudit(input.playerId, {
      ...input.audit,
      referenceId: input.recoveryCaseId,
    });
    return { ok: true, value: { ...updated } };
  }

  async listAuditEvents(playerId: string): Promise<IdentityAuditEvent[]> {
    return this.auditEvents
      .filter((event) => event.playerId === playerId)
      .map((event) => ({ ...event }));
  }

  private appendAudit(playerId: string, input: IdentityAuditInput) {
    this.auditEvents.push({
      ...input,
      id: `identity-event-test-${String(this.nextAuditEvent++).padStart(5, "0")}`,
      playerId,
      occurredAt: this.fixedTime,
    });
  }
}

export function createMockIdentityRegistryService(options: MockIdentityRegistryOptions = {}) {
  const adapter = new MockIdentityRegistryAdapter(options);
  const service = new FootballIdentityRegistryService({
    repository: adapter,
    authorization: adapter,
    duplicateDetection: adapter,
    recoveryProof: adapter,
    idGenerator: adapter,
  });
  return { adapter, service };
}

function normalizeForMockUniqueness(value: string) {
  return value.trim().toLowerCase();
}

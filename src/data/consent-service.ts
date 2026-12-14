import type {
  ConsentAccessInvalidator,
  ConsentAction,
  ConsentAuditEvent,
  ConsentAuthorizationPort,
  ConsentClock,
  ConsentDecision,
  ConsentDecisionReason,
  ConsentGrantRecord,
  ConsentMutationAction,
  ConsentRecipient,
  ConsentRepository,
  ConsentScope,
  ConsentServiceErrorCode,
  ConsentServiceResult,
  ConsentRelationshipVerifier,
} from "@/data/consent-service-contract";

export interface GuardianConsentServiceDependencies {
  repository: ConsentRepository;
  authorization: ConsentAuthorizationPort;
  relationshipVerifier: ConsentRelationshipVerifier;
  clock: ConsentClock;
  invalidator: ConsentAccessInvalidator;
}

interface GrantCommand extends ConsentScope {
  actorId: string;
  purpose: string;
  expiresAt: string;
  reasonCode: string;
}

interface GrantMutationCommand {
  grantId: string;
  guardianId: string;
  playerId: string;
  actorId: string;
  reasonCode: string;
}

function failure<T>(code: ConsentServiceErrorCode, message: string): ConsentServiceResult<T> {
  return { ok: false, error: { code, message } };
}

function parseTime(value: string) {
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function exactRecipient(a: ConsentRecipient, b: ConsentRecipient) {
  return a.type === b.type && a.id === b.id;
}

function decisionDenied(reason: ConsentDecisionReason): ConsentDecision {
  return { allowed: false, reason };
}

export class GuardianConsentService {
  constructor(private readonly dependencies: GuardianConsentServiceDependencies) {}

  async grant(command: GrantCommand): Promise<ConsentServiceResult<ConsentGrantRecord>> {
    if (
      !command.guardianId.trim() ||
      !command.playerId.trim() ||
      !command.actorId.trim() ||
      !command.purposeCode.trim() ||
      !command.purpose.trim() ||
      !command.recipient.id.trim() ||
      !command.reasonCode.trim()
    ) {
      return failure("invalid_request", "Subject, purpose, recipient, and reason are required.");
    }
    if (command.category === "sensitive_records") {
      return failure(
        "sensitive_category_denied",
        "Sensitive records cannot be granted by generic guardian consent.",
      );
    }
    if (!(await this.authorize(command, "consent.grant"))) {
      return failure("forbidden", "This actor cannot grant consent for this relationship.");
    }
    if (
      !(await this.dependencies.relationshipVerifier.isVerifiedGuardian(
        command.guardianId,
        command.playerId,
      ))
    ) {
      return failure(
        "invalid_relationship",
        "A current audited guardian relationship is required.",
      );
    }
    const now = parseTime(this.dependencies.clock.now());
    const expiresAt = parseTime(command.expiresAt);
    if (now === undefined || expiresAt === undefined || expiresAt <= now) {
      return failure("invalid_expiry", "A valid expiry after the current time is required.");
    }

    const record: ConsentGrantRecord = {
      id: globalThis.crypto.randomUUID(),
      guardianId: command.guardianId,
      playerId: command.playerId,
      purposeCode: command.purposeCode.trim(),
      purpose: command.purpose.trim(),
      category: command.category,
      recipient: { ...command.recipient },
      action: command.action,
      grantedBy: command.actorId,
      grantReasonCode: command.reasonCode,
      effectiveFrom: new Date(now).toISOString(),
      expiresAt: new Date(expiresAt).toISOString(),
      status: "active",
      grantedAt: new Date(now).toISOString(),
      version: 1,
    };

    try {
      const created = await this.dependencies.repository.createGrant(record);
      if (!created.ok) {
        return created.code === "already_active"
          ? failure("grant_already_active", "An active grant already exists for this exact scope.")
          : failure("unexpected", "Consent grant could not be saved.");
      }
      await this.invalidate(created.value, "grant_changed");
      return { ok: true, value: created.value };
    } catch {
      return failure("unexpected", "Consent grant could not be saved.");
    }
  }

  async revoke(command: GrantMutationCommand): Promise<ConsentServiceResult<ConsentGrantRecord>> {
    return this.changeStatus(command, "revoke", "revoked");
  }

  async suspend(command: GrantMutationCommand): Promise<ConsentServiceResult<ConsentGrantRecord>> {
    return this.changeStatus(command, "suspend", "suspended");
  }

  async listForGuardian(input: {
    guardianId: string;
    playerId: string;
    actorId: string;
  }): Promise<ConsentServiceResult<ConsentGrantRecord[]>> {
    if (!(await this.authorize(input, "consent.read"))) {
      return failure("forbidden", "This actor cannot read these consent records.");
    }
    try {
      const records = await this.dependencies.repository.listGrants(
        input.guardianId,
        input.playerId,
      );
      return { ok: true, value: records };
    } catch {
      return failure("unexpected", "Consent history could not be read.");
    }
  }

  async evaluate(
    scope: ConsentScope,
    at = this.dependencies.clock.now(),
  ): Promise<ConsentDecision> {
    if (scope.category === "sensitive_records") return decisionDenied("sensitive_category_denied");
    if (
      !(await this.dependencies.relationshipVerifier.isVerifiedGuardian(
        scope.guardianId,
        scope.playerId,
      ))
    ) {
      return decisionDenied("invalid_relationship");
    }

    let records: ConsentGrantRecord[];
    try {
      records = await this.dependencies.repository.listGrants(scope.guardianId, scope.playerId);
    } catch {
      return decisionDenied("no_grant");
    }
    const sameCategory = records.filter((record) => record.category === scope.category);
    if (!sameCategory.length) return decisionDenied("no_grant");
    const sameAction = sameCategory.filter((record) => record.action === scope.action);
    if (!sameAction.length) return decisionDenied("wrong_action");
    const sameRecipient = sameAction.filter((record) =>
      exactRecipient(record.recipient, scope.recipient),
    );
    if (!sameRecipient.length) return decisionDenied("wrong_recipient");
    const exactScope = sameRecipient.filter((record) => record.purposeCode === scope.purposeCode);
    if (!exactScope.length) return decisionDenied("wrong_purpose");

    const current = exactScope.sort(
      (left, right) =>
        right.grantedAt.localeCompare(left.grantedAt) || right.version - left.version,
    )[0]!;
    if (current.status === "revoked") return decisionDenied("grant_revoked");
    if (current.status === "suspended") return decisionDenied("grant_suspended");
    const start = parseTime(current.effectiveFrom);
    const expiry = parseTime(current.expiresAt);
    const evaluatedAt = parseTime(at);
    if (
      start === undefined ||
      expiry === undefined ||
      evaluatedAt === undefined ||
      expiry <= start
    ) {
      return decisionDenied("grant_expired");
    }
    if (evaluatedAt < start) return decisionDenied("grant_not_started");
    if (evaluatedAt >= expiry) return decisionDenied("grant_expired");
    return { allowed: true, grant: current };
  }

  async listAuditEvents(input: {
    grantId: string;
    guardianId: string;
    playerId: string;
    actorId: string;
  }): Promise<ConsentServiceResult<ConsentAuditEvent[]>> {
    if (!(await this.authorize(input, "consent.read"))) {
      return failure("forbidden", "This actor cannot read this consent history.");
    }
    try {
      const record = await this.dependencies.repository.getGrant(input.grantId);
      if (!record || record.guardianId !== input.guardianId || record.playerId !== input.playerId) {
        return failure("grant_not_found", "Consent record was not found for this subject.");
      }
      return { ok: true, value: await this.dependencies.repository.listAuditEvents(input.grantId) };
    } catch {
      return failure("unexpected", "Consent audit history could not be read.");
    }
  }

  private async changeStatus(
    command: GrantMutationCommand,
    action: "revoke" | "suspend",
    status: "revoked" | "suspended",
  ): Promise<ConsentServiceResult<ConsentGrantRecord>> {
    if (!command.grantId.trim() || !command.reasonCode.trim()) {
      return failure("invalid_request", "Grant and reason references are required.");
    }
    const permission: ConsentMutationAction =
      action === "revoke" ? "consent.revoke" : "consent.suspend";
    if (!(await this.authorize(command, permission))) {
      return failure("forbidden", `This actor cannot ${action} this grant.`);
    }
    try {
      const record = await this.dependencies.repository.getGrant(command.grantId);
      if (
        !record ||
        record.guardianId !== command.guardianId ||
        record.playerId !== command.playerId
      ) {
        return failure("grant_not_found", "Consent grant was not found for this subject.");
      }
      if (record.status !== "active")
        return failure("grant_not_active", "Only an active grant can change status.");
      const changed = await this.dependencies.repository.transitionGrant({
        grantId: record.id,
        expectedVersion: record.version,
        status,
        actorId: command.actorId,
        occurredAt: this.dependencies.clock.now(),
        reasonCode: command.reasonCode,
      });
      if (!changed.ok) {
        return changed.code === "version_conflict"
          ? failure("concurrent_change", "Consent grant changed during this operation.")
          : failure("grant_not_active", "Consent grant is no longer active.");
      }
      await this.invalidate(changed.value, "grant_changed");
      return { ok: true, value: changed.value };
    } catch {
      return failure("unexpected", `Consent grant could not be ${action}d.`);
    }
  }

  private authorize(
    scope: { guardianId: string; playerId: string; actorId: string },
    action: ConsentMutationAction,
  ) {
    return this.dependencies.authorization.authorize(
      scope.actorId,
      action,
      scope.guardianId,
      scope.playerId,
    );
  }

  private invalidate(record: ConsentGrantRecord, reason: "grant_changed") {
    return this.dependencies.invalidator.invalidate({
      guardianId: record.guardianId,
      playerId: record.playerId,
      purposeCode: record.purposeCode,
      recipient: record.recipient,
      category: record.category,
      action: record.action,
      reason,
    });
  }
}

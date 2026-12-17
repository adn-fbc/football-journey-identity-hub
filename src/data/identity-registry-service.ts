import type {
  DuplicateDetectionPort,
  FootballIdentityStatus,
  IdentityAction,
  IdentityAuditInput,
  IdentityAuthorizationPort,
  IdentityRegistryRepository,
  IdentityServiceErrorCode,
  IdentityServiceResult,
  OpaqueFootballIdGenerator,
  PlayerIdentityRecord,
  RecoveryProofPort,
} from "@/data/identity-registry-contract";
import { recordIdentityDocumentUpload, type StoredIdentityDocument } from "@/data/repository";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

const IDENTITY_DOCUMENT_BUCKET = "identity-documents";
const IDENTITY_DOCUMENT_MAX_SIZE = 5 * 1024 * 1024;
const IDENTITY_DOCUMENT_EXTENSIONS: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
};

type IdentityDocumentKind = "birth_certificate" | "family_card";

function isIdentityDocumentKind(value: string): value is IdentityDocumentKind {
  return value === "birth_certificate" || value === "family_card";
}

function isNetworkFailure(error: unknown): boolean {
  if (error instanceof TypeError) return true;
  if (typeof error !== "object" || error === null) return false;

  const details = error as {
    cause?: unknown;
    message?: unknown;
    originalError?: unknown;
    status?: unknown;
    statusCode?: unknown;
  };
  if (details.cause instanceof TypeError || details.originalError instanceof TypeError) return true;
  if (details.status === 0 || details.statusCode === 0) return true;
  return (
    typeof details.message === "string" &&
    /failed to fetch|network error|network request failed|load failed|offline/i.test(
      details.message,
    )
  );
}

function canUseMockFallback(error: unknown): boolean {
  if (!import.meta.env.DEV) return false;
  if (typeof navigator !== "undefined" && !navigator.onLine) return true;
  return isNetworkFailure(error);
}

function asStoredIdentityDocument(row: Tables<"identity_documents">): StoredIdentityDocument {
  if (!isIdentityDocumentKind(row.document_kind)) {
    throw new Error("Jenis dokumen identitas yang tersimpan tidak dikenal.");
  }

  return {
    id: row.id,
    playerId: row.player_id,
    kind: row.document_kind,
    fileName: row.file_name,
    fileSize: row.file_size,
    mimeType: row.mime_type,
    status: row.status === "verified" ? "verified" : "pending",
    uploadedAt: row.created_at,
    source: "supabase",
    storagePath: row.storage_path,
    ...(row.verification_notes ? { verificationNotes: row.verification_notes } : {}),
  };
}

export async function uploadIdentityDocument(
  playerId: string,
  kind: IdentityDocumentKind,
  file: File,
): Promise<StoredIdentityDocument> {
  const extension = IDENTITY_DOCUMENT_EXTENSIONS[file.type];
  if (!extension) throw new Error("Format dokumen harus PDF, JPG, atau PNG.");
  if (file.size < 0 || file.size > IDENTITY_DOCUMENT_MAX_SIZE) {
    throw new Error("Ukuran dokumen maksimal 5 MB.");
  }

  const fallback = async () => ({
    ...(await recordIdentityDocumentUpload(
      playerId,
      { name: file.name, size: file.size, type: file.type },
      kind,
    )),
    source: "mock" as const,
  });
  if (typeof navigator !== "undefined" && !navigator.onLine && import.meta.env.DEV) {
    return fallback();
  }
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(playerId)
  ) {
    if (import.meta.env.DEV) return fallback();
    throw new Error("ID pemain tidak valid untuk penyimpanan dokumen.");
  }

  const path = `${playerId}/${kind}/${crypto.randomUUID()}.${extension}`;
  let uploadError: unknown;
  try {
    ({ error: uploadError } = await supabase.storage
      .from(IDENTITY_DOCUMENT_BUCKET)
      .upload(path, file, { contentType: file.type, upsert: false }));
  } catch (error) {
    if (canUseMockFallback(error)) return fallback();
    throw new Error("Dokumen tidak dapat diunggah ke penyimpanan privat.");
  }
  if (uploadError) {
    if (canUseMockFallback(uploadError)) return fallback();
    throw new Error("Dokumen tidak dapat diunggah ke penyimpanan privat.");
  }

  const { data, error: metadataError } = await supabase
    .from("identity_documents")
    .insert({
      player_id: playerId,
      document_kind: kind,
      storage_path: path,
      file_name: file.name,
      file_size: file.size,
      mime_type: file.type,
      status: "pending",
    })
    .select("*")
    .single();

  if (metadataError) {
    try {
      await supabase.storage.from(IDENTITY_DOCUMENT_BUCKET).remove([path]);
    } catch {
      // Best-effort cleanup: preserve the primary metadata error.
    }
    throw new Error(
      "Berkas tersimpan, tetapi catatan verifikasi gagal dibuat. Silakan coba kembali.",
    );
  }

  return asStoredIdentityDocument(data);
}

export interface IdentityRegistryServiceDependencies {
  repository: IdentityRegistryRepository;
  authorization: IdentityAuthorizationPort;
  duplicateDetection: DuplicateDetectionPort;
  recoveryProof: RecoveryProofPort;
  idGenerator: OpaqueFootballIdGenerator;
  maxIdentifierAttempts?: number | undefined;
}

interface IssueIdentityCommand {
  applicationId: string;
  reasonCode: string;
}

interface RecoveryCommand {
  playerId: string;
  reasonCode: string;
}

function failure<T>(code: IdentityServiceErrorCode, message: string): IdentityServiceResult<T> {
  return { ok: false, error: { code, message } };
}

function audit(
  type: IdentityAuditInput["type"],
  actorId: string,
  reasonCode: string,
  referenceId?: string,
): IdentityAuditInput {
  return { type, actorId, reasonCode, referenceId };
}

function isAllowedTransition(from: FootballIdentityStatus, to: FootballIdentityStatus) {
  const transitions: Record<FootballIdentityStatus, FootballIdentityStatus[]> = {
    pending: ["under_review"],
    verified: ["under_review"],
    active: ["under_review", "suspended"],
    under_review: ["suspended", "retired"],
    suspended: ["under_review", "retired"],
    merged: [],
    retired: [],
  };
  return transitions[from].includes(to);
}

function storeError<T>(code: string): IdentityServiceResult<T> {
  if (code === "version_conflict")
    return failure("concurrent_change", "Identity changed during this operation.");
  if (code === "not_found") return failure("identity_not_found", "Player identity was not found.");
  if (code === "player_identity_exists")
    return failure("identity_already_exists", "This Player already has an identity record.");
  if (code === "football_id_conflict")
    return failure("identifier_collision", "The registry rejected a duplicate identifier.");
  if (code === "recovery_not_pending")
    return failure("recovery_not_available", "No matching recovery request is pending.");
  if (code === "invalid_state")
    return failure("invalid_transition", "The registry rejected this lifecycle transition.");
  return failure("unexpected", "Identity registry operation could not be completed.");
}

export class FootballIdentityRegistryService {
  private readonly maxIdentifierAttempts: number;

  constructor(private readonly dependencies: IdentityRegistryServiceDependencies) {
    this.maxIdentifierAttempts = dependencies.maxIdentifierAttempts ?? 3;
  }

  async issueIdentity(
    command: IssueIdentityCommand,
    actorId: string,
  ): Promise<IdentityServiceResult<PlayerIdentityRecord>> {
    return this.withErrorState(() => this.issueIdentityInternal(command, actorId));
  }

  private async issueIdentityInternal(
    command: IssueIdentityCommand,
    actorId: string,
  ): Promise<IdentityServiceResult<PlayerIdentityRecord>> {
    if (!command.applicationId.trim() || !command.reasonCode.trim()) {
      return failure("invalid_request", "An application reference and reason code are required.");
    }
    if (!(await this.isAuthorized(actorId, "identity.issue", command.applicationId))) {
      return failure("forbidden", "This actor cannot issue a Football ID.");
    }

    const application = await this.dependencies.repository.getIssuanceApplication(
      command.applicationId,
    );
    if (!application)
      return failure("application_not_found", "The identity application was not found.");
    if (
      application.personPlayerRelationship !== "confirmed" ||
      application.applicationStatus !== "approved" ||
      application.identityVerification !== "verified" ||
      (application.ageCheck !== "not_required" && application.ageCheck !== "passed") ||
      application.issuanceApproval !== "approved"
    ) {
      return failure("prerequisites_incomplete", "Identity issuance prerequisites are incomplete.");
    }

    let identity = await this.dependencies.repository.getIdentityByPlayer(application.playerId);
    if (identity?.status === "active") {
      return identity.issuanceApplicationId === application.id
        ? { ok: true, value: identity, replayed: true }
        : failure("identity_already_exists", "This Player already has an active Football ID.");
    }
    if (identity && identity.status !== "pending" && identity.status !== "verified") {
      return failure("invalid_transition", "This identity is not eligible for issuance.");
    }

    const pendingResult = await this.dependencies.repository.ensurePending(
      application.playerId,
      application.id,
      audit("identity_pending", actorId, command.reasonCode, application.id),
    );
    if (!pendingResult.ok) return storeError(pendingResult.code);
    identity = pendingResult.value;

    const possibleDuplicates =
      await this.dependencies.duplicateDetection.findPotentialDuplicatePlayerIds(application.id);
    if (application.duplicateCheck !== "clear" || possibleDuplicates.length > 0) {
      if (identity.status === "pending" || identity.status === "verified") {
        const reviewResult = await this.dependencies.repository.transitionStatus({
          playerId: identity.playerId,
          expectedVersion: identity.version,
          nextStatus: "under_review",
          audit: audit(
            "identity_under_review",
            actorId,
            "duplicate_or_identity_conflict",
            application.id,
          ),
        });
        if (!reviewResult.ok) return storeError(reviewResult.code);
      }
      return failure(
        "identity_conflict",
        "Potential identity conflicts require independent review.",
      );
    }

    if (identity.status === "pending") {
      const verified = await this.dependencies.repository.transitionStatus({
        playerId: identity.playerId,
        expectedVersion: identity.version,
        nextStatus: "verified",
        audit: audit(
          "identity_verified",
          actorId,
          "issuance_prerequisites_verified",
          application.id,
        ),
      });
      if (!verified.ok) return storeError(verified.code);
      identity = verified.value;
    }
    if (identity.status !== "verified") {
      return failure("invalid_transition", "Only a verified identity can receive an identifier.");
    }

    for (let attempt = 0; attempt < this.maxIdentifierAttempts; attempt++) {
      const footballId = await this.dependencies.idGenerator.next();
      if (!footballId.trim() || footballId !== footballId.trim()) {
        return failure(
          "invalid_identifier",
          "The internal identifier generator returned an invalid value.",
        );
      }

      const issued = await this.dependencies.repository.issueIfUnique({
        playerId: identity.playerId,
        expectedVersion: identity.version,
        footballId,
        applicationId: application.id,
        audit: audit("identity_issued", actorId, command.reasonCode, application.id),
      });
      if (issued.ok) return { ok: true, value: issued.value };
      if (issued.code === "football_id_conflict") continue;
      if (issued.code === "player_identity_exists") {
        const current = await this.dependencies.repository.getIdentityByPlayer(identity.playerId);
        return current?.status === "active" && current.issuanceApplicationId === application.id
          ? { ok: true, value: current, replayed: true }
          : failure("identity_already_exists", "This Player already has an identity record.");
      }
      return storeError(issued.code);
    }

    return failure("identifier_collision", "The registry rejected repeated identifier collisions.");
  }

  async getIdentityByPlayer(
    playerId: string,
    actorId: string,
  ): Promise<IdentityServiceResult<PlayerIdentityRecord>> {
    return this.withErrorState(() => this.getIdentityByPlayerInternal(playerId, actorId));
  }

  private async getIdentityByPlayerInternal(
    playerId: string,
    actorId: string,
  ): Promise<IdentityServiceResult<PlayerIdentityRecord>> {
    if (!(await this.isAuthorized(actorId, "identity.read", playerId))) {
      return failure("forbidden", "This actor cannot read this identity.");
    }
    const identity = await this.dependencies.repository.getIdentityByPlayer(playerId);
    return identity
      ? { ok: true, value: identity }
      : failure("identity_not_found", "Player identity was not found.");
  }

  async transitionIdentity(input: {
    playerId: string;
    target: FootballIdentityStatus;
    actorId: string;
    reasonCode: string;
    resolutionReference?: string | undefined;
  }): Promise<IdentityServiceResult<PlayerIdentityRecord>> {
    return this.withErrorState(() => this.transitionIdentityInternal(input));
  }

  private async transitionIdentityInternal(input: {
    playerId: string;
    target: FootballIdentityStatus;
    actorId: string;
    reasonCode: string;
    resolutionReference?: string | undefined;
  }): Promise<IdentityServiceResult<PlayerIdentityRecord>> {
    if (!input.playerId.trim() || !input.reasonCode.trim()) {
      return failure("invalid_request", "A player reference and reason code are required.");
    }
    if (!(await this.isAuthorized(input.actorId, "identity.transition", input.playerId))) {
      return failure("forbidden", "This actor cannot change identity lifecycle state.");
    }
    if (input.target === "merged") {
      return failure(
        "merge_not_supported",
        "Merge requires an approved resolution workflow and is not supported here.",
      );
    }
    const identity = await this.dependencies.repository.getIdentityByPlayer(input.playerId);
    if (!identity) return failure("identity_not_found", "Player identity was not found.");
    if (!isAllowedTransition(identity.status, input.target)) {
      return failure(
        "invalid_transition",
        `Transition ${identity.status} -> ${input.target} is not allowed.`,
      );
    }
    if (
      (input.target === "retired" || input.target === "active") &&
      !input.resolutionReference?.trim()
    ) {
      return failure(
        "resolution_reference_required",
        "An authorized resolution reference is required.",
      );
    }
    if (input.target === "active" && !identity.footballId) {
      return failure(
        "invalid_transition",
        "An identity without an issued Football ID cannot be activated.",
      );
    }

    const eventType: IdentityAuditInput["type"] =
      input.target === "under_review"
        ? "identity_under_review"
        : input.target === "suspended"
          ? "identity_suspended"
          : input.target === "retired"
            ? "identity_retired"
            : "identity_resumed";
    const result = await this.dependencies.repository.transitionStatus({
      playerId: input.playerId,
      expectedVersion: identity.version,
      nextStatus: input.target,
      audit: audit(eventType, input.actorId, input.reasonCode, input.resolutionReference),
      resolutionReference: input.resolutionReference,
    });
    return result.ok ? { ok: true, value: result.value } : storeError(result.code);
  }

  async resolveReview(input: {
    playerId: string;
    actorId: string;
    outcome: "clear" | "suspend" | "retire";
    reasonCode: string;
    resolutionReference: string;
  }): Promise<IdentityServiceResult<PlayerIdentityRecord>> {
    return this.withErrorState(() => this.resolveReviewInternal(input));
  }

  private async resolveReviewInternal(input: {
    playerId: string;
    actorId: string;
    outcome: "clear" | "suspend" | "retire";
    reasonCode: string;
    resolutionReference: string;
  }): Promise<IdentityServiceResult<PlayerIdentityRecord>> {
    if (!(await this.isAuthorized(input.actorId, "identity.review.resolve", input.playerId))) {
      return failure("forbidden", "This actor cannot resolve the identity review.");
    }
    if (!input.playerId.trim() || !input.reasonCode.trim() || !input.resolutionReference.trim()) {
      return failure(
        "resolution_reference_required",
        "An authorized resolution reference is required.",
      );
    }
    const identity = await this.dependencies.repository.getIdentityByPlayer(input.playerId);
    if (!identity) return failure("identity_not_found", "Player identity was not found.");
    if (identity.status !== "under_review") {
      return failure("invalid_transition", "Only an identity under review can be resolved.");
    }

    const target =
      input.outcome === "clear"
        ? identity.reviewReturnStatus
        : input.outcome === "suspend"
          ? "suspended"
          : "retired";
    if (!target || target === "under_review" || target === "merged") {
      return failure("invalid_transition", "The review has no valid prior lifecycle state.");
    }
    if (input.outcome === "clear" && target === "active" && !identity.footballId) {
      return failure(
        "invalid_transition",
        "A review cannot activate an identity without an issued ID.",
      );
    }
    const eventType: IdentityAuditInput["type"] =
      input.outcome === "retire"
        ? "identity_retired"
        : input.outcome === "clear" && target === "active"
          ? "identity_resumed"
          : "identity_review_resolved";
    const result = await this.dependencies.repository.transitionStatus({
      playerId: input.playerId,
      expectedVersion: identity.version,
      nextStatus: target,
      audit: audit(eventType, input.actorId, input.reasonCode, input.resolutionReference),
      resolutionReference: input.resolutionReference,
    });
    return result.ok ? { ok: true, value: result.value } : storeError(result.code);
  }

  async requestRecovery(
    input: RecoveryCommand,
    actorId: string,
  ): Promise<IdentityServiceResult<PlayerIdentityRecord>> {
    return this.withErrorState(() => this.requestRecoveryInternal(input, actorId));
  }

  private async requestRecoveryInternal(
    input: RecoveryCommand,
    actorId: string,
  ): Promise<IdentityServiceResult<PlayerIdentityRecord>> {
    if (!input.playerId.trim() || !input.reasonCode.trim()) {
      return failure("invalid_request", "A player reference and reason code are required.");
    }
    if (!(await this.isAuthorized(actorId, "identity.recovery.request", input.playerId))) {
      return failure("forbidden", "This actor cannot request account recovery for this identity.");
    }
    const identity = await this.dependencies.repository.getIdentityByPlayer(input.playerId);
    if (!identity) return failure("identity_not_found", "Player identity was not found.");
    if (
      identity.status === "merged" ||
      identity.status === "retired" ||
      identity.accountLinkStatus !== "linked"
    ) {
      return failure(
        "recovery_not_available",
        "Account recovery is not available in the current state.",
      );
    }
    const result = await this.dependencies.repository.requestRecovery({
      playerId: input.playerId,
      expectedVersion: identity.version,
      audit: audit("account_recovery_requested", actorId, input.reasonCode),
    });
    return result.ok ? { ok: true, value: result.value } : storeError(result.code);
  }

  async completeRecovery(
    input: RecoveryCommand & { proofReference: string },
    actorId: string,
  ): Promise<IdentityServiceResult<PlayerIdentityRecord>> {
    return this.withErrorState(() => this.completeRecoveryInternal(input, actorId));
  }

  private async completeRecoveryInternal(
    input: RecoveryCommand & { proofReference: string },
    actorId: string,
  ): Promise<IdentityServiceResult<PlayerIdentityRecord>> {
    if (!input.playerId.trim() || !input.reasonCode.trim() || !input.proofReference.trim()) {
      return failure(
        "invalid_request",
        "Player, reason, and verified proof references are required.",
      );
    }
    if (!(await this.isAuthorized(actorId, "identity.recovery.approve", input.playerId))) {
      return failure("forbidden", "This actor cannot approve account recovery.");
    }
    const identity = await this.dependencies.repository.getIdentityByPlayer(input.playerId);
    if (!identity) return failure("identity_not_found", "Player identity was not found.");
    if (identity.accountLinkStatus !== "recovery_pending" || !identity.activeRecoveryCaseId) {
      return failure("recovery_not_available", "No account recovery request is pending.");
    }
    if (
      !(await this.dependencies.recoveryProof.verifyRecoveryProof(
        input.playerId,
        identity.activeRecoveryCaseId,
        input.proofReference,
      ))
    ) {
      return failure(
        "recovery_proof_invalid",
        "The approved recovery proof could not be verified.",
      );
    }
    const result = await this.dependencies.repository.completeRecovery({
      playerId: input.playerId,
      expectedVersion: identity.version,
      recoveryCaseId: identity.activeRecoveryCaseId,
      proofReference: input.proofReference,
      audit: audit(
        "account_recovery_completed",
        actorId,
        input.reasonCode,
        identity.activeRecoveryCaseId,
      ),
    });
    return result.ok ? { ok: true, value: result.value } : storeError(result.code);
  }

  private isAuthorized(actorId: string, action: IdentityAction, resourceId: string) {
    return this.dependencies.authorization.authorize(actorId, action, resourceId);
  }

  private async withErrorState<T>(
    operation: () => Promise<IdentityServiceResult<T>>,
  ): Promise<IdentityServiceResult<T>> {
    try {
      return await operation();
    } catch {
      return failure("unexpected", "Identity registry operation could not be completed.");
    }
  }
}

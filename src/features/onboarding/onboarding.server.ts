import { createClient } from "@supabase/supabase-js";
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import type { RoleId } from "@/config/roles";
import type { Database } from "@/integrations/supabase/types";
import {
  getAgeOnDate,
  getRequiredDocuments,
  ROLE_APPLICATION_OPTIONS,
} from "./role-onboarding-model";
import { getNationalIdKeyMaterial, maskNationalId, protectNationalId } from "./national-id.server";

const ROLE_APPLICATION_BUCKET = "role-application-documents";
const roleApplicationRoles = ROLE_APPLICATION_OPTIONS.map(({ id }) => id);
const roleApplicationRoleSchema = z.enum(roleApplicationRoles as [RoleId, ...RoleId[]]);
const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const nationalIdSchema = z.string().regex(/^\d{16}$/);

const createDraftSchema = z.object({
  requestedRole: roleApplicationRoleSchema,
  accountFullName: z.string().trim().min(2).max(120),
  accountDateOfBirth: isoDateSchema,
  accountNationalId: nationalIdSchema,
  organizationId: z.string().uuid().optional(),
  player: z
    .object({
      fullName: z.string().trim().min(2).max(120),
      dateOfBirth: isoDateSchema,
      nationalId: nationalIdSchema,
    })
    .optional(),
});

const uploadDocumentSchema = z.object({
  applicationId: z.string().uuid(),
  identityId: z.string().uuid(),
  documentKind: z.enum([
    "ktp",
    "birth_certificate",
    "family_card",
    "education_record",
    "coach_license",
    "organization_authority",
    "competition_authority",
    "referee_license",
    "scout_credential",
  ]),
  storagePath: z.string().min(1).max(300),
});

const submitApplicationSchema = z.object({ applicationId: z.string().uuid() });
const roleDocumentReviewSchema = z.object({
  documentId: z.string().uuid(),
  decision: z.enum(["verified", "needs_revision", "rejected"]),
  note: z.string().trim().max(1000).optional(),
});
const roleApplicationDecisionSchema = z.object({
  applicationId: z.string().uuid(),
  decision: z.enum(["approved", "rejected", "needs_revision"]),
  note: z.string().trim().max(1000).optional(),
});

function badRequest(message: string): never {
  throw new Response(message, { status: 400, headers: { "Cache-Control": "private, no-store" } });
}

function conflict(message: string): never {
  throw new Response(message, { status: 409, headers: { "Cache-Control": "private, no-store" } });
}

async function getOnboardingActor() {
  setResponseHeader("Cache-Control", "private, no-store");
  const authorization = getRequest().headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    throw new Response("Unauthorized", { status: 401, headers: { "Cache-Control": "no-store" } });
  }

  const token = authorization.slice("Bearer ".length).trim();
  const supabaseUrl = process.env["SUPABASE_URL"];
  const publishableKey = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!token || !supabaseUrl || !publishableKey) {
    throw new Response("Onboarding service is not configured", {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const userClient = createClient<Database>(supabaseUrl, publishableKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await userClient.auth.getUser(token);
  if (error || !data.user) {
    throw new Response("Unauthorized", { status: 401, headers: { "Cache-Control": "no-store" } });
  }
  if (!(data.user.email_confirmed_at ?? data.user.confirmed_at)) {
    throw new Response("Email must be verified before role onboarding", {
      status: 403,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return { user: data.user, userClient, supabaseAdmin };
}

async function requireAssociationReviewer(
  supabaseAdmin: Awaited<ReturnType<typeof getOnboardingActor>>["supabaseAdmin"],
  userId: string,
) {
  const today = new Date().toISOString().slice(0, 10);
  const { data: roleRow, error: roleError } = await supabaseAdmin
    .from("user_roles")
    .select("user_id")
    .eq("user_id", userId)
    .eq("role", "association")
    .maybeSingle();
  if (roleError) throw new Response("Reviewer access could not be checked", { status: 503 });
  if (!roleRow) throw new Response("Akses reviewer asosiasi tidak tersedia.", { status: 403 });

  const { data: association, error: associationError } = await supabaseAdmin
    .from("associations")
    .select("id")
    .eq("code", "PSSI-SULSEL")
    .eq("status", "active")
    .maybeSingle();
  if (associationError)
    throw new Response("Reviewer association could not be checked", { status: 503 });
  if (!association)
    throw new Response("Asosiasi PSSI Sulawesi Selatan tidak tersedia.", { status: 403 });

  const { data: membership, error: membershipError } = await supabaseAdmin
    .from("association_memberships")
    .select("valid_from, valid_until, membership_status")
    .eq("association_id", association.id)
    .eq("user_id", userId)
    .eq("membership_status", "active")
    .lte("valid_from", today)
    .or(`valid_until.is.null,valid_until.gte.${today}`)
    .maybeSingle();
  if (membershipError)
    throw new Response("Reviewer membership could not be checked", { status: 503 });
  if (!membership) throw new Response("Akses reviewer asosiasi tidak aktif.", { status: 403 });
}

async function ensurePersonIdentity(input: {
  subjectKind: "account" | "player";
  subjectUserId: string | null;
  custodianUserId: string;
  organizationId?: string;
  createdByUserId: string;
  fullName: string;
  dateOfBirth: string;
  nationalId: string;
  supabaseAdmin: Awaited<ReturnType<typeof getOnboardingActor>>["supabaseAdmin"];
}) {
  const keyMaterial = getNationalIdKeyMaterial();
  const protectedId = await protectNationalId(input.nationalId, keyMaterial);

  const { data: duplicate, error: duplicateError } = await input.supabaseAdmin
    .from("person_identities")
    .select("id, subject_kind, subject_user_id, custodian_user_id, full_name, date_of_birth")
    .eq("national_id_fingerprint", protectedId.fingerprint)
    .maybeSingle();
  if (duplicateError) throw new Response("Identity could not be checked", { status: 503 });

  if (duplicate) {
    const sameAccount =
      input.subjectKind === "account" &&
      duplicate.subject_kind === "account" &&
      duplicate.subject_user_id === input.subjectUserId;
    const sameCustodiedPlayer =
      input.subjectKind === "player" &&
      duplicate.subject_kind === "player" &&
      duplicate.custodian_user_id === input.custodianUserId;
    if (!sameAccount && !sameCustodiedPlayer) {
      return conflict(
        "NIK ini sudah terhubung ke identitas lain. Hubungi reviewer untuk proses pencocokan.",
      );
    }
    if (duplicate.date_of_birth !== input.dateOfBirth) {
      return conflict("Tanggal lahir tidak cocok dengan identitas yang sudah terdaftar.");
    }
    return { id: duplicate.id, maskedNationalId: maskNationalId(input.nationalId) };
  }

  if (input.subjectKind === "account") {
    if (!input.subjectUserId) badRequest("Identitas akun memerlukan pemilik akun.");
    const { data: existingAccount, error: existingAccountError } = await input.supabaseAdmin
      .from("person_identities")
      .select("id")
      .eq("subject_user_id", input.subjectUserId)
      .maybeSingle();
    if (existingAccountError)
      throw new Response("Account identity could not be checked", { status: 503 });
    if (existingAccount) {
      return conflict("Identitas akun sudah tercatat. Koreksi data memerlukan bantuan reviewer.");
    }
  }

  const { data: identity, error: insertError } = await input.supabaseAdmin
    .from("person_identities")
    .insert({
      subject_kind: input.subjectKind,
      subject_user_id: input.subjectUserId,
      custodian_user_id: input.custodianUserId,
      created_by_user_id: input.createdByUserId,
      organization_id: input.organizationId ?? null,
      full_name: input.fullName,
      date_of_birth: input.dateOfBirth,
      national_id_ciphertext: protectedId.ciphertext,
      national_id_fingerprint: protectedId.fingerprint,
      national_id_last4: input.nationalId.slice(-4),
    })
    .select("id")
    .single();
  if (insertError || !identity) {
    if (insertError?.code === "23505") {
      return conflict(
        "NIK ini baru saja terhubung ke identitas lain. Muat ulang dan hubungi reviewer bila perlu.",
      );
    }
    throw new Response("Identity could not be saved", { status: 503 });
  }
  return { id: identity.id, maskedNationalId: maskNationalId(input.nationalId) };
}

export const getMyRoleApplicationStatusesServerFn = createServerFn({ method: "GET" }).handler(
  async () => {
    const { user, supabaseAdmin } = await getOnboardingActor();
    const { data, error } = await supabaseAdmin
      .from("role_applications")
      .select("id, requested_role, status, review_note, created_at, submitted_at")
      .eq("applicant_user_id", user.id)
      .order("created_at", { ascending: false });
    if (error) throw new Response("Role application status could not be loaded", { status: 503 });
    return { applications: data };
  },
);

export const getRoleOnboardingDashboardServerFn = createServerFn({ method: "GET" }).handler(
  async () => {
    const { user, supabaseAdmin } = await getOnboardingActor();
    const [identityResult, rolesResult, applicationsResult] = await Promise.all([
      supabaseAdmin
        .from("person_identities")
        .select("id, full_name, date_of_birth, national_id_last4, verification_status")
        .eq("subject_user_id", user.id)
        .maybeSingle(),
      supabaseAdmin.from("user_roles").select("role").eq("user_id", user.id),
      supabaseAdmin
        .from("role_applications")
        .select(
          "id, requested_role, status, review_note, created_at, submitted_at, account_identity_id, subject_identity_id, organization_id, details",
        )
        .eq("applicant_user_id", user.id)
        .order("created_at", { ascending: false }),
    ]);
    if (identityResult.error || rolesResult.error || applicationsResult.error) {
      throw new Response("Onboarding status could not be loaded", { status: 503 });
    }

    const applicationIdentityIds = applicationsResult.data.flatMap((application) => {
      const details =
        typeof application.details === "object" && application.details !== null
          ? (application.details as Record<string, unknown>)
          : {};
      return [
        application.account_identity_id,
        application.subject_identity_id,
        ...(typeof details["linkedPlayerIdentityId"] === "string"
          ? [details["linkedPlayerIdentityId"]]
          : []),
      ];
    });
    const identityIds = [
      ...new Set(
        [identityResult.data?.id, ...applicationIdentityIds].filter(
          (identityId): identityId is string => Boolean(identityId),
        ),
      ),
    ];
    const [applicationIdentitiesResult, documentsResult] = await Promise.all([
      identityIds.length
        ? supabaseAdmin
            .from("person_identities")
            .select("id, full_name, date_of_birth, national_id_last4, verification_status")
            .in("id", identityIds)
        : Promise.resolve({ data: [], error: null }),
      applicationsResult.data.length
        ? supabaseAdmin
            .from("role_application_documents")
            .select(
              "id, application_id, identity_id, document_kind, status, review_note, uploaded_at",
            )
            .in(
              "application_id",
              applicationsResult.data.map(({ id }) => id),
            )
            .order("uploaded_at", { ascending: true })
        : Promise.resolve({ data: [], error: null }),
    ]);
    if (applicationIdentitiesResult.error || documentsResult.error) {
      throw new Response("Onboarding details could not be loaded", { status: 503 });
    }
    const identityById = new Map(
      applicationIdentitiesResult.data.map((identity) => [identity.id, identity]),
    );

    const { data: organizations, error: organizationsError } = await supabaseAdmin
      .from("organizations")
      .select("id, name, city, province")
      .eq("verification_status", "verified")
      .order("name");
    if (organizationsError)
      throw new Response("Organization list could not be loaded", { status: 503 });

    return {
      userId: user.id,
      email: user.email ?? "",
      emailVerified: true,
      assignedRoles: rolesResult.data.map(({ role }) => role),
      accountIdentity: identityResult.data
        ? {
            id: identityResult.data.id,
            fullName: identityResult.data.full_name,
            dateOfBirth: identityResult.data.date_of_birth,
            nationalId: `************${identityResult.data.national_id_last4}`,
            verificationStatus: identityResult.data.verification_status,
          }
        : null,
      applications: applicationsResult.data.map((application) => {
        const details =
          typeof application.details === "object" && application.details !== null
            ? (application.details as Record<string, unknown>)
            : {};
        const account = identityById.get(application.account_identity_id);
        const subject = identityById.get(application.subject_identity_id);
        const linkedPlayer =
          typeof details["linkedPlayerIdentityId"] === "string"
            ? identityById.get(details["linkedPlayerIdentityId"])
            : undefined;
        const linkedMinor = Boolean(linkedPlayer);
        const subjectDateOfBirth = linkedPlayer?.date_of_birth ?? subject?.date_of_birth ?? "";
        return {
          id: application.id,
          requestedRole: application.requested_role,
          status: application.status,
          reviewNote: application.review_note,
          createdAt: application.created_at,
          submittedAt: application.submitted_at,
          accountIdentityId: application.account_identity_id,
          subjectIdentityId: application.subject_identity_id,
          linkedPlayerIdentityId: linkedPlayer?.id,
          accountDateOfBirth: account?.date_of_birth ?? "",
          subjectDateOfBirth,
          requiredDocuments: getRequiredDocuments(
            application.requested_role,
            subjectDateOfBirth,
            new Date(),
            account?.date_of_birth ?? "",
            linkedMinor && application.subject_identity_id === application.account_identity_id,
          ),
          documents: documentsResult.data
            .filter(({ application_id }) => application_id === application.id)
            .map(({ id, identity_id, document_kind, status, review_note, uploaded_at }) => ({
              id,
              identityId: identity_id,
              kind: document_kind,
              status,
              reviewNote: review_note,
              uploadedAt: uploaded_at,
            })),
        };
      }),
      organizations,
    };
  },
);

export const getRoleApplicationReviewQueueServerFn = createServerFn({ method: "GET" }).handler(
  async () => {
    const { user, supabaseAdmin } = await getOnboardingActor();
    await requireAssociationReviewer(supabaseAdmin, user.id);

    const { data: applications, error: applicationError } = await supabaseAdmin
      .from("role_applications")
      .select(
        "id, applicant_user_id, account_identity_id, subject_identity_id, requested_role, status, review_note, created_at, submitted_at, organization_id, details",
      )
      .in("status", ["submitted", "in_review", "needs_revision"])
      .order("submitted_at", { ascending: true })
      .limit(100);
    if (applicationError) {
      throw new Response("Role review queue could not be loaded", { status: 503 });
    }

    const applicationIds = applications.map(({ id }) => id);
    const identityIds = [
      ...new Set(
        applications.flatMap(({ account_identity_id, subject_identity_id }) => [
          account_identity_id,
          subject_identity_id,
        ]),
      ),
    ];
    const [identitiesResult, documentsResult] = await Promise.all([
      identityIds.length
        ? supabaseAdmin
            .from("person_identities")
            .select("id, subject_kind, full_name, national_id_last4, verification_status")
            .in("id", identityIds)
        : Promise.resolve({ data: [], error: null }),
      applicationIds.length
        ? supabaseAdmin
            .from("role_application_documents")
            .select(
              "id, application_id, identity_id, document_kind, file_name, file_size, mime_type, status, review_note, uploaded_at",
            )
            .in("application_id", applicationIds)
            .order("uploaded_at", { ascending: true })
        : Promise.resolve({ data: [], error: null }),
    ]);
    if (identitiesResult.error || documentsResult.error) {
      throw new Response("Role review details could not be loaded", { status: 503 });
    }

    const identityById = new Map(identitiesResult.data.map((identity) => [identity.id, identity]));
    return {
      reviewerUserId: user.id,
      applications: applications.map((application) => {
        const details =
          typeof application.details === "object" && application.details !== null
            ? (application.details as Record<string, unknown>)
            : {};
        const accountIdentity = identityById.get(application.account_identity_id);
        const subjectIdentity = identityById.get(application.subject_identity_id);
        const hasLinkedPlayer = typeof details["linkedPlayerIdentityId"] === "string";
        const supportedAdultIdentity =
          !hasLinkedPlayer && subjectIdentity?.subject_kind === "account";
        return {
          id: application.id,
          applicantUserId: application.applicant_user_id,
          accountIdentityId: application.account_identity_id,
          subjectIdentityId: application.subject_identity_id,
          requestedRole: application.requested_role,
          status: application.status,
          reviewNote: application.review_note,
          createdAt: application.created_at,
          submittedAt: application.submitted_at,
          hasLinkedPlayer,
          accountIdentity: accountIdentity
            ? {
                fullName: accountIdentity.full_name,
                maskedNationalId: `************${accountIdentity.national_id_last4}`,
                verificationStatus: accountIdentity.verification_status,
              }
            : null,
          subjectKind: subjectIdentity?.subject_kind ?? "unknown",
          documents: supportedAdultIdentity
            ? documentsResult.data
                .filter(({ application_id }) => application_id === application.id)
                .map((document) => ({
                  id: document.id,
                  identityId: document.identity_id,
                  kind: document.document_kind,
                  fileName: document.file_name,
                  fileSize: document.file_size,
                  mimeType: document.mime_type,
                  status: document.status,
                  reviewNote: document.review_note,
                  uploadedAt: document.uploaded_at,
                }))
            : [],
        };
      }),
    };
  },
);

export const getRoleApplicationDocumentUrlServerFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => z.object({ documentId: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const { user, userClient, supabaseAdmin } = await getOnboardingActor();
    await requireAssociationReviewer(supabaseAdmin, user.id);
    const { data: document, error } = await supabaseAdmin
      .from("role_application_documents")
      .select("id, application_id, storage_path")
      .eq("id", data.documentId)
      .maybeSingle();
    if (error)
      throw new Response("Role application document could not be checked", { status: 503 });
    if (!document) throw new Response("Dokumen tidak ditemukan.", { status: 404 });

    const { data: application, error: applicationError } = await supabaseAdmin
      .from("role_applications")
      .select("applicant_user_id, subject_identity_id, status, details")
      .eq("id", document.application_id)
      .single();
    if (applicationError)
      throw new Response("Role application could not be checked", { status: 503 });
    if (application.applicant_user_id === user.id) {
      throw new Response("Reviewer tidak dapat memeriksa pengajuannya sendiri.", { status: 403 });
    }
    const applicationDetails =
      typeof application.details === "object" && application.details !== null
        ? (application.details as Record<string, unknown>)
        : {};
    const { data: subjectIdentity, error: subjectError } = await supabaseAdmin
      .from("person_identities")
      .select("subject_kind")
      .eq("id", application.subject_identity_id)
      .maybeSingle();
    if (subjectError) throw new Response("Role identity could not be checked", { status: 503 });
    if (
      typeof applicationDetails["linkedPlayerIdentityId"] === "string" ||
      subjectIdentity?.subject_kind !== "account"
    ) {
      throw new Response("Dokumen pemain anak memerlukan workflow wali terpisah.", { status: 403 });
    }
    if (!["submitted", "in_review", "needs_revision"].includes(application.status)) {
      conflict("Dokumen tidak lagi dapat diperiksa.");
    }

    const { data: signed, error: signedError } = await userClient.storage
      .from(ROLE_APPLICATION_BUCKET)
      .createSignedUrl(document.storage_path, 60);
    if (signedError || !signed) throw new Response("Tautan dokumen gagal dibuat.", { status: 503 });
    return { signedUrl: signed.signedUrl };
  });

export const reviewRoleApplicationDocumentServerFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => roleDocumentReviewSchema.parse(data))
  .handler(async ({ data }) => {
    const { user, userClient, supabaseAdmin } = await getOnboardingActor();
    await requireAssociationReviewer(supabaseAdmin, user.id);
    if (data.decision !== "verified" && (data.note ?? "").trim().length < 5) {
      badRequest("Catatan minimal 5 karakter diperlukan untuk meminta revisi dokumen.");
    }
    const { data: document, error } = await supabaseAdmin
      .from("role_application_documents")
      .select("application_id")
      .eq("id", data.documentId)
      .maybeSingle();
    if (error) throw new Response("Role document could not be checked", { status: 503 });
    if (!document) throw new Response("Dokumen tidak ditemukan.", { status: 404 });
    const { data: application, error: applicationError } = await supabaseAdmin
      .from("role_applications")
      .select("applicant_user_id, subject_identity_id, status, details")
      .eq("id", document.application_id)
      .single();
    if (applicationError)
      throw new Response("Role application could not be checked", { status: 503 });
    if (application.applicant_user_id === user.id) {
      throw new Response("Reviewer tidak dapat memeriksa pengajuannya sendiri.", { status: 403 });
    }
    const applicationDetails =
      typeof application.details === "object" && application.details !== null
        ? (application.details as Record<string, unknown>)
        : {};
    const { data: subjectIdentity, error: subjectError } = await supabaseAdmin
      .from("person_identities")
      .select("subject_kind")
      .eq("id", application.subject_identity_id)
      .maybeSingle();
    if (subjectError) throw new Response("Role identity could not be checked", { status: 503 });
    if (
      typeof applicationDetails["linkedPlayerIdentityId"] === "string" ||
      subjectIdentity?.subject_kind !== "account"
    ) {
      throw new Response("Dokumen pemain anak memerlukan workflow wali terpisah.", { status: 403 });
    }
    if (!["submitted", "in_review", "needs_revision"].includes(application.status)) {
      conflict("Pengajuan tidak lagi dapat diperiksa.");
    }
    const { data: decision, error: reviewError } = await userClient.rpc(
      "review_role_application_document",
      {
        _document_id: data.documentId,
        _decision: data.decision,
        ...(data.note ? { _review_note: data.note } : {}),
      },
    );
    if (reviewError) conflict("Keputusan dokumen gagal disimpan.");
    return { decision };
  });

export const decideRoleApplicationServerFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => roleApplicationDecisionSchema.parse(data))
  .handler(async ({ data }) => {
    const { user, userClient, supabaseAdmin } = await getOnboardingActor();
    await requireAssociationReviewer(supabaseAdmin, user.id);
    if (data.decision !== "approved" && (data.note ?? "").trim().length < 5) {
      badRequest(
        "Catatan minimal 5 karakter diperlukan untuk meminta revisi atau menolak pengajuan.",
      );
    }
    const { data: application, error } = await supabaseAdmin
      .from("role_applications")
      .select("applicant_user_id, status")
      .eq("id", data.applicationId)
      .maybeSingle();
    if (error) throw new Response("Role application could not be checked", { status: 503 });
    if (!application) throw new Response("Pengajuan tidak ditemukan.", { status: 404 });
    if (application.applicant_user_id === user.id) {
      throw new Response("Reviewer tidak dapat menyetujui pengajuannya sendiri.", { status: 403 });
    }
    if (!["submitted", "in_review", "needs_revision"].includes(application.status)) {
      conflict("Pengajuan tidak lagi dapat diperiksa.");
    }
    const { data: decision, error: reviewError } = await userClient.rpc("review_role_application", {
      _application_id: data.applicationId,
      _decision: data.decision,
      ...(data.note ? { _review_note: data.note } : {}),
    });
    if (reviewError) conflict("Keputusan pengajuan gagal disimpan.");
    return { decision };
  });

export const createRoleApplicationDraftServerFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => createDraftSchema.parse(data))
  .handler(async ({ data }) => {
    const { user, supabaseAdmin } = await getOnboardingActor();
    const asOf = new Date();
    const applicantAge = getAgeOnDate(data.accountDateOfBirth, asOf);
    if (applicantAge === undefined) badRequest("Tanggal lahir akun tidak valid.");
    if (applicantAge < 18) {
      throw new Response(
        "Pengajuan ini harus dibuat oleh orang tua/wali atau admin organisasi dewasa.",
        {
          status: 403,
          headers: { "Cache-Control": "private, no-store" },
        },
      );
    }
    if (data.player) {
      throw new Response(
        "Pendaftaran atau penautan identitas pemain di bawah 18 tahun belum tersedia. Ajukan role orang tua tanpa mengirim data pemain terlebih dahulu.",
        { status: 403, headers: { "Cache-Control": "no-store" } },
      );
    }

    const accountIdentity = await ensurePersonIdentity({
      subjectKind: "account",
      subjectUserId: user.id,
      custodianUserId: user.id,
      createdByUserId: user.id,
      fullName: data.accountFullName,
      dateOfBirth: data.accountDateOfBirth,
      nationalId: data.accountNationalId,
      supabaseAdmin,
    });

    const subjectIdentity = accountIdentity;
    const subjectDateOfBirth = data.accountDateOfBirth;

    if (data.requestedRole === "org_admin") {
      if (!data.organizationId) badRequest("Pilih organisasi yang akan dikelola.");
      const { data: organization, error } = await supabaseAdmin
        .from("organizations")
        .select("id")
        .eq("id", data.organizationId)
        .eq("verification_status", "verified")
        .maybeSingle();
      if (error) throw new Response("Organization could not be checked", { status: 503 });
      if (!organization)
        badRequest("Admin hanya dapat mengajukan organisasi yang sudah terverifikasi.");
    }

    const { data: existingDraft, error: draftLookupError } = await supabaseAdmin
      .from("role_applications")
      .select("id, details")
      .eq("applicant_user_id", user.id)
      .eq("subject_identity_id", subjectIdentity.id)
      .eq("requested_role", data.requestedRole)
      .in("status", ["draft", "needs_revision"])
      .maybeSingle();
    if (draftLookupError)
      throw new Response("Existing request could not be checked", { status: 503 });
    if (existingDraft) {
      return {
        applicationId: existingDraft.id,
        accountIdentityId: accountIdentity.id,
        subjectIdentityId: subjectIdentity.id,
      };
    }

    const { data: application, error: applicationError } = await supabaseAdmin
      .from("role_applications")
      .insert({
        applicant_user_id: user.id,
        account_identity_id: accountIdentity.id,
        subject_identity_id: subjectIdentity.id,
        requested_role: data.requestedRole,
        organization_id: data.organizationId ?? null,
        details: {
          subjectDateOfBirth,
          subjectKind: "account",
        },
        status: "draft",
      })
      .select("id")
      .single();
    if (applicationError || !application) {
      throw new Response("Role application could not be created", { status: 503 });
    }

    const requiredDocuments = getRequiredDocuments(
      data.requestedRole,
      subjectDateOfBirth,
      asOf,
      data.accountDateOfBirth,
      false,
    );
    return {
      applicationId: application.id,
      accountIdentityId: accountIdentity.id,
      subjectIdentityId: subjectIdentity.id,
      requiredDocuments,
    };
  });

export const recordRoleApplicationDocumentServerFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => uploadDocumentSchema.parse(data))
  .handler(async ({ data }) => {
    const { user, supabaseAdmin } = await getOnboardingActor();
    const expectedPrefix = `${user.id}/${data.applicationId}/${data.documentKind}/`;
    if (
      !data.storagePath.startsWith(expectedPrefix) ||
      !/^[^/]+\.(pdf|jpg|png)$/i.test(data.storagePath.slice(expectedPrefix.length))
    ) {
      badRequest("Jalur dokumen tidak sesuai dengan pengajuan.");
    }

    const { data: application, error: applicationError } = await supabaseAdmin
      .from("role_applications")
      .select("id, applicant_user_id, account_identity_id, subject_identity_id, details, status")
      .eq("id", data.applicationId)
      .eq("applicant_user_id", user.id)
      .maybeSingle();
    if (applicationError)
      throw new Response("Role application could not be checked", { status: 503 });
    if (!application || !["draft", "needs_revision"].includes(application.status))
      conflict("Pengajuan tidak lagi menerima dokumen.");
    const applicationDetails =
      typeof application.details === "object" && application.details !== null
        ? (application.details as Record<string, unknown>)
        : {};
    const linkedPlayerIdentityId = applicationDetails["linkedPlayerIdentityId"];
    const allowedIdentityIds = [
      application.account_identity_id,
      application.subject_identity_id,
      ...(typeof linkedPlayerIdentityId === "string" ? [linkedPlayerIdentityId] : []),
    ];
    if (!allowedIdentityIds.includes(data.identityId)) {
      badRequest("Identitas dokumen tidak sesuai dengan pengajuan.");
    }

    const { data: objectInfo, error: objectError } = await supabaseAdmin.storage
      .from(ROLE_APPLICATION_BUCKET)
      .info(data.storagePath);
    if (objectError || !objectInfo) badRequest("Berkas tidak ditemukan di penyimpanan privat.");

    const mimeType = objectInfo.contentType;
    const fileSize = Number(objectInfo.size);
    if (
      !["application/pdf", "image/jpeg", "image/png"].includes(String(mimeType)) ||
      !Number.isInteger(fileSize) ||
      fileSize < 1 ||
      fileSize > 5 * 1024 * 1024
    ) {
      badRequest("Format atau ukuran berkas tidak sesuai.");
    }

    const { data: document, error: insertError } = await supabaseAdmin
      .from("role_application_documents")
      .insert({
        application_id: data.applicationId,
        identity_id: data.identityId,
        document_kind: data.documentKind,
        storage_path: data.storagePath,
        file_name: `${data.documentKind}.${data.storagePath.split(".").pop()!.toLowerCase()}`,
        file_size: fileSize,
        mime_type: mimeType as "application/pdf" | "image/jpeg" | "image/png",
      })
      .select("id, identity_id, document_kind, status, review_note, uploaded_at")
      .single();
    if (insertError || !document) conflict("Dokumen gagal dicatat.");
    return {
      recorded: true,
      document: {
        id: document.id,
        identityId: document.identity_id,
        kind: document.document_kind,
        status: document.status,
        reviewNote: document.review_note,
        uploadedAt: document.uploaded_at,
      },
    };
  });

export const submitRoleApplicationServerFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => submitApplicationSchema.parse(data))
  .handler(async ({ data }) => {
    const { user, supabaseAdmin } = await getOnboardingActor();
    const { data: application, error: applicationError } = await supabaseAdmin
      .from("role_applications")
      .select(
        "id, applicant_user_id, account_identity_id, subject_identity_id, requested_role, status, details",
      )
      .eq("id", data.applicationId)
      .eq("applicant_user_id", user.id)
      .maybeSingle();
    if (applicationError)
      throw new Response("Role application could not be checked", { status: 503 });
    if (!application || !["draft", "needs_revision"].includes(application.status)) {
      conflict("Pengajuan tidak dapat dikirim.");
    }

    const [accountResult, subjectResult, documentsResult] = await Promise.all([
      supabaseAdmin
        .from("person_identities")
        .select("date_of_birth")
        .eq("id", application.account_identity_id)
        .single(),
      supabaseAdmin
        .from("person_identities")
        .select("date_of_birth")
        .eq("id", application.subject_identity_id)
        .single(),
      supabaseAdmin
        .from("role_application_documents")
        .select("id, document_kind, identity_id, status, uploaded_at")
        .eq("application_id", application.id),
    ]);
    if (accountResult.error || subjectResult.error || documentsResult.error) {
      throw new Response("Application requirements could not be checked", { status: 503 });
    }

    const requiredDocuments = getRequiredDocuments(
      application.requested_role,
      subjectResult.data.date_of_birth,
      new Date(),
      accountResult.data.date_of_birth,
      typeof application.details === "object" &&
        application.details !== null &&
        "linkedPlayerIdentityId" in application.details,
    );
    const latestDocuments = new Map<string, (typeof documentsResult.data)[number]>();
    for (const document of documentsResult.data) {
      const key = `${document.identity_id}:${document.document_kind}`;
      const previous = latestDocuments.get(key);
      if (
        !previous ||
        document.uploaded_at > previous.uploaded_at ||
        (document.uploaded_at === previous.uploaded_at && document.id > previous.id)
      ) {
        latestDocuments.set(key, document);
      }
    }
    const missingDocuments = requiredDocuments.filter((document) => {
      const details =
        typeof application.details === "object" && application.details !== null
          ? (application.details as Record<string, unknown>)
          : {};
      const linkedPlayerIdentityId = details["linkedPlayerIdentityId"];
      const isPlayerEvidence = ["birth_certificate", "family_card", "education_record"].includes(
        document.kind,
      );
      const identityId =
        document.kind === "ktp"
          ? application.account_identity_id
          : isPlayerEvidence && typeof linkedPlayerIdentityId === "string"
            ? linkedPlayerIdentityId
            : application.subject_identity_id;
      const latest = latestDocuments.get(`${identityId}:${document.kind}`);
      return !latest || latest.status === "needs_revision" || latest.status === "rejected";
    });
    if (missingDocuments.length) {
      return {
        submitted: false,
        missingDocuments: missingDocuments.map(({ label }) => label),
      };
    }

    const { error: updateError } = await supabaseAdmin
      .from("role_applications")
      .update({
        status: "submitted",
        submitted_at: new Date().toISOString(),
        reviewed_by: null,
        reviewed_at: null,
        review_note: null,
      })
      .eq("id", application.id)
      .eq("applicant_user_id", user.id)
      .in("status", ["draft", "needs_revision"]);
    if (updateError) throw new Response("Role application could not be submitted", { status: 503 });
    return { submitted: true, missingDocuments: [] };
  });

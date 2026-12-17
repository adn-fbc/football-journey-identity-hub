import { createClient } from "@supabase/supabase-js";
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import {
  createOrganizationDuplicateKey,
  getRegistrationDocumentRequirements,
  type RegistrationDocumentKind,
  validateBoardMembers,
} from "./registration-model";

const DOCUMENT_BUCKET = "organization-registration-documents";
const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
const MIME_TYPES = new Set(["application/pdf", "image/jpeg", "image/png"]);
const boardMemberSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  position: z.string().trim().min(2).max(80),
  termStart: z
    .number()
    .int()
    .min(1900)
    .max(__BUILD_YEAR__ + 10),
  termEnd: z
    .number()
    .int()
    .min(1900)
    .max(__BUILD_YEAR__ + 10),
});
const applicationIdSchema = z.object({ applicationId: z.string().uuid() });
const organizationWorkspaceSchema = z.object({ organizationId: z.string().uuid() });

const createDraftSchema = z.object({
  submissionMode: z.enum(["self", "association_assisted"]),
  applicantFullName: z.string().trim().min(2).max(120),
  nomineeEmail: z.string().trim().email().max(254).optional(),
  organizationName: z.string().trim().min(2).max(160),
  shortName: z.string().trim().min(2).max(60),
  organizationType: z.enum(["SSB", "Academy", "Club"]),
  legalForm: z.enum(["legal_entity", "community"]),
  legalName: z.string().trim().min(2).max(180).optional(),
  legalRegistrationNumber: z.string().trim().min(2).max(100).optional(),
  city: z.string().trim().min(2).max(100),
  province: z.string().trim().min(2).max(100),
  foundedYear: z.number().int().min(1900).max(__BUILD_YEAR__),
  homeVenue: z.string().trim().max(180).optional(),
  description: z.string().trim().max(1000).optional(),
  boardMembers: z.array(boardMemberSchema).min(1).max(30),
});

const uploadSchema = z.object({
  applicationId: z.string().uuid(),
  documentKind: z.enum([
    "legal_registration",
    "organization_authority",
    "board_resolution",
    "operational_evidence",
  ]),
  fileName: z.string().trim().min(1).max(180),
  mimeType: z.string().refine((value) => MIME_TYPES.has(value)),
  contentBase64: z.string().min(4).max(14_000_000),
});

const reviewDocumentSchema = z.object({
  documentId: z.string().uuid(),
  decision: z.enum(["verified", "needs_revision", "rejected"]),
  note: z.string().trim().max(1000).optional(),
});
const duplicateDecisionSchema = z.object({
  applicationId: z.string().uuid(),
  decision: z.enum(["clear", "duplicate"]),
  note: z.string().trim().min(5).max(1000),
});
const applicationDecisionSchema = z.object({
  applicationId: z.string().uuid(),
  decision: z.enum(["approved", "rejected", "needs_revision"]),
  note: z.string().trim().max(1000).optional(),
});

function fail(status: number, message: string): never {
  throw new Response(message, { status, headers: { "Cache-Control": "private, no-store" } });
}

function logDatabaseQueryFailure(operation: string, error: unknown) {
  const code =
    typeof error === "object" && error !== null && "code" in error && typeof error.code === "string"
      ? error.code
      : undefined;
  console.error("[OrganizationRegistration] Database query failed", { operation, code });
}

async function getActor() {
  setResponseHeader("Cache-Control", "private, no-store");
  const authorization = getRequest().headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) fail(401, "Unauthorized");

  const token = authorization.slice("Bearer ".length).trim();
  const url = process.env["SUPABASE_URL"];
  const publishableKey = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!token || !url || !publishableKey) fail(503, "Organization registration is not configured.");

  const userClient = createClient<Database>(url, publishableKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await userClient.auth.getUser(token);
  if (error || !data.user) fail(401, "Unauthorized");
  if (!(data.user.email_confirmed_at ?? data.user.confirmed_at) || !data.user.email) {
    fail(403, "Verifikasi email diperlukan sebelum pengajuan.");
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return { user: data.user, userClient, supabaseAdmin };
}

async function getActiveOrganizationWorkspaces(
  supabaseAdmin: Awaited<ReturnType<typeof getActor>>["supabaseAdmin"],
  userId: string,
) {
  const { data: memberships, error: membershipsError } = await supabaseAdmin
    .from("organization_members")
    .select(
      "organization_id, role_title, is_primary_admin, membership_status, valid_from, valid_until",
    )
    .eq("user_id", userId)
    .eq("membership_status", "active");
  if (membershipsError) {
    logDatabaseQueryFailure("organization_members", membershipsError);
    fail(503, "Akses organisasi tidak dapat diperiksa.");
  }

  const today = new Date().toISOString().slice(0, 10);
  const activeMemberships = memberships.filter(
    (membership) =>
      membership.valid_from <= today &&
      (!membership.valid_until || membership.valid_until >= today),
  );
  const organizationIds = [
    ...new Set(activeMemberships.map(({ organization_id }) => organization_id)),
  ];
  if (!organizationIds.length) return [];

  const { data: organizations, error: organizationsError } = await supabaseAdmin
    .from("organizations")
    .select("id, name, short_name, org_type, city, province, verification_status")
    .in("id", organizationIds)
    .eq("verification_status", "verified")
    .order("name");
  if (organizationsError) {
    logDatabaseQueryFailure("organizations workspace lookup", organizationsError);
    fail(503, "Workspace organisasi tidak dapat dimuat.");
  }

  return organizations.map((organization) => {
    const membership = activeMemberships.find(
      (candidate) => candidate.organization_id === organization.id,
    );
    return {
      ...organization,
      roleTitle: membership?.role_title ?? "",
      isPrimaryAdmin: membership?.is_primary_admin ?? false,
    };
  });
}

async function reviewerProvinces(
  supabaseAdmin: Awaited<ReturnType<typeof getActor>>["supabaseAdmin"],
  userId: string,
) {
  const [roleResult, scopeResult] = await Promise.all([
    supabaseAdmin.from("user_roles").select("role").eq("user_id", userId).eq("role", "association"),
    supabaseAdmin
      .from("organization_reviewer_scopes")
      .select("province")
      .eq("reviewer_user_id", userId)
      .eq("is_active", true),
  ]);
  if (roleResult.error || scopeResult.error)
    fail(503, "Kewenangan validator tidak dapat diperiksa.");
  if (!roleResult.data.length || !scopeResult.data.length)
    fail(403, "Akses validator tidak tersedia.");
  return scopeResult.data.map(({ province }) => province);
}

function safeFileName(fileName: string) {
  return fileName.replace(/[^\p{L}\p{N}._ -]/gu, "_").slice(0, 120) || "document";
}

function decodeBase64(value: string) {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(value) || value.length % 4 !== 0) {
    fail(400, "Isi berkas tidak valid.");
  }
  let binary: string;
  try {
    binary = atob(value);
  } catch {
    fail(400, "Isi berkas tidak valid.");
  }
  if (binary.length < 1 || binary.length > MAX_DOCUMENT_BYTES)
    fail(400, "Ukuran berkas melebihi 10 MB.");
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function fileMatchesMimeType(bytes: Uint8Array, mimeType: string) {
  if (mimeType === "application/pdf") {
    return new TextDecoder().decode(bytes.subarray(0, 5)) === "%PDF-";
  }
  if (mimeType === "image/jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  return (
    mimeType === "image/png" &&
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  );
}

async function getApplicationForReviewer(
  supabaseAdmin: Awaited<ReturnType<typeof getActor>>["supabaseAdmin"],
  userId: string,
  applicationId: string,
) {
  const { data: application, error } = await supabaseAdmin
    .from("organization_registration_applications")
    .select("id, province, created_by_user_id, status")
    .eq("id", applicationId)
    .maybeSingle();
  if (error) fail(503, "Pengajuan tidak dapat dimuat.");
  if (!application) fail(404, "Pengajuan tidak ditemukan.");
  if (!["submitted", "in_review", "needs_revision"].includes(application.status)) {
    fail(409, "Pengajuan tidak lagi dapat diperiksa.");
  }
  const provinces = await reviewerProvinces(supabaseAdmin, userId);
  if (
    !provinces.some(
      (province) =>
        province.toLocaleLowerCase("id-ID") === application.province.toLocaleLowerCase("id-ID"),
    )
  ) {
    fail(403, "Pengajuan berada di luar wilayah kewenangan validator.");
  }
  if (application.created_by_user_id === userId)
    fail(403, "Validator tidak dapat menyetujui pengajuannya sendiri.");
  return application;
}

export const createOrganizationRegistrationDraftServerFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => createDraftSchema.parse(data))
  .handler(async ({ data }) => {
    const { user, supabaseAdmin } = await getActor();
    const email = user.email!.trim().toLocaleLowerCase("en-US");
    if (
      data.submissionMode === "self" &&
      data.nomineeEmail &&
      data.nomineeEmail.toLocaleLowerCase("en-US") !== email
    ) {
      fail(400, "Pengajuan mandiri harus menunjuk akun pemohon sebagai admin utama.");
    }
    if (data.submissionMode === "association_assisted") {
      const provinces = await reviewerProvinces(supabaseAdmin, user.id);
      if (
        !provinces.some(
          (province) =>
            province.toLocaleLowerCase("id-ID") === data.province.toLocaleLowerCase("id-ID"),
        )
      ) {
        fail(403, "Anda tidak memiliki kewenangan untuk mendaftarkan organisasi di provinsi ini.");
      }
      if (!data.nomineeEmail) fail(400, "Email akun calon admin utama wajib diisi.");
    }
    if (data.legalForm === "legal_entity" && (!data.legalName || !data.legalRegistrationNumber)) {
      fail(400, "Nama badan dan nomor legalitas wajib untuk organisasi berbadan hukum.");
    }
    if (data.legalForm === "community" && (data.legalName || data.legalRegistrationNumber)) {
      fail(400, "Organisasi komunitas tidak boleh mengklaim nomor badan hukum.");
    }
    const boardError = validateBoardMembers(data.boardMembers, __BUILD_YEAR__);
    if (boardError) fail(400, boardError);
    const normalizedEmail =
      data.submissionMode === "self" ? email : data.nomineeEmail!.trim().toLocaleLowerCase("en-US");
    const nomineeUserId = data.submissionMode === "self" ? user.id : null;

    if (data.submissionMode === "self") {
      const activeStatuses = ["draft", "submitted", "in_review", "needs_revision"];
      const [applicationsResult, pendingAssignmentResult, primaryMembershipResult] =
        await Promise.all([
          supabaseAdmin
            .from("organization_registration_applications")
            .select("id")
            .eq("created_by_user_id", user.id)
            .eq("submission_mode", "self")
            .in("status", activeStatuses),
          supabaseAdmin
            .from("organization_registration_applications")
            .select("id")
            .eq("nominee_email", email)
            .eq("submission_mode", "association_assisted")
            .is("nominee_user_id", null)
            .in("status", [...activeStatuses, "approved"]),
          supabaseAdmin
            .from("organization_members")
            .select("organization_id")
            .eq("user_id", user.id)
            .eq("is_primary_admin", true)
            .in("membership_status", ["pending_acceptance", "active", "suspended"]),
        ]);
      if (
        applicationsResult.error ||
        pendingAssignmentResult.error ||
        primaryMembershipResult.error
      ) {
        fail(503, "Status kewenangan admin organisasi tidak dapat diperiksa.");
      }
      if (
        applicationsResult.data.length ||
        pendingAssignmentResult.data.length ||
        primaryMembershipResult.data.length
      ) {
        fail(
          409,
          "Akun hanya dapat memiliki satu pendaftaran atau penunjukan sebagai admin utama yang aktif.",
        );
      }
    }

    const [
      { data: organizations, error: organizationsError },
      { data: activeApplications, error: applicationsError },
    ] = await Promise.all([
      supabaseAdmin
        .from("organizations")
        .select("id, name, city, province, legal_registration_number")
        .ilike("province", data.province)
        .limit(500),
      supabaseAdmin
        .from("organization_registration_applications")
        .select("id, organization_name, city, province, status, legal_registration_number")
        .ilike("province", data.province)
        .in("status", ["submitted", "in_review", "needs_revision", "approved"])
        .limit(500),
    ]);
    if (organizationsError || applicationsError)
      fail(503, "Pemeriksaan duplikasi belum dapat dilakukan.");

    const submittedKey = createOrganizationDuplicateKey({
      name: data.organizationName,
      city: data.city,
      province: data.province,
    });
    const possibleDuplicates = [
      ...(organizations ?? []).map((organization) => ({
        id: organization.id,
        name: organization.name,
        city: organization.city,
        province: organization.province,
        legalRegistrationNumber: organization.legal_registration_number,
        source: "organization" as const,
      })),
      ...(activeApplications ?? []).map((application) => ({
        id: application.id,
        name: application.organization_name,
        city: application.city,
        province: application.province,
        legalRegistrationNumber: application.legal_registration_number,
        source: "application" as const,
      })),
    ].filter(
      (candidate) =>
        createOrganizationDuplicateKey(candidate) === submittedKey ||
        Boolean(
          data.legalRegistrationNumber &&
          candidate.legalRegistrationNumber === data.legalRegistrationNumber,
        ),
    );

    const { data: application, error } = await supabaseAdmin
      .from("organization_registration_applications")
      .insert({
        created_by_user_id: user.id,
        applicant_full_name: data.applicantFullName,
        applicant_email: email,
        nominee_user_id: nomineeUserId,
        nominee_email: normalizedEmail,
        submission_mode: data.submissionMode,
        organization_name: data.organizationName,
        short_name: data.shortName,
        org_type: data.organizationType,
        legal_form: data.legalForm,
        legal_name: data.legalName ?? null,
        legal_registration_number: data.legalRegistrationNumber ?? null,
        city: data.city,
        province: data.province,
        founded_year: data.foundedYear,
        home_venue: data.homeVenue || null,
        description: data.description || null,
        board_members: data.boardMembers,
      })
      .select("id")
      .single();
    if (error?.code === "23505") {
      fail(
        409,
        "Akun hanya dapat memiliki satu pendaftaran atau penunjukan sebagai admin utama yang aktif.",
      );
    }
    if (error || !application) fail(503, "Draft pendaftaran organisasi gagal dibuat.");

    return { applicationId: application.id, possibleDuplicates };
  });

export const uploadOrganizationRegistrationDocumentServerFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => uploadSchema.parse(data))
  .handler(async ({ data }) => {
    const { user, supabaseAdmin } = await getActor();
    const { data: application, error: applicationError } = await supabaseAdmin
      .from("organization_registration_applications")
      .select("id, created_by_user_id, status, legal_form")
      .eq("id", data.applicationId)
      .eq("created_by_user_id", user.id)
      .maybeSingle();
    if (applicationError) fail(503, "Pengajuan tidak dapat diperiksa.");
    if (!application || !["draft", "needs_revision"].includes(application.status)) {
      fail(409, "Pengajuan ini tidak menerima dokumen.");
    }

    const requiredKinds = getRegistrationDocumentRequirements(
      application.legal_form as "legal_entity" | "community",
    ).map(({ kind }) => kind);
    if (!requiredKinds.includes(data.documentKind))
      fail(400, "Jenis dokumen tidak sesuai dengan bentuk organisasi.");

    const bytes = decodeBase64(data.contentBase64);
    if (!fileMatchesMimeType(bytes, data.mimeType))
      fail(400, "Isi berkas tidak sesuai dengan jenis dokumen.");
    const extension =
      data.mimeType === "application/pdf" ? "pdf" : data.mimeType === "image/jpeg" ? "jpg" : "png";
    const path = `${user.id}/${application.id}/${data.documentKind}/${crypto.randomUUID()}.${extension}`;
    const { error: uploadError } = await supabaseAdmin.storage
      .from(DOCUMENT_BUCKET)
      .upload(path, new Blob([bytes], { type: data.mimeType }), {
        contentType: data.mimeType,
        upsert: false,
      });
    if (uploadError) fail(503, "Berkas gagal diunggah ke penyimpanan privat.");

    const { data: document, error: insertError } = await supabaseAdmin
      .from("organization_registration_documents")
      .insert({
        application_id: application.id,
        document_kind: data.documentKind,
        storage_path: path,
        file_name: safeFileName(data.fileName),
        file_size: bytes.byteLength,
        mime_type: data.mimeType,
      })
      .select("id, document_kind, file_name, status, uploaded_at")
      .single();
    if (insertError || !document) {
      await supabaseAdmin.storage.from(DOCUMENT_BUCKET).remove([path]);
      fail(503, "Metadata dokumen gagal disimpan.");
    }
    return document;
  });

export const submitOrganizationRegistrationServerFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => applicationIdSchema.parse(data))
  .handler(async ({ data }) => {
    const { user, supabaseAdmin } = await getActor();
    const { data: application, error } = await supabaseAdmin
      .from("organization_registration_applications")
      .select("id, legal_form, status")
      .eq("id", data.applicationId)
      .eq("created_by_user_id", user.id)
      .maybeSingle();
    if (error) fail(503, "Pengajuan tidak dapat diperiksa.");
    if (!application || !["draft", "needs_revision"].includes(application.status)) {
      fail(409, "Pengajuan tidak dapat dikirim.");
    }
    const { data: documents, error: documentsError } = await supabaseAdmin
      .from("organization_registration_documents")
      .select("document_kind")
      .eq("application_id", application.id);
    if (documentsError) fail(503, "Dokumen pengajuan tidak dapat diperiksa.");
    const uploadedKinds = new Set((documents ?? []).map(({ document_kind }) => document_kind));
    const missing = getRegistrationDocumentRequirements(
      application.legal_form as "legal_entity" | "community",
    ).filter(({ kind }) => !uploadedKinds.has(kind));
    if (missing.length) {
      return { submitted: false as const, missingDocuments: missing.map(({ label }) => label) };
    }
    const { error: updateError } = await supabaseAdmin
      .from("organization_registration_applications")
      .update({
        status: "submitted",
        submitted_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", application.id)
      .eq("created_by_user_id", user.id)
      .in("status", ["draft", "needs_revision"]);
    if (updateError) fail(503, "Pengajuan gagal dikirim.");
    return { submitted: true as const, missingDocuments: [] };
  });

export const getMyOrganizationRegistrationApplicationsServerFn = createServerFn({
  method: "GET",
}).handler(async () => {
  const { user, supabaseAdmin } = await getActor();
  const email = user.email!.trim().toLocaleLowerCase("en-US");
  const [createdResult, nomineeResult] = await Promise.all([
    supabaseAdmin
      .from("organization_registration_applications")
      .select(
        "id, organization_name, org_type, legal_form, status, submission_mode, duplicate_review_status, review_note, nominee_email, created_at, submitted_at, organization_id",
      )
      .eq("created_by_user_id", user.id)
      .order("created_at", { ascending: false }),
    supabaseAdmin
      .from("organization_registration_applications")
      .select(
        "id, organization_name, org_type, legal_form, status, submission_mode, review_note, nominee_email, created_at, submitted_at, organization_id",
      )
      .eq("nominee_email", email)
      .eq("submission_mode", "association_assisted")
      .is("nominee_user_id", null)
      .in("status", ["submitted", "in_review", "needs_revision", "approved"])
      .order("created_at", { ascending: false }),
  ]);
  if (createdResult.error)
    logDatabaseQueryFailure("applicant registration lookup", createdResult.error);
  if (nomineeResult.error)
    logDatabaseQueryFailure("nominee assignment lookup", nomineeResult.error);
  if (createdResult.error || nomineeResult.error)
    fail(503, "Status pendaftaran tidak dapat dimuat.");
  const documents = createdResult.data.length
    ? await supabaseAdmin
        .from("organization_registration_documents")
        .select("id, application_id, document_kind, file_name, status, review_note, uploaded_at")
        .in(
          "application_id",
          createdResult.data.map(({ id }) => id),
        )
    : { data: [], error: null };
  if (documents.error) {
    logDatabaseQueryFailure("registration documents lookup", documents.error);
    fail(503, "Status dokumen tidak dapat dimuat.");
  }
  const { data: primaryMemberships, error: membershipsError } = await supabaseAdmin
    .from("organization_members")
    .select("registration_application_id, membership_status")
    .eq("user_id", user.id)
    .eq("is_primary_admin", true)
    .not("registration_application_id", "is", null);
  if (membershipsError) {
    logDatabaseQueryFailure("primary admin registration status lookup", membershipsError);
    fail(503, "Status penunjukan admin tidak dapat dimuat.");
  }
  const membershipStatusByApplication = new Map(
    primaryMemberships.map(({ registration_application_id, membership_status }) => [
      registration_application_id,
      membership_status,
    ]),
  );
  const applications = createdResult.data.map((application) => {
    const membershipStatus = membershipStatusByApplication.get(application.id);
    const adminAssignmentStatus =
      application.status === "rejected" ||
      membershipStatus === "revoked" ||
      membershipStatus === "expired"
        ? "released"
        : membershipStatus === "active"
          ? "active"
          : membershipStatus === "pending_acceptance" ||
              (application.status === "approved" &&
                application.submission_mode === "association_assisted")
            ? "pending_acceptance"
            : "reserved";
    return { ...application, adminAssignmentStatus };
  });
  let workspaces: Awaited<ReturnType<typeof getActiveOrganizationWorkspaces>> = [];
  let workspaceLoadError = false;
  try {
    workspaces = await getActiveOrganizationWorkspaces(supabaseAdmin, user.id);
  } catch (error) {
    workspaceLoadError = true;
    console.error("[OrganizationRegistration] Workspace lookup failed", {
      status: error instanceof Response ? error.status : undefined,
      errorType: error instanceof Error ? error.name : typeof error,
    });
  }
  return {
    applications,
    documents: documents.data ?? [],
    pendingAdminAssignments: nomineeResult.data,
    workspaces,
    workspaceLoadError,
  };
});

export const getOrganizationWorkspaceServerFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => organizationWorkspaceSchema.parse(data))
  .handler(async ({ data }) => {
    const { user, supabaseAdmin } = await getActor();
    const workspaces = await getActiveOrganizationWorkspaces(supabaseAdmin, user.id);
    const workspace = workspaces.find(({ id }) => id === data.organizationId);
    if (!workspace) fail(403, "Akses ke workspace organisasi ini tidak tersedia.");
    return workspace;
  });

export const getMyOrganizationWorkspacesServerFn = createServerFn({ method: "GET" }).handler(
  async () => {
    const { user, supabaseAdmin } = await getActor();
    return { workspaces: await getActiveOrganizationWorkspaces(supabaseAdmin, user.id) };
  },
);

export const getOrganizationRegistrationReviewQueueServerFn = createServerFn({
  method: "GET",
}).handler(async () => {
  const { user, supabaseAdmin } = await getActor();
  const provinces = await reviewerProvinces(supabaseAdmin, user.id);
  const { data: applications, error } = await supabaseAdmin
    .from("organization_registration_applications")
    .select("*")
    .in("province", provinces)
    .in("status", ["submitted", "in_review", "needs_revision"])
    .order("submitted_at", { ascending: true })
    .limit(100);
  if (error) fail(503, "Antrean review tidak dapat dimuat.");
  const applicationIds = applications.map(({ id }) => id);
  const [documentsResult, organizationsResult, otherApplicationsResult] = await Promise.all([
    applicationIds.length
      ? supabaseAdmin
          .from("organization_registration_documents")
          .select(
            "id, application_id, document_kind, file_name, file_size, mime_type, status, review_note, uploaded_at",
          )
          .in("application_id", applicationIds)
      : Promise.resolve({ data: [], error: null }),
    supabaseAdmin
      .from("organizations")
      .select("id, name, city, province, legal_registration_number")
      .in("province", provinces)
      .limit(500),
    supabaseAdmin
      .from("organization_registration_applications")
      .select("id, organization_name, city, province, status, legal_registration_number")
      .in("province", provinces)
      .in("status", ["submitted", "in_review", "needs_revision", "approved"])
      .limit(500),
  ]);
  if (documentsResult.error || organizationsResult.error || otherApplicationsResult.error) {
    fail(503, "Rincian review tidak dapat dimuat.");
  }

  const duplicateCandidates = [
    ...(organizationsResult.data ?? []).map((item) => ({
      id: item.id,
      name: item.name,
      city: item.city,
      province: item.province,
      legalRegistrationNumber: item.legal_registration_number,
      source: "organization" as const,
    })),
    ...(otherApplicationsResult.data ?? []).map((item) => ({
      id: item.id,
      name: item.organization_name,
      city: item.city,
      province: item.province,
      legalRegistrationNumber: item.legal_registration_number,
      source: "application" as const,
    })),
  ];
  return {
    applications: applications.map((application) => ({
      ...application,
      possibleDuplicates: duplicateCandidates.filter(
        (candidate) =>
          candidate.id !== application.id &&
          (createOrganizationDuplicateKey(candidate) ===
            createOrganizationDuplicateKey({
              name: application.organization_name,
              city: application.city,
              province: application.province,
            }) ||
            Boolean(
              application.legal_registration_number &&
              candidate.legalRegistrationNumber === application.legal_registration_number,
            )),
      ),
      documents: (documentsResult.data ?? []).filter(
        ({ application_id }) => application_id === application.id,
      ),
    })),
  };
});

export const getOrganizationRegistrationDocumentUrlServerFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => z.object({ documentId: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const { user, userClient, supabaseAdmin } = await getActor();
    const { data: document, error } = await supabaseAdmin
      .from("organization_registration_documents")
      .select("id, application_id, storage_path")
      .eq("id", data.documentId)
      .maybeSingle();
    if (error) fail(503, "Dokumen tidak dapat diperiksa.");
    if (!document) fail(404, "Dokumen tidak ditemukan.");
    const { data: application, error: applicationError } = await supabaseAdmin
      .from("organization_registration_applications")
      .select("created_by_user_id, province")
      .eq("id", document.application_id)
      .single();
    if (applicationError) fail(503, "Pengajuan dokumen tidak dapat diperiksa.");
    if (application.created_by_user_id !== user.id) {
      const provinces = await reviewerProvinces(supabaseAdmin, user.id);
      if (
        !provinces.some(
          (province) =>
            province.toLocaleLowerCase("id-ID") === application.province.toLocaleLowerCase("id-ID"),
        )
      ) {
        fail(403, "Dokumen berada di luar wilayah kewenangan validator.");
      }
    }
    const { data: signed, error: signedError } = await userClient.storage
      .from(DOCUMENT_BUCKET)
      .createSignedUrl(document.storage_path, 60);
    if (signedError || !signed) fail(503, "Tautan dokumen tidak dapat dibuat.");
    return { signedUrl: signed.signedUrl };
  });

export const reviewOrganizationRegistrationDocumentServerFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => reviewDocumentSchema.parse(data))
  .handler(async ({ data }) => {
    const { user, userClient, supabaseAdmin } = await getActor();
    const { data: document, error } = await supabaseAdmin
      .from("organization_registration_documents")
      .select("application_id")
      .eq("id", data.documentId)
      .maybeSingle();
    if (error) fail(503, "Dokumen tidak dapat dimuat.");
    if (!document) fail(404, "Dokumen tidak ditemukan.");
    await getApplicationForReviewer(supabaseAdmin, user.id, document.application_id);
    const { data: result, error: reviewError } = await userClient.rpc(
      "review_organization_registration_document",
      {
        _document_id: data.documentId,
        _decision: data.decision,
        ...(data.note ? { _review_note: data.note } : {}),
      },
    );
    if (reviewError) fail(409, reviewError.message);
    return { decision: result };
  });

export const resolveOrganizationRegistrationDuplicateServerFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => duplicateDecisionSchema.parse(data))
  .handler(async ({ data }) => {
    const { user, userClient, supabaseAdmin } = await getActor();
    await getApplicationForReviewer(supabaseAdmin, user.id, data.applicationId);
    const { data: result, error } = await userClient.rpc(
      "resolve_organization_registration_duplicate",
      {
        _application_id: data.applicationId,
        _decision: data.decision,
        _review_note: data.note,
      },
    );
    if (error) fail(409, error.message);
    return { decision: result };
  });

export const decideOrganizationRegistrationServerFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => applicationDecisionSchema.parse(data))
  .handler(async ({ data }) => {
    const { user, userClient, supabaseAdmin } = await getActor();
    await getApplicationForReviewer(supabaseAdmin, user.id, data.applicationId);
    const { data: organizationId, error } = await userClient.rpc(
      "decide_organization_registration",
      {
        _application_id: data.applicationId,
        _decision: data.decision,
        ...(data.note ? { _review_note: data.note } : {}),
      },
    );
    if (error) fail(409, error.message);
    return { organizationId };
  });

export const acceptOrganizationAdminAssignmentServerFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => applicationIdSchema.parse(data))
  .handler(async ({ data }) => {
    const { userClient } = await getActor();
    const { data: organizationId, error } = await userClient.rpc(
      "accept_organization_admin_assignment",
      {
        _application_id: data.applicationId,
      },
    );
    if (error) fail(409, error.message);
    return { organizationId };
  });

export type OrganizationRegistrationQueue = Awaited<
  ReturnType<typeof getOrganizationRegistrationReviewQueueServerFn>
>;
export type OrganizationRegistrationApplication =
  OrganizationRegistrationQueue["applications"][number];
export type OrganizationRegistrationDocument =
  OrganizationRegistrationApplication["documents"][number];
export type OrganizationRegistrationDocumentKindType = RegistrationDocumentKind;

import { useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, ArrowLeft, Check, FileText, ShieldCheck, Upload } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import type { RoleId } from "@/config/roles";
import {
  createRoleApplicationDraftServerFn,
  getRoleOnboardingDashboardServerFn,
  recordRoleApplicationDocumentServerFn,
  submitRoleApplicationServerFn,
} from "./onboarding.server";
import {
  getAgeOnDate,
  getRequiredDocuments,
  ROLE_APPLICATION_OPTIONS,
  type OnboardingDocumentKind,
  type RequiredDocument,
} from "./role-onboarding-model";

const BUCKET = "role-application-documents";
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(["application/pdf", "image/jpeg", "image/png"]);

type DashboardData = Awaited<ReturnType<typeof getRoleOnboardingDashboardServerFn>>;
type RoleApplication = DashboardData["applications"][number];

interface OrganizationOption {
  id: string;
  name: string;
  city: string;
}

interface DraftFlow {
  applicationId: string;
  accountIdentityId: string;
  subjectIdentityId: string;
  linkedPlayerIdentityId?: string | undefined;
  requestedRole: RoleId;
  requiredDocuments: RequiredDocument[];
  documents: RoleApplication["documents"];
}

function statusLabel(status: string) {
  const labels: Record<string, string> = {
    draft: "Draft",
    submitted: "Menunggu verifikasi",
    in_review: "Sedang ditinjau",
    needs_revision: "Perlu perbaikan",
    approved: "Disetujui",
    rejected: "Ditolak",
    identity_verified: "Identitas pemain terverifikasi",
  };
  return labels[status] ?? status;
}

function extensionFor(file: File): string {
  if (file.type === "application/pdf") return "pdf";
  if (file.type === "image/jpeg") return "jpg";
  if (file.type === "image/png") return "png";
  throw new Error("Gunakan berkas PDF, JPG, atau PNG.");
}

export function RoleOnboardingDashboard() {
  const [dashboard, setDashboard] = useState<DashboardData>();
  const [loading, setLoading] = useState(true);
  const [requestedRole, setRequestedRole] = useState<RoleId>("parent");
  const [accountFullName, setAccountFullName] = useState("");
  const [accountDateOfBirth, setAccountDateOfBirth] = useState("");
  const [accountNationalId, setAccountNationalId] = useState("");
  const [organizationId, setOrganizationId] = useState("");
  const [linkMinorPlayer, setLinkMinorPlayer] = useState(false);
  const [playerFullName, setPlayerFullName] = useState("");
  const [playerDateOfBirth, setPlayerDateOfBirth] = useState("");
  const [playerNationalId, setPlayerNationalId] = useState("");
  const [draft, setDraft] = useState<DraftFlow>();
  const [selectedFiles, setSelectedFiles] = useState<Partial<Record<OnboardingDocumentKind, File>>>(
    {},
  );
  const [busyDocument, setBusyDocument] = useState<OnboardingDocumentKind>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");

  const refreshDashboard = async () => {
    setLoading(true);
    setErrorMessage("");
    try {
      const result = await getRoleOnboardingDashboardServerFn();
      const applications = Array.isArray(result.applications) ? result.applications : [];
      setDashboard({
        ...result,
        applications,
        organizations: Array.isArray(result.organizations)
          ? (result.organizations as OrganizationOption[])
          : [],
      } as DashboardData);
      const existingDraft = applications.find(
        (application) => application.status === "draft",
      );
      if (existingDraft) {
        setDraft({
          applicationId: existingDraft.id,
          accountIdentityId: existingDraft.accountIdentityId,
          subjectIdentityId: existingDraft.subjectIdentityId,
          linkedPlayerIdentityId: existingDraft.linkedPlayerIdentityId ?? undefined,
          requestedRole: existingDraft.requestedRole,
          requiredDocuments: existingDraft.requiredDocuments,
          documents: existingDraft.documents,
        });
      } else {
        setDraft(undefined);
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Status onboarding tidak dapat dimuat.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refreshDashboard();
  }, []);

  const accountAge = accountDateOfBirth ? getAgeOnDate(accountDateOfBirth, new Date()) : undefined;
  const playerAge = playerDateOfBirth ? getAgeOnDate(playerDateOfBirth, new Date()) : undefined;
  const previewDocuments =
    accountAge !== undefined
      ? getRequiredDocuments(
          requestedRole,
          linkMinorPlayer && playerAge !== undefined ? playerDateOfBirth : accountDateOfBirth,
          new Date(),
          accountDateOfBirth,
          linkMinorPlayer && requestedRole === "parent",
        )
      : [];

  const createDraft = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage("");
    setNotice("");
    if (accountAge === undefined || accountAge < 18) {
      setErrorMessage("Pengajuan harus dilengkapi oleh pemegang akun berusia 18 tahun ke atas.");
      return;
    }
    if (linkMinorPlayer && (playerAge === undefined || playerAge >= 18)) {
      setErrorMessage("Tanggal lahir pemain tertaut harus menunjukkan usia di bawah 18 tahun.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await createRoleApplicationDraftServerFn({
        data: {
          requestedRole,
          accountFullName,
          accountDateOfBirth,
          accountNationalId,
          organizationId: organizationId || undefined,
          player: linkMinorPlayer
            ? {
                fullName: playerFullName,
                dateOfBirth: playerDateOfBirth,
                nationalId: playerNationalId,
              }
            : undefined,
        },
      });
      setDraft({
        applicationId: result.applicationId,
        accountIdentityId: result.accountIdentityId,
        subjectIdentityId: result.subjectIdentityId,
        linkedPlayerIdentityId: result.linkedPlayerIdentityId,
        requestedRole,
        requiredDocuments: result.requiredDocuments ?? previewDocuments,
        documents: [],
      });
      await refreshDashboard();
      setNotice("Identitas tersimpan. Unggah dokumen wajib untuk mengirim pengajuan.");
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Draft pengajuan tidak dapat dibuat.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const uploadDocument = async (kind: OnboardingDocumentKind) => {
    if (!draft) return;
    const file = selectedFiles[kind];
    if (!file) return;
    setErrorMessage("");
    setNotice("");
    if (!ALLOWED_MIME_TYPES.has(file.type) || file.size < 1 || file.size > MAX_FILE_SIZE) {
      setErrorMessage("Gunakan PDF, JPG, atau PNG dengan ukuran maksimal 5 MB.");
      return;
    }

    const identityId =
      kind === "ktp"
        ? draft.accountIdentityId
        : (draft.linkedPlayerIdentityId ?? draft.subjectIdentityId);
    const path = `${dashboard?.userId}/${draft.applicationId}/${kind}/${crypto.randomUUID()}.${extensionFor(file)}`;
    setBusyDocument(kind);
    try {
      const { error: uploadError } = await supabase.storage
        .from(BUCKET)
        .upload(path, file, { upsert: false, contentType: file.type, cacheControl: "60" });
      if (uploadError) throw uploadError;

      try {
        await recordRoleApplicationDocumentServerFn({
          data: {
            applicationId: draft.applicationId,
            identityId,
            documentKind: kind,
            storagePath: path,
          },
        });
      } catch (error) {
        await supabase.storage.from(BUCKET).remove([path]);
        throw error;
      }

      setSelectedFiles((current) => ({ ...current, [kind]: undefined }));
      setDraft((current) =>
        current
          ? {
              ...current,
              documents: [
                ...current.documents,
                { id: crypto.randomUUID(), identityId, kind, status: "pending" },
              ],
            }
          : current,
      );
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Dokumen tidak dapat diunggah.");
    } finally {
      setBusyDocument(undefined);
    }
  };

  const submitApplication = async () => {
    if (!draft) return;
    setIsSubmitting(true);
    setErrorMessage("");
    setNotice("");
    try {
      const result = await submitRoleApplicationServerFn({
        data: { applicationId: draft.applicationId },
      });
      if (!result.submitted) {
        setErrorMessage(`Dokumen wajib belum lengkap: ${result.missingDocuments.join(", ")}.`);
        return;
      }
      setDraft(undefined);
      setNotice("Pengajuan terkirim. Workspace belum dibuka sampai review selesai.");
      await refreshDashboard();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Pengajuan tidak dapat dikirim.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div role="status" className="py-16 text-center text-small text-muted-foreground">
        Memuat status akun...
      </div>
    );
  }

  if (!dashboard) {
    return (
      <section className="mx-auto max-w-2xl space-y-4 py-8" aria-labelledby="onboarding-title">
        <h1 id="onboarding-title" className="text-h2">
          Onboarding peran
        </h1>
        <p role="alert" className="text-small text-destructive">
          {errorMessage || "Onboarding tidak tersedia."}
        </p>
        <Button type="button" variant="outline" onClick={() => void refreshDashboard()}>
          Coba lagi
        </Button>
      </section>
    );
  }

  const visibleApplications = dashboard.applications.filter(
    (application) => application.status !== "draft",
  );
  const documentStatus = (kind: OnboardingDocumentKind) =>
    draft?.documents.find((document) => document.kind === kind)?.status;

  return (
    <section className="mx-auto max-w-3xl space-y-8 py-4" aria-labelledby="onboarding-title">
      <header className="space-y-3 border-b pb-6">
        <p className="text-label font-semibold uppercase text-primary">
          Akun aktif · workspace belum dibuka
        </p>
        <h1 id="onboarding-title" className="text-h1">
          Pilih peran Anda
        </h1>
        <p className="max-w-2xl text-body text-muted-foreground">
          Email {dashboard.email} telah diverifikasi. Lengkapi NIK dan dokumen untuk mengajukan
          peran. Akses workspace diberikan setelah pemeriksaan selesai.
        </p>
        <div className="flex items-start gap-3 rounded-md border border-info/30 bg-info/10 p-4 text-small">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-info" aria-hidden="true" />
          <p>
            NIK dienkripsi sebelum disimpan. Dokumen hanya dapat diakses pemilik pengajuan dan
            reviewer yang berwenang.
          </p>
        </div>
        <Button asChild type="button" variant="outline">
          <Link to="/">
            <ArrowLeft aria-hidden="true" /> Kembali ke pilihan pendaftaran
          </Link>
        </Button>
      </header>

      {dashboard.accountIdentity && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-5 text-small">
          <span>
            NIK akun: <strong>{dashboard.accountIdentity.nationalId}</strong>
          </span>
          <span className="text-muted-foreground">
            Status identitas: {dashboard.accountIdentity.verificationStatus}
          </span>
        </div>
      )}

      {visibleApplications.length > 0 && (
        <section className="space-y-3" aria-labelledby="application-status-heading">
          <h2 id="application-status-heading" className="text-h3">
            Status pengajuan
          </h2>
          <ul className="divide-y border-y">
            {visibleApplications.map((application) => (
              <li
                key={application.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <span className="font-medium">
                  {ROLE_APPLICATION_OPTIONS.find(({ id }) => id === application.requestedRole)
                    ?.label ?? application.requestedRole}
                </span>
                <span className="text-small text-muted-foreground">
                  {statusLabel(application.status)}
                </span>
                {application.reviewNote && (
                  <p className="w-full text-small text-muted-foreground">
                    {application.reviewNote}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {draft ? (
        <section className="space-y-5" aria-labelledby="documents-heading">
          <div>
            <h2 id="documents-heading" className="text-h2">
              Dokumen pengajuan
            </h2>
            <p className="mt-1 text-small text-muted-foreground">
              Unggah checklist wajib. Format PDF/JPG/PNG, maksimal 5 MB per berkas.
            </p>
          </div>
          <ul className="divide-y border-y">
            {draft.requiredDocuments.map((document) => {
              const status = documentStatus(document.kind);
              return (
                <li
                  key={document.kind}
                  className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    {status ? (
                      <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                    ) : (
                      <FileText
                        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold">{document.label}</p>
                      <p className="text-xs text-muted-foreground">
                        {status ? statusLabel(status) : "Wajib diunggah"}
                      </p>
                    </div>
                  </div>
                  {!status && (
                    <div className="flex flex-wrap items-center gap-2">
                      <Input
                        type="file"
                        aria-label={`Pilih ${document.label}`}
                        accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png"
                        onChange={(event) =>
                          setSelectedFiles((current) => ({
                            ...current,
                            [document.kind]: event.currentTarget.files?.[0],
                          }))
                        }
                        className="max-w-64"
                      />
                      <Button
                        type="button"
                        size="sm"
                        disabled={!selectedFiles[document.kind] || busyDocument === document.kind}
                        onClick={() => void uploadDocument(document.kind)}
                      >
                        <Upload aria-hidden="true" />
                        {busyDocument === document.kind ? "Mengirim..." : "Unggah"}
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <Button
            type="button"
            disabled={isSubmitting || draft.documents.length < draft.requiredDocuments.length}
            onClick={() => void submitApplication()}
          >
            {isSubmitting ? "Mengirim..." : "Kirim untuk verifikasi"}
          </Button>
        </section>
      ) : (
        <form className="space-y-6" onSubmit={createDraft}>
          <fieldset className="space-y-4">
            <legend className="text-h3">Identitas pemegang akun</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="account-full-name">Nama sesuai dokumen</Label>
                <Input
                  id="account-full-name"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={120}
                  value={accountFullName}
                  onChange={(event) => setAccountFullName(event.currentTarget.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="account-date-of-birth">Tanggal lahir pemegang akun</Label>
                <Input
                  id="account-date-of-birth"
                  type="date"
                  required
                  value={accountDateOfBirth}
                  onChange={(event) => setAccountDateOfBirth(event.currentTarget.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="account-national-id">NIK pemegang akun</Label>
                <Input
                  id="account-national-id"
                  inputMode="numeric"
                  autoComplete="off"
                  required
                  minLength={16}
                  maxLength={16}
                  pattern="[0-9]{16}"
                  value={accountNationalId}
                  onChange={(event) =>
                    setAccountNationalId(event.currentTarget.value.replace(/\D/g, "").slice(0, 16))
                  }
                />
                <p className="text-xs text-muted-foreground">
                  16 angka. NIK tidak ditampilkan kembali secara penuh.
                </p>
              </div>
            </div>
          </fieldset>

          <fieldset className="space-y-4 border-t pt-5">
            <legend className="text-h3">Pengajuan peran</legend>
            <div className="space-y-1.5">
              <Label htmlFor="requested-role">Peran yang diajukan</Label>
              <select
                id="requested-role"
                value={requestedRole}
                onChange={(event) => setRequestedRole(event.currentTarget.value as RoleId)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {ROLE_APPLICATION_OPTIONS.map((role) => (
                  <option key={role.id} value={role.id}>
                    {role.label}
                  </option>
                ))}
              </select>
            </div>

            {requestedRole === "org_admin" && (
              <div className="space-y-1.5">
                <Label htmlFor="organization-id">Organisasi terverifikasi</Label>
                <select
                  id="organization-id"
                  required
                  value={organizationId}
                  onChange={(event) => setOrganizationId(event.currentTarget.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="">Pilih organisasi</option>
                  {dashboard.organizations.map((organization: OrganizationOption) => (
                    <option key={organization.id} value={organization.id}>
                      {organization.name} · {organization.city}
                    </option>
                  ))}
                </select>
                {dashboard.organizations.length === 0 && (
                  <p className="text-xs text-muted-foreground">
                    Belum ada organisasi terverifikasi yang dapat dipilih.
                  </p>
                )}
                <p className="text-xs text-muted-foreground">
                  Organisasi Anda belum terdaftar atau masih ditinjau?
                </p>
                <Button asChild type="button" variant="outline" size="sm">
                  <Link to="/organization-registration">Daftarkan atau lihat status organisasi</Link>
                </Button>
              </div>
            )}

            {(requestedRole === "parent" || requestedRole === "player") && (
              <div className="space-y-4 rounded-md border p-4">
                <label className="flex items-start gap-3 text-small">
                  <input
                    type="checkbox"
                    checked={linkMinorPlayer}
                    onChange={(event) => setLinkMinorPlayer(event.currentTarget.checked)}
                    className="mt-0.5 size-4 accent-primary"
                  />
                  <span>
                    Saya mengajukan atau menautkan pemain di bawah 18 tahun sebagai orang tua/wali
                    atau admin SSB/Club.
                  </span>
                </label>
                {linkMinorPlayer && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="player-full-name">Nama pemain sesuai akta kelahiran</Label>
                      <Input
                        id="player-full-name"
                        required
                        autoComplete="off"
                        value={playerFullName}
                        onChange={(event) => setPlayerFullName(event.currentTarget.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="player-date-of-birth">Tanggal lahir pemain</Label>
                      <Input
                        id="player-date-of-birth"
                        type="date"
                        required
                        value={playerDateOfBirth}
                        onChange={(event) => setPlayerDateOfBirth(event.currentTarget.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="player-national-id">NIK pemain</Label>
                      <Input
                        id="player-national-id"
                        inputMode="numeric"
                        autoComplete="off"
                        required
                        minLength={16}
                        maxLength={16}
                        pattern="[0-9]{16}"
                        value={playerNationalId}
                        onChange={(event) =>
                          setPlayerNationalId(
                            event.currentTarget.value.replace(/\D/g, "").slice(0, 16),
                          )
                        }
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </fieldset>

          {previewDocuments.length > 0 && (
            <div className="space-y-2 border-t pt-5">
              <h2 className="text-h3">Dokumen wajib</h2>
              <ul className="grid gap-2 sm:grid-cols-2">
                {previewDocuments.map((document) => (
                  <li key={document.kind} className="flex items-center gap-2 text-small">
                    <FileText className="size-4 text-muted-foreground" aria-hidden="true" />
                    {document.label}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="flex items-start gap-2 rounded-md border border-warning/30 bg-warning/10 p-3 text-small">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
            NIK dan dokumen hanya digunakan untuk verifikasi identitas. Mengirim pengajuan belum
            memberikan role atau akses workspace.
          </p>
          <Button
            type="submit"
            disabled={
              isSubmitting ||
              !accountFullName ||
              !accountDateOfBirth ||
              accountNationalId.length !== 16 ||
              (requestedRole === "org_admin" && !organizationId)
            }
          >
            {isSubmitting ? "Menyimpan..." : "Lanjutkan ke unggahan dokumen"}
          </Button>
        </form>
      )}

      {(errorMessage || notice) && (
        <p
          role={errorMessage ? "alert" : "status"}
          className={`text-small ${errorMessage ? "text-destructive" : "text-success"}`}
        >
          {errorMessage || notice}
        </p>
      )}
    </section>
  );
}

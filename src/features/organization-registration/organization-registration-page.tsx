import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, Link } from "@tanstack/react-router";
import { Check, FileCheck2, Plus, RefreshCw, ShieldCheck, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRole } from "@/lib/role-context";
import {
  acceptOrganizationAdminAssignmentServerFn,
  createOrganizationRegistrationDraftServerFn,
  getMyOrganizationRegistrationApplicationsServerFn,
  submitOrganizationRegistrationServerFn,
  uploadOrganizationRegistrationDocumentServerFn,
} from "./organization-registration.server";
import {
  getRegistrationDocumentRequirements,
  type OrganizationBoardMemberInput,
  type OrganizationLegalForm,
  type OrganizationKind,
  type RegistrationDocumentKind,
  type RegistrationSubmissionMode,
} from "./registration-model";
import {
  getIndonesianProvinces,
  getIndonesianRegencies,
  type IndonesianRegion,
} from "./indonesian-regions";

type ApplicationDashboard = Awaited<
  ReturnType<typeof getMyOrganizationRegistrationApplicationsServerFn>
>;
type ApplicantDocument = ApplicationDashboard["documents"][number];

const initialBoardMember: OrganizationBoardMemberInput = {
  fullName: "",
  position: "Ketua",
  termStart: __BUILD_YEAR__,
  termEnd: __BUILD_YEAR__ + 3,
};

const statusLabels: Record<string, string> = {
  draft: "Draft",
  submitted: "Menunggu pemeriksaan",
  in_review: "Sedang diperiksa",
  needs_revision: "Perlu perbaikan",
  approved: "Disetujui",
  rejected: "Ditolak",
};

function encodeFile(file: File): Promise<string> {
  return file.arrayBuffer().then((buffer) => {
    const bytes = new Uint8Array(buffer);
    let binary = "";
    const chunkSize = 0x8000;
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
    }
    return btoa(binary);
  });
}

export function OrganizationRegistrationPage() {
  const navigate = useNavigate();
  const { availableRoles, refreshAccess } = useRole();
  const [dashboard, setDashboard] = useState<ApplicationDashboard>();
  const [loading, setLoading] = useState(true);
  const [submissionMode, setSubmissionMode] = useState<RegistrationSubmissionMode>("self");
  const [applicantFullName, setApplicantFullName] = useState("");
  const [nomineeEmail, setNomineeEmail] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [shortName, setShortName] = useState("");
  const [organizationType, setOrganizationType] = useState<OrganizationKind>("SSB");
  const [legalForm, setLegalForm] = useState<OrganizationLegalForm>("community");
  const [legalName, setLegalName] = useState("");
  const [legalRegistrationNumber, setLegalRegistrationNumber] = useState("");
  const [city, setCity] = useState("");
  const [province, setProvince] = useState("");
  const [provinceId, setProvinceId] = useState("");
  const [provinces, setProvinces] = useState<IndonesianRegion[]>([]);
  const [regencies, setRegencies] = useState<IndonesianRegion[]>([]);
  const [provincesLoading, setProvincesLoading] = useState(true);
  const [regenciesLoading, setRegenciesLoading] = useState(false);
  const [provinceLoadError, setProvinceLoadError] = useState(false);
  const [regencyLoadError, setRegencyLoadError] = useState(false);
  const [foundedYear, setFoundedYear] = useState(String(__BUILD_YEAR__));
  const [homeVenue, setHomeVenue] = useState("");
  const [description, setDescription] = useState("");
  const [boardMembers, setBoardMembers] = useState<OrganizationBoardMemberInput[]>([
    { ...initialBoardMember },
  ]);
  const [applicationId, setApplicationId] = useState("");
  const [documents, setDocuments] = useState<ApplicantDocument[]>([]);
  const [possibleDuplicates, setPossibleDuplicates] = useState<
    Array<{ id: string; name: string; city: string; province: string; source: string }>
  >([]);
  const [busyDocument, setBusyDocument] = useState<RegistrationDocumentKind>();
  const [busyAction, setBusyAction] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = async () => {
    setLoading(true);
    try {
      const result = await getMyOrganizationRegistrationApplicationsServerFn();
      const nextDashboard = {
        ...result,
        applications: Array.isArray(result.applications) ? result.applications : [],
        documents: Array.isArray(result.documents) ? result.documents : [],
        pendingAdminAssignments: Array.isArray(result.pendingAdminAssignments)
          ? result.pendingAdminAssignments
          : [],
        workspaces: Array.isArray(result.workspaces) ? result.workspaces : [],
        workspaceLoadError: result.workspaceLoadError === true,
      } as ApplicationDashboard;
      setDashboard(nextDashboard);
      if (nextDashboard.workspaces.length && !availableRoles.includes("org_admin")) {
        await refreshAccess();
      }
      const activeDraft = nextDashboard.applications.find(
        (application) => application.status === "draft" || application.status === "needs_revision",
      );
      if (activeDraft) {
        setApplicationId((current) => current || activeDraft.id);
        setLegalForm(activeDraft.legal_form as OrganizationLegalForm);
        setDocuments(
          nextDashboard.documents.filter(({ application_id }) => application_id === activeDraft.id),
        );
      }
      setErrorMessage("");
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Status pendaftaran tidak dapat dimuat.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  useEffect(() => {
    let active = true;
    void getIndonesianProvinces()
      .then((result) => {
        if (active) setProvinces(result);
      })
      .catch(() => {
        if (active) setProvinceLoadError(true);
      })
      .finally(() => {
        if (active) setProvincesLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setRegencies([]);
    setRegencyLoadError(false);
    setCity("");
    if (!provinceId) {
      setRegenciesLoading(false);
      return () => {
        active = false;
      };
    }

    setRegenciesLoading(true);
    void getIndonesianRegencies(provinceId)
      .then((result) => {
        if (active) setRegencies(result);
      })
      .catch(() => {
        if (active) setRegencyLoadError(true);
      })
      .finally(() => {
        if (active) setRegenciesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [provinceId]);

  const createDraft = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage("");
    setNotice("");
    setBusyAction(true);
    try {
      const result = await createOrganizationRegistrationDraftServerFn({
        data: {
          submissionMode,
          applicantFullName,
          nomineeEmail: submissionMode === "association_assisted" ? nomineeEmail : undefined,
          organizationName,
          shortName,
          organizationType,
          legalForm,
          legalName: legalForm === "legal_entity" ? legalName : undefined,
          legalRegistrationNumber:
            legalForm === "legal_entity" ? legalRegistrationNumber : undefined,
          city,
          province,
          foundedYear: Number(foundedYear),
          homeVenue: homeVenue || undefined,
          description: description || undefined,
          boardMembers,
        },
      });
      setApplicationId(result.applicationId);
      setPossibleDuplicates(result.possibleDuplicates);
      setNotice("Draft tersimpan. Unggah dokumen yang diminta sebelum mengirim pengajuan.");
      await refresh();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Draft pendaftaran gagal dibuat.");
    } finally {
      setBusyAction(false);
    }
  };

  const uploadDocument = async (kind: RegistrationDocumentKind, file?: File) => {
    if (!applicationId || !file) return;
    setErrorMessage("");
    setNotice("");
    if (!new Set(["application/pdf", "image/jpeg", "image/png"]).has(file.type)) {
      setErrorMessage("Gunakan dokumen PDF, JPG, atau PNG.");
      return;
    }
    if (file.size < 1 || file.size > 10 * 1024 * 1024) {
      setErrorMessage("Ukuran berkas maksimal 10 MB.");
      return;
    }
    setBusyDocument(kind);
    try {
      const document = await uploadOrganizationRegistrationDocumentServerFn({
        data: {
          applicationId,
          documentKind: kind,
          fileName: file.name,
          mimeType: file.type,
          contentBase64: await encodeFile(file),
        },
      });
      setDocuments((current) => [
        ...current.filter((item) => item.document_kind !== kind),
        { ...document, application_id: applicationId, review_note: null },
      ]);
      setNotice("Dokumen tersimpan dan menunggu pemeriksaan validator.");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Dokumen gagal diunggah.");
    } finally {
      setBusyDocument(undefined);
    }
  };

  const submitApplication = async () => {
    if (!applicationId) return;
    setBusyAction(true);
    setErrorMessage("");
    try {
      const result = await submitOrganizationRegistrationServerFn({ data: { applicationId } });
      if (!result.submitted) {
        setErrorMessage(`Dokumen wajib belum lengkap: ${result.missingDocuments.join(", ")}.`);
        return;
      }
      setApplicationId("");
      await refresh();
      navigate({ to: "/" });
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Pengajuan gagal dikirim.");
    } finally {
      setBusyAction(false);
    }
  };

  const acceptAssignment = async (pendingApplicationId: string) => {
    setBusyAction(true);
    setErrorMessage("");
    try {
      const result = await acceptOrganizationAdminAssignmentServerFn({
        data: { applicationId: pendingApplicationId },
      });
      await refresh();
      navigate({
        to: "/organization-workspace/$orgId",
        params: { orgId: result.organizationId },
      });
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Penunjukan tidak dapat diterima.");
    } finally {
      setBusyAction(false);
    }
  };

  const requiredDocuments = getRegistrationDocumentRequirements(legalForm);
  const currentDocuments = [
    ...(dashboard?.documents.filter(({ application_id }) => application_id === applicationId) ??
      []),
    ...documents,
  ];
  const documentForKind = (kind: RegistrationDocumentKind) =>
    currentDocuments.find((document) => document.document_kind === kind);

  return (
    <main className="mx-auto max-w-4xl space-y-8 py-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b pb-5">
        <div className="space-y-2">
          <p className="text-label font-semibold uppercase text-primary">Pendaftaran organisasi</p>
          <h1 className="text-h1">Daftarkan SSB, Club, atau Akademi</h1>
          <p className="max-w-3xl text-body text-muted-foreground">
            Pengajuan diperiksa oleh validator. Status badan hukum dan pengakuan asosiasi dicatat
            terpisah.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={loading || busyAction}
          onClick={() => void refresh()}
        >
          <RefreshCw aria-hidden="true" /> Muat ulang status
        </Button>
      </header>

      {errorMessage && (
        <p
          role="alert"
          className="rounded-md border border-destructive/30 p-3 text-small text-destructive"
        >
          {errorMessage}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-md border border-success/30 p-3 text-small">
          {notice}
        </p>
      )}

      {dashboard?.workspaceLoadError && (
        <p role="status" className="border-b pb-3 text-small text-warning">
          Status pendaftaran tersedia, tetapi akses workspace belum dapat diperiksa. Muat ulang
          status setelah konfigurasi server atau database diperbaiki.
        </p>
      )}

      {dashboard?.pendingAdminAssignments.map((assignment) => (
        <section
          key={assignment.id}
          className="flex flex-wrap items-center justify-between gap-4 border-b pb-5"
        >
          <div>
            <h2 className="text-h3">
              {assignment.status === "approved"
                ? "Penunjukan admin menunggu penerimaan"
                : "Organisasi yang menunjuk Anda sedang ditinjau"}
            </h2>
            <p className="text-small text-muted-foreground">
              {assignment.organization_name} ·{" "}
              {assignment.status === "approved"
                ? "Disetujui, silakan terima penunjukan admin utama."
                : (statusLabels[assignment.status] ?? assignment.status)}
            </p>
            {assignment.review_note && (
              <p className="mt-1 text-small text-muted-foreground">
                Catatan: {assignment.review_note}
              </p>
            )}
          </div>
          {assignment.status === "approved" && (
            <Button
              type="button"
              disabled={busyAction}
              onClick={() => void acceptAssignment(assignment.id)}
            >
              <Check aria-hidden="true" /> Terima penunjukan
            </Button>
          )}
        </section>
      ))}

      {dashboard?.workspaces.length ? (
        <section className="space-y-3 border-y py-5" aria-labelledby="active-workspaces-heading">
          <h2 id="active-workspaces-heading" className="text-h3">
            Workspace organisasi aktif
          </h2>
          <ul className="divide-y">
            {dashboard.workspaces.map((workspace) => (
              <li
                key={workspace.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <p className="font-medium">{workspace.name}</p>
                  <p className="text-small text-muted-foreground">
                    {workspace.org_type} · {workspace.city}, {workspace.province}
                  </p>
                </div>
                <Button asChild size="sm">
                  <Link to="/organization-workspace/$orgId" params={{ orgId: workspace.id }}>
                    Buka workspace
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {!applicationId ? (
        (dashboard?.applications.some(
          (application) => application.adminAssignmentStatus !== "released",
        ) ||
          (dashboard?.pendingAdminAssignments.length ?? 0) > 0 ||
          dashboard?.workspaces.some((workspace) => workspace.isPrimaryAdmin)) &&
        !availableRoles.includes("association") ? (
          <section className="space-y-3 border-y py-6">
            <h2 className="text-h3">Pendaftaran baru belum tersedia</h2>
            <p className="text-small text-muted-foreground">
              Selesaikan atau tunggu keputusan pada pendaftaran dan penunjukan admin yang sedang
              aktif.
            </p>
          </section>
        ) : (
          <form className="space-y-7" onSubmit={(event) => void createDraft(event)}>
            <fieldset className="space-y-4">
              <legend className="text-h3">Pemohon dan organisasi</legend>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="submission-mode">Cara pengajuan</Label>
                  <select
                    id="submission-mode"
                    value={submissionMode}
                    onChange={(event) =>
                      setSubmissionMode(event.currentTarget.value as RegistrationSubmissionMode)
                    }
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="self">Saya mewakili organisasi</option>
                    {availableRoles.includes("association") && (
                      <option value="association_assisted">
                        Admin asosiasi/federasi mendaftarkan
                      </option>
                    )}
                  </select>
                </div>
                {submissionMode === "association_assisted" && (
                  <div className="space-y-1.5">
                    <Label htmlFor="nominee-email">Email akun calon admin utama</Label>
                    <Input
                      id="nominee-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={nomineeEmail}
                      onChange={(event) => setNomineeEmail(event.currentTarget.value)}
                    />
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="applicant-full-name">Nama pemohon sesuai surat mandat</Label>
                  <Input
                    id="applicant-full-name"
                    required
                    minLength={2}
                    maxLength={120}
                    value={applicantFullName}
                    onChange={(event) => setApplicantFullName(event.currentTarget.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="organization-name">Nama resmi organisasi</Label>
                  <Input
                    id="organization-name"
                    required
                    minLength={2}
                    maxLength={160}
                    value={organizationName}
                    onChange={(event) => setOrganizationName(event.currentTarget.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="short-name">Nama singkat</Label>
                  <Input
                    id="short-name"
                    required
                    minLength={2}
                    maxLength={60}
                    value={shortName}
                    onChange={(event) => setShortName(event.currentTarget.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="organization-type">Jenis organisasi</Label>
                  <select
                    id="organization-type"
                    value={organizationType}
                    onChange={(event) =>
                      setOrganizationType(event.currentTarget.value as OrganizationKind)
                    }
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="SSB">SSB</option>
                    <option value="Club">Club</option>
                    <option value="Academy">Akademi</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="legal-form">Bentuk organisasi</Label>
                  <select
                    id="legal-form"
                    value={legalForm}
                    onChange={(event) =>
                      setLegalForm(event.currentTarget.value as OrganizationLegalForm)
                    }
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="community">Komunitas / tidak berbadan hukum</option>
                    <option value="legal_entity">Berbadan hukum</option>
                  </select>
                </div>
                {legalForm === "legal_entity" && (
                  <>
                    <div className="space-y-1.5">
                      <Label htmlFor="legal-name">Nama badan hukum</Label>
                      <Input
                        id="legal-name"
                        required
                        minLength={2}
                        maxLength={180}
                        value={legalName}
                        onChange={(event) => setLegalName(event.currentTarget.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="legal-registration-number">Nomor legalitas</Label>
                      <Input
                        id="legal-registration-number"
                        required
                        minLength={2}
                        maxLength={100}
                        value={legalRegistrationNumber}
                        onChange={(event) => setLegalRegistrationNumber(event.currentTarget.value)}
                      />
                    </div>
                  </>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="province">Provinsi</Label>
                  {provinceLoadError ? (
                    <Input
                      id="province"
                      required
                      minLength={2}
                      maxLength={100}
                      value={province}
                      onChange={(event) => setProvince(event.currentTarget.value)}
                    />
                  ) : (
                    <select
                      id="province"
                      required
                      value={provinceId}
                      disabled={provincesLoading}
                      onChange={(event) => {
                        const selectedId = event.currentTarget.value;
                        setProvinceId(selectedId);
                        setProvince(provinces.find(({ id }) => id === selectedId)?.name ?? "");
                        setCity("");
                      }}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <option value="">
                        {provincesLoading ? "Memuat provinsi..." : "Pilih provinsi"}
                      </option>
                      {provinces.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  )}
                  {provinceLoadError && (
                    <p role="status" className="text-xs text-muted-foreground">
                      Daftar provinsi tidak tersedia. Silakan isi secara manual.
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="city">Kota/Kabupaten</Label>
                  {provinceLoadError || regencyLoadError ? (
                    <Input
                      id="city"
                      required
                      minLength={2}
                      maxLength={100}
                      value={city}
                      onChange={(event) => setCity(event.currentTarget.value)}
                    />
                  ) : (
                    <select
                      id="city"
                      required
                      value={city}
                      disabled={!provinceId || regenciesLoading}
                      onChange={(event) => setCity(event.currentTarget.value)}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <option value="">
                        {!provinceId
                          ? "Pilih provinsi terlebih dahulu"
                          : regenciesLoading
                            ? "Memuat kota/kabupaten..."
                            : "Pilih kota/kabupaten"}
                      </option>
                      {regencies.map((item) => (
                        <option key={item.id} value={item.name}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  )}
                  {regencyLoadError && (
                    <p role="status" className="text-xs text-muted-foreground">
                      Daftar kota/kabupaten tidak tersedia. Silakan isi secara manual.
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="founded-year">Tahun mulai kegiatan</Label>
                  <Input
                    id="founded-year"
                    type="number"
                    required
                    min={1900}
                    max={__BUILD_YEAR__}
                    value={foundedYear}
                    onChange={(event) => setFoundedYear(event.currentTarget.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="home-venue">Lokasi latihan utama</Label>
                  <Input
                    id="home-venue"
                    maxLength={180}
                    value={homeVenue}
                    onChange={(event) => setHomeVenue(event.currentTarget.value)}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="description">Keterangan organisasi</Label>
                <textarea
                  id="description"
                  maxLength={1000}
                  value={description}
                  onChange={(event) => setDescription(event.currentTarget.value)}
                  className="min-h-24 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                />
              </div>
            </fieldset>

            <fieldset className="space-y-4 border-t pt-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <legend className="text-h3">Struktur kepengurusan</legend>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setBoardMembers((members) => [...members, { ...initialBoardMember }])
                  }
                  disabled={boardMembers.length >= 30}
                >
                  <Plus aria-hidden="true" /> Tambah pengurus
                </Button>
              </div>
              {boardMembers.map((member, index) => (
                <div
                  key={index}
                  className="grid gap-3 border-b pb-4 sm:grid-cols-[1fr_1fr_120px_120px_auto]"
                >
                  <div className="space-y-1.5">
                    <Label htmlFor={`board-name-${index}`}>Nama lengkap</Label>
                    <Input
                      id={`board-name-${index}`}
                      required
                      minLength={2}
                      maxLength={120}
                      value={member.fullName}
                      onChange={(event) => {
                        const fullName = event.currentTarget.value;
                        setBoardMembers((members) =>
                          members.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, fullName } : item,
                          ),
                        );
                      }}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`board-position-${index}`}>Jabatan</Label>
                    <Input
                      id={`board-position-${index}`}
                      required
                      minLength={2}
                      maxLength={80}
                      value={member.position}
                      onChange={(event) => {
                        const position = event.currentTarget.value;
                        setBoardMembers((members) =>
                          members.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, position } : item,
                          ),
                        );
                      }}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`board-start-${index}`}>Mulai</Label>
                    <Input
                      id={`board-start-${index}`}
                      type="number"
                      required
                      value={member.termStart}
                      onChange={(event) => {
                        const termStart = Number(event.currentTarget.value);
                        setBoardMembers((members) =>
                          members.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, termStart } : item,
                          ),
                        );
                      }}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`board-end-${index}`}>Berakhir</Label>
                    <Input
                      id={`board-end-${index}`}
                      type="number"
                      required
                      value={member.termEnd}
                      onChange={(event) => {
                        const termEnd = Number(event.currentTarget.value);
                        setBoardMembers((members) =>
                          members.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, termEnd } : item,
                          ),
                        );
                      }}
                    />
                  </div>
                  <div className="flex items-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Hapus pengurus ${index + 1}`}
                      disabled={boardMembers.length === 1}
                      onClick={() =>
                        setBoardMembers((members) =>
                          members.filter((_, itemIndex) => itemIndex !== index),
                        )
                      }
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              ))}
            </fieldset>

            <Button type="submit" disabled={busyAction}>
              <FileCheck2 aria-hidden="true" /> Simpan draft pengajuan
            </Button>
          </form>
        )
      ) : (
        <section className="space-y-6" aria-labelledby="documents-title">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="documents-title" className="text-h2">
                Dokumen persyaratan
              </h2>
              <p className="text-small text-muted-foreground">
                Setiap dokumen diperiksa validator sebelum organisasi disetujui.
              </p>
            </div>
          </div>
          {possibleDuplicates.length > 0 && (
            <div role="status" className="rounded-md border border-warning/40 p-4 text-small">
              Ada kandidat organisasi dengan nama, lokasi, dan wilayah yang sama. Pengajuan tetap
              dapat dikirim, tetapi perlu penyelesaian duplikasi oleh validator.
              <ul className="mt-2 list-disc pl-5">
                {possibleDuplicates.map((candidate) => (
                  <li key={`${candidate.source}-${candidate.id}`}>
                    {candidate.name} · {candidate.city}, {candidate.province}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <ul className="divide-y border-y">
            {requiredDocuments.map(({ kind, label }) => {
              const document = documentForKind(kind);
              return (
                <li key={kind} className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div className="min-w-0">
                    <p className="font-medium">{label}</p>
                    <p className="text-small text-muted-foreground">
                      {document
                        ? `${document.file_name} · ${document.status === "verified" ? "Terverifikasi" : document.status === "pending" ? "Menunggu pemeriksaan" : document.status}`
                        : "Belum diunggah"}
                    </p>
                  </div>
                  <Label htmlFor={`document-${kind}`} className="sr-only">
                    Unggah {label}
                  </Label>
                  <Input
                    id={`document-${kind}`}
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                    disabled={Boolean(busyDocument) || busyAction}
                    onChange={(event) => {
                      void uploadDocument(kind, event.currentTarget.files?.[0]);
                      event.currentTarget.value = "";
                    }}
                    className="max-w-sm"
                  />
                  {busyDocument === kind && (
                    <span role="status" className="text-small">
                      Mengunggah...
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          <Button
            type="button"
            disabled={busyAction || Boolean(busyDocument)}
            onClick={() => void submitApplication()}
          >
            <Upload aria-hidden="true" /> Kirim ke validator
          </Button>
        </section>
      )}

      {loading ? (
        <p role="status" className="text-small text-muted-foreground">
          Memuat status...
        </p>
      ) : dashboard && dashboard.applications.length > 0 ? (
        <section className="space-y-3 border-t pt-6">
          <h2 className="text-h3">Riwayat pengajuan</h2>
          <ul className="divide-y border-y">
            {dashboard.applications.map((application) => (
              <li
                key={application.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <p className="font-medium">{application.organization_name}</p>
                  <p className="text-small text-muted-foreground">
                    {application.org_type} ·{" "}
                    {application.legal_form === "legal_entity" ? "Badan hukum" : "Komunitas"}
                  </p>
                  {application.review_note && (
                    <p className="text-small text-muted-foreground">
                      Catatan: {application.review_note}
                    </p>
                  )}
                </div>
                <span className="inline-flex items-center gap-1 text-small">
                  <ShieldCheck aria-hidden="true" className="size-4" />
                  {application.status === "approved"
                    ? dashboard.workspaces.some(
                        (workspace) => workspace.id === application.organization_id,
                      )
                      ? "Aktif · workspace siap"
                      : application.adminAssignmentStatus === "pending_acceptance"
                        ? "Disetujui · menunggu penerimaan admin"
                        : application.adminAssignmentStatus === "released"
                          ? "Penunjukan admin tidak aktif"
                          : "Disetujui · menunggu aktivasi admin"
                    : (statusLabels[application.status] ?? application.status)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}

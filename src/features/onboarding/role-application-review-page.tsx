import { useEffect, useState } from "react";
import { Check, ExternalLink, RefreshCw, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  decideRoleApplicationServerFn,
  getRoleApplicationDocumentUrlServerFn,
  getRoleApplicationReviewQueueServerFn,
  reviewRoleApplicationDocumentServerFn,
} from "./onboarding.server";
import { ROLE_APPLICATION_OPTIONS } from "./role-onboarding-model";

type ReviewQueue = Awaited<ReturnType<typeof getRoleApplicationReviewQueueServerFn>>;
type Application = ReviewQueue["applications"][number];
type ReviewDecision = "approved" | "rejected" | "needs_revision";

const requiredDocuments: Record<string, string[]> = {
  player: ["ktp"],
  parent: ["ktp"],
  coach: ["ktp", "coach_license"],
  org_admin: ["ktp", "organization_authority"],
  competition_organizer: ["ktp", "competition_authority"],
  referee: ["ktp", "referee_license"],
  scout: ["ktp", "scout_credential"],
};

const documentLabels: Record<string, string> = {
  ktp: "KTP pemegang akun",
  coach_license: "Lisensi/sertifikat pelatih",
  organization_authority: "Bukti kewenangan organisasi",
  competition_authority: "Bukti penunjukan kompetisi",
  referee_license: "Lisensi wasit",
  scout_credential: "Kredensial scout",
  birth_certificate: "Akta kelahiran",
  family_card: "Kartu Keluarga",
  education_record: "Rapor/ijazah",
};

const statusLabels: Record<string, string> = {
  submitted: "Menunggu pemeriksaan",
  in_review: "Sedang ditinjau",
  needs_revision: "Perlu perbaikan",
  pending: "Menunggu pemeriksaan dokumen",
  verified: "Terverifikasi",
  rejected: "Perlu diganti",
};

function latestDocument(application: Application, kind: string) {
  return application.documents
    .filter(
      (document) => document.identityId === application.accountIdentityId && document.kind === kind,
    )
    .at(-1);
}

function isLatestDocument(application: Application, documentId: string) {
  const document = application.documents.find((item) => item.id === documentId);
  return Boolean(document && latestDocument(application, document.kind)?.id === document.id);
}

export function RoleApplicationReviewPage() {
  const [queue, setQueue] = useState<ReviewQueue>();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});

  const refresh = async () => {
    setLoading(true);
    try {
      setQueue(await getRoleApplicationReviewQueueServerFn());
      setErrorMessage("");
    } catch (error) {
      setQueue(undefined);
      setErrorMessage(error instanceof Error ? error.message : "Antrean role tidak dapat dimuat.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const runAction = async (key: string, action: () => Promise<unknown>) => {
    setBusy(key);
    setErrorMessage("");
    setNotice("");
    try {
      await action();
      setNotice("Keputusan tersimpan.");
      await refresh();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Keputusan gagal disimpan.");
    } finally {
      setBusy("");
    }
  };

  const viewDocument = async (documentId: string) => {
    setBusy(documentId);
    setErrorMessage("");
    try {
      const { signedUrl } = await getRoleApplicationDocumentUrlServerFn({
        data: { documentId },
      });
      setSignedUrls((current) => ({ ...current, [documentId]: signedUrl }));
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Dokumen tidak dapat dibuka.");
    } finally {
      setBusy("");
    }
  };

  const decideApplication = (application: Application, decision: ReviewDecision) => {
    const note = notes[`application-${application.id}`]?.trim() ?? "";
    void runAction(application.id, async () => {
      await decideRoleApplicationServerFn({
        data: {
          applicationId: application.id,
          decision,
          note: note || undefined,
        },
      });
    });
  };

  return (
    <main className="mx-auto max-w-6xl space-y-7 py-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b pb-5">
        <div className="space-y-2">
          <p className="text-label font-semibold uppercase text-primary">Validasi asosiasi</p>
          <h1 className="text-h1">Antrean pengajuan role</h1>
          <p className="text-body text-muted-foreground">
            Periksa identitas dan dokumen terbaru sebelum memberikan role workspace.
          </p>
        </div>
        <Button type="button" variant="outline" disabled={loading} onClick={() => void refresh()}>
          <RefreshCw aria-hidden="true" /> Muat ulang
        </Button>
      </header>

      {errorMessage && (
        <p role="alert" className="border-y py-3 text-small text-destructive">
          {errorMessage}
        </p>
      )}
      {notice && (
        <p role="status" className="border-y py-3 text-small text-success">
          {notice}
        </p>
      )}
      {loading ? (
        <p role="status" className="py-10 text-center text-small text-muted-foreground">
          Memuat antrean...
        </p>
      ) : queue?.applications.length ? (
        <ul className="divide-y border-y">
          {queue.applications.map((application) => {
            const required = requiredDocuments[application.requestedRole] ?? ["ktp"];
            const documentsVerified = required.every(
              (kind) => latestDocument(application, kind)?.status === "verified",
            );
            const selfReview = application.applicantUserId === queue.reviewerUserId;
            const supportedIdentity =
              !application.hasLinkedPlayer && application.subjectKind === "account";
            const note = notes[`application-${application.id}`]?.trim() ?? "";
            const isBusy = busy === application.id;
            const roleLabel =
              ROLE_APPLICATION_OPTIONS.find(({ id }) => id === application.requestedRole)?.label ??
              application.requestedRole;

            return (
              <li key={application.id} className="space-y-5 py-6">
                <section className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-h2">{roleLabel}</h2>
                      <span className="rounded border px-2 py-0.5 text-xs">
                        {statusLabels[application.status] ?? application.status}
                      </span>
                    </div>
                    <p className="text-small text-muted-foreground">
                      {application.accountIdentity?.fullName ?? "Identitas akun tidak ditemukan"}
                      {application.accountIdentity?.maskedNationalId
                        ? ` · NIK ${application.accountIdentity.maskedNationalId}`
                        : ""}
                    </p>
                    {application.reviewNote && (
                      <p className="text-small text-muted-foreground">
                        Catatan pengajuan: {application.reviewNote}
                      </p>
                    )}
                  </div>
                  <span className="inline-flex items-center gap-1 text-small text-muted-foreground">
                    <ShieldCheck aria-hidden="true" className="size-4" />
                    Identitas: {application.accountIdentity?.verificationStatus ?? "Tidak tersedia"}
                  </span>
                </section>

                {(!supportedIdentity || selfReview) && (
                  <p role="alert" className="border-y border-warning/30 py-3 text-small">
                    {selfReview
                      ? "Reviewer tidak dapat memeriksa pengajuannya sendiri."
                      : "Pengajuan ini memuat identitas pemain anak dan memerlukan workflow wali terpisah; approval role dinonaktifkan."}
                  </p>
                )}

                <section className="space-y-2">
                  <h3 className="text-h3">Dokumen wajib</h3>
                  <ul className="divide-y border-y">
                    {required.map((kind) => {
                      const latest = latestDocument(application, kind);
                      return (
                        <li
                          key={kind}
                          className="flex flex-wrap items-center justify-between gap-3 py-3"
                        >
                          <div>
                            <p className="font-medium">{documentLabels[kind] ?? kind}</p>
                            <p className="text-small text-muted-foreground">
                              {latest
                                ? (statusLabels[latest.status] ?? latest.status)
                                : "Belum diunggah"}
                            </p>
                            {latest?.reviewNote && (
                              <p className="mt-1 text-small text-muted-foreground">
                                Catatan terakhir: {latest.reviewNote}
                              </p>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>

                <section className="space-y-3">
                  <h3 className="text-h3">Berkas dan pemeriksaan</h3>
                  {application.documents.length ? (
                    <ul className="divide-y border-y">
                      {application.documents.map((document) => {
                        const isLatest = isLatestDocument(application, document.id);
                        const documentNote = notes[`document-${document.id}`]?.trim() ?? "";
                        const documentBusy = busy === document.id;
                        return (
                          <li key={document.id} className="space-y-2 py-3">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div>
                                <p className="font-medium">
                                  {documentLabels[document.kind] ?? document.kind}
                                  {!isLatest && " · versi sebelumnya"}
                                </p>
                                <p className="text-small text-muted-foreground">
                                  {document.fileName} ·{" "}
                                  {statusLabels[document.status] ?? document.status}
                                </p>
                                {document.reviewNote && (
                                  <p className="text-small text-muted-foreground">
                                    Catatan: {document.reviewNote}
                                  </p>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                {signedUrls[document.id] ? (
                                  <Button asChild size="sm" variant="outline">
                                    <a
                                      href={signedUrls[document.id]}
                                      target="_blank"
                                      rel="noreferrer"
                                    >
                                      <ExternalLink aria-hidden="true" /> Buka dokumen
                                    </a>
                                  </Button>
                                ) : (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={documentBusy}
                                    onClick={() => void viewDocument(document.id)}
                                  >
                                    <ExternalLink aria-hidden="true" /> Lihat dokumen
                                  </Button>
                                )}
                              </div>
                            </div>
                            {isLatest && (
                              <div className="flex flex-wrap items-center gap-2">
                                <Input
                                  aria-label={`Catatan dokumen ${document.fileName}`}
                                  placeholder="Catatan wajib untuk revisi, minimal 5 karakter"
                                  value={notes[`document-${document.id}`] ?? ""}
                                  onChange={(event) =>
                                    setNotes((current) => ({
                                      ...current,
                                      [`document-${document.id}`]: event.currentTarget.value,
                                    }))
                                  }
                                  className="max-w-md"
                                />
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={documentBusy || selfReview}
                                  onClick={() =>
                                    void runAction(document.id, async () => {
                                      await reviewRoleApplicationDocumentServerFn({
                                        data: { documentId: document.id, decision: "verified" },
                                      });
                                    })
                                  }
                                >
                                  <Check aria-hidden="true" /> Verifikasi
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={documentBusy || selfReview || documentNote.length < 5}
                                  onClick={() =>
                                    void runAction(document.id, async () => {
                                      await reviewRoleApplicationDocumentServerFn({
                                        data: {
                                          documentId: document.id,
                                          decision: "needs_revision",
                                          note: documentNote,
                                        },
                                      });
                                    })
                                  }
                                >
                                  Perlu perbaikan
                                </Button>
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="text-small text-muted-foreground">Belum ada dokumen.</p>
                  )}
                </section>

                <section className="space-y-3 border-t pt-4">
                  <h3 className="text-h3">Keputusan pengajuan</h3>
                  <Input
                    aria-label={`Catatan keputusan ${roleLabel}`}
                    placeholder="Catatan wajib untuk revisi atau penolakan, minimal 5 karakter"
                    value={notes[`application-${application.id}`] ?? ""}
                    onChange={(event) =>
                      setNotes((current) => ({
                        ...current,
                        [`application-${application.id}`]: event.currentTarget.value,
                      }))
                    }
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={isBusy || selfReview || !supportedIdentity || !documentsVerified}
                      onClick={() => decideApplication(application, "approved")}
                    >
                      <Check aria-hidden="true" /> Setujui dan aktifkan role
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isBusy || selfReview || note.length < 5}
                      onClick={() => decideApplication(application, "needs_revision")}
                    >
                      Perlu perbaikan
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={isBusy || selfReview || note.length < 5}
                      onClick={() => decideApplication(application, "rejected")}
                    >
                      <X aria-hidden="true" /> Tolak
                    </Button>
                  </div>
                  {!documentsVerified && supportedIdentity && !selfReview && (
                    <p className="text-small text-muted-foreground">
                      Approval aktif setelah seluruh dokumen wajib terbaru berstatus terverifikasi.
                    </p>
                  )}
                </section>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="border-y py-12 text-center">
          <p className="font-medium">Tidak ada pengajuan role yang menunggu pemeriksaan.</p>
          <p className="mt-1 text-small text-muted-foreground">
            Pengajuan baru akan muncul setelah pemohon mengirim dokumen wajib.
          </p>
        </div>
      )}
    </main>
  );
}

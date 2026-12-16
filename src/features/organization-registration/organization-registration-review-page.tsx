import { useEffect, useState } from "react";
import { Check, ExternalLink, RefreshCw, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  decideOrganizationRegistrationServerFn,
  getOrganizationRegistrationDocumentUrlServerFn,
  getOrganizationRegistrationReviewQueueServerFn,
  resolveOrganizationRegistrationDuplicateServerFn,
  reviewOrganizationRegistrationDocumentServerFn,
  type OrganizationRegistrationApplication,
  type OrganizationRegistrationDocument,
} from "./organization-registration.server";

type ReviewQueue = Awaited<ReturnType<typeof getOrganizationRegistrationReviewQueueServerFn>>;

function boardMembers(application: OrganizationRegistrationApplication) {
  if (!Array.isArray(application.board_members)) return [];
  return application.board_members.filter(
    (
      member,
    ): member is { fullName: string; position: string; termStart: number; termEnd: number } =>
      typeof member === "object" &&
      member !== null &&
      "fullName" in member &&
      typeof member["fullName"] === "string" &&
      "position" in member &&
      typeof member["position"] === "string" &&
      "termStart" in member &&
      typeof member["termStart"] === "number" &&
      "termEnd" in member &&
      typeof member["termEnd"] === "number",
  );
}

export function OrganizationRegistrationReviewPage() {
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
      const result = await getOrganizationRegistrationReviewQueueServerFn();
      if (!result || !Array.isArray(result.applications)) {
        throw new Error("Format antrean review tidak valid.");
      }
      setQueue(result);
      setErrorMessage("");
    } catch (error) {
      setQueue(undefined);
      setErrorMessage(
        error instanceof Error ? error.message : "Antrean validator tidak dapat dimuat.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const runAction = async (key: string, action: () => Promise<void>) => {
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
      const { signedUrl } = await getOrganizationRegistrationDocumentUrlServerFn({
        data: { documentId },
      });
      setSignedUrls((current) => ({ ...current, [documentId]: signedUrl }));
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Tautan dokumen gagal dibuat.");
    } finally {
      setBusy("");
    }
  };

  const applications = Array.isArray(queue?.applications) ? queue.applications : [];

  return (
    <main className="mx-auto max-w-6xl space-y-7 py-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b pb-5">
        <div className="space-y-2">
          <p className="text-label font-semibold uppercase text-primary">
            Validasi asosiasi / federasi
          </p>
          <h1 className="text-h1">Pengajuan organisasi</h1>
          <p className="text-body text-muted-foreground">
            Antrean hanya menampilkan pengajuan dalam wilayah kewenangan akun validator.
          </p>
        </div>
        <Button type="button" variant="outline" disabled={loading} onClick={() => void refresh()}>
          <RefreshCw aria-hidden="true" /> Muat ulang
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
      {loading ? (
        <p role="status" className="py-10 text-center text-small text-muted-foreground">
          Memuat antrean...
        </p>
      ) : applications.length ? (
        <ul className="divide-y border-y">
          {applications.map((application) => {
            const board = boardMembers(application);
            const documents = Array.isArray(application.documents)
              ? (application.documents as OrganizationRegistrationDocument[])
              : [];
            const possibleDuplicates = Array.isArray(application.possibleDuplicates)
              ? application.possibleDuplicates
              : [];
            const isBusy = busy === application.id;
            return (
              <li key={application.id} className="space-y-5 py-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-h2">{application.organization_name}</h2>
                      <span className="rounded border px-2 py-0.5 text-xs">
                        {application.org_type}
                      </span>
                      <span className="rounded border px-2 py-0.5 text-xs">
                        {application.legal_form === "legal_entity" ? "Badan hukum" : "Komunitas"}
                      </span>
                    </div>
                    <p className="text-small text-muted-foreground">
                      {application.city}, {application.province} · Berdiri{" "}
                      {application.founded_year}
                    </p>
                    <p className="text-small text-muted-foreground">
                      Pemohon: {application.applicant_full_name ?? "Belum diisi"} · Kandidat admin:{" "}
                      {application.nominee_email ?? "—"}
                    </p>
                    <p className="break-all text-xs text-muted-foreground">
                      Akun pengaju: {application.applicant_email ?? application.created_by_user_id}{" "}
                      · Status: {application.status}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-small">
                    <ShieldCheck aria-hidden="true" className="size-4" />
                    Duplikasi: {application.duplicate_review_status}
                  </span>
                </div>

                <div className="grid gap-6 lg:grid-cols-2">
                  <section className="space-y-2">
                    <h3 className="text-h3">Identitas dan kepengurusan</h3>
                    <dl className="grid gap-2 text-small sm:grid-cols-2">
                      <div>
                        <dt className="text-muted-foreground">Nama</dt>
                        <dd>{application.organization_name}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Nama singkat</dt>
                        <dd>{application.short_name}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Bentuk</dt>
                        <dd>
                          {application.legal_form === "legal_entity"
                            ? application.legal_name
                            : "Komunitas / tidak berbadan hukum"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Nomor legalitas</dt>
                        <dd>{application.legal_registration_number ?? "Tidak berlaku"}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Lokasi latihan</dt>
                        <dd>{application.home_venue ?? "Belum diisi"}</dd>
                      </div>
                    </dl>
                    <ul className="divide-y border-y">
                      {board.map((member, index) => (
                        <li
                          key={`${member.position}-${index}`}
                          className="flex flex-wrap justify-between gap-2 py-2 text-small"
                        >
                          <span>
                            {member.fullName} · {member.position}
                          </span>
                          <span className="text-muted-foreground">
                            {member.termStart}–{member.termEnd}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </section>

                  <section className="space-y-2">
                    <h3 className="text-h3">Bukti pengajuan</h3>
                    {documents.length ? (
                      <ul className="divide-y border-y">
                        {documents.map((document) => (
                          <DocumentReviewRow
                            key={document.id}
                            document={document}
                            note={notes[document.id] ?? ""}
                            signedUrl={signedUrls[document.id]}
                            busy={busy === document.id}
                            onNote={(value) =>
                              setNotes((current) => ({ ...current, [document.id]: value }))
                            }
                            onView={() => void viewDocument(document.id)}
                            onReview={(decision) =>
                              void runAction(document.id, async () => {
                                await reviewOrganizationRegistrationDocumentServerFn({
                                  data: {
                                    documentId: document.id,
                                    decision,
                                    note: notes[document.id] || undefined,
                                  },
                                });
                              })
                            }
                          />
                        ))}
                      </ul>
                    ) : (
                      <p className="text-small text-muted-foreground">Belum ada dokumen.</p>
                    )}
                  </section>
                </div>

                <section className="space-y-3 border-t pt-4">
                  <h3 className="text-h3">Pemeriksaan duplikasi</h3>
                  {possibleDuplicates.length ? (
                    <ul className="list-disc pl-5 text-small">
                      {possibleDuplicates.map((candidate) => (
                        <li key={`${candidate.source}-${candidate.id}`}>
                          {candidate.name} · {candidate.city}, {candidate.province} ·{" "}
                          {candidate.source}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-small text-muted-foreground">
                      Tidak ditemukan kecocokan tepat nama, kota, dan provinsi. Validator tetap
                      perlu menetapkan hasil pemeriksaan.
                    </p>
                  )}
                  <Input
                    aria-label={`Catatan duplikasi ${application.organization_name}`}
                    placeholder="Catatan pemeriksaan wajib, minimal 5 karakter"
                    value={notes[`duplicate-${application.id}`] ?? ""}
                    onChange={(event) =>
                      setNotes((current) => ({
                        ...current,
                        [`duplicate-${application.id}`]: event.currentTarget.value,
                      }))
                    }
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={
                        isBusy || (notes[`duplicate-${application.id}`] ?? "").trim().length < 5
                      }
                      onClick={() =>
                        void runAction(application.id, async () => {
                          await resolveOrganizationRegistrationDuplicateServerFn({
                            data: {
                              applicationId: application.id,
                              decision: "clear",
                              note: notes[`duplicate-${application.id}`],
                            },
                          });
                        })
                      }
                    >
                      <Check aria-hidden="true" /> Tidak duplikat
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={
                        isBusy || (notes[`duplicate-${application.id}`] ?? "").trim().length < 5
                      }
                      onClick={() =>
                        void runAction(application.id, async () => {
                          await resolveOrganizationRegistrationDuplicateServerFn({
                            data: {
                              applicationId: application.id,
                              decision: "duplicate",
                              note: notes[`duplicate-${application.id}`],
                            },
                          });
                        })
                      }
                    >
                      <X aria-hidden="true" /> Tandai duplikat
                    </Button>
                  </div>
                </section>

                <section className="space-y-3 border-t pt-4">
                  <h3 className="text-h3">Keputusan pengajuan</h3>
                  <Input
                    aria-label={`Catatan keputusan ${application.organization_name}`}
                    placeholder="Catatan untuk pemohon, bila diperlukan"
                    value={notes[`decision-${application.id}`] ?? ""}
                    onChange={(event) =>
                      setNotes((current) => ({
                        ...current,
                        [`decision-${application.id}`]: event.currentTarget.value,
                      }))
                    }
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={isBusy}
                      onClick={() =>
                        void runAction(application.id, async () => {
                          await decideOrganizationRegistrationServerFn({
                            data: {
                              applicationId: application.id,
                              decision: "approved",
                              note: notes[`decision-${application.id}`] || undefined,
                            },
                          });
                        })
                      }
                    >
                      <Check aria-hidden="true" /> Setujui
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isBusy}
                      onClick={() =>
                        void runAction(application.id, async () => {
                          await decideOrganizationRegistrationServerFn({
                            data: {
                              applicationId: application.id,
                              decision: "needs_revision",
                              note:
                                notes[`decision-${application.id}`] ||
                                "Mohon lengkapi atau perbaiki dokumen pengajuan.",
                            },
                          });
                        })
                      }
                    >
                      Perlu perbaikan
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={isBusy}
                      onClick={() =>
                        void runAction(application.id, async () => {
                          await decideOrganizationRegistrationServerFn({
                            data: {
                              applicationId: application.id,
                              decision: "rejected",
                              note:
                                notes[`decision-${application.id}`] ||
                                "Pengajuan tidak memenuhi persyaratan.",
                            },
                          });
                        })
                      }
                    >
                      Tolak
                    </Button>
                  </div>
                </section>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="border-y py-12 text-center">
          <p className="font-medium">Tidak ada pengajuan yang menunggu pemeriksaan.</p>
          <p className="mt-1 text-small text-muted-foreground">
            Pengajuan baru untuk wilayah kewenangan Anda akan tampil di sini.
          </p>
        </div>
      )}
    </main>
  );
}

function DocumentReviewRow({
  document,
  note,
  signedUrl,
  busy,
  onNote,
  onView,
  onReview,
}: {
  document: OrganizationRegistrationDocument;
  note: string;
  signedUrl?: string | undefined;
  busy: boolean;
  onNote: (value: string) => void;
  onView: () => void;
  onReview: (decision: "verified" | "needs_revision" | "rejected") => void;
}) {
  return (
    <li className="space-y-2 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-medium">{document.file_name}</p>
          <p className="text-xs text-muted-foreground">
            {document.document_kind} · {document.status} · {Math.ceil(document.file_size / 1024)} KB
          </p>
        </div>
        {signedUrl ? (
          <a
            href={signedUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-small underline"
          >
            <ExternalLink aria-hidden="true" className="size-4" /> Buka berkas
          </a>
        ) : (
          <Button type="button" size="sm" variant="outline" disabled={busy} onClick={onView}>
            Buat tautan 60 detik
          </Button>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Input
          aria-label={`Catatan dokumen ${document.file_name}`}
          placeholder="Catatan dokumen"
          value={note}
          onChange={(event) => onNote(event.currentTarget.value)}
        />
        <Button type="button" size="sm" disabled={busy} onClick={() => onReview("verified")}>
          <Check aria-hidden="true" /> Verifikasi
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy || note.trim().length < 5}
          onClick={() => onReview("needs_revision")}
        >
          Perlu perbaikan
        </Button>
        <Button
          type="button"
          size="sm"
          variant="destructive"
          disabled={busy || note.trim().length < 5}
          onClick={() => onReview("rejected")}
        >
          Tolak
        </Button>
      </div>
    </li>
  );
}

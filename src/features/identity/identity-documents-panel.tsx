import { useEffect, useState } from "react";
import { BadgeCheck, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Section } from "@/components/ds/section";
import { StatusBadge } from "@/components/ds/status-badge";
import {
  listPlayerIdentityDocuments,
  recordIdentityDocumentUpload,
} from "@/data/repository";
import type { StoredIdentityDocument } from "@/data/repository";
import {
  DocumentUploader,
  type DocumentVerificationStatus,
  type IdentityDocumentKind,
} from "@/features/identity/document-uploader";
import { getPlayerIdentityStatusServerFn } from "@/features/identity/identity.server";
import { useQuery } from "@tanstack/react-query";

const DOCUMENT_LABELS: Record<IdentityDocumentKind, string> = {
  birth_certificate: "Akta Kelahiran",
  family_card: "Kartu Keluarga (KK)",
};

function statusForDocument(
  document: StoredIdentityDocument | undefined,
): DocumentVerificationStatus {
  if (!document) return "not_uploaded";
  return document.status;
}

function documentStatusLabel(document: StoredIdentityDocument | undefined) {
  if (!document) return "Menunggu Pengunggahan";
  return document.status === "verified" ? "Terverifikasi" : "Menunggu Verifikasi";
}

function PrivacyNotice() {
  return (
    <div className="flex items-start gap-2 rounded-md border border-info/20 bg-info/10 p-3 text-small text-foreground">
      <ShieldCheck className="mt-0.5 size-4 shrink-0 text-info" aria-hidden="true" />
      <p>
        Dokumen fisik tidak dikirim pada prototype ini; hanya metadata berkas yang dicatat. Pada
        layanan produksi, Akta Kelahiran dan KK wajib dienkripsi. Asosiasi hanya memverifikasi
        keabsahan usia tanpa menyebarkan berkas kepada publik atau klub lain.
      </p>
    </div>
  );
}

function DocumentStatusList({ documents }: { documents: StoredIdentityDocument[] }) {
  const byKind = new Map(documents.map((document) => [document.kind, document]));

  return (
    <ul className="divide-y" aria-label="Status dokumen identitas">
      {(Object.keys(DOCUMENT_LABELS) as IdentityDocumentKind[]).map((kind) => {
        const document = byKind.get(kind);
        const verified = document?.status === "verified";
        return (
          <li key={kind} className="flex flex-wrap items-center gap-3 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-small font-semibold text-foreground">{DOCUMENT_LABELS[kind]}</p>
              {document && (
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {document.fileName}
                </p>
              )}
            </div>
            <StatusBadge
              status={verified ? "verified" : document ? "pending" : "archived"}
              label={documentStatusLabel(document)}
            />
          </li>
        );
      })}
    </ul>
  );
}

function useIdentityDocuments(playerId: string) {
  const [documents, setDocuments] = useState(() => listPlayerIdentityDocuments(playerId));

  useEffect(() => {
    setDocuments(listPlayerIdentityDocuments(playerId));
  }, [playerId]);

  const upload = async (file: File, kind: IdentityDocumentKind) => {
    try {
      await recordIdentityDocumentUpload(
        playerId,
        { name: file.name, size: file.size, type: file.type },
        kind,
      );
      setDocuments(listPlayerIdentityDocuments(playerId));
      toast.success(`${DOCUMENT_LABELS[kind]} berhasil dikirim`, {
        description: "Asosiasi akan meninjau dokumen untuk verifikasi usia pemain.",
      });
    } catch (error) {
      toast.error("Dokumen belum berhasil dikirim", {
        description: error instanceof Error ? error.message : "Silakan coba kembali.",
      });
      throw error;
    }
  };

  const statusByKind: Partial<Record<IdentityDocumentKind, DocumentVerificationStatus>> = {};
  for (const document of documents) statusByKind[document.kind] = document.status;

  return { documents, statusByKind, upload };
}

export function IdentityDocumentsPanel({ playerId }: { playerId: string }) {
  const { documents, statusByKind, upload } = useIdentityDocuments(playerId);

  return (
    <div className="space-y-5">
      <Section
        title="Dokumen identitas pemain"
        description="Catatan berkas untuk proses validasi usia pemain muda."
      >
        <PrivacyNotice />
        <div className="mt-4">
          <DocumentStatusList documents={documents} />
        </div>
      </Section>
      <Section title="Unggah atau perbarui dokumen">
        <DocumentUploader statusByKind={statusByKind} onUpload={upload} />
      </Section>
    </div>
  );
}

export function OfficialIdentityVerification({ playerId }: { playerId: string }) {
  const { documents, statusByKind, upload } = useIdentityDocuments(playerId);
  const [dialogOpen, setDialogOpen] = useState(false);
  const { data: serverStatus } = useQuery({
    queryKey: ["player-identity-status", playerId],
    queryFn: () => getPlayerIdentityStatusServerFn({ data: playerId }),
  });
  const birthCertificate = documents.find((document) => document.kind === "birth_certificate");
  const familyCard = documents.find((document) => document.kind === "family_card");
  const ageVerified = serverStatus?.source === "supabase"
    ? serverStatus.player?.verificationStatus === "verified"
    : birthCertificate?.status === "verified";
  const hasMissingDocument = !birthCertificate || !familyCard;

  return (
    <Section
      title="Official Identity Verification"
      description="Pemeriksaan kelayakan usia berdasarkan dokumen identitas pemain."
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex items-start gap-3 rounded-md border p-3">
          <BadgeCheck
            className={`mt-0.5 size-5 shrink-0 ${ageVerified ? "text-success" : "text-warning"}`}
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <p className="text-small font-semibold text-foreground">
              {ageVerified ? "Age Eligibility Verified" : "Age Eligibility Pending"}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {ageVerified
                ? "Diverifikasi oleh Asprov PSSI Sulsel."
                : "Menunggu pemeriksaan Akta Kelahiran oleh Asprov PSSI Sulsel."}
            </p>
          </div>
          <StatusBadge
            status={ageVerified ? "verified" : "pending"}
            label={ageVerified ? "Terverifikasi" : "Menunggu"}
          />
        </div>
        <div className="rounded-md border p-3">
          <p className="text-small font-semibold text-foreground">Status data</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {serverStatus?.source === "supabase"
              ? "Status identitas terhubung ke registry Supabase."
              : "Preview menggunakan data mock lokal."}
          </p>
        </div>
      </div>

      <div className="mt-4">
        <DocumentStatusList documents={documents} />
      </div>

      {hasMissingDocument && (
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="mt-3" variant="outline">
              Lengkapi dokumen
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Lengkapi dokumen identitas</DialogTitle>
              <DialogDescription>
                Unggah Akta Kelahiran atau Kartu Keluarga untuk pemeriksaan Asprov PSSI Sulsel.
              </DialogDescription>
            </DialogHeader>
            <PrivacyNotice />
            <DocumentUploader statusByKind={statusByKind} onUpload={upload} />
          </DialogContent>
        </Dialog>
      )}
    </Section>
  );
}
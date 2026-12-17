import { useEffect, useState } from "react";
import { FileText, ShieldCheck, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ds/status-badge";

export const MAX_IDENTITY_DOCUMENT_SIZE = 5 * 1024 * 1024;

const ALLOWED_DOCUMENT_TYPES = new Set(["application/pdf", "image/jpeg", "image/png"]);

export type IdentityDocumentKind = "birth_certificate" | "family_card";
export type DocumentVerificationStatus = "not_uploaded" | "pending" | "verified";
export type DocumentValidationError = "unsupported_type" | "file_too_large";

export function validateIdentityDocument(
  file: Pick<File, "type" | "size">,
): DocumentValidationError | null {
  if (!ALLOWED_DOCUMENT_TYPES.has(file.type)) return "unsupported_type";
  if (file.size > MAX_IDENTITY_DOCUMENT_SIZE) return "file_too_large";
  return null;
}

function validationMessageFor(error: DocumentValidationError | undefined): string | undefined {
  if (error === "file_too_large") return "Ukuran berkas melebihi batas 5 MB.";
  if (error === "unsupported_type") return "Gunakan berkas PDF, JPG, atau PNG.";
  return undefined;
}

type DocumentUploaderProps = {
  initialStatus?: DocumentVerificationStatus;
  statusByKind?: Partial<Record<IdentityDocumentKind, DocumentVerificationStatus>>;
  onUpload: (file: File, kind: IdentityDocumentKind) => Promise<void>;
};

const STATUS_LABELS: Record<DocumentVerificationStatus, string> = {
  not_uploaded: "Belum Diunggah",
  pending: "Menunggu Verifikasi",
  verified: "Terverifikasi",
};

const STATUS_BADGE: Record<DocumentVerificationStatus, "archived" | "pending" | "verified"> = {
  not_uploaded: "archived",
  pending: "pending",
  verified: "verified",
};

export function DocumentUploader({
  initialStatus = "not_uploaded",
  statusByKind,
  onUpload,
}: DocumentUploaderProps) {
  const [kind, setKind] = useState<IdentityDocumentKind>("birth_certificate");
  const [file, setFile] = useState<File>();
  const [previewUrl, setPreviewUrl] = useState<string>();
  const [statusOverrides, setStatusOverrides] = useState<
    Partial<Record<IdentityDocumentKind, DocumentVerificationStatus>>
  >({});
  const [validationError, setValidationError] = useState<DocumentValidationError>();
  const [uploadError, setUploadError] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const status = statusOverrides[kind] ?? statusByKind?.[kind] ?? initialStatus;

  useEffect(
    () => () => {
      if (previewUrl && typeof URL.revokeObjectURL === "function") {
        URL.revokeObjectURL(previewUrl);
      }
    },
    [previewUrl],
  );

  const selectFile = (nextFile: File | undefined) => {
    setValidationError(undefined);
    setUploadError(false);
    if (!nextFile) return;

    const error = validateIdentityDocument(nextFile);
    if (error) {
      setFile(undefined);
      setPreviewUrl(undefined);
      setValidationError(error);
      const message = validationMessageFor(error);
      if (message) toast.error(message);
      return;
    }

    setFile(nextFile);
    setPreviewUrl(
      nextFile.type.startsWith("image/") && typeof URL.createObjectURL === "function"
        ? URL.createObjectURL(nextFile)
        : undefined,
    );
  };

  const upload = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!file || isUploading) return;

    setIsUploading(true);
    setUploadError(false);
    try {
      await onUpload(file, kind);
      setStatusOverrides((current) => ({ ...current, [kind]: "pending" }));
      setFile(undefined);
      setPreviewUrl(undefined);
    } catch {
      setUploadError(true);
    } finally {
      setIsUploading(false);
    }
  };

  const validationMessage = validationMessageFor(validationError);

  return (
    <section className="space-y-4" aria-labelledby="identity-document-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 id="identity-document-title" className="text-sm font-semibold text-foreground">
            Dokumen identitas pemain
          </h3>
          <p className="mt-1 text-small text-muted-foreground">
            Akta Kelahiran atau Kartu Keluarga
          </p>
        </div>
        <StatusBadge status={STATUS_BADGE[status]} label={STATUS_LABELS[status]} />
      </div>

      <div className="flex items-start gap-2 rounded-md border border-info/20 bg-info/10 p-3 text-small text-foreground">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-info" aria-hidden="true" />
        <p>
          Unggahan online masuk ke penyimpanan privat untuk wali terkait dan reviewer Asosiasi yang
          berwenang. Mode mock hanya menyimpan metadata; klub dan SSB tidak dapat mengunduh berkas
          asli.
        </p>
      </div>

      <form className="space-y-3" onSubmit={upload}>
        <div className="space-y-1.5">
          <label
            htmlFor="identity-document-kind"
            className="text-small font-medium text-foreground"
          >
            Jenis dokumen
          </label>
          <select
            id="identity-document-kind"
            value={kind}
            onChange={(event) => setKind(event.currentTarget.value as IdentityDocumentKind)}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="birth_certificate">Akta Kelahiran</option>
            <option value="family_card">Kartu Keluarga (KK)</option>
          </select>
        </div>

        <label
          htmlFor="identity-document-file"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            selectFile(event.dataTransfer.files[0]);
          }}
          className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed bg-muted/30 px-4 py-6 text-center hover:bg-muted/50"
        >
          <input
            id="identity-document-file"
            type="file"
            aria-label="Pilih berkas dokumen identitas"
            accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png"
            className="sr-only"
            aria-describedby="identity-document-hint identity-document-error"
            onChange={(event) => {
              selectFile(event.currentTarget.files?.[0]);
              event.currentTarget.value = "";
            }}
          />
          <Upload className="size-5 text-muted-foreground" aria-hidden="true" />
          <span className="text-small font-semibold text-foreground">
            Pilih berkas atau seret ke sini
          </span>
          <span id="identity-document-hint" className="text-xs text-muted-foreground">
            PDF, JPG, atau PNG · Maksimal 5 MB
          </span>
        </label>

        {validationMessage && (
          <p id="identity-document-error" role="alert" className="text-small text-destructive">
            {validationMessage}
          </p>
        )}

        {file && (
          <div className="flex items-start gap-3 rounded-md border p-3">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt={`Pratinjau ${file.name}`}
                className="size-16 shrink-0 rounded-sm border object-cover"
              />
            ) : (
              <span className="grid size-16 shrink-0 place-items-center rounded-sm bg-muted">
                <FileText className="size-6 text-muted-foreground" aria-hidden="true" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-small font-semibold text-foreground">{file.name}</p>
              <p className="text-xs text-muted-foreground">
                {(file.size / (1024 * 1024)).toFixed(2)} MB
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Hapus berkas terpilih"
              onClick={() => {
                setFile(undefined);
                setPreviewUrl(undefined);
              }}
            >
              <X aria-hidden="true" />
            </Button>
          </div>
        )}

        {uploadError && (
          <p role="alert" className="text-small text-destructive">
            Dokumen belum berhasil dikirim. Silakan coba kembali.
          </p>
        )}

        <Button type="submit" disabled={!file || isUploading}>
          <Upload aria-hidden="true" />
          {isUploading ? "Mengirim..." : "Kirim untuk verifikasi"}
        </Button>
      </form>
    </section>
  );
}

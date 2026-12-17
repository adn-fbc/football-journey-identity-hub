import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  DocumentUploader,
  MAX_IDENTITY_DOCUMENT_SIZE,
  validateIdentityDocument,
} from "@/features/identity/document-uploader";

const toastMock = vi.hoisted(() => ({ error: vi.fn() }));

vi.mock("sonner", () => ({ toast: toastMock }));

describe("identity document validation", () => {
  it.each(["application/pdf", "image/jpeg", "image/png"])("accepts %s", (type) => {
    expect(validateIdentityDocument({ type, size: 1024 })).toBeNull();
  });

  it("accepts a file exactly at the 5 MB limit", () => {
    expect(
      validateIdentityDocument({ type: "application/pdf", size: MAX_IDENTITY_DOCUMENT_SIZE }),
    ).toBeNull();
  });

  it("rejects unsupported file types", () => {
    expect(validateIdentityDocument({ type: "image/gif", size: 1024 })).toBe("unsupported_type");
  });

  it("rejects files larger than 5 MB", () => {
    expect(
      validateIdentityDocument({ type: "image/png", size: MAX_IDENTITY_DOCUMENT_SIZE + 1 }),
    ).toBe("file_too_large");
  });

  it("shows the validation reason for an unsupported selected file", () => {
    toastMock.error.mockClear();
    render(<DocumentUploader onUpload={vi.fn().mockResolvedValue(undefined)} />);
    const input = screen.getByLabelText("Pilih berkas dokumen identitas");
    const validFile = new File(["test"], "akta.pdf", { type: "application/pdf" });
    const file = new File(["test"], "dokumen.gif", { type: "image/gif" });

    fireEvent.change(input, {
      target: { files: [validFile] },
    });
    fireEvent.change(input, {
      target: { files: [file] },
    });

    expect(screen.getByRole("alert")).toHaveTextContent("Gunakan berkas PDF, JPG, atau PNG.");
    expect(toastMock.error).toHaveBeenCalledWith("Gunakan berkas PDF, JPG, atau PNG.");
    expect(screen.queryByText("akta.pdf")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Kirim untuk verifikasi" })).toBeDisabled();
  });

  it("shows a clear toast when the selected file exceeds 5 MB", () => {
    toastMock.error.mockClear();
    render(<DocumentUploader onUpload={vi.fn().mockResolvedValue(undefined)} />);
    const file = new File([new Uint8Array(MAX_IDENTITY_DOCUMENT_SIZE + 1)], "akta.pdf", {
      type: "application/pdf",
    });

    fireEvent.change(screen.getByLabelText("Pilih berkas dokumen identitas"), {
      target: { files: [file] },
    });

    expect(screen.getByRole("alert")).toHaveTextContent("Ukuran berkas melebihi batas 5 MB.");
    expect(toastMock.error).toHaveBeenCalledWith("Ukuran berkas melebihi batas 5 MB.");
  });

  it("shows pending only after the upload callback succeeds", async () => {
    const onUpload = vi.fn().mockResolvedValue(undefined);
    render(<DocumentUploader onUpload={onUpload} />);
    const file = new File(["document"], "akta.pdf", { type: "application/pdf" });

    fireEvent.change(screen.getByLabelText("Pilih berkas dokumen identitas"), {
      target: { files: [file] },
    });
    expect(screen.getByText("akta.pdf")).toBeInTheDocument();
    expect(screen.getByText("Belum Diunggah")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Kirim untuk verifikasi" }));

    await waitFor(() => expect(onUpload).toHaveBeenCalledWith(file, "birth_certificate"));
    expect(await screen.findByText("Menunggu Verifikasi")).toBeInTheDocument();
  });
});

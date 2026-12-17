import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  upload: vi.fn(),
  storageFrom: vi.fn(),
  insert: vi.fn(),
  select: vi.fn(),
  single: vi.fn(),
  from: vi.fn(),
  recordIdentityDocumentUpload: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    storage: { from: mocks.storageFrom },
    from: mocks.from,
  },
}));

vi.mock("@/data/repository", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/data/repository")>();
  return { ...actual, recordIdentityDocumentUpload: mocks.recordIdentityDocumentUpload };
});

import { uploadIdentityDocument } from "@/data/identity-registry-service";

const playerId = "123e4567-e89b-42d3-a456-426614174000";
const file = new File(["document"], "birth-certificate.pdf", { type: "application/pdf" });

describe("identity document upload", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.storageFrom.mockReturnValue({ upload: mocks.upload, remove: vi.fn() });
    mocks.from.mockReturnValue({ insert: mocks.insert });
    mocks.insert.mockReturnValue({ select: mocks.select });
    mocks.select.mockReturnValue({ single: mocks.single });
    mocks.recordIdentityDocumentUpload.mockResolvedValue({
      id: "mock-document",
      playerId,
      kind: "birth_certificate",
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type,
      status: "pending",
      uploadedAt: "2026-12-15T00:00:00.000Z",
    });
  });

  it("uploads a private object and stores its metadata", async () => {
    mocks.upload.mockResolvedValue({ data: { path: "uploaded" }, error: null });
    mocks.single.mockResolvedValue({
      data: {
        id: "document-1",
        player_id: playerId,
        document_kind: "birth_certificate",
        storage_path: `${playerId}/birth_certificate/123e4567-e89b-42d3-a456-426614174000.pdf`,
        file_name: file.name,
        file_size: file.size,
        mime_type: file.type,
        status: "pending",
        created_at: "2026-12-15T00:00:00.000Z",
        verification_notes: null,
      },
      error: null,
    });

    await expect(
      uploadIdentityDocument(playerId, "birth_certificate", file),
    ).resolves.toMatchObject({
      id: "document-1",
      playerId,
      kind: "birth_certificate",
      status: "pending",
    });
    expect(mocks.storageFrom).toHaveBeenCalledWith("identity-documents");
    expect(mocks.upload).toHaveBeenCalledWith(
      expect.stringMatching(new RegExp(`^${playerId}/birth_certificate/[0-9a-f-]+\\.pdf$`)),
      file,
      { contentType: "application/pdf", upsert: false },
    );
    expect(mocks.insert).toHaveBeenCalledWith(
      expect.objectContaining({ player_id: playerId, document_kind: "birth_certificate" }),
    );
    expect(mocks.recordIdentityDocumentUpload).not.toHaveBeenCalled();
  });

  it("falls back to memory for a network failure in development", async () => {
    mocks.upload.mockResolvedValue({ data: null, error: new TypeError("Failed to fetch") });

    await expect(
      uploadIdentityDocument(playerId, "birth_certificate", file),
    ).resolves.toMatchObject({
      id: "mock-document",
      source: "mock",
    });
    expect(mocks.recordIdentityDocumentUpload).toHaveBeenCalledWith(
      playerId,
      { name: file.name, size: file.size, type: file.type },
      "birth_certificate",
    );
  });

  it("does not fall back when storage rejects access", async () => {
    mocks.upload.mockResolvedValue({
      data: null,
      error: { statusCode: 403, message: "Forbidden" },
    });

    await expect(uploadIdentityDocument(playerId, "birth_certificate", file)).rejects.toThrow(
      "Dokumen tidak dapat diunggah ke penyimpanan privat.",
    );
    expect(mocks.recordIdentityDocumentUpload).not.toHaveBeenCalled();
  });

  it("rejects unsupported files before contacting Supabase", async () => {
    const invalidFile = new File(["document"], "birth.gif", { type: "image/gif" });

    await expect(
      uploadIdentityDocument(playerId, "birth_certificate", invalidFile),
    ).rejects.toThrow("Format dokumen harus PDF, JPG, atau PNG.");
    expect(mocks.storageFrom).not.toHaveBeenCalled();
  });
});

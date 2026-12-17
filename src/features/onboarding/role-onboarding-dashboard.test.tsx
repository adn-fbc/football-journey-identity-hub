import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RoleOnboardingDashboard } from "./role-onboarding-dashboard";

const mocks = vi.hoisted(() => ({
  createDraft: vi.fn(),
  getDashboard: vi.fn(),
  recordDocument: vi.fn(),
  removeFile: vi.fn(),
  uploadFile: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => (
    <a href={to}>{children}</a>
  ),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    storage: {
      from: vi.fn(() => ({ upload: mocks.uploadFile, remove: mocks.removeFile })),
    },
  },
}));

vi.mock("./onboarding.server", () => ({
  createRoleApplicationDraftServerFn: mocks.createDraft,
  getRoleOnboardingDashboardServerFn: mocks.getDashboard,
  recordRoleApplicationDocumentServerFn: mocks.recordDocument,
  submitRoleApplicationServerFn: vi.fn(),
}));

beforeEach(() => {
  mocks.createDraft.mockReset();
  mocks.createDraft.mockResolvedValue({
    applicationId: "application-1",
    accountIdentityId: "identity-1",
    subjectIdentityId: "identity-1",
    requiredDocuments: [],
  });
  mocks.recordDocument.mockReset();
  mocks.recordDocument.mockResolvedValue({
    recorded: true,
    document: {
      id: "document-1",
      identityId: "identity-1",
      kind: "ktp",
      status: "pending",
      reviewNote: null,
      uploadedAt: "2026-12-16T00:00:00.000Z",
    },
  });
  mocks.removeFile.mockReset();
  mocks.removeFile.mockResolvedValue({ error: null });
  mocks.uploadFile.mockReset();
  mocks.uploadFile.mockResolvedValue({ error: null });
  mocks.getDashboard.mockReset();
  mocks.getDashboard.mockResolvedValue({
    userId: "user-1",
    email: "applicant@example.test",
    emailVerified: true,
    assignedRoles: [],
    accountIdentity: null,
    applications: [],
    organizations: [],
  });
});

describe("role onboarding continue button", () => {
  it("enables for other roles and only requires an organization for org admin", async () => {
    render(<RoleOnboardingDashboard />);

    const continueButton = await screen.findByRole("button", {
      name: "Lanjutkan ke unggahan dokumen",
    });
    fireEvent.change(screen.getByLabelText("Nama sesuai dokumen"), {
      target: { value: "Ayu Putri" },
    });
    fireEvent.change(screen.getByLabelText("Tanggal lahir pemegang akun"), {
      target: { value: "1990-01-01" },
    });
    fireEvent.change(screen.getByLabelText("NIK pemegang akun"), {
      target: { value: "1234567890123456" },
    });

    expect(continueButton).toBeEnabled();

    fireEvent.change(screen.getByLabelText("Peran yang diajukan"), {
      target: { value: "org_admin" },
    });
    expect(continueButton).toBeDisabled();

    fireEvent.change(screen.getByLabelText("Peran yang diajukan"), {
      target: { value: "coach" },
    });
    expect(continueButton).toBeEnabled();
  });

  it("does not collect minor-player identity data in the role onboarding flow", async () => {
    render(<RoleOnboardingDashboard />);

    await screen.findByRole("button", { name: "Lanjutkan ke unggahan dokumen" });
    expect(
      screen.getByText(/Jalur ini hanya memverifikasi pemegang akun dewasa/),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Nama pemain sesuai akta kelahiran")).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Nama sesuai dokumen"), {
      target: { value: "Ayu Putri" },
    });
    fireEvent.change(screen.getByLabelText("Tanggal lahir pemegang akun"), {
      target: { value: "1990-01-01" },
    });
    fireEvent.change(screen.getByLabelText("NIK pemegang akun"), {
      target: { value: "1234567890123456" },
    });
    fireEvent.change(screen.getByLabelText("Peran yang diajukan"), {
      target: { value: "coach" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Lanjutkan ke unggahan dokumen" }));

    await waitFor(() =>
      expect(mocks.createDraft).toHaveBeenCalledWith({
        data: expect.objectContaining({ requestedRole: "coach" }),
      }),
    );
  });

  it("keeps the selected document when React applies the state update", async () => {
    mocks.getDashboard.mockResolvedValueOnce({
      userId: "user-1",
      email: "applicant@example.test",
      emailVerified: true,
      assignedRoles: [],
      accountIdentity: null,
      applications: [
        {
          id: "application-1",
          status: "draft",
          accountIdentityId: "identity-1",
          subjectIdentityId: "identity-1",
          requestedRole: "coach",
          requiredDocuments: [{ kind: "ktp", label: "KTP pemegang akun" }],
          documents: [],
        },
      ],
      organizations: [],
    });

    render(<RoleOnboardingDashboard />);

    const fileInput = await screen.findByLabelText("Pilih KTP pemegang akun");
    fireEvent.change(fileInput, {
      target: { files: [new File(["document"], "ktp.pdf", { type: "application/pdf" })] },
    });

    expect(screen.getByRole("button", { name: "Unggah" })).toBeEnabled();
  });

  it("resumes a needs-revision application and requires a replacement upload", async () => {
    mocks.getDashboard.mockResolvedValueOnce({
      userId: "user-1",
      email: "applicant@example.test",
      emailVerified: true,
      assignedRoles: [],
      accountIdentity: null,
      applications: [
        {
          id: "application-1",
          status: "needs_revision",
          accountIdentityId: "identity-1",
          subjectIdentityId: "identity-1",
          requestedRole: "coach",
          reviewNote: "Mohon unggah dokumen yang terbaca.",
          requiredDocuments: [{ kind: "ktp", label: "KTP pemegang akun" }],
          documents: [
            {
              id: "document-1",
              identityId: "identity-1",
              kind: "ktp",
              status: "needs_revision",
              reviewNote: "Foto tidak terbaca.",
              uploadedAt: "2026-12-16T00:00:00.000Z",
            },
          ],
        },
      ],
      organizations: [],
    });

    render(<RoleOnboardingDashboard />);

    expect(await screen.findByText(/Catatan reviewer: Foto tidak terbaca\./)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Unggah ulang" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Kirim untuk verifikasi" })).toBeDisabled();
  });

  it("uploads a document when crypto.randomUUID is unavailable", async () => {
    mocks.getDashboard.mockResolvedValueOnce({
      userId: "user-1",
      email: "applicant@example.test",
      emailVerified: true,
      assignedRoles: [],
      accountIdentity: null,
      applications: [
        {
          id: "application-1",
          status: "draft",
          accountIdentityId: "identity-1",
          subjectIdentityId: "identity-1",
          requestedRole: "coach",
          requiredDocuments: [{ kind: "ktp", label: "KTP pemegang akun" }],
          documents: [],
        },
      ],
      organizations: [],
    });

    const uuidDescriptor = Object.getOwnPropertyDescriptor(globalThis.crypto, "randomUUID");
    Object.defineProperty(globalThis.crypto, "randomUUID", {
      configurable: true,
      value: undefined,
    });

    try {
      render(<RoleOnboardingDashboard />);

      const fileInput = await screen.findByLabelText("Pilih KTP pemegang akun");
      fireEvent.change(fileInput, {
        target: { files: [new File(["document"], "ktp.pdf", { type: "application/pdf" })] },
      });
      fireEvent.click(screen.getByRole("button", { name: "Unggah" }));

      await waitFor(() =>
        expect(mocks.recordDocument).toHaveBeenCalledWith({
          data: expect.objectContaining({
            storagePath: expect.stringMatching(
              /^user-1\/application-1\/ktp\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.pdf$/,
            ),
          }),
        }),
      );
    } finally {
      if (uuidDescriptor) {
        Object.defineProperty(globalThis.crypto, "randomUUID", uuidDescriptor);
      } else {
        Reflect.deleteProperty(globalThis.crypto, "randomUUID");
      }
    }
  });
});

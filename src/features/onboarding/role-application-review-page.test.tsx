import type { ReactNode } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RoleApplicationReviewPage } from "./role-application-review-page";

const mocks = vi.hoisted(() => ({
  decide: vi.fn(),
  getDocumentUrl: vi.fn(),
  getQueue: vi.fn(),
  reviewDocument: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    children,
    ...props
  }: { to: string; children: ReactNode } & Record<string, unknown>) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("./onboarding.server", () => ({
  decideRoleApplicationServerFn: mocks.decide,
  getRoleApplicationDocumentUrlServerFn: mocks.getDocumentUrl,
  getRoleApplicationReviewQueueServerFn: mocks.getQueue,
  reviewRoleApplicationDocumentServerFn: mocks.reviewDocument,
}));

const application = {
  id: "application-1",
  applicantUserId: "applicant-1",
  accountIdentityId: "identity-1",
  subjectIdentityId: "identity-1",
  requestedRole: "coach",
  status: "submitted",
  reviewNote: null,
  createdAt: "2026-12-16T00:00:00.000Z",
  submittedAt: "2026-12-16T00:00:00.000Z",
  hasLinkedPlayer: false,
  accountIdentity: {
    fullName: "Ayu Putri",
    maskedNationalId: "************1234",
    verificationStatus: "pending",
  },
  subjectKind: "account",
  documents: [
    {
      id: "document-ktp",
      identityId: "identity-1",
      kind: "ktp",
      fileName: "ktp.pdf",
      fileSize: 1024,
      mimeType: "application/pdf",
      status: "pending",
      reviewNote: null,
      uploadedAt: "2026-12-16T00:01:00.000Z",
    },
    {
      id: "document-license",
      identityId: "identity-1",
      kind: "coach_license",
      fileName: "license.pdf",
      fileSize: 1024,
      mimeType: "application/pdf",
      status: "pending",
      reviewNote: null,
      uploadedAt: "2026-12-16T00:02:00.000Z",
    },
  ],
};

beforeEach(() => {
  mocks.decide.mockReset().mockResolvedValue({ decision: "approved" });
  mocks.getDocumentUrl.mockReset().mockResolvedValue({ signedUrl: "https://example.test/signed" });
  mocks.getQueue.mockReset().mockResolvedValue({
    reviewerUserId: "reviewer-1",
    applications: [
      { ...application, documents: application.documents.map((document) => ({ ...document })) },
    ],
  });
  mocks.reviewDocument.mockReset().mockResolvedValue({ decision: "verified" });
});

describe("role application review page", () => {
  it("keeps approval disabled until every required latest document is verified", async () => {
    render(<RoleApplicationReviewPage />);

    const approveButton = await screen.findByRole("button", { name: "Setujui dan aktifkan role" });
    expect(screen.getByText(/Ayu Putri/)).toBeInTheDocument();
    expect(approveButton).toBeDisabled();

    mocks.getQueue.mockResolvedValueOnce({
      reviewerUserId: "reviewer-1",
      applications: [
        {
          ...application,
          documents: application.documents.map((document) => ({ ...document, status: "verified" })),
        },
      ],
    });
    fireEvent.click(screen.getByRole("button", { name: "Muat ulang" }));

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Setujui dan aktifkan role" })).toBeEnabled(),
    );
  });

  it("blocks reviewer actions on their own application", async () => {
    mocks.getQueue.mockResolvedValue({
      reviewerUserId: "applicant-1",
      applications: [{ ...application, applicantUserId: "applicant-1" }],
    });

    render(<RoleApplicationReviewPage />);

    expect(
      await screen.findByText("Reviewer tidak dapat memeriksa pengajuannya sendiri."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Setujui dan aktifkan role" })).toBeDisabled();
  });

  it("sends document verification through the server action", async () => {
    render(<RoleApplicationReviewPage />);

    const verifyButtons = await screen.findAllByRole("button", { name: "Verifikasi" });
    fireEvent.click(verifyButtons[0]!);

    await waitFor(() =>
      expect(mocks.reviewDocument).toHaveBeenCalledWith({
        data: { documentId: "document-ktp", decision: "verified" },
      }),
    );
  });
});

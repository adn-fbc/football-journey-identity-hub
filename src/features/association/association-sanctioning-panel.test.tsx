import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AssociationSanctioningPanel } from "./association-sanctioning-panel";

const mocks = vi.hoisted(() => ({
  useRole: vi.fn(),
  getSnapshot: vi.fn(),
  submitRequest: vi.fn(),
  decideRequest: vi.fn(),
}));

vi.mock("@/lib/role-context", () => ({ useRole: mocks.useRole }));
vi.mock("@/data/association-sanction-repository", () => ({
  getAssociationSanctionSnapshot: mocks.getSnapshot,
  submitCompetitionSanctionRequest: mocks.submitRequest,
  decideCompetitionSanctionRequest: mocks.decideRequest,
}));

const organizerSnapshot = {
  associationName: "PSSI Sulawesi Selatan",
  competitions: [
    {
      id: "competition-1",
      name: "Sulsel Cup",
      season: "2026",
      associationSanctionStatus: "pending" as const,
    },
  ],
  requests: [],
  events: [],
};

const reviewerSnapshot = {
  associationName: "PSSI Sulawesi Selatan",
  competitions: [],
  requests: [
    {
      id: "request-1",
      competitionId: "competition-1",
      competitionName: "Sulsel Cup",
      season: "2026",
      status: "pending" as const,
      submittedAt: "2026-12-15T10:00:00.000Z",
      decidedAt: null,
      decisionNote: null,
    },
  ],
  events: [],
};

describe("AssociationSanctioningPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSnapshot.mockResolvedValue(organizerSnapshot);
    mocks.submitRequest.mockResolvedValue(undefined);
    mocks.decideRequest.mockResolvedValue(undefined);
  });

  it("submits a sanction request for an organizer-owned competition", async () => {
    mocks.useRole.mockReturnValue({
      role: "competition_organizer",
      authenticated: true,
      ready: true,
    });

    render(<AssociationSanctioningPanel />);

    fireEvent.click(await screen.findByRole("button", { name: "Request sanction" }));

    await waitFor(() =>
      expect(mocks.submitRequest).toHaveBeenCalledWith("competition-1"),
    );
  });

  it("requires a reason and submits reviewer decisions", async () => {
    mocks.useRole.mockReturnValue({ role: "association", authenticated: true, ready: true });
    mocks.getSnapshot.mockResolvedValue(reviewerSnapshot);

    render(<AssociationSanctioningPanel />);

    fireEvent.change(await screen.findByLabelText("Alasan penolakan Sulsel Cup"), {
      target: { value: "Dokumen belum lengkap" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Decline" }));
    fireEvent.click(await screen.findByRole("button", { name: "Decline request" }));

    await waitFor(() =>
      expect(mocks.decideRequest).toHaveBeenCalledWith(
        "request-1",
        "rejected",
        "Dokumen belum lengkap",
      ),
    );
  });
});
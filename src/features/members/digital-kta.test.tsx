import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
  useParams: () => ({ memberId: "40444444-4444-4444-4444-444444444444" }),
}));

vi.mock("@/lib/role-context", () => ({
  useRole: () => ({ role: "association" }),
}));

vi.mock("@/data/association-member-repository", () => ({
  getAssociationMemberDetail: vi.fn().mockResolvedValue({
    id: "40444444-4444-4444-4444-444444444444",
    memberNumber: "APSSI-00000001",
    primaryRole: "coach",
    membershipStatus: "active",
    validFrom: "2026-01-01",
    validUntil: "2027-01-01",
    organizationId: null,
    organizationName: null,
    fullName: "Synthetic Association Member",
    footballId: null,
    ktaStatus: "active",
    ktaValidUntil: "2027-01-01",
    verificationCode: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  }),
}));

import { DigitalKta } from "@/features/members/digital-kta";

describe("DigitalKta", () => {
  it("renders the official member card and verification context for association users", async () => {
    render(<DigitalKta />);

    expect(await screen.findByText("Digital KTA")).toBeInTheDocument();
    expect(
      screen.getByText("Official digital membership identity and verification status."),
    ).toBeInTheDocument();
    expect(screen.getByText("Verification code")).toBeInTheDocument();
    expect(screen.getAllByText("APSSI-00000001").length).toBeGreaterThan(0);
    expect(screen.getAllByText("active").length).toBeGreaterThan(0);
  });
});

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
  useParams: () => ({ reviewId: "40444444-4444-4444-4444-444444444444" }),
}));

vi.mock("@/lib/role-context", () => ({
  useRole: () => ({ role: "association" }),
}));

vi.mock("@/data/association-member-repository", () => ({
  getAssociationMemberDetail: vi.fn().mockResolvedValue({
    id: "40444444-4444-4444-4444-444444444444",
    memberNumber: "APSSI-00000001",
    primaryRole: "coach",
    membershipStatus: "pending",
    validFrom: null,
    validUntil: null,
    organizationId: null,
    organizationName: null,
    fullName: "Synthetic Association Member",
    footballId: null,
    ktaStatus: null,
    ktaValidUntil: null,
    verificationCode: null,
  }),
  decideAssociationMember: vi.fn().mockResolvedValue("active"),
}));

import { MembershipReviewDetail } from "@/features/members/membership-review-detail";

describe("MembershipReviewDetail", () => {
  it("renders the review detail workflow for association users", async () => {
    render(<MembershipReviewDetail />);

    expect(await screen.findByText("Membership review detail")).toBeInTheDocument();
    expect(screen.getByText("Synthetic Association Member")).toBeInTheDocument();
    expect(screen.getByText("Approve")).toBeInTheDocument();
    expect(screen.getByText("Reject")).toBeInTheDocument();
  });
});

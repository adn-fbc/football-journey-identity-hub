import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
}));

vi.mock("@/lib/role-context", () => ({
  useRole: () => ({ role: "association" }),
}));

vi.mock("@/data/association-member-repository", () => ({
  listAssociationMembers: vi.fn().mockResolvedValue([]),
}));

import { MembershipReviewQueue } from "@/features/members/membership-review-queue";

describe("MembershipReviewQueue", () => {
  it("renders the review queue for association users", async () => {
    render(<MembershipReviewQueue />);

    expect(await screen.findByText("Membership review")).toBeInTheDocument();
    expect(screen.getByText("Current review scope")).toBeInTheDocument();
    expect(screen.getByText("Open reviews")).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText("Search member name, Member Number or Review ID"),
    ).toBeInTheDocument();
  });
});

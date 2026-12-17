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

import { MemberDirectory } from "@/features/members/member-directory";

describe("MemberDirectory", () => {
  it("renders the unified member directory scoped to the Association", async () => {
    render(<MemberDirectory />);

    expect(await screen.findByText("Member directory")).toBeInTheDocument();
    expect(screen.getByText("Current scope")).toBeInTheDocument();
    expect(screen.getByText("APSSI South Sulawesi")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Search member name or Member Number")).toBeInTheDocument();
    expect(screen.getByText("Active filters")).toBeInTheDocument();
    expect(screen.getByText(/Showing/i)).toBeInTheDocument();
  });
});

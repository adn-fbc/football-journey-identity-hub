import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: mocks.rpc },
}));

import {
  decideAssociationMember,
  getAssociationMemberDetail,
  listAssociationMembers,
} from "./association-member-repository";

const memberRow = {
  id: "40444444-4444-4444-4444-444444444444",
  member_number: "APSSI-00000001",
  primary_role: "coach",
  membership_status: "pending",
  valid_from: "2026-12-17",
  valid_until: "2027-12-17",
  organization_id: null,
  organization_name: null,
  full_name: "Synthetic Member",
  football_id: null,
  kta_status: null,
};

describe("association member repository", () => {
  beforeEach(() => mocks.rpc.mockReset());

  it("maps and filters member directory RPC rows", async () => {
    mocks.rpc.mockResolvedValue({ data: [memberRow], error: null });

    await expect(
      listAssociationMembers({ search: "  APSSI  ", status: "pending", limit: 50 }),
    ).resolves.toEqual([
      {
        id: memberRow.id,
        memberNumber: "APSSI-00000001",
        primaryRole: "coach",
        membershipStatus: "pending",
        validFrom: "2026-12-17",
        validUntil: "2027-12-17",
        organizationId: null,
        organizationName: null,
        fullName: "Synthetic Member",
        footballId: null,
        ktaStatus: null,
      },
    ]);

    expect(mocks.rpc).toHaveBeenCalledWith("list_association_members", {
      _search: "APSSI",
      _status_filter: "pending",
      _limit: 50,
    });
  });

  it("passes member decisions to the RPC", async () => {
    mocks.rpc.mockResolvedValue({ data: "active", error: null });

    await expect(
      decideAssociationMember(memberRow.id, "approved", "Evidence verified"),
    ).resolves.toBe("active");

    expect(mocks.rpc).toHaveBeenCalledWith("decide_association_member", {
      _member_id: memberRow.id,
      _decision: "approved",
      _review_note: "Evidence verified",
    });
  });

  it("maps member detail and KTA fields", async () => {
    mocks.rpc.mockResolvedValue({
      data: [
        {
          ...memberRow,
          kta_status: "active",
          kta_valid_until: "2027-12-17T00:00:00Z",
          verification_code: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        },
      ],
      error: null,
    });

    await expect(getAssociationMemberDetail(memberRow.id)).resolves.toMatchObject({
      id: memberRow.id,
      ktaStatus: "active",
      ktaValidUntil: "2027-12-17T00:00:00Z",
      verificationCode: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    });
  });

  it("returns null when the member is outside the authorized scope", async () => {
    mocks.rpc.mockResolvedValue({ data: [], error: null });

    await expect(getAssociationMemberDetail(memberRow.id)).resolves.toBeNull();
  });
});

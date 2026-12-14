import { describe, expect, it } from "vitest";
import { DISCOVERABLE_PLAYERS, SCOUT_PROFILES } from "@/data/scouting-mock";
import {
  canApproveContactRequest,
  canSearchForTalents,
  canViewGuardianScoutingLog,
  canViewScoutedPlayer,
} from "@/lib/scouting-access";

describe("scouting access", () => {
  it("allows only verified scouts to search discoverable players", () => {
    const scout = SCOUT_PROFILES[0]!;
    const player = DISCOVERABLE_PLAYERS[0]!;

    expect(canSearchForTalents("scout", scout)).toBe(true);
    expect(canSearchForTalents("parent", scout)).toBe(false);
    expect(canSearchForTalents("scout", { ...scout, verified: false })).toBe(false);
    expect(canViewScoutedPlayer("scout", player)).toBe(true);
    expect(canViewScoutedPlayer("scout", { ...player, scoutDiscoverable: false })).toBe(false);
  });

  it("requires guardian and club approval in order and scopes guardian logs", () => {
    const request = {
      id: "contact-request-test",
      scoutId: "scout-psm-bambang",
      scoutName: "Bambang Pamungkas",
      scoutOrg: "PSM Youth Scouting Department",
      playerId: "p-123",
      playerName: "Muhammad Rizky Pratama",
      guardianId: "g-1",
      organizationId: "garuda",
      purpose: "Undangan observasi latihan resmi",
      status: "pending_guardian" as const,
      createdAt: "2027-02-15T11:20:00+08:00",
    };

    expect(canApproveContactRequest("parent", request, "g-1")).toBe(true);
    expect(canApproveContactRequest("parent", request, "g-other")).toBe(false);
    expect(canApproveContactRequest("org_admin", request, "garuda")).toBe(false);
    expect(canViewGuardianScoutingLog("parent", "g-1", request.guardianId)).toBe(true);
    expect(canViewGuardianScoutingLog("scout", "g-1", request.guardianId)).toBe(false);
  });
});

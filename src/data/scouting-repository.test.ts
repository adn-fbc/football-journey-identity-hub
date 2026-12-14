import { describe, expect, it } from "vitest";
import {
  decideContactRequest,
  getContactRequestsForGuardian,
  getDiscoverablePlayers,
  getWatchlist,
  sendContactRequest,
  toggleWatchlist,
} from "@/data/scouting-repository";

describe("scouting repository", () => {
  it("returns only opted-in players and never includes personal contact details", () => {
    expect(getDiscoverablePlayers()).toEqual([]);
    const players = getDiscoverablePlayers({ scoutId: "scout-psm-bambang" });
    expect(players.map((player) => player.name)).toContain("Muhammad Rizky Pratama");
    expect(players.every((player) => player.scoutDiscoverable)).toBe(true);
    expect(players[0]).not.toHaveProperty("phone");
    expect(players[0]).not.toHaveProperty("email");
    expect(
      getDiscoverablePlayers({ scoutId: "scout-psm-bambang", search: "not discoverable" }),
    ).toEqual([]);
  });

  it("toggles the verified scout watchlist without admitting hidden players", () => {
    expect(getWatchlist("scout-psm-bambang").map((player) => player.playerId)).toContain("p-123");
    expect(toggleWatchlist("scout-psm-bambang", "p-123")).toMatchObject({
      ok: true,
      watching: false,
    });
    expect(toggleWatchlist("scout-psm-bambang", "p-123")).toMatchObject({
      ok: true,
      watching: true,
    });
    expect(toggleWatchlist("unknown-scout", "p-123")).toMatchObject({
      ok: false,
      reason: "scout_not_verified",
    });
    expect(toggleWatchlist("scout-psm-bambang", "hidden-player")).toMatchObject({
      ok: false,
      reason: "player_not_discoverable",
    });
  });

  it("requires guardian approval followed by club approval before contact is opened", () => {
    const result = sendContactRequest({
      scoutId: "scout-psm-bambang",
      playerId: "p-123",
      purpose: "Undangan observasi sesi latihan",
    });
    expect(result).toMatchObject({ ok: true, request: { status: "pending_guardian" } });
    if (!result.ok) throw new Error("Expected a contact request to be sent");
    const request = result.request;
    expect(request).not.toHaveProperty("guardianId");
    expect(request).not.toHaveProperty("organizationId");
    expect(getContactRequestsForGuardian("g-1")).toContainEqual(
      expect.objectContaining({ id: request.id }),
    );
    expect(
      sendContactRequest({
        scoutId: "scout-psm-bambang",
        playerId: "p-123",
        purpose: "Permintaan kedua untuk observasi",
      }),
    ).toMatchObject({ ok: false, reason: "request_already_pending" });

    expect(decideContactRequest(request.id, "parent", true, "g-1")).toMatchObject({
      ok: true,
      request: { status: "pending_club" },
    });
    expect(decideContactRequest(request.id, "org_admin", true, "another-club")).toMatchObject({
      ok: false,
      reason: "forbidden",
    });
    expect(decideContactRequest(request.id, "org_admin", true, "garuda")).toMatchObject({
      ok: true,
      request: { status: "approved" },
    });
    expect(decideContactRequest(request.id, "scout", true)).toMatchObject({
      ok: false,
      reason: "forbidden",
    });
  });
});

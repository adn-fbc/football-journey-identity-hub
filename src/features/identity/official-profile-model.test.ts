import { describe, expect, it } from "vitest";
import {
  getOfficialProfileSnapshot,
  verifyPlayerEligibility,
  type OfficialRole,
} from "@/features/identity/official-profile-model";

describe("official profile model", () => {
  it.each<OfficialRole>(["referee", "scout", "competition_organizer", "association"])(
    "returns a credential passport for %s",
    (role) => {
      const snapshot = getOfficialProfileSnapshot(role);

      expect(snapshot.role).toBe(role);
      expect(snapshot.name).not.toBe("");
      expect(snapshot.footballId).toMatch(/^IDN-OFF-\d{4}-\d{6}$/);
      expect(snapshot.title).not.toBe("");
      expect(snapshot.organization).not.toBe("");
      expect(snapshot.licenseNumber).not.toBe("");
      expect(["active", "verified", "pending"]).toContain(snapshot.licenseStatus);
      expect(snapshot.validUntil).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(snapshot.activeAssignments.length).toBeGreaterThan(0);
      expect(snapshot.accreditations.length).toBeGreaterThan(0);
    },
  );

  it("verifies a player by Football ID or name using current identity and eligibility data", () => {
    const byFootballId = verifyPlayerEligibility("IDN-FB-2016-000123");
    const byName = verifyPlayerEligibility("Muhammad Rizky");

    expect(byFootballId.found).toBe(true);
    expect(byName.found).toBe(true);
    if (!byFootballId.found || !byName.found) return;

    expect(byFootballId.player.id).toBe("p-123");
    expect(byName.player.footballId).toBe("IDN-FB-2016-000123");
    expect(byFootballId.player.birthYear).toBe(2016);
    expect(byFootballId.player.ageCategory).toBe("U10");
    expect(byFootballId.player.organization).toBe("SSB Garuda Makassar");
    expect(byFootballId.player.relationshipStatus).toBe("active");
    expect(byFootballId.checks.identityVerified).toBe(true);
    expect(byFootballId.checks.guardianConsent).toBe(true);
    expect(byFootballId.checks.disciplinaryClear).toBe(true);
    expect(byFootballId.eligible).toBe(true);
  });

  it("returns a not-found result for an empty or unknown query", () => {
    expect(verifyPlayerEligibility(" ").found).toBe(false);
    expect(verifyPlayerEligibility("not a player").found).toBe(false);
  });

  it("flags a player without active match-play guardian consent as not eligible", () => {
    const result = verifyPlayerEligibility("IDN-FB-2018-000125");

    expect(result.found).toBe(true);
    if (!result.found) return;

    expect(result.checks.guardianConsent).toBe(false);
    expect(result.eligible).toBe(false);
  });
});

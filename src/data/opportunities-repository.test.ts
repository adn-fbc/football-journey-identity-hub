import { describe, expect, it } from "vitest";
import {
  decideGuardianApproval,
  getApplicationsForHost,
  getApplicationsForPlayer,
  getOpportunities,
  submitApplication,
} from "@/data/opportunities-repository";

describe("opportunities repository", () => {
  it("lists fictional trials and supports type filtering", () => {
    expect(getOpportunities().map((opportunity) => opportunity.title)).toEqual([
      "Seleksi Terbuka Elite Pro Academy U-14 Makassar",
      "Beasiswa Pelatihan Intensif SSB Garuda 2027",
      "Talent Camp Usia Dini Sulsel",
    ]);
    expect(getOpportunities({ type: "scholarship" })).toHaveLength(1);
    expect(getOpportunities({ ageCategory: "U14" })).toHaveLength(1);
  });

  it("holds an eligible minor application until guardian approval, then exposes only shared profile sections to its host", () => {
    const result = submitApplication({
      opportunityId: "opportunity-garuda-scholarship-2027",
      playerId: "player-tdd-application",
      playerName: "Pemain Uji Makassar",
      footballId: "FID-TDD-2027",
      guardianId: "guardian-tdd-1",
      birthYear: 2015,
      sharedSections: ["football_profile", "development_summary"],
    });
    expect(result).toMatchObject({
      ok: true,
      application: { status: "awaiting_guardian_approval", guardianApproved: false },
    });
    if (!result.ok) throw new Error("Expected application to be created");

    expect(getApplicationsForPlayer("player-tdd-application")).toHaveLength(1);
    expect(
      getApplicationsForHost("garuda").some(
        (application) => application.id === result.application.id,
      ),
    ).toBe(false);
    expect(
      decideGuardianApproval(result.application.id, true, "guardian-someone-else"),
    ).toMatchObject({
      ok: false,
      reason: "forbidden",
    });

    expect(decideGuardianApproval(result.application.id, true, "guardian-tdd-1")).toMatchObject({
      ok: true,
      application: { status: "under_review", guardianApproved: true },
    });
    expect(getApplicationsForHost("garuda")).toContainEqual(
      expect.objectContaining({
        id: result.application.id,
        sharedSections: ["football_profile", "development_summary"],
      }),
    );
    expect(
      getApplicationsForHost("garuda").find(
        (application) => application.id === result.application.id,
      ),
    ).not.toHaveProperty("guardianId");
    expect(getApplicationsForHost("another-host")).toEqual([]);
  });

  it("rejects ineligible players and does not surface a guardian-declined application to a host", () => {
    expect(
      submitApplication({
        opportunityId: "opportunity-epa-u14-makassar",
        playerId: "player-out-of-range",
        playerName: "Pemain Di Luar Usia",
        footballId: "FID-OUT-AGE",
        guardianId: "guardian-tdd-2",
        birthYear: 2016,
        sharedSections: ["football_profile"],
      }),
    ).toMatchObject({ ok: false, reason: "not_eligible" });

    const result = submitApplication({
      opportunityId: "opportunity-garuda-scholarship-2027",
      playerId: "player-guardian-declines",
      playerName: "Pemain Batal",
      footballId: "FID-DECLINE",
      guardianId: "guardian-tdd-3",
      birthYear: 2015,
      sharedSections: ["football_profile"],
    });
    if (!result.ok) throw new Error("Expected application to be created");
    expect(decideGuardianApproval(result.application.id, false, "guardian-tdd-3")).toMatchObject({
      ok: true,
      application: { status: "declined", guardianApproved: false },
    });
    expect(
      getApplicationsForHost("garuda").some(
        (application) => application.id === result.application.id,
      ),
    ).toBe(false);
  });
});

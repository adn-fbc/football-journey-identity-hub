import { describe, expect, it } from "vitest";
import { getConsentApprovedProspects, type ScoutOverviewProspect } from "./scout-overview-access";

describe("scout overview privacy", () => {
  it("shows only prospects with both guardian approval and scouting visibility enabled", () => {
    const prospects: ScoutOverviewProspect[] = [
      {
        id: "visible",
        name: "Alya Putri",
        position: "Midfielder",
        ageGroup: "U13",
        guardianApproved: true,
        scoutingVisible: true,
      },
      {
        id: "no-approval",
        name: "Hidden One",
        position: "Forward",
        ageGroup: "U13",
        guardianApproved: false,
        scoutingVisible: true,
      },
      {
        id: "opted-out",
        name: "Hidden Two",
        position: "Defender",
        ageGroup: "U15",
        guardianApproved: true,
        scoutingVisible: false,
      },
    ];
    expect(getConsentApprovedProspects(prospects).map((prospect) => prospect.id)).toEqual([
      "visible",
    ]);
  });
});

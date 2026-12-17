import { describe, expect, it } from "vitest";
import { COACH_LICENCES } from "@/data/coach-platform-mock";
import {
  canManageCoachPassport,
  canViewCoachCareer,
  canViewCoachLicence,
} from "@/lib/coach-platform-access";

describe("coach platform access", () => {
  it("keeps career history and private licences with their Football ID owner", () => {
    const privateLicence = COACH_LICENCES.find((licence) => licence.visibility === "private")!;

    expect(
      canViewCoachCareer({ role: "coach", coachFootballId: "coach-budi-001" }, "coach-budi-001"),
    ).toBe(true);
    expect(
      canViewCoachCareer({ role: "coach", coachFootballId: "coach-other-001" }, "coach-budi-001"),
    ).toBe(false);
    expect(
      canViewCoachLicence({ role: "coach", coachFootballId: "coach-other-001" }, privateLicence),
    ).toBe(false);
    expect(
      canManageCoachPassport(
        { role: "coach", coachFootballId: "coach-other-001" },
        "coach-budi-001",
      ),
    ).toBe(false);
  });

  it("allows a public licence to be viewed without granting passport management", () => {
    const publicLicence = COACH_LICENCES.find((licence) => licence.visibility === "public")!;

    expect(canViewCoachLicence({ role: "scout" }, publicLicence)).toBe(true);
    expect(canManageCoachPassport({ role: "scout" }, "coach-budi-001")).toBe(false);
  });
});

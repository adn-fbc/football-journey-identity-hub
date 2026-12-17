import { describe, expect, it } from "vitest";
import {
  listCoachLicences,
  listCoachingHistory,
  updateCoachLicenceVisibility,
} from "@/data/coach-platform-repository";

describe("coach platform repository", () => {
  it("returns only owner-visible passport data and hides private licences from other viewers", () => {
    const owner = { role: "coach" as const, coachFootballId: "coach-budi-001" };
    const otherCoach = { role: "coach" as const, coachFootballId: "coach-other-001" };

    expect(listCoachLicences(owner, "coach-budi-001")).toHaveLength(2);
    expect(
      listCoachLicences(otherCoach, "coach-budi-001").every(
        (licence) => licence.visibility === "public",
      ),
    ).toBe(true);
    expect(listCoachingHistory(otherCoach, "coach-budi-001")).toEqual([]);
  });

  it("lets the Football ID owner update licence visibility only", () => {
    const owner = { role: "coach" as const, coachFootballId: "coach-budi-001" };
    const otherCoach = { role: "coach" as const, coachFootballId: "coach-other-001" };

    expect(updateCoachLicenceVisibility(otherCoach, "licence-pssi-c", "public")).toMatchObject({
      ok: false,
      reason: "forbidden",
    });
    expect(updateCoachLicenceVisibility(owner, "licence-pssi-c", "public")).toMatchObject({
      ok: true,
      licence: { visibility: "public" },
    });
  });
});

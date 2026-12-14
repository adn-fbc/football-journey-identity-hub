import { describe, expect, it } from "vitest";
import { getDevelopmentSnapshot, updateDevelopmentEvaluation } from "@/data/development-repository";

describe("development repository", () => {
  it("returns the private snapshot only to its player, consented guardian, and active coach", () => {
    expect(getDevelopmentSnapshot({ role: "player", playerId: "p-123" }, "p-123")?.playerName).toBe(
      "Muhammad Rizky Pratama",
    );
    expect(
      getDevelopmentSnapshot({ role: "parent", guardianId: "g-1" }, "p-123")?.seasonReview,
    ).toBeTruthy();
    expect(
      getDevelopmentSnapshot({ role: "coach", coachName: "Coach Budi Santoso" }, "p-123"),
    ).toBeTruthy();
    expect(getDevelopmentSnapshot({ role: "scout" }, "p-123")).toBeUndefined();
  });

  it("allows an active team coach to save or publish an evaluation, but denies read-only roles", () => {
    const evaluation = {
      quarter: "2027-Q1",
      scores: { technical: 4, tactical: 3, physical: 4, social: 5 },
    };

    expect(
      updateDevelopmentEvaluation(
        { role: "coach", coachName: "Coach Budi Santoso" },
        "p-123",
        evaluation,
        "published",
      ),
    ).toMatchObject({ ok: true, status: "published" });
    expect(
      updateDevelopmentEvaluation(
        { role: "parent", guardianId: "g-1" },
        "p-123",
        evaluation,
        "draft",
      ),
    ).toMatchObject({ ok: false });
    expect(
      updateDevelopmentEvaluation(
        { role: "scout", explicitConsent: true },
        "p-123",
        evaluation,
        "published",
      ),
    ).toMatchObject({ ok: false });
  });
});

import { describe, expect, it } from "vitest";
import { canEditDevelopment, canViewDevelopment } from "@/lib/development-access";

describe("development access", () => {
  it("limits player access to the player's own development record", () => {
    expect(canViewDevelopment({ role: "player", playerId: "p-123" }, "p-123")).toBe(true);
    expect(canViewDevelopment({ role: "player", playerId: "p-124" }, "p-123")).toBe(false);
  });

  it("requires a verified guardian relationship and explicit development consent", () => {
    expect(
      canViewDevelopment({ role: "parent", guardianId: "g-1", explicitConsent: true }, "p-123"),
    ).toBe(true);
    expect(canViewDevelopment({ role: "parent", guardianId: "g-1" }, "p-123")).toBe(false);
    expect(
      canViewDevelopment({ role: "parent", guardianId: "unknown", explicitConsent: true }, "p-123"),
    ).toBe(false);
  });

  it("limits coaches to active assigned teams and never allows them to publish for another team", () => {
    const assignedCoach = { role: "coach", coachName: "Coach Budi Santoso" } as const;
    expect(canViewDevelopment(assignedCoach, "p-123")).toBe(true);
    expect(canEditDevelopment(assignedCoach, "p-123")).toBe(true);
    expect(canViewDevelopment({ role: "coach", coachName: "Coach Tidak Terdaftar" }, "p-123")).toBe(
      false,
    );
    expect(canEditDevelopment({ role: "coach", coachName: "Coach Budi Santoso" }, "p-142")).toBe(
      false,
    );
  });

  it("denies scouts by default and allows only explicit, read-only sharing", () => {
    const scout = { role: "scout" } as const;
    expect(canViewDevelopment(scout, "p-123")).toBe(false);
    expect(canViewDevelopment({ ...scout, explicitConsent: true }, "p-123")).toBe(true);
    expect(canEditDevelopment({ ...scout, explicitConsent: true }, "p-123")).toBe(false);
  });
});

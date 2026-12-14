import { describe, expect, it } from "vitest";
import { listDrills, listTrainingSessions, saveTrainingSession } from "@/data/training-repository";

describe("training repository", () => {
  it("returns family schedule projections without internal coach notes", () => {
    const sessions = listTrainingSessions({ role: "parent", guardianId: "g-1" });

    expect(sessions.length).toBeGreaterThan(0);
    expect(sessions[0]).not.toHaveProperty("coachNotes");
    expect(listTrainingSessions({ role: "player", playerId: "p-123" })[0]).not.toHaveProperty(
      "coachNotes",
    );
  });

  it("keeps the drill library and internal notes available to authorized staff", () => {
    const sessions = listTrainingSessions({ role: "coach", coachName: "Coach Budi Santoso" });
    const drills = listDrills(
      { role: "coach", coachName: "Coach Budi Santoso" },
      { ageGroup: "U10" },
    );

    expect(sessions[0]?.coachNotes).toBeTruthy();
    expect(drills.length).toBeGreaterThan(0);
    expect(drills.every((drill) => drill.ageGroup === "U10")).toBe(true);
    expect(listDrills({ role: "parent", guardianId: "g-1" })).toEqual([]);
  });

  it("allows only authorized staff to add a training session", () => {
    const session = {
      id: "test-created-session",
      orgId: "garuda",
      teamId: "garuda-u10",
      coachName: "Coach Budi Santoso",
      title: "Sesi TDD",
      scheduledAt: "2027-03-03T16:00:00",
      venue: "Lapangan Hasanuddin, Makassar",
      durationMin: 60,
      drills: [],
      coachNotes: "Rencana latihan internal",
      status: "draft" as const,
    };

    expect(saveTrainingSession({ role: "parent", guardianId: "g-1" }, session)).toMatchObject({
      ok: false,
    });
    expect(
      saveTrainingSession({ role: "coach", coachName: "Coach Budi Santoso" }, session),
    ).toMatchObject({ ok: true });
  });
});

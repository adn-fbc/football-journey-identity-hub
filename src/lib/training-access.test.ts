import { describe, expect, it } from "vitest";
import type { TrainingSession } from "@/data/training-mock";
import { canEditTrainingSession, canViewTrainingSession } from "@/lib/training-access";

const session: TrainingSession = {
  id: "test-session",
  orgId: "garuda",
  teamId: "garuda-u10",
  coachName: "Coach Budi Santoso",
  title: "Latihan kombinasi U10",
  scheduledAt: "2027-03-01T16:00:00",
  venue: "Lapangan Hasanuddin, Makassar",
  durationMin: 75,
  drills: [],
  coachNotes: "Catatan internal pelatih",
  status: "scheduled",
};

describe("training access", () => {
  it("shows the assigned session to a player and registered guardian without granting edit access", () => {
    expect(canViewTrainingSession({ role: "player", playerId: "p-123" }, session)).toBe(true);
    expect(canViewTrainingSession({ role: "parent", guardianId: "g-1" }, session)).toBe(true);
    expect(canEditTrainingSession({ role: "player", playerId: "p-123" }, session)).toBe(false);
    expect(canEditTrainingSession({ role: "parent", guardianId: "g-1" }, session)).toBe(false);
  });

  it("allows an assigned coach and owning organization admin to edit", () => {
    expect(
      canEditTrainingSession({ role: "coach", coachName: "Coach Budi Santoso" }, session),
    ).toBe(true);
    expect(canEditTrainingSession({ role: "org_admin", organizationId: "garuda" }, session)).toBe(
      true,
    );
  });

  it("denies unassigned staff, other organizations, and unrelated players", () => {
    expect(
      canViewTrainingSession({ role: "coach", coachName: "Coach Tidak Terdaftar" }, session),
    ).toBe(false);
    expect(canEditTrainingSession({ role: "org_admin", organizationId: "phinisi" }, session)).toBe(
      false,
    );
    expect(canViewTrainingSession({ role: "player", playerId: "p-142" }, session)).toBe(false);
  });
});

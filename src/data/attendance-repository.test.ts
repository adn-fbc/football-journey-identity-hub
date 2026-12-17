import { describe, expect, it } from "vitest";
import {
  calculateAttendanceSummary,
  calculateTeamAttendanceRate,
  getAttendanceAbsenceNotices,
  guardianSelfCheckIn,
  playerSelfCheckIn,
  reportGuardianAbsence,
  saveCoachAttendance,
} from "./repository";

describe("attendance repository", () => {
  it("stores coach roster marks with the coach actor and submission timestamp", () => {
    const recordedAt = "2027-02-14T15:55:00.000Z";
    const result = saveCoachAttendance({
      sessionId: "s0",
      coachName: "Coach Hendra Saputra",
      actorId: "coach-hendra",
      recordedAt,
      updates: [
        { playerId: "p-123", status: "present" },
        { playerId: "p-124", status: "late" },
      ],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("Expected attendance to be saved");
    expect(result.records).toHaveLength(2);
    expect(result.records).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          playerId: "p-123",
          status: "present",
          recordedByActorId: "coach-hendra",
          recordedAt,
        }),
        expect.objectContaining({
          playerId: "p-124",
          status: "late",
          recordedByActorId: "coach-hendra",
          recordedAt,
        }),
      ]),
    );
  });

  it("allows a linked guardian to check in during the window and rejects a late check-in", () => {
    const allowed = guardianSelfCheckIn({
      sessionId: "s0",
      guardianId: "g-1",
      playerId: "p-123",
      now: new Date("2027-02-14T15:40:00"),
    });
    expect(allowed.ok).toBe(true);
    if (allowed.ok)
      expect(allowed.record).toMatchObject({ status: "present", recordedByActorId: "g-1" });

    const closed = guardianSelfCheckIn({
      sessionId: "s0",
      guardianId: "g-1",
      playerId: "p-123",
      now: new Date("2027-02-14T16:16:00"),
    });
    expect(closed).toMatchObject({ ok: false, reason: "check_in_window_closed" });
    if (!closed.ok) expect(closed.message).toMatch(/30 minutes before.*15 minutes after/i);
  });

  it("allows player self-check-in only for the owning Football ID", () => {
    const allowed = playerSelfCheckIn({
      sessionId: "s0",
      playerId: "p-123",
      now: new Date("2027-02-14T15:40:00"),
    });
    expect(allowed.ok).toBe(true);
    if (allowed.ok)
      expect(allowed.record).toMatchObject({
        status: "present",
        recordedByActorId: "p-123",
        recordedByRole: "player",
      });

    expect(
      playerSelfCheckIn({
        sessionId: "s0",
        playerId: "p-124",
        now: new Date("2027-02-14T15:40:00"),
      }),
    ).toMatchObject({ ok: false, reason: "player_access_denied" });
  });

  it("pre-marks a reported absence as excused and exposes the reason to a coach, not a guardian", () => {
    const result = reportGuardianAbsence({
      sessionId: "s2",
      guardianId: "g-1",
      playerId: "p-123",
      reason: "Medical appointment",
      now: new Date("2027-02-14T18:00:00"),
    });
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("Expected the advance absence to be recorded");
    expect(result.record).toMatchObject({ status: "excused", recordedByActorId: "g-1" });
    expect(
      getAttendanceAbsenceNotices("garuda-u10", {
        role: "coach",
        coachName: "Coach Hendra Saputra",
      }),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ playerId: "p-123", reason: "Medical appointment" }),
      ]),
    );
    expect(
      getAttendanceAbsenceNotices("garuda-u10", { role: "parent", guardianId: "g-1" }),
    ).toEqual([]);
  });

  it("calculates team rates from records and excludes excused sessions from the denominator", () => {
    const statuses = [
      ...Array.from({ length: 14 }, () => "present" as const),
      ...Array.from({ length: 2 }, () => "late" as const),
      ...Array.from({ length: 2 }, () => "excused" as const),
      ...Array.from({ length: 2 }, () => "absent" as const),
    ];
    const records = statuses.map((status, index) => ({
      id: `test-${index}`,
      sessionId: `session-${index}`,
      teamId: "garuda-u10",
      playerId: "p-123",
      status,
      recordedByActorId: "coach-hendra",
      recordedByRole: "coach" as const,
      recordedAt: `2027-02-${String(index + 1).padStart(2, "0")}T16:00:00.000Z`,
    }));
    const playerSummary = calculateAttendanceSummary("p-123", records);
    expect(playerSummary).toMatchObject({
      totalSessions: 20,
      attendedSessions: 16,
      excusedSessions: 2,
      absentSessions: 2,
      rate: 88.9,
    });
    expect(
      calculateTeamAttendanceRate([playerSummary, calculateAttendanceSummary("p-124", [])]),
    ).toBe(88.9);
  });

  it("denies an unassigned coach from writing another team's roster", () => {
    const result = saveCoachAttendance({
      sessionId: "s0",
      coachName: "Coach Not Assigned",
      actorId: "coach-other",
      recordedAt: "2027-02-14T15:55:00.000Z",
      updates: [{ playerId: "p-123", status: "present" }],
    });
    expect(result).toMatchObject({ ok: false, reason: "team_access_denied" });
  });
});

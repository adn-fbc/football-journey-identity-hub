import { describe, expect, it } from "vitest";
import {
  canCoachAccessAttendanceTeam,
  canGuardianAccessAttendancePlayer,
  canViewAttendanceAbsenceReason,
  isGuardianCheckInWindowOpen,
} from "./attendance-access";

describe("attendance access", () => {
  it("limits coaches to teams assigned to them", () => {
    expect(canCoachAccessAttendanceTeam("garuda-u10", "Coach Hendra Saputra")).toBe(true);
    expect(canCoachAccessAttendanceTeam("phinisi-u10", "Coach Hendra Saputra")).toBe(false);
  });

  it("limits guardians to verified, consented linked children", () => {
    expect(canGuardianAccessAttendancePlayer("g-1", "p-123")).toBe(true);
    expect(canGuardianAccessAttendancePlayer("g-1", "p-124")).toBe(false);
    expect(canGuardianAccessAttendancePlayer("unknown", "p-123")).toBe(false);
  });

  it("shows absence reasons only to assigned coaches and the owning organization admin", () => {
    expect(canViewAttendanceAbsenceReason("coach", "garuda-u10", "Coach Hendra Saputra")).toBe(
      true,
    );
    expect(canViewAttendanceAbsenceReason("coach", "phinisi-u10", "Coach Hendra Saputra")).toBe(
      false,
    );
    expect(canViewAttendanceAbsenceReason("org_admin", "garuda-u10")).toBe(true);
    expect(canViewAttendanceAbsenceReason("parent", "garuda-u10")).toBe(false);
  });

  it("opens check-in from 30 minutes before through 15 minutes after session start", () => {
    const start = "2027-02-14T16:00:00";
    expect(isGuardianCheckInWindowOpen(start, new Date("2027-02-14T15:30:00"))).toBe(true);
    expect(isGuardianCheckInWindowOpen(start, new Date("2027-02-14T16:15:00"))).toBe(true);
    expect(isGuardianCheckInWindowOpen(start, new Date("2027-02-14T15:29:59"))).toBe(false);
    expect(isGuardianCheckInWindowOpen(start, new Date("2027-02-14T16:15:01"))).toBe(false);
  });
});

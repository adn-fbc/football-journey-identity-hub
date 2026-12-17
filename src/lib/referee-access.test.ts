import { describe, expect, it } from "vitest";
import {
  DIGITAL_MATCH_REPORTS,
  REFEREE_ASSIGNMENTS,
  REFEREE_MATCH_CONTEXTS,
} from "@/data/referee-mock";
import {
  canSubmitMatchReport,
  canViewDisciplinaryDetails,
  canViewMatchReport,
} from "@/lib/referee-access";

describe("referee platform access", () => {
  it("allows report submission only for the assigned referee and an open assignment", () => {
    const assignment = REFEREE_ASSIGNMENTS.find((item) => item.status === "confirmed")!;
    const pendingAssignment = REFEREE_ASSIGNMENTS.find((item) => item.status === "pending")!;

    expect(
      canSubmitMatchReport(
        { role: "referee", refereeFootballId: assignment.refereeFootballId },
        assignment,
      ),
    ).toBe(true);
    expect(
      canSubmitMatchReport(
        { role: "referee", refereeFootballId: pendingAssignment.refereeFootballId },
        pendingAssignment,
      ),
    ).toBe(false);
    expect(
      canSubmitMatchReport({ role: "referee", refereeFootballId: "referee-other-001" }, assignment),
    ).toBe(false);
    expect(
      canSubmitMatchReport(
        { role: "competition_organizer", competitionName: assignment.competitionName },
        assignment,
      ),
    ).toBe(false);
  });

  it("limits report and disciplinary detail access to the organizer and competing teams", () => {
    const report = DIGITAL_MATCH_REPORTS[0]!;
    const match = REFEREE_MATCH_CONTEXTS.find((item) => item.matchId === report.matchId)!;

    expect(
      canViewMatchReport(
        { role: "competition_organizer", competitionName: match.competitionName },
        report,
        match,
      ),
    ).toBe(true);
    expect(canViewMatchReport({ role: "team", teamName: match.homeTeamName }, report, match)).toBe(
      true,
    );
    expect(
      canViewDisciplinaryDetails({ role: "team", teamName: "Tim Tamu Lain" }, report, match),
    ).toBe(false);
    expect(
      canViewDisciplinaryDetails(
        { role: "referee", refereeFootballId: report.refereeFootballId },
        report,
        match,
      ),
    ).toBe(false);
  });
});

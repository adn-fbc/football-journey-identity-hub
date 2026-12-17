import { describe, expect, it } from "vitest";
import {
  listDigitalMatchReports,
  listRefereeAssignments,
  submitDigitalMatchReport,
} from "@/data/referee-repository";

describe("referee repository", () => {
  it("scopes assignments to the referee and report detail to authorized match participants", () => {
    const referee = { role: "referee" as const, refereeFootballId: "ref-ahmad-fauzi-001" };
    const organizer = {
      role: "competition_organizer" as const,
      competitionName: "Makassar Youth Cup 2027",
    };
    const team = { role: "team" as const, teamName: "PSM Makassar U17" };

    expect(listRefereeAssignments(referee).length).toBeGreaterThan(0);
    expect(listRefereeAssignments({ role: "referee", refereeFootballId: "ref-other-001" })).toEqual(
      [],
    );
    expect(listDigitalMatchReports(referee)).toEqual([]);
    expect(listDigitalMatchReports(organizer).length).toBeGreaterThan(0);
    expect(listDigitalMatchReports(team).length).toBeGreaterThan(0);
  });

  it("rejects an unassigned referee and accepts a valid report for an assigned fixture", () => {
    const actor = { role: "referee" as const, refereeFootballId: "ref-ahmad-fauzi-001" };
    const report = {
      id: "report-tdd-pending",
      matchId: "myc-2027-match-002",
      refereeFootballId: "ref-ahmad-fauzi-001",
      homeScore: 1,
      awayScore: 0,
      yellowCards: [],
      redCards: [],
      matchIncidentsNotes: "",
      submittedAt: "2027-02-20T12:00:00+08:00",
      isConfirmedByOrganizer: false,
    };

    expect(
      submitDigitalMatchReport(actor, {
        ...report,
        yellowCards: [
          {
            playerFootballId: "player-outside-match",
            playerName: "Pemain Tim Lain",
            teamName: "Tim yang tidak bertanding",
            minute: 32,
            reason: "Pelanggaran",
          },
        ],
      }),
    ).toMatchObject({ ok: false, reason: "invalid_report" });
    expect(
      submitDigitalMatchReport({ role: "referee", refereeFootballId: "ref-other-001" }, report),
    ).toMatchObject({
      ok: false,
      reason: "forbidden",
    });
    expect(submitDigitalMatchReport(actor, report)).toMatchObject({ ok: true });
  });
});

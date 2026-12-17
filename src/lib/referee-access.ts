import type {
  DigitalMatchReport,
  RefereeAssignment,
  RefereeMatchContext,
} from "@/data/referee-mock";

export type RefereePlatformActor =
  | { role: "referee"; refereeFootballId: string }
  | { role: "competition_organizer"; competitionName: string }
  | { role: "team"; teamName: string };

export function canSubmitMatchReport(actor: RefereePlatformActor, assignment: RefereeAssignment) {
  return (
    actor.role === "referee" &&
    actor.refereeFootballId === assignment.refereeFootballId &&
    assignment.status === "confirmed"
  );
}

export function canViewMatchReport(
  actor: RefereePlatformActor,
  report: DigitalMatchReport,
  match: RefereeMatchContext,
) {
  if (report.matchId !== match.matchId) return false;
  if (actor.role === "competition_organizer") {
    return actor.competitionName === match.competitionName;
  }
  if (actor.role === "team") {
    return actor.teamName === match.homeTeamName || actor.teamName === match.awayTeamName;
  }
  return false;
}

export function canViewDisciplinaryDetails(
  actor: RefereePlatformActor,
  report: DigitalMatchReport,
  match: RefereeMatchContext,
) {
  return canViewMatchReport(actor, report, match);
}

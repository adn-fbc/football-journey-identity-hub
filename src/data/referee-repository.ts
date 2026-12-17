import type { RoleId } from "@/config/roles";
import {
  DEFAULT_REFEREE_FOOTBALL_ID,
  DIGITAL_MATCH_REPORTS,
  REFEREE_ASSIGNMENTS,
  REFEREE_MATCH_CONTEXTS,
  REFEREE_PROFILE,
  type DigitalMatchReport,
  type MatchDisciplinaryEvent,
  type RefereeAssignment,
} from "@/data/referee-mock";
import {
  canSubmitMatchReport,
  canViewMatchReport,
  type RefereePlatformActor,
} from "@/lib/referee-access";

export type {
  DigitalMatchReport,
  MatchDisciplinaryEvent,
  RefereeAssignment,
} from "@/data/referee-mock";
export { DEFAULT_REFEREE_FOOTBALL_ID } from "@/data/referee-mock";

let assignments = REFEREE_ASSIGNMENTS.map((assignment) => ({ ...assignment }));
let reports = DIGITAL_MATCH_REPORTS.map(cloneReport);

function cloneEvent(event: MatchDisciplinaryEvent): MatchDisciplinaryEvent {
  return { ...event };
}

function cloneReport(report: DigitalMatchReport): DigitalMatchReport {
  return {
    ...report,
    yellowCards: report.yellowCards.map(cloneEvent),
    redCards: report.redCards.map(cloneEvent),
  };
}

export function getRefereePlatformActor(role: RoleId): RefereePlatformActor | undefined {
  if (role === "referee") {
    return { role, refereeFootballId: DEFAULT_REFEREE_FOOTBALL_ID };
  }
  if (role === "competition_organizer") {
    return { role, competitionName: "Makassar Youth Cup 2027" };
  }
  return undefined;
}

export function getRefereeProfile(actor: RefereePlatformActor) {
  if (actor.role !== "referee" || actor.refereeFootballId !== REFEREE_PROFILE.refereeFootballId) {
    return undefined;
  }
  return { ...REFEREE_PROFILE };
}

export function listRefereeAssignments(actor: RefereePlatformActor): RefereeAssignment[] {
  if (actor.role !== "referee") return [];
  return assignments
    .filter((assignment) => assignment.refereeFootballId === actor.refereeFootballId)
    .sort((left, right) => left.scheduledAt.localeCompare(right.scheduledAt))
    .map((assignment) => ({ ...assignment }));
}

export function listDigitalMatchReports(actor: RefereePlatformActor): DigitalMatchReport[] {
  return reports
    .filter((report) => {
      const match = REFEREE_MATCH_CONTEXTS.find((context) => context.matchId === report.matchId);
      return match ? canViewMatchReport(actor, report, match) : false;
    })
    .map(cloneReport);
}

export type DigitalMatchReportSaveResult =
  | { ok: true; reportId: string }
  | { ok: false; reason: "forbidden" | "invalid_report" | "report_already_exists" };

function isValidEvent(event: MatchDisciplinaryEvent) {
  return Boolean(
    event.playerFootballId.trim() &&
    event.playerName.trim() &&
    event.teamName.trim() &&
    Number.isInteger(event.minute) &&
    event.minute >= 1 &&
    event.minute <= 130 &&
    event.reason.trim(),
  );
}

export function submitDigitalMatchReport(
  actor: RefereePlatformActor,
  report: DigitalMatchReport,
): DigitalMatchReportSaveResult {
  const assignment = assignments.find(
    (item) =>
      item.matchId === report.matchId && item.refereeFootballId === report.refereeFootballId,
  );
  if (!assignment || !canSubmitMatchReport(actor, assignment)) {
    return { ok: false, reason: "forbidden" };
  }
  const match = REFEREE_MATCH_CONTEXTS.find((context) => context.matchId === report.matchId);
  if (!match) return { ok: false, reason: "invalid_report" };
  if (reports.some((item) => item.matchId === report.matchId)) {
    return { ok: false, reason: "report_already_exists" };
  }
  if (
    !Number.isInteger(report.homeScore) ||
    report.homeScore < 0 ||
    !Number.isInteger(report.awayScore) ||
    report.awayScore < 0 ||
    !Number.isFinite(Date.parse(report.submittedAt)) ||
    report.matchIncidentsNotes.length > 4000 ||
    [...report.yellowCards, ...report.redCards].some(
      (event) =>
        !isValidEvent(event) ||
        (event.teamName !== match.homeTeamName && event.teamName !== match.awayTeamName),
    )
  ) {
    return { ok: false, reason: "invalid_report" };
  }

  const saved = cloneReport({ ...report, isConfirmedByOrganizer: false });
  reports = [...reports, saved];
  assignments = assignments.map((item) =>
    item.id === assignment.id ? { ...item, status: "completed" } : item,
  );
  return { ok: true, reportId: saved.id };
}

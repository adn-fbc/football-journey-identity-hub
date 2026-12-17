import type { RoleId } from "@/config/roles";
import { getTeam, isVerifiedGuardianOfPlayer } from "@/data/repository";
import { coachCanAccessTeam } from "@/lib/coach-access";

export function canCoachAccessAttendanceTeam(teamId: string, coachName = "Coach Hendra Saputra") {
  return coachCanAccessTeam(teamId, coachName);
}

export function canGuardianAccessAttendancePlayer(guardianId: string, playerId: string) {
  return isVerifiedGuardianOfPlayer(guardianId, playerId);
}

export function canViewAttendanceAbsenceReason(
  role: RoleId,
  teamId: string,
  coachName = "Coach Hendra Saputra",
) {
  if (role === "coach") return canCoachAccessAttendanceTeam(teamId, coachName);
  if (role === "org_admin") return getTeam(teamId)?.orgId === "garuda";
  return false;
}

export function isGuardianCheckInWindowOpen(sessionStartAt: string, now: Date) {
  const startsAt = Date.parse(sessionStartAt);
  if (!Number.isFinite(startsAt) || !Number.isFinite(now.getTime())) return false;
  return now.getTime() >= startsAt - 30 * 60_000 && now.getTime() <= startsAt + 15 * 60_000;
}

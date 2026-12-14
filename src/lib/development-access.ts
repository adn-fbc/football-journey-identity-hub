import type { RoleId } from "@/config/roles";
import { getPlayer, getTeam, isVerifiedGuardianOfPlayer } from "@/data/repository";
import { DEVELOPMENT_ACTIVE_COACH_ASSIGNMENTS } from "@/data/development-mock";

export interface DevelopmentActor {
  role: RoleId;
  playerId?: string;
  guardianId?: string;
  coachName?: string;
  scoutId?: string;
  explicitConsent?: boolean;
}

function normalizedName(name: string | undefined) {
  return (
    name
      ?.trim()
      .replace(/^coach\s+/i, "")
      .toLocaleLowerCase("id-ID") ?? ""
  );
}

function isActiveTeamCoach(actor: DevelopmentActor, playerId: string) {
  const player = getPlayer(playerId);
  if (!player?.teamId) return false;
  const team = getTeam(player.teamId);
  if (team?.status !== "active") return false;
  return DEVELOPMENT_ACTIVE_COACH_ASSIGNMENTS.some(
    (assignment) =>
      assignment.status === "active" &&
      assignment.teamId === player.teamId &&
      normalizedName(assignment.coachName) === normalizedName(actor.coachName),
  );
}

export function canViewDevelopment(actor: DevelopmentActor, playerId: string) {
  if (actor.role === "player") return actor.playerId === playerId;
  if (actor.role === "parent") {
    return Boolean(
      actor.guardianId &&
      actor.explicitConsent &&
      isVerifiedGuardianOfPlayer(actor.guardianId, playerId),
    );
  }
  if (actor.role === "coach") return isActiveTeamCoach(actor, playerId);
  if (actor.role === "scout") return actor.explicitConsent === true;
  return false;
}

export function canEditDevelopment(actor: DevelopmentActor, playerId: string) {
  return actor.role === "coach" && isActiveTeamCoach(actor, playerId);
}

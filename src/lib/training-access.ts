import type { RoleId } from "@/config/roles";
import { TRAINING_COACH_ASSIGNMENTS, type TrainingSession } from "@/data/training-mock";
import { getPlayer, getTeam, isVerifiedGuardianOfPlayer, listPlayers } from "@/data/repository";

export interface TrainingActor {
  role: RoleId;
  playerId?: string;
  guardianId?: string;
  organizationId?: string;
  coachName?: string;
}

function normalizedName(name: string | undefined) {
  return (
    name
      ?.trim()
      .replace(/^coach\s+/i, "")
      .toLocaleLowerCase("id-ID") ?? ""
  );
}

function isValidTrainingTeam(session: TrainingSession) {
  const team = getTeam(session.teamId);
  return team?.status === "active" && team.orgId === session.orgId;
}

export function canViewTrainingSession(actor: TrainingActor, session: TrainingSession) {
  if (!isValidTrainingTeam(session)) return false;
  if (actor.role === "coach") {
    return TRAINING_COACH_ASSIGNMENTS.some(
      (assignment) =>
        assignment.status === "active" &&
        assignment.teamId === session.teamId &&
        normalizedName(assignment.coachName) === normalizedName(actor.coachName) &&
        normalizedName(assignment.coachName) === normalizedName(session.coachName),
    );
  }
  if (actor.role === "org_admin") return actor.organizationId === session.orgId;
  if (session.status === "draft") return false;

  if (actor.role === "player") {
    const player = getPlayer(actor.playerId);
    return player?.membership === "active" && player.teamId === session.teamId;
  }
  if (actor.role === "parent" && actor.guardianId) {
    return listPlayers().some(
      (player) =>
        player.teamId === session.teamId &&
        isVerifiedGuardianOfPlayer(actor.guardianId!, player.id),
    );
  }
  return false;
}

export function canEditTrainingSession(actor: TrainingActor, session: TrainingSession) {
  if (!canViewTrainingSession(actor, session)) return false;
  return actor.role === "coach" || actor.role === "org_admin";
}

export function canManageTrainingLibrary(actor: TrainingActor) {
  if (actor.role === "org_admin") return actor.organizationId === "garuda";
  if (actor.role !== "coach" || !actor.coachName) return false;
  return TRAINING_COACH_ASSIGNMENTS.some((assignment) => {
    const team = getTeam(assignment.teamId);
    return (
      assignment.status === "active" &&
      team?.status === "active" &&
      normalizedName(assignment.coachName) === normalizedName(actor.coachName)
    );
  });
}

export function canEditTraining(actor: TrainingActor, session: TrainingSession) {
  return canEditTrainingSession(actor, session);
}

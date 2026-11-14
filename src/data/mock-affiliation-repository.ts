import {
  assignPlayerToTeam,
  getCurrentUser,
  getPlayer,
  getTeam,
  listPlayerAffiliations,
  removePlayerFromTeam,
} from "@/data/repository";
import type {
  PlayerAffiliationRepository,
  RepositoryErrorCode,
  RepositoryResult,
  TeamAffiliationCommand,
} from "@/data/affiliation-repository-contract";
import type { PlayerAffiliation } from "@/data/types";

function failure<T>(code: RepositoryErrorCode, message: string): RepositoryResult<T> {
  return { ok: false, error: { code, message } };
}

function isAuthorizedTeamActor(command: TeamAffiliationCommand) {
  const team = getTeam(command.teamId);
  return Boolean(
    team &&
    command.actor?.subjectId === getCurrentUser().footballId &&
    command.actor.role === "org_admin" &&
    command.actor.organizationId === "garuda" &&
    command.actor.organizationId === team.orgId &&
    command.actor.teamId === command.teamId,
  );
}

export class MockPlayerAffiliationRepository implements PlayerAffiliationRepository {
  async listForPlayer(playerId: string): Promise<RepositoryResult<PlayerAffiliation[]>> {
    try {
      return { ok: true, data: listPlayerAffiliations(playerId) };
    } catch {
      return failure("unexpected", "Unable to read player affiliations.");
    }
  }

  async assignToTeam(
    command: TeamAffiliationCommand,
  ): Promise<RepositoryResult<PlayerAffiliation>> {
    try {
      const player = getPlayer(command.playerId);
      const team = getTeam(command.teamId);
      if (!player || !team) return failure("not_found", "Player or team was not found.");
      if (!isAuthorizedTeamActor(command)) {
        return failure("forbidden", "The actor cannot manage this team roster.");
      }
      if (player.teamId === command.teamId) {
        return failure("conflict", "The player is already assigned to this team.");
      }
      if (!assignPlayerToTeam(command.playerId, command.teamId, command.actor)) {
        return failure("validation", "The player does not meet the team assignment rules.");
      }
      const affiliation = listPlayerAffiliations(command.playerId).find(
        (item) =>
          item.kind === "team" && item.teamId === command.teamId && item.status === "active",
      );
      return affiliation
        ? { ok: true, data: affiliation }
        : failure("unexpected", "The assignment completed without an active affiliation.");
    } catch {
      return failure("unexpected", "Unable to assign the player to the team.");
    }
  }

  async removeFromTeam(
    command: TeamAffiliationCommand,
  ): Promise<RepositoryResult<PlayerAffiliation>> {
    try {
      const player = getPlayer(command.playerId);
      const team = getTeam(command.teamId);
      if (!player || !team) return failure("not_found", "Player or team was not found.");
      if (!isAuthorizedTeamActor(command)) {
        return failure("forbidden", "The actor cannot manage this team roster.");
      }
      if (player.teamId !== command.teamId) {
        return failure("conflict", "The player is not assigned to this team.");
      }
      const activeAffiliation = listPlayerAffiliations(command.playerId).find(
        (item) =>
          item.kind === "team" && item.teamId === command.teamId && item.status === "active",
      );
      if (!activeAffiliation) {
        return failure("conflict", "The active team affiliation was not found.");
      }
      if (!removePlayerFromTeam(command.playerId, command.teamId, command.actor)) {
        return failure("validation", "The team affiliation could not be removed.");
      }
      const affiliation = listPlayerAffiliations(command.playerId).find(
        (item) => item.id === activeAffiliation.id && item.status === "ended",
      );
      return affiliation
        ? { ok: true, data: affiliation }
        : failure("unexpected", "The removal completed without an ended affiliation.");
    } catch {
      return failure("unexpected", "Unable to remove the player from the team.");
    }
  }
}

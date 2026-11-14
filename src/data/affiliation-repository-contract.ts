import type { WorkspaceActor } from "@/data/repository";
import type { PlayerAffiliation } from "@/data/types";

export type RepositoryErrorCode =
  "not_found" | "forbidden" | "conflict" | "validation" | "unexpected";

export type RepositoryResult<T> =
  { ok: true; data: T } | { ok: false; error: { code: RepositoryErrorCode; message: string } };

export interface TeamAffiliationCommand {
  playerId: string;
  teamId: string;
  actor: WorkspaceActor;
}

export interface PlayerAffiliationRepository {
  listForPlayer(playerId: string): Promise<RepositoryResult<PlayerAffiliation[]>>;
  assignToTeam(command: TeamAffiliationCommand): Promise<RepositoryResult<PlayerAffiliation>>;
  removeFromTeam(command: TeamAffiliationCommand): Promise<RepositoryResult<PlayerAffiliation>>;
}

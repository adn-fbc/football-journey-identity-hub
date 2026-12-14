import type { RoleId } from "@/config/roles";
import type { DiscoverablePlayer, ScoutContactRequest, ScoutProfile } from "@/data/scouting-mock";

export function canSearchForTalents(role: RoleId, scout?: ScoutProfile) {
  return role === "scout" && scout?.verified === true;
}

export function canViewScoutedPlayer(role: RoleId, player: DiscoverablePlayer) {
  return role === "scout" && player.scoutDiscoverable;
}

export function canViewGuardianScoutingLog(
  role: RoleId,
  guardianId: string,
  recordGuardianId: string,
) {
  return role === "parent" && guardianId !== "" && guardianId === recordGuardianId;
}

export function canApproveContactRequest(
  role: RoleId,
  request: ScoutContactRequest,
  guardianOrOrganizationId?: string,
) {
  if (role === "parent") {
    return request.status === "pending_guardian" && request.guardianId === guardianOrOrganizationId;
  }
  if (role === "org_admin") {
    return request.status === "pending_club" && request.organizationId === guardianOrOrganizationId;
  }
  return false;
}

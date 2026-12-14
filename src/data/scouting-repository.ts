import {
  DISCOVERABLE_PLAYERS,
  INITIAL_SCOUT_VIEW_LOGS,
  SCOUT_CONTACT_REQUESTS,
  SCOUT_PLAYER_RELATIONSHIPS,
  SCOUT_PROFILES,
  SCOUT_WATCHLISTS,
  type DiscoverablePlayer,
  type ScoutContactRequest,
  type ScoutProfile,
  type ScoutViewLog,
} from "@/data/scouting-mock";
import {
  canApproveContactRequest,
  canSearchForTalents,
  canViewScoutedPlayer,
} from "@/lib/scouting-access";
import type { RoleId } from "@/config/roles";

export type {
  DiscoverablePlayer,
  ScoutContactRequest,
  ScoutProfile,
  ScoutViewLog,
} from "@/data/scouting-mock";

let watchlists = Object.fromEntries(
  Object.entries(SCOUT_WATCHLISTS).map(([scoutId, playerIds]) => [scoutId, [...playerIds]]),
);
let contactRequests = SCOUT_CONTACT_REQUESTS.map((request) => ({ ...request }));
let viewLogs = INITIAL_SCOUT_VIEW_LOGS.map((log) => ({ ...log }));

export function getScoutProfile(scoutId: string): ScoutProfile | undefined {
  const scout = SCOUT_PROFILES.find((profile) => profile.id === scoutId);
  return scout ? { ...scout } : undefined;
}

export function getScoutingActor(role: RoleId) {
  if (role === "scout") return { role, scoutId: "scout-psm-bambang" } as const;
  if (role === "parent") return { role, guardianId: "g-1" } as const;
  if (role === "org_admin") return { role, organizationId: "garuda" } as const;
  return undefined;
}

export interface DiscoverablePlayerFilters {
  ageGroup?: string;
  position?: string;
  search?: string;
  scoutId?: string;
}

export function getDiscoverablePlayers(
  filters: DiscoverablePlayerFilters = {},
): DiscoverablePlayer[] {
  if (!filters.scoutId || !canSearchForTalents("scout", getScoutProfile(filters.scoutId)))
    return [];
  const search = filters.search?.trim().toLocaleLowerCase("id-ID");
  const players = DISCOVERABLE_PLAYERS.filter((player) => canViewScoutedPlayer("scout", player))
    .filter((player) => !filters.ageGroup || player.ageGroup === filters.ageGroup)
    .filter((player) => !filters.position || player.position === filters.position)
    .filter(
      (player) =>
        !search ||
        `${player.name} ${player.position} ${player.organizationName}`
          .toLocaleLowerCase("id-ID")
          .includes(search),
    );

  if (filters.scoutId) {
    players.forEach((player) => logProfileView(filters.scoutId!, player));
  }
  return players.map((player) => ({
    ...player,
    statsSummary: { ...player.statsSummary },
    keyAttributes: [...player.keyAttributes],
  }));
}

function logProfileView(scoutId: string, player: DiscoverablePlayer) {
  const scout = getScoutProfile(scoutId);
  const relationship = SCOUT_PLAYER_RELATIONSHIPS[player.playerId];
  if (!scout || !relationship) return;
  const day = new Date().toISOString().slice(0, 10);
  if (
    viewLogs.some(
      (log) =>
        log.scoutId === scoutId &&
        log.playerId === player.playerId &&
        log.viewedAt.slice(0, 10) === day,
    )
  )
    return;
  viewLogs = [
    ...viewLogs,
    {
      id: `scout-view-${scoutId}-${player.playerId}-${Date.now()}`,
      scoutId,
      scoutName: scout.name,
      scoutOrg: scout.organization,
      playerId: player.playerId,
      playerName: player.name,
      guardianId: relationship.guardianId,
      viewedAt: new Date().toISOString(),
    },
  ];
}

export function getWatchlist(scoutId: string): DiscoverablePlayer[] {
  const scout = getScoutProfile(scoutId);
  if (!canSearchForTalents("scout", scout)) return [];
  const playerIds = new Set(watchlists[scoutId] ?? []);
  return getDiscoverablePlayers({ scoutId }).filter((player) => playerIds.has(player.playerId));
}

export type WatchlistResult =
  | { ok: true; watching: boolean }
  | { ok: false; reason: "scout_not_verified" | "player_not_discoverable" };

export function toggleWatchlist(scoutId: string, playerId: string): WatchlistResult {
  if (!canSearchForTalents("scout", getScoutProfile(scoutId)))
    return { ok: false, reason: "scout_not_verified" };
  const player = DISCOVERABLE_PLAYERS.find((item) => item.playerId === playerId);
  if (!player || !canViewScoutedPlayer("scout", player))
    return { ok: false, reason: "player_not_discoverable" };
  const current = watchlists[scoutId] ?? [];
  const watching = current.includes(playerId);
  watchlists = {
    ...watchlists,
    [scoutId]: watching ? current.filter((id) => id !== playerId) : [...current, playerId],
  };
  return { ok: true, watching: !watching };
}

export type SendContactRequestInput = { scoutId: string; playerId: string; purpose: string };
export type ScoutContactRequestReceipt = Omit<ScoutContactRequest, "guardianId" | "organizationId">;
export type SendContactRequestResult =
  | { ok: true; request: ScoutContactRequestReceipt }
  | {
      ok: false;
      reason:
        | "scout_not_verified"
        | "player_not_discoverable"
        | "invalid_request"
        | "request_already_pending";
    };

export function sendContactRequest(input: SendContactRequestInput): SendContactRequestResult {
  const scout = getScoutProfile(input.scoutId);
  if (!canSearchForTalents("scout", scout)) return { ok: false, reason: "scout_not_verified" };
  if (!scout) return { ok: false, reason: "scout_not_verified" };
  const player = DISCOVERABLE_PLAYERS.find((item) => item.playerId === input.playerId);
  if (!player || !canViewScoutedPlayer("scout", player))
    return { ok: false, reason: "player_not_discoverable" };
  if (!input.purpose.trim()) return { ok: false, reason: "invalid_request" };
  if (
    contactRequests.some(
      (request) =>
        request.scoutId === input.scoutId &&
        request.playerId === input.playerId &&
        request.status !== "rejected",
    )
  ) {
    return { ok: false, reason: "request_already_pending" };
  }
  const relationship = SCOUT_PLAYER_RELATIONSHIPS[player.playerId];
  if (!relationship) return { ok: false, reason: "player_not_discoverable" };
  const request: ScoutContactRequest = {
    id: `contact-request-${input.scoutId}-${input.playerId}-${Date.now()}`,
    scoutId: scout.id,
    scoutName: scout.name,
    scoutOrg: scout.organization,
    playerId: player.playerId,
    playerName: player.name,
    guardianId: relationship.guardianId,
    organizationId: relationship.organizationId,
    purpose: input.purpose.trim(),
    status: "pending_guardian",
    createdAt: new Date().toISOString(),
  };
  contactRequests = [...contactRequests, request];
  const { guardianId: _guardianId, organizationId: _organizationId, ...receipt } = request;
  return { ok: true, request: { ...receipt } };
}

export type ContactDecisionResult =
  | { ok: true; request: ScoutContactRequest }
  | { ok: false; reason: "request_not_found" | "forbidden" | "request_already_decided" };

export function decideContactRequest(
  requestId: string,
  role: RoleId,
  approve: boolean,
  actorScopeId?: string,
): ContactDecisionResult {
  const request = contactRequests.find((item) => item.id === requestId);
  if (!request) return { ok: false, reason: "request_not_found" };
  if (role !== "parent" && role !== "org_admin") return { ok: false, reason: "forbidden" };
  if (request.status === "approved" || request.status === "rejected") {
    return { ok: false, reason: "request_already_decided" };
  }
  if (!actorScopeId || !canApproveContactRequest(role, request, actorScopeId)) {
    return { ok: false, reason: "forbidden" };
  }
  const status = !approve ? "rejected" : role === "parent" ? "pending_club" : "approved";
  const updated: ScoutContactRequest = { ...request, status };
  contactRequests = contactRequests.map((item) => (item.id === requestId ? updated : item));
  return { ok: true, request: { ...updated } };
}

export function getContactRequestsForGuardian(guardianId: string): ScoutContactRequest[] {
  return contactRequests
    .filter((request) => request.guardianId === guardianId)
    .map((request) => ({ ...request }));
}

export function getContactRequestsForOrganization(organizationId: string): ScoutContactRequest[] {
  return contactRequests
    .filter((request) => request.organizationId === organizationId)
    .map((request) => ({ ...request }));
}

export function getScoutViewLogForGuardian(guardianId: string): ScoutViewLog[] {
  return viewLogs.filter((log) => log.guardianId === guardianId).map((log) => ({ ...log }));
}

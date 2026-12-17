/**
 * Data access layer. Pages import only from here, never from ./mock directly.
 * Swap these implementations for real API / database calls later without touching UI code.
 */
import {
  achievements,
  childPayments,
  childRegistrations,
  attendanceRecords as attendanceRecordSeeds,
  absenceNotices as absenceNoticeSeeds,
  competitions as competitionSeeds,
  journeys,
  matches as matchSeeds,
  playerAffiliations,
  notifications,
  organizations as organizationSeeds,
  players as playerSeeds,
  schedule,
  teams as teamSeeds,
  guardians,
  guardianRelationships,
  guardianConsentGrants,
  CURRENT_PLAYER_ID,
  CURRENT_USER,
  MOCK_TODAY,
  activity,
} from "./mock";
import type {
  GuardianConsentGrant,
  GuardianDataCategory,
  AbsenceNotice,
  AttendanceRecord,
  AttendanceStatus,
  AttendanceSummary,
  JourneyEvent,
  Match,
  Membership,
  Player,
  PlayerAffiliation,
  JourneySourceDomain,
  PlayerDocument,
  PlayerIdentity,
  Organization,
  Position,
  PrimaryPlayerContext,
  ScheduleItem,
  Status,
  Team,
  Competition,
} from "./types";
import type { RoleId } from "@/config/roles";
import { ageCategoryFor } from "@/lib/format";
import { mockGuardianVerificationRepository } from "@/data/mock-guardian-verification";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

let players = playerSeeds;
let organizations = organizationSeeds;
let teams = teamSeeds;
let competitions = competitionSeeds;
let matches = matchSeeds;
let referenceDataEpoch = 0;

export function resetReferenceData() {
  referenceDataEpoch++;
  players = playerSeeds;
  organizations = organizationSeeds;
  teams = teamSeeds;
  competitions = competitionSeeds;
  matches = matchSeeds;
}

const playerUpdates = new Map<string, Partial<Player>>();
const affiliationUpdates = new Map<string, PlayerAffiliation[]>();
const primaryContextPreferences = new Map<string, PrimaryPlayerContext>();
const journeyUpdates = new Map<string, JourneyEvent[]>();
const attendanceRecordUpdates = new Map<string, AttendanceRecord>();
const absenceNoticeUpdates = new Map<string, AbsenceNotice>();
let nextAffiliationId = 1;

export interface StoredIdentityDocument {
  id: string;
  playerId: string;
  kind: "birth_certificate" | "family_card";
  fileName: string;
  fileSize: number;
  mimeType: string;
  status: "pending" | "verified";
  uploadedAt: string;
  source?: "mock" | "supabase";
  storagePath?: string;
  verificationNotes?: string;
}

const identityDocuments = new Map<string, StoredIdentityDocument[]>([
  [
    "p-123",
    [
      {
        id: "identity-doc-p123-birth-certificate",
        playerId: "p-123",
        kind: "birth_certificate",
        fileName: "akta-kelahiran-muhammad-rizky-pratama.pdf",
        fileSize: 1_245_000,
        mimeType: "application/pdf",
        status: "verified",
        uploadedAt: "2026-12-10T09:00:00.000Z",
        verificationNotes: "Usia terverifikasi oleh Asprov PSSI Sulsel.",
      },
    ],
  ],
]);
let nextIdentityDocumentId = 1;

export const getCurrentUser = () => ({ ...CURRENT_USER });
export const getCurrentPlayerId = () => CURRENT_PLAYER_ID;
export const getReferenceDate = () => MOCK_TODAY;
export const listActivity = () => activity.map((item) => ({ ...item }));
export const getCurrentGuardianId = () =>
  guardians.find((guardian) => guardian.footballId === CURRENT_USER.footballId)?.id;
export interface WorkspaceActor {
  subjectId: string;
  role: RoleId;
  organizationId?: string | undefined;
  teamId?: string | undefined;
}

export const getWorkspaceActor = (role: RoleId, teamId?: string): WorkspaceActor => ({
  subjectId: CURRENT_USER.footballId,
  role,
  organizationId: role === "org_admin" ? "garuda" : undefined,
  teamId: role === "org_admin" ? teamId : undefined,
});

export const getOrganization = (id?: string) => organizations.find((o) => o.id === id);
export const getTeam = (id?: string) => teams.find((t) => t.id === id);
export const getPlayer = (id?: string) => {
  const player = players.find((p) => p.id === id);
  return player ? { ...player, ...playerUpdates.get(player.id) } : undefined;
};
export const getPlayerIdentity = (playerId: string): PlayerIdentity | undefined => {
  const identityMatches = players.filter((player) => player.id === playerId);
  if (identityMatches.length !== 1) return undefined;
  const player = identityMatches[0]!;
  const normalizedFootballId = player.footballId.trim().toLowerCase();
  if (
    players.filter((item) => item.footballId.trim().toLowerCase() === normalizedFootballId)
      .length !== 1
  ) {
    return undefined;
  }
  return { id: player.id, footballId: player.footballId };
};
export const getPlayerByFootballId = (fid: string) => {
  const matches = players.filter(
    (player) => player.footballId.toLowerCase() === fid.trim().toLowerCase(),
  );
  if (
    matches.length !== 1 ||
    players.filter((player) => player.id === matches[0]!.id).length !== 1
  ) {
    return undefined;
  }
  return getPlayer(matches[0]!.id);
};
export const getPlayerIdentityByFootballId = (fid: string): PlayerIdentity | undefined => {
  const player = getPlayerByFootballId(fid);
  return player ? { id: player.id, footballId: player.footballId } : undefined;
};
export const getCompetition = (id?: string) => competitions.find((c) => c.id === id);
export const getMatch = (id?: string) => matches.find((m) => m.id === id);

export const listOrganizations = () => organizations;
export const listTeams = (orgId?: string) =>
  orgId ? teams.filter((t) => t.orgId === orgId) : teams;
export const listPlayers = (filter?: { orgId?: string | undefined; teamId?: string | undefined }) =>
  players
    .map((p) => ({ ...p, ...playerUpdates.get(p.id) }))
    .filter(
      (p) =>
        (!filter?.orgId || p.orgId === filter.orgId) &&
        (!filter?.teamId || p.teamId === filter.teamId),
    );

const DOMAIN_STATUSES: readonly Status[] = [
  "active",
  "pending",
  "verified",
  "draft",
  "completed",
  "cancelled",
  "archived",
  "scheduled",
  "live",
];

function domainStatus(value: string): Status {
  return DOMAIN_STATUSES.includes(value as Status) ? (value as Status) : "pending";
}

async function loadRows<T>(
  query: () => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[] | undefined> {
  try {
    const { data, error } = await query();
    return error || !data?.length ? undefined : data;
  } catch {
    return undefined;
  }
}

const POSITION_LABELS: Record<Position, string> = {
  GK: "Goalkeeper",
  DF: "Defender",
  MF: "Midfielder",
  FW: "Forward",
};

function mapDatabasePlayer(row: Tables<"players">): Player {
  const seed = playerSeeds.find((player) => player.id === row.id);
  const birthYear = row.birth_year ?? Number.parseInt(row.date_of_birth.slice(0, 4), 10);
  if (!Number.isInteger(birthYear)) {
    throw new Error(`Invalid date_of_birth for player ${row.id}.`);
  }
  const position = ["GK", "DF", "MF", "FW"].includes(row.primary_position)
    ? (row.primary_position as Position)
    : "MF";
  return {
    ...(seed ?? {
      stats: { matches: 0, goals: 0, assists: 0, minutes: 0 },
      attendance: 0,
      guardianIds: [],
    }),
    id: row.id,
    footballId: row.football_id,
    name: row.full_name,
    nickname: row.nickname ?? seed?.nickname,
    birthYear,
    gender: row.gender === "F" ? "F" : "M",
    position,
    positionLabel: seed?.positionLabel ?? POSITION_LABELS[position],
    foot:
      row.dominant_foot === "Left" || row.dominant_foot === "Both" ? row.dominant_foot : "Right",
    photo: row.photo_url ?? seed?.photo,
    verification: domainStatus(row.verification_status),
    membership: seed?.membership ?? "pending",
    orgId: seed?.orgId,
    teamId: seed?.teamId,
  };
}

function mapDatabaseOrganization(row: Tables<"organizations">): Organization {
  const seed = organizationSeeds.find((organization) => organization.id === row.id);
  const type = row.org_type === "Academy" || row.org_type === "Club" ? row.org_type : "SSB";
  return {
    ...(seed ?? { players: 0, teams: 0, coaches: 0, color: "160", homeVenue: "", description: "" }),
    id: row.id,
    name: row.name,
    short: row.short_name,
    type,
    city: row.city,
    province: row.province,
    founded: row.founded_year,
    verification: domainStatus(row.verification_status),
    color: row.crest_color,
    homeVenue: row.home_venue ?? seed?.homeVenue ?? "",
    description: row.description ?? seed?.description ?? "",
  };
}

function mapDatabaseTeam(row: Tables<"teams">): Team {
  const seed = teamSeeds.find((team) => team.id === row.id);
  return {
    ...(seed ?? { record: { w: 0, d: 0, l: 0 } }),
    id: row.id,
    name: row.name,
    orgId: row.organization_id,
    ageCategory: row.age_category,
    season: row.season,
    coach: row.head_coach_name,
    status: domainStatus(row.status),
  };
}

function mapDatabaseCompetition(row: Tables<"competitions">): Competition {
  const seed = competitionSeeds.find((competition) => competition.id === row.id);
  return {
    ...(seed ?? {
      short: row.name.slice(0, 3).toUpperCase(),
      city: row.venue,
      categories: [],
      venues: [],
      format: "Competition",
      description: "",
    }),
    id: row.id,
    name: row.name,
    organizer: row.organizer_id,
    status: domainStatus(row.status),
    associationSanctionStatus:
      row.association_sanction_status === "approved" ||
      row.association_sanction_status === "rejected"
        ? row.association_sanction_status
        : "pending",
    start: row.start_date,
    end: row.end_date,
    venues: row.venue ? [row.venue] : (seed?.venues ?? []),
  };
}

function mapDatabaseMatch(row: Tables<"matches">): Match {
  const seed = matchSeeds.find((match) => match.id === row.id);
  const scheduledAt = new Date(row.scheduled_at);
  return {
    ...(seed ?? { categoryId: "", round: "", events: [], duration: "90 minutes" }),
    id: row.id,
    competitionId: row.competition_id,
    homeId: row.home_team_id,
    awayId: row.away_team_id,
    date: Number.isNaN(scheduledAt.getTime())
      ? row.scheduled_at.slice(0, 10)
      : scheduledAt.toISOString().slice(0, 10),
    time: Number.isNaN(scheduledAt.getTime()) ? "00:00" : scheduledAt.toISOString().slice(11, 16),
    venue: row.venue,
    status: domainStatus(row.status),
    ...(row.home_score !== null && row.away_score !== null
      ? { score: { home: row.home_score, away: row.away_score } }
      : {}),
  };
}

export async function getPlayers(): Promise<Player[]> {
  const epoch = referenceDataEpoch;
  const rows = await loadRows(() => supabase.from("players").select("*"));
  if (!rows) return listPlayers();
  if (epoch !== referenceDataEpoch) return listPlayers();
  players = rows.map(mapDatabasePlayer);
  return listPlayers();
}

export async function getOrganizations(): Promise<Organization[]> {
  const epoch = referenceDataEpoch;
  const rows = await loadRows(() => supabase.from("organizations").select("*"));
  if (!rows) return listOrganizations();
  if (epoch !== referenceDataEpoch) return listOrganizations();
  organizations = rows.map(mapDatabaseOrganization);
  return listOrganizations();
}

export async function getTeams(): Promise<Team[]> {
  const epoch = referenceDataEpoch;
  const rows = await loadRows(() => supabase.from("teams").select("*"));
  if (!rows) return listTeams();
  if (epoch !== referenceDataEpoch) return listTeams();
  teams = rows.map(mapDatabaseTeam);
  return listTeams();
}

export async function getCompetitions(): Promise<Competition[]> {
  const epoch = referenceDataEpoch;
  const rows = await loadRows(() => supabase.from("competitions").select("*"));
  if (!rows) return listCompetitions();
  if (epoch !== referenceDataEpoch) return listCompetitions();
  competitions = rows.map(mapDatabaseCompetition);
  return listCompetitions();
}

export async function getMatches(): Promise<Match[]> {
  const epoch = referenceDataEpoch;
  const rows = await loadRows(() => supabase.from("matches").select("*"));
  if (!rows) return listMatches();
  if (epoch !== referenceDataEpoch) return listMatches();
  matches = rows.map(mapDatabaseMatch);
  return listMatches();
}

export async function hydrateReferenceData(): Promise<void> {
  await Promise.all([
    getPlayers(),
    getOrganizations(),
    getTeams(),
    getCompetitions(),
    getMatches(),
  ]);
}

function allPlayerAffiliations(playerId: string) {
  const updates = affiliationUpdates.get(playerId) ?? [];
  const updatedIds = new Set(updates.map((affiliation) => affiliation.id));
  return [
    ...playerAffiliations.filter(
      (affiliation) => affiliation.playerId === playerId && !updatedIds.has(affiliation.id),
    ),
    ...updates,
  ];
}

function appendAffiliationJourneyEvent(
  affiliation: PlayerAffiliation,
  action: "started" | "ended",
  date: string,
) {
  const team = affiliation.teamId ? getTeam(affiliation.teamId) : undefined;
  const organization = getOrganization(affiliation.organizationId);
  const title =
    action === "started"
      ? `Joined ${team?.name ?? organization?.name ?? "organization"}`
      : `Left ${team?.name ?? organization?.name ?? "organization"}`;
  const event: JourneyEvent = {
    id: `${affiliation.id}-${action}`,
    date,
    year: Number(date.slice(0, 4)),
    type: action === "ended" ? "leave" : affiliation.kind === "team" ? "team" : "join",
    title,
    detail: `${affiliation.kind === "team" ? "Team" : "Organization"} affiliation ${action}`,
    orgId: affiliation.organizationId,
    provenance: {
      sourceDomain: affiliation.kind === "team" ? "team_affiliation" : "player_affiliation",
      sourceRecordId: affiliation.id,
      sourceOrganizationId: affiliation.sourceOrganizationId,
      sourceTeamId: affiliation.teamId,
      recordedBy: affiliation.recordedBy,
    },
  };
  journeyUpdates.set(affiliation.playerId, [
    ...(journeyUpdates.get(affiliation.playerId) ?? []),
    event,
  ]);
}

export function listPlayerAffiliations(
  playerId: string,
  options: {
    status?: PlayerAffiliation["status"] | undefined;
    includeHistorical?: boolean | undefined;
  } = {},
) {
  if (!getPlayer(playerId)) return [];
  return allPlayerAffiliations(playerId)
    .filter((affiliation) => !options.status || affiliation.status === options.status)
    .filter((affiliation) => options.includeHistorical !== false || affiliation.status !== "ended")
    .map((affiliation) => ({
      ...affiliation,
      legacyTeamNames: affiliation.legacyTeamNames ? [...affiliation.legacyTeamNames] : undefined,
    }))
    .sort(
      (a, b) =>
        (a.effectiveFrom ?? "9999-12-31").localeCompare(b.effectiveFrom ?? "9999-12-31") ||
        a.id.localeCompare(b.id),
    );
}

export function listPlayerIdentityDocuments(playerId: string): StoredIdentityDocument[] {
  return (identityDocuments.get(playerId) ?? [])
    .map((document) => ({ ...document }))
    .sort((left, right) => right.uploadedAt.localeCompare(left.uploadedAt));
}

export async function recordIdentityDocumentUpload(
  playerId: string,
  file: { name: string; size: number; type: string },
  kind: StoredIdentityDocument["kind"],
): Promise<StoredIdentityDocument> {
  const allowedTypes = new Set(["application/pdf", "image/jpeg", "image/png"]);
  if (!getPlayer(playerId)) throw new Error("Pemain tidak ditemukan.");
  if (!allowedTypes.has(file.type)) throw new Error("Format dokumen harus PDF, JPG, atau PNG.");
  if (file.size < 0 || file.size > 5 * 1024 * 1024) {
    throw new Error("Ukuran dokumen maksimal 5 MB.");
  }

  const document: StoredIdentityDocument = {
    id: `identity-doc-${playerId}-${nextIdentityDocumentId++}`,
    playerId,
    kind,
    fileName: file.name,
    fileSize: file.size,
    mimeType: file.type,
    status: "pending",
    uploadedAt: new Date().toISOString(),
  };
  const existing = identityDocuments.get(playerId) ?? [];
  identityDocuments.set(playerId, [...existing.filter((stored) => stored.kind !== kind), document]);
  return { ...document };
}

export function listPlayerConsentGrants(playerId: string) {
  return guardianConsentGrants
    .filter((grant) => grant.subjectPlayerId === playerId)
    .map((grant) => ({
      id: grant.id,
      scopes: [...grant.categories],
      granted: grant.status === "active",
      expiresAt: grant.effectiveTo ?? null,
    }));
}

export type AffiliationMutationResult =
  | { ok: true; affiliation: PlayerAffiliation }
  | {
      ok: false;
      reason:
        | "player_not_found"
        | "organization_not_found"
        | "team_not_found"
        | "team_organization_mismatch"
        | "organization_affiliation_required"
        | "invalid_scope"
        | "invalid_effective_date"
        | "affiliation_overlap"
        | "affiliation_not_found"
        | "already_ended"
        | "active_team_affiliations";
    };

export type PrimaryContextActor = WorkspaceActor;

export type PrimaryContextResult =
  | { ok: true; context: PrimaryPlayerContext | undefined }
  | {
      ok: false;
      reason:
        | "player_not_found"
        | "forbidden"
        | "organization_affiliation_not_active"
        | "team_affiliation_not_active"
        | "team_organization_mismatch";
    };

export function getPrimaryPlayerContext(playerId: string): PrimaryPlayerContext | undefined {
  const context = primaryContextPreferences.get(playerId);
  if (!context) return undefined;
  const affiliations = allPlayerAffiliations(playerId);
  const organizationAffiliation = affiliations.find(
    (item) =>
      item.id === context.organizationAffiliationId &&
      item.kind === "organization" &&
      item.status === "active",
  );
  const teamAffiliation = context.teamAffiliationId
    ? affiliations.find(
        (item) =>
          item.id === context.teamAffiliationId && item.kind === "team" && item.status === "active",
      )
    : undefined;
  if (!organizationAffiliation || (context.teamAffiliationId && !teamAffiliation)) {
    primaryContextPreferences.delete(playerId);
    return undefined;
  }
  if (teamAffiliation && teamAffiliation.organizationAffiliationId !== organizationAffiliation.id) {
    primaryContextPreferences.delete(playerId);
    return undefined;
  }
  return { ...context };
}

export function setPrimaryPlayerContext(
  playerId: string,
  context: Omit<PrimaryPlayerContext, "playerId"> | null,
  actor: PrimaryContextActor,
): PrimaryContextResult {
  if (!getPlayer(playerId)) return { ok: false, reason: "player_not_found" };
  if (!actor || actor.subjectId !== CURRENT_USER.footballId)
    return { ok: false, reason: "forbidden" };
  const authorized =
    actor.role === "player"
      ? playerId === "p-123"
      : actor.role === "parent" &&
        getCurrentGuardianId() !== undefined &&
        getGuardianAccessDecision(getCurrentGuardianId()!, playerId, "primary_context").allowed;
  if (!authorized) return { ok: false, reason: "forbidden" };
  if (context === null) {
    primaryContextPreferences.delete(playerId);
    return { ok: true, context: undefined };
  }

  const affiliations = allPlayerAffiliations(playerId);
  const organizationAffiliation = affiliations.find(
    (item) =>
      item.id === context.organizationAffiliationId &&
      item.kind === "organization" &&
      item.status === "active",
  );
  if (!organizationAffiliation) return { ok: false, reason: "organization_affiliation_not_active" };
  if (context.teamAffiliationId) {
    const teamAffiliation = affiliations.find(
      (item) =>
        item.id === context.teamAffiliationId && item.kind === "team" && item.status === "active",
    );
    if (!teamAffiliation) return { ok: false, reason: "team_affiliation_not_active" };
    if (teamAffiliation.organizationAffiliationId !== organizationAffiliation.id) {
      return { ok: false, reason: "team_organization_mismatch" };
    }
  }
  const updated = { playerId, ...context };
  primaryContextPreferences.set(playerId, updated);
  return { ok: true, context: { ...updated } };
}

export interface NewPlayerAffiliation {
  playerId: string;
  organizationId: string;
  kind: PlayerAffiliation["kind"];
  teamId?: string | undefined;
  organizationAffiliationId?: string | undefined;
  role: string;
  status?: "active" | "pending" | undefined;
  effectiveFrom: string;
  recordedBy?: string | undefined;
}

function isCalendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

function affiliationTargetMatches(a: PlayerAffiliation, b: NewPlayerAffiliation) {
  return a.kind === b.kind && a.organizationId === b.organizationId && a.teamId === b.teamId;
}

function addPlayerAffiliation(input: NewPlayerAffiliation): AffiliationMutationResult {
  if (!getPlayer(input.playerId)) return { ok: false, reason: "player_not_found" };
  if (!getOrganization(input.organizationId))
    return { ok: false, reason: "organization_not_found" };
  if (!isCalendarDate(input.effectiveFrom)) return { ok: false, reason: "invalid_effective_date" };

  let organizationAffiliation: PlayerAffiliation | undefined;
  if (input.kind === "organization") {
    if (input.teamId || input.organizationAffiliationId)
      return { ok: false, reason: "invalid_scope" };
  } else {
    if (!input.teamId) return { ok: false, reason: "invalid_scope" };
    const team = getTeam(input.teamId);
    if (!team) return { ok: false, reason: "team_not_found" };
    if (team.orgId !== input.organizationId)
      return { ok: false, reason: "team_organization_mismatch" };
    organizationAffiliation = allPlayerAffiliations(input.playerId).find(
      (affiliation) =>
        affiliation.id === input.organizationAffiliationId &&
        affiliation.kind === "organization" &&
        affiliation.organizationId === input.organizationId &&
        affiliation.status !== "ended",
    );
    if (!organizationAffiliation) return { ok: false, reason: "organization_affiliation_required" };
    if (
      organizationAffiliation.effectiveFrom &&
      input.effectiveFrom < organizationAffiliation.effectiveFrom
    ) {
      return { ok: false, reason: "invalid_effective_date" };
    }
  }

  const existing = allPlayerAffiliations(input.playerId).filter((affiliation) =>
    affiliationTargetMatches(affiliation, input),
  );
  if (existing.some((affiliation) => affiliation.status !== "ended")) {
    return { ok: false, reason: "affiliation_overlap" };
  }
  if (
    existing.some(
      (affiliation) => !affiliation.effectiveTo || input.effectiveFrom <= affiliation.effectiveTo,
    )
  ) {
    return { ok: false, reason: "affiliation_overlap" };
  }

  const affiliation: PlayerAffiliation = {
    id: `player-affiliation-${nextAffiliationId++}`,
    playerId: input.playerId,
    organizationId: input.organizationId,
    kind: input.kind,
    teamId: input.teamId,
    organizationAffiliationId: input.kind === "team" ? organizationAffiliation?.id : undefined,
    role: input.role,
    status: input.status ?? "active",
    effectiveFrom: input.effectiveFrom,
    recordedBy: input.recordedBy,
    sourceOrganizationId: input.organizationId,
  };
  affiliationUpdates.set(input.playerId, [
    ...(affiliationUpdates.get(input.playerId) ?? []),
    affiliation,
  ]);
  if (affiliation.status === "active")
    appendAffiliationJourneyEvent(affiliation, "started", input.effectiveFrom);
  return { ok: true, affiliation: { ...affiliation } };
}

function endPlayerAffiliation(
  playerId: string,
  affiliationId: string,
  effectiveTo: string,
  endReason?: string,
): AffiliationMutationResult {
  if (!isCalendarDate(effectiveTo)) return { ok: false, reason: "invalid_effective_date" };
  const affiliation = allPlayerAffiliations(playerId).find((item) => item.id === affiliationId);
  if (!affiliation) return { ok: false, reason: "affiliation_not_found" };
  if (affiliation.status === "ended") return { ok: false, reason: "already_ended" };
  if (affiliation.effectiveFrom && effectiveTo < affiliation.effectiveFrom) {
    return { ok: false, reason: "invalid_effective_date" };
  }
  if (
    affiliation.kind === "organization" &&
    allPlayerAffiliations(playerId).some(
      (item) =>
        item.kind === "team" &&
        item.organizationAffiliationId === affiliationId &&
        item.status !== "ended",
    )
  ) {
    return { ok: false, reason: "active_team_affiliations" };
  }

  const ended: PlayerAffiliation = { ...affiliation, status: "ended", effectiveTo, endReason };
  const updates = affiliationUpdates.get(playerId) ?? [];
  affiliationUpdates.set(playerId, [...updates.filter((item) => item.id !== affiliationId), ended]);
  if (affiliation.status === "active") appendAffiliationJourneyEvent(ended, "ended", effectiveTo);
  const primaryContext = primaryContextPreferences.get(playerId);
  if (
    primaryContext?.organizationAffiliationId === affiliationId ||
    primaryContext?.teamAffiliationId === affiliationId
  ) {
    primaryContextPreferences.delete(playerId);
  }
  const player = getPlayer(playerId);
  if (player && affiliation.kind === "team" && player.teamId === affiliation.teamId) {
    playerUpdates.set(playerId, {
      ...playerUpdates.get(playerId),
      teamId: undefined,
      jersey: undefined,
    });
  }
  if (
    player &&
    affiliation.kind === "organization" &&
    player.orgId === affiliation.organizationId
  ) {
    playerUpdates.set(playerId, {
      ...playerUpdates.get(playerId),
      orgId: undefined,
      teamId: undefined,
      jersey: undefined,
      membership: "completed",
    });
  }
  return { ok: true, affiliation: { ...ended } };
}

export type GuardianAccessDecision =
  | { allowed: true; grant: GuardianConsentGrant }
  | {
      allowed: false;
      reason:
        | "relationship_unverified"
        | "relationship_verification_pending"
        | "relationship_rejected"
        | "relationship_disputed"
        | "relationship_suspended"
        | "relationship_revoked"
        | "no_grant"
        | "grant_expired"
        | "grant_revoked"
        | "grant_suspended"
        | "invalid_grant"
        | "transition_status_unavailable"
        | "adult_access_suspended"
        | "sensitive_records_excluded";
    };

export function getGuardianAccessDecision(
  guardianId: string,
  playerId: string,
  category: GuardianDataCategory,
): GuardianAccessDecision {
  if (category === "sensitive_records")
    return { allowed: false, reason: "sensitive_records_excluded" };
  const guardian = guardians.find((item) => item.id === guardianId);
  const player = players.find((item) => item.id === playerId);
  const relationship = guardianRelationships.find(
    (item) =>
      item.guardianId === guardianId &&
      item.playerId === playerId &&
      item.verificationStatus === "verified",
  );
  if (
    !guardian ||
    !player ||
    !guardian.childIds.includes(playerId) ||
    !player.guardianIds.includes(guardianId)
  ) {
    return { allowed: false, reason: "relationship_unverified" };
  }
  if (!relationship || relationship.verificationStatus !== "verified") {
    return {
      allowed: false,
      reason:
        relationship?.verificationStatus === "revoked"
          ? "relationship_revoked"
          : "relationship_unverified",
    };
  }
  const verification = mockGuardianVerificationRepository.getAccessSnapshot(guardianId, playerId);
  if (!verification.status) return { allowed: false, reason: "relationship_verification_pending" };
  if (
    verification.status === "verification_pending" ||
    verification.status === "submitted" ||
    verification.status === "evidence_review"
  ) {
    return { allowed: false, reason: "relationship_verification_pending" };
  }
  if (verification.status === "rejected")
    return { allowed: false, reason: "relationship_rejected" };
  if (verification.status === "disputed")
    return { allowed: false, reason: "relationship_disputed" };
  if (verification.status === "suspended")
    return { allowed: false, reason: "relationship_suspended" };
  if (verification.status === "revoked" || verification.status === "replaced") {
    return { allowed: false, reason: "relationship_revoked" };
  }
  if (verification.status !== "verified" || !verification.verifiedWithAudit) {
    return { allowed: false, reason: "relationship_unverified" };
  }

  const grants = guardianConsentGrants.filter(
    (grant) =>
      grant.guardianId === guardianId &&
      grant.subjectPlayerId === playerId &&
      grant.categories.includes(category),
  );
  if (!grants.length) return { allowed: false, reason: "no_grant" };
  const validGrants = grants.filter(
    (grant) =>
      grant.status === "active" &&
      isCalendarDate(grant.effectiveFrom) &&
      (!grant.effectiveTo || isCalendarDate(grant.effectiveTo)) &&
      grant.effectiveFrom <= MOCK_TODAY &&
      (!grant.effectiveTo || MOCK_TODAY <= grant.effectiveTo) &&
      grant.purpose.trim().length > 0 &&
      grant.grantedBy.trim().length > 0,
  );
  if (!validGrants.length) {
    if (grants.some((grant) => grant.status === "revoked" || grant.revokedAt)) {
      return { allowed: false, reason: "grant_revoked" };
    }
    if (grants.some((grant) => grant.status === "suspended")) {
      return { allowed: false, reason: "grant_suspended" };
    }
    if (
      grants.some(
        (grant) =>
          grant.effectiveTo && isCalendarDate(grant.effectiveTo) && MOCK_TODAY > grant.effectiveTo,
      )
    ) {
      return { allowed: false, reason: "grant_expired" };
    }
    return { allowed: false, reason: "invalid_grant" };
  }
  if (player.guardianAccessStatus === "adult")
    return { allowed: false, reason: "adult_access_suspended" };
  if (player.guardianAccessStatus !== "minor_confirmed") {
    return { allowed: false, reason: "transition_status_unavailable" };
  }
  return { allowed: true, grant: validGrants[0]! };
}

export function isVerifiedGuardianOfPlayer(guardianId: string, playerId: string) {
  const guardian = guardians.find((item) => item.id === guardianId);
  const player = getPlayer(playerId);
  const relationship = guardianRelationships.find(
    (item) =>
      item.guardianId === guardianId &&
      item.playerId === playerId &&
      item.verificationStatus === "verified",
  );
  return Boolean(
    guardian &&
    player &&
    guardian.childIds.includes(playerId) &&
    player.guardianIds.includes(guardianId) &&
    relationship,
  );
}

export const listGuardianChildren = (guardianId: string) => {
  const guardian = guardians.find((item) => item.id === guardianId);
  if (!guardian) return [];
  return guardian.childIds
    .filter(
      (playerId) =>
        getGuardianAccessDecision(guardian.id, playerId, "profile").allowed &&
        getGuardianAccessDecision(guardian.id, playerId, "affiliations").allowed,
    )
    .map((playerId) => getPlayer(playerId))
    .filter((player): player is Player => player !== undefined)
    .map((player) => ({
      ...player,
      stats: { matches: 0, goals: 0, assists: 0, minutes: 0 },
      attendance: 0,
      guardianIds: [],
    }));
};

export const listCurrentGuardianChildren = () => {
  const guardian = guardians.find((item) => item.footballId === CURRENT_USER.footballId);
  return guardian ? listGuardianChildren(guardian.id) : [];
};

export const assignPlayerToTeam = (playerId: string, teamId: string, actor: WorkspaceActor) => {
  const player = getPlayer(playerId);
  const team = getTeam(teamId);
  if (
    !actor ||
    actor.subjectId !== CURRENT_USER.footballId ||
    actor.role !== "org_admin" ||
    actor.organizationId !== "garuda" ||
    actor.teamId !== teamId ||
    !team ||
    team.orgId !== actor.organizationId
  )
    return false;
  if (
    !player ||
    !team ||
    player.orgId !== team.orgId ||
    player.membership !== "active" ||
    ageCategoryFor(player.birthYear) !== team.ageCategory
  )
    return false;
  if (player.teamId === teamId) return false;
  const organizationAffiliation = allPlayerAffiliations(playerId).find(
    (affiliation) =>
      affiliation.kind === "organization" &&
      affiliation.organizationId === team.orgId &&
      affiliation.status === "active",
  );
  if (!organizationAffiliation) return false;
  const targetTeamAffiliations = allPlayerAffiliations(playerId).filter(
    (affiliation) => affiliation.kind === "team" && affiliation.teamId === teamId,
  );
  if (
    targetTeamAffiliations.some(
      (affiliation) =>
        affiliation.status !== "ended" ||
        !affiliation.effectiveTo ||
        MOCK_TODAY <= affiliation.effectiveTo,
    )
  )
    return false;
  const currentTeamAffiliation = player.teamId
    ? allPlayerAffiliations(playerId).find(
        (affiliation) =>
          affiliation.kind === "team" &&
          affiliation.teamId === player.teamId &&
          affiliation.status !== "ended",
      )
    : undefined;
  if (currentTeamAffiliation?.effectiveFrom && MOCK_TODAY < currentTeamAffiliation.effectiveFrom)
    return false;
  const takenNumbers = new Set(
    listPlayers({ teamId })
      .map((member) => member.jersey)
      .filter((number): number is number => number !== undefined),
  );
  let jersey = 1;
  while (takenNumbers.has(jersey) && jersey <= 99) jersey++;
  if (jersey > 99) return false;
  if (
    currentTeamAffiliation &&
    !endPlayerAffiliation(
      playerId,
      currentTeamAffiliation.id,
      MOCK_TODAY,
      "Reassigned to another team",
    ).ok
  )
    return false;
  const addedAffiliation = addPlayerAffiliation({
    playerId,
    organizationId: team.orgId,
    kind: "team",
    teamId: team.id,
    organizationAffiliationId: organizationAffiliation.id,
    role: "Player",
    effectiveFrom: MOCK_TODAY,
    recordedBy: getCurrentUser().name,
  });
  if (!addedAffiliation.ok) return false;
  playerUpdates.set(playerId, { ...playerUpdates.get(playerId), teamId, jersey });
  return true;
};

export const removePlayerFromTeam = (playerId: string, teamId: string, actor: WorkspaceActor) => {
  const player = getPlayer(playerId);
  const team = getTeam(teamId);
  if (
    !actor ||
    actor.subjectId !== CURRENT_USER.footballId ||
    actor.role !== "org_admin" ||
    actor.organizationId !== "garuda" ||
    actor.teamId !== teamId ||
    !team ||
    team.orgId !== actor.organizationId ||
    !player ||
    player.orgId !== actor.organizationId ||
    player.teamId !== teamId
  )
    return false;
  const affiliation = allPlayerAffiliations(playerId).find(
    (item) => item.kind === "team" && item.teamId === teamId && item.status !== "ended",
  );
  return affiliation
    ? endPlayerAffiliation(playerId, affiliation.id, MOCK_TODAY, "Removed from team").ok
    : false;
};
export const listCompetitions = () => competitions;
export const listMatches = (filter?: {
  competitionId?: string | undefined;
  teamId?: string | undefined;
  categoryId?: string | undefined;
}) =>
  matches
    .filter(
      (m) =>
        (!filter?.competitionId || m.competitionId === filter.competitionId) &&
        (!filter?.categoryId || m.categoryId === filter.categoryId) &&
        (!filter?.teamId || m.homeId === filter.teamId || m.awayId === filter.teamId),
    )
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

export const upcomingMatches = (teamId?: string) =>
  listMatches({ teamId }).filter((m) => m.status === "scheduled" || m.status === "live");
export const recentMatches = (teamId?: string) =>
  listMatches({ teamId })
    .filter((m) => m.status === "completed")
    .reverse();

export const listSchedule = (teamIds?: string[]) =>
  schedule
    .filter((s) => s.date >= MOCK_TODAY && (!teamIds || !s.teamId || teamIds.includes(s.teamId)))
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));

export const listTodaySchedule = (teamIds?: string[]) =>
  listSchedule(teamIds).filter((item) => item.date === MOCK_TODAY);

export const getAttendanceSession = (sessionId: string) =>
  schedule.find(
    (item) => item.id === sessionId && (item.type === "training" || item.type === "match"),
  );

export const listAttendanceSessions = (teamId?: string) =>
  schedule
    .filter(
      (item) =>
        (item.type === "training" || item.type === "match") &&
        item.date >= MOCK_TODAY &&
        (!teamId || item.teamId === teamId),
    )
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));

export const listAttendanceRoster = (sessionId: string) => {
  const session = getAttendanceSession(sessionId);
  return session?.teamId ? listPlayers({ teamId: session.teamId }) : [];
};

export function listAttendanceRecords(
  filter: {
    teamId?: string | undefined;
    sessionId?: string | undefined;
    playerId?: string | undefined;
  } = {},
): AttendanceRecord[] {
  const records = new Map<string, AttendanceRecord>();
  for (const record of attendanceRecordSeeds)
    records.set(`${record.sessionId}:${record.playerId}`, record);
  for (const record of attendanceRecordUpdates.values())
    records.set(`${record.sessionId}:${record.playerId}`, record);
  return [...records.values()]
    .filter((record) => !filter.teamId || record.teamId === filter.teamId)
    .filter((record) => !filter.sessionId || record.sessionId === filter.sessionId)
    .filter((record) => !filter.playerId || record.playerId === filter.playerId)
    .map((record) => ({ ...record }));
}

type AttendanceActionFailure = { ok: false; reason: string; message: string };

function normalizedCoachName(name: string) {
  return name
    .trim()
    .replace(/^coach\s+/i, "")
    .toLowerCase();
}

function isAssignedCoach(teamId: string, coachName: string) {
  const team = getTeam(teamId);
  if (!team) return false;
  const coachKey = normalizedCoachName(coachName);
  return [team.coach, team.assistant].some(
    (assigned) => assigned !== undefined && normalizedCoachName(assigned) === coachKey,
  );
}

function sessionStartAt(session: ScheduleItem) {
  return new Date(`${session.date}T${session.start}:00`);
}

function storeAttendanceRecord(record: AttendanceRecord) {
  attendanceRecordUpdates.set(`${record.sessionId}:${record.playerId}`, record);
  return { ...record };
}

export function saveCoachAttendance(input: {
  sessionId: string;
  coachName: string;
  actorId: string;
  recordedAt: string;
  updates: { playerId: string; status: AttendanceStatus }[];
}): { ok: true; records: AttendanceRecord[] } | AttendanceActionFailure {
  const session = getAttendanceSession(input.sessionId);
  if (!session?.teamId)
    return {
      ok: false,
      reason: "session_not_found",
      message: "This session is no longer available.",
    };
  if (!isAssignedCoach(session.teamId, input.coachName)) {
    return {
      ok: false,
      reason: "team_access_denied",
      message: "You can only record attendance for your assigned teams.",
    };
  }
  const rosterIds = new Set(listAttendanceRoster(session.id).map((player) => player.id));
  if (input.updates.some((update) => !rosterIds.has(update.playerId))) {
    return {
      ok: false,
      reason: "player_not_in_team",
      message: "One or more players are not on this session roster.",
    };
  }
  const records = input.updates.map((update) =>
    storeAttendanceRecord({
      id: `att-${session.id}-${update.playerId}`,
      sessionId: session.id,
      teamId: session.teamId!,
      playerId: update.playerId,
      status: update.status,
      recordedByActorId: input.actorId,
      recordedByRole: "coach",
      recordedAt: input.recordedAt,
    }),
  );
  return { ok: true, records };
}

function guardianCanRecordAttendance(guardianId: string, session: ScheduleItem, playerId: string) {
  if (!session.teamId || getPlayer(playerId)?.teamId !== session.teamId) return false;
  return isVerifiedGuardianOfPlayer(guardianId, playerId);
}

function newGuardianAttendanceRecord(
  session: ScheduleItem,
  guardianId: string,
  playerId: string,
  status: AttendanceStatus,
  recordedAt: string,
): AttendanceRecord {
  return {
    id: `att-${session.id}-${playerId}`,
    sessionId: session.id,
    teamId: session.teamId!,
    playerId,
    status,
    recordedByActorId: guardianId,
    recordedByRole: "parent",
    recordedAt,
  };
}

export function guardianSelfCheckIn(input: {
  sessionId: string;
  guardianId: string;
  playerId: string;
  now: Date;
}): { ok: true; record: AttendanceRecord } | AttendanceActionFailure {
  const session = getAttendanceSession(input.sessionId);
  if (!session?.teamId)
    return {
      ok: false,
      reason: "session_not_found",
      message: "This session is no longer available.",
    };
  if (!guardianCanRecordAttendance(input.guardianId, session, input.playerId)) {
    return {
      ok: false,
      reason: "guardian_access_denied",
      message: "This child is not available to your guardian account for attendance.",
    };
  }
  const startsAt = sessionStartAt(session).getTime();
  const now = input.now.getTime();
  if (now < startsAt - 30 * 60_000 || now > startsAt + 15 * 60_000) {
    return {
      ok: false,
      reason: "check_in_window_closed",
      message: "Check-in opens 30 minutes before session start and closes 15 minutes after.",
    };
  }
  const record = storeAttendanceRecord(
    newGuardianAttendanceRecord(
      session,
      input.guardianId,
      input.playerId,
      "present",
      input.now.toISOString(),
    ),
  );
  return { ok: true, record };
}

export function playerSelfCheckIn(input: {
  sessionId: string;
  playerId: string;
  now: Date;
}): { ok: true; record: AttendanceRecord } | AttendanceActionFailure {
  const session = getAttendanceSession(input.sessionId);
  if (!session?.teamId)
    return {
      ok: false,
      reason: "session_not_found",
      message: "This session is no longer available.",
    };
  if (
    input.playerId !== CURRENT_PLAYER_ID ||
    getPlayer(input.playerId)?.teamId !== session.teamId
  ) {
    return {
      ok: false,
      reason: "player_access_denied",
      message: "You can only check in for your own player identity.",
    };
  }
  const startsAt = sessionStartAt(session).getTime();
  const now = input.now.getTime();
  if (now < startsAt - 30 * 60_000 || now > startsAt + 15 * 60_000) {
    return {
      ok: false,
      reason: "check_in_window_closed",
      message: "Check-in opens 30 minutes before session start and closes 15 minutes after.",
    };
  }
  const record = storeAttendanceRecord({
    id: `att-${session.id}-${input.playerId}`,
    sessionId: session.id,
    teamId: session.teamId,
    playerId: input.playerId,
    status: "present",
    recordedByActorId: input.playerId,
    recordedByRole: "player",
    recordedAt: input.now.toISOString(),
  });
  return { ok: true, record };
}

export function reportGuardianAbsence(input: {
  sessionId: string;
  guardianId: string;
  playerId: string;
  reason: string;
  now: Date;
}): { ok: true; record: AttendanceRecord } | AttendanceActionFailure {
  const session = getAttendanceSession(input.sessionId);
  if (!session?.teamId)
    return {
      ok: false,
      reason: "session_not_found",
      message: "This session is no longer available.",
    };
  if (!guardianCanRecordAttendance(input.guardianId, session, input.playerId)) {
    return {
      ok: false,
      reason: "guardian_access_denied",
      message: "This child is not available to your guardian account for attendance.",
    };
  }
  if (input.now.getTime() >= sessionStartAt(session).getTime()) {
    return {
      ok: false,
      reason: "session_started",
      message: "An advance absence can only be reported before the session starts.",
    };
  }
  const reason = input.reason.trim();
  if (!reason)
    return {
      ok: false,
      reason: "reason_required",
      message: "Add a reason before reporting an absence.",
    };

  const submittedAt = input.now.toISOString();
  const record = storeAttendanceRecord(
    newGuardianAttendanceRecord(session, input.guardianId, input.playerId, "excused", submittedAt),
  );
  const notice: AbsenceNotice = {
    id: `absence-${session.id}-${input.playerId}`,
    sessionId: session.id,
    teamId: session.teamId,
    playerId: input.playerId,
    guardianId: input.guardianId,
    reason,
    submittedAt,
  };
  absenceNoticeUpdates.set(`${session.id}:${input.playerId}`, notice);
  return { ok: true, record };
}

export function getTeamAttendanceSummary(
  teamId: string,
  fromDate = attendanceThirtyDayStart(),
): AttendanceSummary[] {
  const records = listAttendanceRecords({ teamId }).filter(
    (record) => record.recordedAt.slice(0, 10) >= fromDate,
  );
  return listPlayers({ teamId }).map((player) => calculateAttendanceSummary(player.id, records));
}

export function calculateAttendanceSummary(
  playerId: string,
  records: AttendanceRecord[],
): AttendanceSummary {
  const playerRecords = records.filter((record) => record.playerId === playerId);
  const excusedSessions = playerRecords.filter((record) => record.status === "excused").length;
  const attendedSessions = playerRecords.filter(
    (record) => record.status === "present" || record.status === "late",
  ).length;
  const denominator = playerRecords.length - excusedSessions;
  return {
    playerId,
    totalSessions: playerRecords.length,
    attendedSessions,
    excusedSessions,
    absentSessions: playerRecords.filter((record) => record.status === "absent").length,
    rate: denominator ? Math.round((attendedSessions / denominator) * 1000) / 10 : 0,
  };
}

export function calculateTeamAttendanceRate(summaries: AttendanceSummary[]) {
  const attended = summaries.reduce((total, summary) => total + summary.attendedSessions, 0);
  const countable = summaries.reduce(
    (total, summary) => total + summary.totalSessions - summary.excusedSessions,
    0,
  );
  return countable ? Math.round((attended / countable) * 1000) / 10 : 0;
}

function attendanceThirtyDayStart() {
  const date = new Date(`${MOCK_TODAY}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() - 29);
  return date.toISOString().slice(0, 10);
}

export function getAttendanceAbsenceNotices(
  teamId: string,
  actor: { role: RoleId; coachName?: string | undefined; guardianId?: string | undefined },
): AbsenceNotice[] {
  const team = getTeam(teamId);
  const allowed =
    actor.role === "org_admin"
      ? team?.orgId === "garuda"
      : actor.role === "coach" &&
        actor.coachName !== undefined &&
        isAssignedCoach(teamId, actor.coachName);
  if (!allowed) return [];
  const notices = new Map<string, AbsenceNotice>();
  for (const notice of absenceNoticeSeeds)
    notices.set(`${notice.sessionId}:${notice.playerId}`, notice);
  for (const notice of absenceNoticeUpdates.values())
    notices.set(`${notice.sessionId}:${notice.playerId}`, notice);
  return [...notices.values()]
    .filter((notice) => notice.teamId === teamId)
    .map((notice) => ({ ...notice }));
}

export const listNotifications = (role: string) =>
  notifications.filter((n) => n.roles.includes(role));

export function listPlayerJourney(
  playerId: string,
  options: {
    from?: string | undefined;
    to?: string | undefined;
    sourceDomain?: JourneySourceDomain | undefined;
  } = {},
): JourneyEvent[] {
  if (!getPlayer(playerId)) return [];
  return [...(journeys[playerId] ?? []), ...(journeyUpdates.get(playerId) ?? [])]
    .filter(
      (event) =>
        isCalendarDate(event.date) &&
        event.id.trim().length > 0 &&
        event.title.trim().length > 0 &&
        (!event.provenance || event.provenance.sourceRecordId.trim().length > 0),
    )
    .filter((event) => !options.from || event.date >= options.from)
    .filter((event) => !options.to || event.date <= options.to)
    .filter(
      (event) => !options.sourceDomain || event.provenance?.sourceDomain === options.sourceDomain,
    )
    .map((event) => ({
      ...event,
      provenance: event.provenance ? { ...event.provenance } : undefined,
    }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

export interface PlayerAccessProjection {
  player: Player;
  scope:
    | { kind: "player" }
    | { kind: "guardian"; guardianId: string }
    | { kind: "organization"; organizationId: string }
    | { kind: "team"; teamId: string };
  affiliations: PlayerAffiliation[];
  journey: JourneyEvent[];
  permissions: {
    canViewDevelopment: boolean;
    canViewMatches: boolean;
    canViewPlayerStats: boolean;
    canViewSchedule: boolean;
    canViewAchievements: boolean;
    canViewDocuments: boolean;
  };
}

export type PlayerAccessResult =
  | { ok: true; access: PlayerAccessProjection }
  | {
      ok: false;
      reason:
        | "player_not_found"
        | "forbidden"
        | "scope_unavailable"
        | Extract<GuardianAccessDecision, { allowed: false }>["reason"];
    };

function normalizedActorName(name: string) {
  return name
    .trim()
    .replace(/^coach\s+/i, "")
    .toLowerCase();
}

function assignedTeamIdsForCurrentCoach() {
  const coachName = normalizedActorName(CURRENT_USER.name);
  return new Set(
    teams
      .filter((team) =>
        [team.coach, team.assistant].some(
          (name) => name && normalizedActorName(name) === coachName,
        ),
      )
      .map((team) => team.id),
  );
}

function journeyForCoach(playerId: string, teamId: string) {
  const affiliations = allPlayerAffiliations(playerId);
  return listPlayerJourney(playerId).filter((event) => {
    const provenance = event.provenance;
    if (!provenance) return false;
    const sourceTeamId =
      provenance.sourceTeamId ??
      affiliations.find(
        (affiliation) =>
          affiliation.id === provenance.sourceRecordId && affiliation.kind === "team",
      )?.teamId;
    return sourceTeamId === teamId;
  });
}

function journeyForOrganization(playerId: string, organizationId: string) {
  return listPlayerJourney(playerId).filter(
    (event) =>
      event.provenance?.sourceOrganizationId === organizationId ||
      (!event.provenance?.sourceOrganizationId &&
        event.provenance?.sourceDomain === "player_identity"),
  );
}

function guardianJourneyCategory(event: JourneyEvent): GuardianDataCategory | undefined {
  switch (event.provenance?.sourceDomain) {
    case "player_identity":
      return "profile";
    case "player_affiliation":
    case "team_affiliation":
      return "affiliations";
    case "match":
      return "matches";
    case "competition":
      return "competitions";
    case "achievement":
      return "achievements";
    case "training_session":
      return "schedule";
    case "attendance_record":
      return "attendance";
    case "development_assessment":
      return "development_assessments";
    case "coach_observation":
      return "coach_observations";
    default:
      if (event.type === "identity" || event.type === "verification") return "profile";
      if (event.type === "join" || event.type === "leave" || event.type === "team")
        return "affiliations";
      if (event.type === "competition") return "competitions";
      if (event.type === "achievement") return "achievements";
      return undefined;
  }
}

export function getPlayerAccessForActor(
  playerId: string,
  actor: WorkspaceActor,
): PlayerAccessResult {
  if (!actor || actor.subjectId !== CURRENT_USER.footballId)
    return { ok: false, reason: "forbidden" };
  if (!players.some((player) => player.id === playerId))
    return { ok: false, reason: "player_not_found" };

  let scope: PlayerAccessProjection["scope"];
  let affiliations: PlayerAffiliation[];
  let journey: JourneyEvent[];
  let permissions: PlayerAccessProjection["permissions"];

  if (actor.role === "player") {
    if (playerId !== "p-123") return { ok: false, reason: "forbidden" };
    scope = { kind: "player" };
    affiliations = listPlayerAffiliations(playerId);
    journey = listPlayerJourney(playerId);
    permissions = {
      canViewDevelopment: true,
      canViewMatches: true,
      canViewPlayerStats: true,
      canViewSchedule: true,
      canViewAchievements: true,
      canViewDocuments: false,
    };
  } else if (actor.role === "parent") {
    const guardianId = getCurrentGuardianId();
    if (!guardianId) return { ok: false, reason: "forbidden" };
    for (const category of ["profile", "journey", "affiliations"] as const) {
      const decision = getGuardianAccessDecision(guardianId, playerId, category);
      if (!decision.allowed) return { ok: false, reason: decision.reason };
    }
    scope = { kind: "guardian", guardianId };
    affiliations = listPlayerAffiliations(playerId).filter(
      (affiliation) => affiliation.status === "active",
    );
    journey = listPlayerJourney(playerId).filter((event) => {
      const category = guardianJourneyCategory(event);
      return (
        category !== undefined && getGuardianAccessDecision(guardianId, playerId, category).allowed
      );
    });
    permissions = {
      canViewDevelopment: false,
      canViewMatches: getGuardianAccessDecision(guardianId, playerId, "matches").allowed,
      canViewPlayerStats: false,
      canViewSchedule: getGuardianAccessDecision(guardianId, playerId, "schedule").allowed,
      canViewAchievements: false,
      canViewDocuments: false,
    };
  } else if (actor.role === "coach") {
    const assignedTeamIds = assignedTeamIdsForCurrentCoach();
    const activeTeamAffiliation = allPlayerAffiliations(playerId).find(
      (affiliation) =>
        affiliation.kind === "team" &&
        affiliation.status === "active" &&
        Boolean(affiliation.teamId && assignedTeamIds.has(affiliation.teamId)),
    );
    if (!activeTeamAffiliation?.teamId) return { ok: false, reason: "forbidden" };
    scope = { kind: "team", teamId: activeTeamAffiliation.teamId };
    affiliations = listPlayerAffiliations(playerId).filter(
      (affiliation) =>
        affiliation.kind === "team" &&
        affiliation.status === "active" &&
        affiliation.teamId === activeTeamAffiliation.teamId,
    );
    journey = journeyForCoach(playerId, activeTeamAffiliation.teamId);
    permissions = {
      canViewDevelopment: true,
      canViewMatches: true,
      canViewPlayerStats: true,
      canViewSchedule: true,
      canViewAchievements: false,
      canViewDocuments: false,
    };
  } else if (actor.role === "org_admin") {
    const organizationId = actor.organizationId;
    if (organizationId !== "garuda") return { ok: false, reason: "scope_unavailable" };
    const activeOrganizationAffiliation = allPlayerAffiliations(playerId).find(
      (affiliation) =>
        affiliation.kind === "organization" &&
        affiliation.organizationId === organizationId &&
        affiliation.status !== "ended",
    );
    if (!activeOrganizationAffiliation) return { ok: false, reason: "forbidden" };
    scope = { kind: "organization", organizationId };
    affiliations = listPlayerAffiliations(playerId).filter(
      (affiliation) =>
        affiliation.organizationId === organizationId && affiliation.status !== "ended",
    );
    journey = journeyForOrganization(playerId, organizationId);
    permissions = {
      canViewDevelopment: false,
      canViewMatches: false,
      canViewPlayerStats: false,
      canViewSchedule: false,
      canViewAchievements: false,
      canViewDocuments: false,
    };
  } else {
    return { ok: false, reason: "forbidden" };
  }

  const player = getPlayer(playerId);
  if (!player) return { ok: false, reason: "scope_unavailable" };
  return { ok: true, access: { player, scope, affiliations, journey, permissions } };
}

export const getJourney = (playerId: string): JourneyEvent[] => listPlayerJourney(playerId);
export const getMemberships = (playerId: string) => {
  const affiliations = listPlayerAffiliations(playerId);
  const teamAffiliations = affiliations.filter((affiliation) => affiliation.kind === "team");
  return affiliations
    .filter((affiliation) => affiliation.kind === "organization")
    .map((organizationAffiliation): Membership => ({
      orgId: organizationAffiliation.organizationId,
      role: organizationAffiliation.role,
      from: organizationAffiliation.effectiveFrom,
      to: organizationAffiliation.effectiveTo,
      status:
        organizationAffiliation.status === "ended" ? "completed" : organizationAffiliation.status,
      teams: [
        ...(organizationAffiliation.legacyTeamNames ?? []),
        ...teamAffiliations
          .filter(
            (teamAffiliation) =>
              teamAffiliation.organizationAffiliationId === organizationAffiliation.id,
          )
          .map((teamAffiliation) => getTeam(teamAffiliation.teamId)?.name)
          .filter((name): name is string => name !== undefined),
      ],
    }));
};
export const getAchievements = (playerId: string) => achievements[playerId] ?? [];
export function getDocuments(
  _playerId: string,
  _actor: WorkspaceActor,
): PlayerDocument[] | undefined {
  return undefined;
}
export const listChildRegistrations = (childId?: string) =>
  childRegistrations
    .filter((registration) => !childId || registration.childId === childId)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
export const listChildPayments = (childId?: string) =>
  childPayments
    .filter((payment) => !childId || payment.childId === childId)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

export interface StandingRow {
  teamId: string;
  p: number;
  w: number;
  d: number;
  l: number;
  gf: number;
  ga: number;
  pts: number;
}

/** Computes group standings from completed matches. */
export function computeStandings(teamIds: string[], source: Match[]): StandingRow[] {
  const rows = new Map<string, StandingRow>(
    teamIds.map((id) => [id, { teamId: id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }]),
  );
  for (const m of source) {
    if (m.status !== "completed" || !m.score) continue;
    const h = rows.get(m.homeId);
    const a = rows.get(m.awayId);
    if (!h || !a) continue;
    h.p++;
    a.p++;
    h.gf += m.score.home;
    h.ga += m.score.away;
    a.gf += m.score.away;
    a.ga += m.score.home;
    if (m.score.home > m.score.away) {
      h.w++;
      a.l++;
      h.pts += 3;
    } else if (m.score.home < m.score.away) {
      a.w++;
      h.l++;
      a.pts += 3;
    } else {
      h.d++;
      a.d++;
      h.pts++;
      a.pts++;
    }
  }
  return [...rows.values()].sort(
    (x, y) => y.pts - x.pts || y.gf - y.ga - (x.gf - x.ga) || y.gf - x.gf,
  );
}

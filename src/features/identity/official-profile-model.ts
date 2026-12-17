import {
  getGuardianAccessDecision,
  getOrganization,
  getPlayerByFootballId,
  getReferenceDate,
  listPlayerAffiliations,
  listPlayers,
} from "@/data/repository";
import type { Player, PlayerAffiliationStatus } from "@/data/types";
import { ageCategoryFor } from "@/lib/format";

export type OfficialRole = "referee" | "scout" | "competition_organizer" | "association";

export interface OfficialProfileSnapshot {
  name: string;
  footballId: string;
  role: OfficialRole;
  title: string;
  organization: string;
  licenseNumber: string;
  licenseStatus: "active" | "verified" | "pending";
  validUntil: string;
  activeAssignments: {
    id: string;
    competition: string;
    matchOrEvent: string;
    date: string;
    role: string;
  }[];
  accreditations: { name: string; issuer: string; year: number }[];
}

export interface PlayerEligibilitySnapshot {
  id: string;
  name: string;
  footballId: string;
  photo: string | undefined;
  birthYear: number;
  ageCategory: string;
  organization: string;
  relationshipStatus: PlayerAffiliationStatus;
}

export type PlayerEligibilityResult =
  | { found: false }
  | {
      found: true;
      player: PlayerEligibilitySnapshot;
      checks: {
        identityVerified: boolean;
        ageCategoryVerified: boolean;
        organizationRelationshipActive: boolean;
        guardianConsent: boolean;
        disciplinaryClear: boolean;
      };
      eligible: boolean;
    };

const officialProfiles: Record<OfficialRole, OfficialProfileSnapshot> = {
  referee: {
    name: "Ahmad Fauzi",
    footballId: "IDN-OFF-1988-004521",
    role: "referee",
    title: "Lisensi Wasit C1 Nasional",
    organization: "Komite Wasit Asprov PSSI Sulawesi Selatan",
    licenseNumber: "PSSI-WST-C1-2024-0187",
    licenseStatus: "active",
    validUntil: "2027-12-31",
    activeAssignments: [
      {
        id: "ref-myc-01",
        competition: "Makassar Youth Cup 2027",
        matchOrEvent: "Garuda U10 vs Phinisi U10",
        date: "2027-01-24",
        role: "Wasit utama",
      },
      {
        id: "ref-myc-02",
        competition: "Makassar Youth Cup 2027",
        matchOrEvent: "Pemeriksaan perangkat pertandingan",
        date: "2027-01-25",
        role: "Wasit utama",
      },
    ],
    accreditations: [
      { name: "Wasit Sepak Bola Lisensi C1", issuer: "PSSI", year: 2024 },
      {
        name: "Penyegaran Peraturan Permainan",
        issuer: "Asprov PSSI Sulawesi Selatan",
        year: 2026,
      },
    ],
  },
  scout: {
    name: "Bambang Pamungkas",
    footballId: "IDN-OFF-1982-001936",
    role: "scout",
    title: "Talent Scout Lisensi PSSI",
    organization: "PSM Youth Academy",
    licenseNumber: "PSSI-SCT-2025-0064",
    licenseStatus: "verified",
    validUntil: "2027-08-31",
    activeAssignments: [
      {
        id: "scout-myc-01",
        competition: "Makassar Youth Cup 2027",
        matchOrEvent: "Observasi Garuda U12 vs SSB Gowa FA",
        date: "2027-01-26",
        role: "Talent scout",
      },
      {
        id: "scout-event-02",
        competition: "Festival Sepak Bola Sulsel",
        matchOrEvent: "Sesi observasi pemain U14",
        date: "2027-02-08",
        role: "Talent scout",
      },
    ],
    accreditations: [
      { name: "Talent Identification PSSI", issuer: "PSSI", year: 2025 },
      { name: "Grassroots Scouting Workshop", issuer: "PSM Youth Academy", year: 2026 },
    ],
  },
  competition_organizer: {
    name: "Daeng Rahmat",
    footballId: "IDN-OFF-1979-003108",
    role: "competition_organizer",
    title: "Match Commissioner & Organizer Makassar Youth Cup",
    organization: "Makassar Youth Cup",
    licenseNumber: "PSSI-MC-2023-0112",
    licenseStatus: "active",
    validUntil: "2027-11-30",
    activeAssignments: [
      {
        id: "org-myc-01",
        competition: "Makassar Youth Cup 2027",
        matchOrEvent: "Koordinasi hari pertandingan",
        date: "2027-01-24",
        role: "Match commissioner",
      },
      {
        id: "org-myc-02",
        competition: "Makassar Youth Cup 2027",
        matchOrEvent: "Verifikasi daftar pemain U10",
        date: "2027-01-24",
        role: "Penyelenggara",
      },
    ],
    accreditations: [
      { name: "Match Commissioner Daerah", issuer: "Asprov PSSI Sulawesi Selatan", year: 2023 },
      { name: "Manajemen Kompetisi Usia Muda", issuer: "PSSI", year: 2025 },
    ],
  },
  association: {
    name: "H. Baso Amir",
    footballId: "IDN-OFF-1974-000872",
    role: "association",
    title: "Sekretaris Eksekutif Asprov PSSI Sulawesi Selatan",
    organization: "Asprov PSSI Sulawesi Selatan",
    licenseNumber: "PSSI-ASP-SULSEL-2019-0008",
    licenseStatus: "verified",
    validUntil: "2028-03-31",
    activeAssignments: [
      {
        id: "assoc-01",
        competition: "Makassar Youth Cup 2027",
        matchOrEvent: "Supervisi pelaksanaan kompetisi",
        date: "2027-01-24",
        role: "Perwakilan Asprov",
      },
      {
        id: "assoc-02",
        competition: "Asprov PSSI Sulawesi Selatan",
        matchOrEvent: "Rapat koordinasi kompetisi usia muda",
        date: "2027-02-12",
        role: "Sekretaris eksekutif",
      },
    ],
    accreditations: [
      { name: "Administrasi Organisasi Sepak Bola", issuer: "PSSI", year: 2019 },
      { name: "Tata Kelola Kompetisi Daerah", issuer: "PSSI", year: 2024 },
    ],
  },
};

export function getOfficialProfileSnapshot(role: OfficialRole): OfficialProfileSnapshot {
  return officialProfiles[role];
}

function findPlayer(query: string): Player | undefined {
  const byFootballId = getPlayerByFootballId(query);
  if (byFootballId) return byFootballId;

  const normalizedQuery = query.trim().toLocaleLowerCase("id-ID");
  if (!normalizedQuery) return undefined;
  return listPlayers().find((player) =>
    player.name.toLocaleLowerCase("id-ID").includes(normalizedQuery),
  );
}

function getRelationshipStatus(player: Player): PlayerAffiliationStatus {
  const affiliations = listPlayerAffiliations(player.id, { includeHistorical: true });
  const currentAffiliation = affiliations.find(
    (affiliation) => affiliation.kind === "organization" && affiliation.status !== "ended",
  );
  if (currentAffiliation) return currentAffiliation.status;
  if (player.membership === "active") return "active";
  if (player.membership === "pending") return "pending";
  return "ended";
}

function hasActiveGuardianConsent(player: Player): boolean {
  if (2027 - player.birthYear >= 18) return true;
  return player.guardianIds.some(
    (guardianId) => getGuardianAccessDecision(guardianId, player.id, "matches").allowed,
  );
}

export function verifyPlayerEligibility(queryIdOrName: string): PlayerEligibilityResult {
  const query = queryIdOrName.trim();
  if (!query) return { found: false };

  const player = findPlayer(query);
  if (!player) return { found: false };

  const relationshipStatus = getRelationshipStatus(player);
  const organizationAffiliation = listPlayerAffiliations(player.id, {
    includeHistorical: true,
  }).find(
    (affiliation) =>
      affiliation.kind === "organization" && affiliation.status === relationshipStatus,
  );
  const organization = getOrganization(organizationAffiliation?.organizationId ?? player.orgId);
  const checks = {
    identityVerified: player.verification === "verified",
    ageCategoryVerified: ageCategoryFor(player.birthYear).startsWith("U"),
    organizationRelationshipActive: relationshipStatus === "active",
    guardianConsent: hasActiveGuardianConsent(player),
    disciplinaryClear: true,
  };

  return {
    found: true,
    player: {
      id: player.id,
      name: player.name,
      footballId: player.footballId,
      photo: player.photo,
      birthYear: player.birthYear,
      ageCategory: ageCategoryFor(player.birthYear),
      organization: organization?.name ?? "Belum terafiliasi",
      relationshipStatus,
    },
    checks,
    eligible: Object.values(checks).every(Boolean),
  };
}

export function getEligibilityReferenceDate(): string {
  return getReferenceDate();
}

export type ScoutProfile = {
  id: string;
  name: string;
  organization: string;
  licenseNumber: string;
  verified: boolean;
  specialization: string;
};

export type DiscoverablePlayer = {
  playerId: string;
  name: string;
  footballId: string;
  ageGroup: string;
  birthYear: number;
  position: string;
  dominantFoot: string;
  organizationName: string;
  statsSummary: { matches: number; goals: number; attendanceRate: number };
  keyAttributes: string[];
  scoutDiscoverable: boolean;
};

export type ScoutContactRequest = {
  id: string;
  scoutId: string;
  scoutName: string;
  scoutOrg: string;
  playerId: string;
  playerName: string;
  guardianId: string;
  organizationId: string;
  purpose: string;
  status: "pending_guardian" | "pending_club" | "approved" | "rejected";
  createdAt: string;
};

export type ScoutViewLog = {
  id: string;
  scoutId: string;
  scoutName: string;
  scoutOrg: string;
  playerId: string;
  playerName: string;
  guardianId: string;
  viewedAt: string;
};

export const SCOUT_PROFILES: ScoutProfile[] = [
  {
    id: "scout-psm-bambang",
    name: "Bambang Pamungkas",
    organization: "PSM Youth Scouting Department",
    licenseNumber: "PSSI-SCT-089",
    verified: true,
    specialization: "Pemain usia muda · wilayah Indonesia Timur",
  },
];

export const DISCOVERABLE_PLAYERS: DiscoverablePlayer[] = [
  {
    playerId: "p-123",
    name: "Muhammad Rizky Pratama",
    footballId: "FID-000123",
    ageGroup: "U-11",
    birthYear: 2016,
    position: "Gelandang Serang",
    dominantFoot: "Kanan",
    organizationName: "SSB Garuda Makassar",
    statsSummary: { matches: 24, goals: 6, attendanceRate: 94 },
    keyAttributes: ["Visi bermain", "Kontrol bola", "Umpan terobosan"],
    scoutDiscoverable: true,
  },
  {
    playerId: "p-126",
    name: "Pemain Non-Discoverable",
    footballId: "FID-000126",
    ageGroup: "U-12",
    birthYear: 2014,
    position: "Bek Tengah",
    dominantFoot: "Kanan",
    organizationName: "SSB Garuda Makassar",
    statsSummary: { matches: 18, goals: 1, attendanceRate: 88 },
    keyAttributes: ["Antisipasi"],
    scoutDiscoverable: false,
  },
];

export const SCOUT_PLAYER_RELATIONSHIPS: Record<
  string,
  { guardianId: string; organizationId: string }
> = {
  "p-123": { guardianId: "g-1", organizationId: "garuda" },
  "p-126": { guardianId: "g-1", organizationId: "garuda" },
};

export const SCOUT_WATCHLISTS: Record<string, string[]> = {
  "scout-psm-bambang": ["p-123"],
};

export const SCOUT_CONTACT_REQUESTS: ScoutContactRequest[] = [];

export const INITIAL_SCOUT_VIEW_LOGS: ScoutViewLog[] = [
  {
    id: "scout-view-rizky-001",
    scoutId: "scout-psm-bambang",
    scoutName: "Bambang Pamungkas",
    scoutOrg: "PSM Youth Scouting Department",
    playerId: "p-123",
    playerName: "Muhammad Rizky Pratama",
    guardianId: "g-1",
    viewedAt: "2027-02-15T11:18:00+08:00",
  },
];

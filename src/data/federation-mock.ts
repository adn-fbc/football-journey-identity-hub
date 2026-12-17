export interface FederationMetrics {
  accreditedSsbs: number;
  verifiedPlayers: number;
  licensedCoaches: number;
}

export interface AccreditationRecord {
  id: string;
  organization: string;
  region: string;
  tier: "Utama" | "Madya" | "Pratama";
  submittedAt: string;
  status: "pending" | "verified" | "returned";
}

export interface NationalSanction {
  id: string;
  competition: string;
  region: string;
  organizer: string;
  submittedAt: string;
  status: "pending" | "sanctioned" | "returned";
}

export interface PlayerPassportRecord {
  maskedFootballId: string;
  region: string;
  verifiedAt: string;
}

export interface CoachLicenceRecord {
  credentialId: string;
  level: string;
  region: string;
  validUntil: string;
  status: "active" | "pending";
}

export const FEDERATION_METRICS: FederationMetrics = {
  accreditedSsbs: 1842,
  verifiedPlayers: 128640,
  licensedCoaches: 9365,
};

export const ACCREDITATION_QUEUE: AccreditationRecord[] = [
  {
    id: "acc-001",
    organization: "SSB Garuda Makassar",
    region: "Sulawesi Selatan",
    tier: "Madya",
    submittedAt: "2026-12-08",
    status: "pending",
  },
  {
    id: "acc-002",
    organization: "Akademi Muda Bandung",
    region: "Jawa Barat",
    tier: "Utama",
    submittedAt: "2026-12-10",
    status: "pending",
  },
  {
    id: "acc-003",
    organization: "SSB Bintang Surabaya",
    region: "Jawa Timur",
    tier: "Pratama",
    submittedAt: "2026-12-12",
    status: "pending",
  },
];

export const NATIONAL_SANCTIONS: NationalSanction[] = [
  {
    id: "san-001",
    competition: "Piala Soeratin U-15 Sulawesi Selatan",
    region: "Sulawesi Selatan",
    organizer: "Asprov PSSI Sulawesi Selatan",
    submittedAt: "2026-12-04",
    status: "pending",
  },
  {
    id: "san-002",
    competition: "Liga TopSkor U-13 Jawa Barat",
    region: "Jawa Barat",
    organizer: "Asprov PSSI Jawa Barat",
    submittedAt: "2026-12-09",
    status: "sanctioned",
  },
  {
    id: "san-003",
    competition: "Festival Sepak Bola Usia Dini Bali",
    region: "Bali",
    organizer: "Askab PSSI Badung",
    submittedAt: "2026-12-11",
    status: "pending",
  },
];

export const PLAYER_PASSPORTS: PlayerPassportRecord[] = [
  { maskedFootballId: "FID-••••-8041", region: "Sulawesi Selatan", verifiedAt: "2026-12-03" },
  { maskedFootballId: "FID-••••-2197", region: "Jawa Barat", verifiedAt: "2026-12-07" },
  { maskedFootballId: "FID-••••-6632", region: "Bali", verifiedAt: "2026-12-11" },
];

export const COACH_LICENCES: CoachLicenceRecord[] = [
  {
    credentialId: "PSSI-C-SS-0428",
    level: "PSSI C",
    region: "Sulawesi Selatan",
    validUntil: "2027-02-14",
    status: "active",
  },
  {
    credentialId: "PSSI-B-JB-0176",
    level: "PSSI B",
    region: "Jawa Barat",
    validUntil: "2027-01-30",
    status: "active",
  },
  {
    credentialId: "PSSI-C-JT-0921",
    level: "PSSI C",
    region: "Jawa Timur",
    validUntil: "2027-03-08",
    status: "pending",
  },
];

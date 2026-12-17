export type CoachLicence = {
  id: string;
  coachFootballId: string;
  level: string;
  issuer: string;
  licenceNumber: string;
  issuedAt: string;
  expiresAt: string;
  verificationStatus: "verified" | "pending" | "expired";
  documentUrl: string;
  visibility: "public" | "private";
};

export type CoachingHistoryRecord = {
  id: string;
  coachFootballId: string;
  organizationName: string;
  teamName: string;
  ageCategory: string;
  startYear: number;
  endYear: number | null;
  isCurrent: boolean;
  roleTitle: string;
};

export type CpdCourse = {
  id: string;
  title: string;
  organizer: string;
  hours: number;
  completedAt: string;
  certificateId: string;
};

export const DEFAULT_COACH_FOOTBALL_ID = "coach-budi-001";

export const COACH_PROFILE = {
  coachFootballId: DEFAULT_COACH_FOOTBALL_ID,
  fullName: "Budi Santoso",
  displayName: "Coach Budi Santoso",
  homeBase: "Makassar, Sulawesi Selatan",
};

export const COACH_LICENCES: CoachLicence[] = [
  {
    id: "licence-pssi-c",
    coachFootballId: DEFAULT_COACH_FOOTBALL_ID,
    level: "Lisensi C PSSI",
    issuer: "PSSI",
    licenceNumber: "PSSI-C-2024-01842",
    issuedAt: "2024-08-18",
    expiresAt: "2028-08-18",
    verificationStatus: "verified",
    documentUrl: "mock://coach-licences/pssi-c-2024-01842",
    visibility: "private",
  },
  {
    id: "licence-afc-grassroots",
    coachFootballId: DEFAULT_COACH_FOOTBALL_ID,
    level: "AFC Grassroots Certificate",
    issuer: "AFC",
    licenceNumber: "AFC-GR-2023-07116",
    issuedAt: "2023-11-06",
    expiresAt: "2027-11-06",
    verificationStatus: "verified",
    documentUrl: "mock://coach-licences/afc-gr-2023-07116",
    visibility: "public",
  },
];

export const COACHING_HISTORY: CoachingHistoryRecord[] = [
  {
    id: "career-garuda-2019",
    coachFootballId: DEFAULT_COACH_FOOTBALL_ID,
    organizationName: "SSB Garuda Makassar",
    teamName: "Garuda U12",
    ageCategory: "U12",
    startYear: 2019,
    endYear: 2023,
    isCurrent: false,
    roleTitle: "Pelatih kelompok usia",
  },
  {
    id: "career-psm-2024",
    coachFootballId: DEFAULT_COACH_FOOTBALL_ID,
    organizationName: "Akademi PSM Makassar",
    teamName: "PSM U15",
    ageCategory: "U15",
    startYear: 2024,
    endYear: null,
    isCurrent: true,
    roleTitle: "Asisten pelatih",
  },
];

export const CPD_COURSES: CpdCourse[] = [
  {
    id: "cpd-youth-safeguarding-2026",
    title: "Safeguarding dalam Sepak Bola Usia Muda",
    organizer: "PSSI Sulawesi Selatan",
    hours: 6,
    completedAt: "2026-10-12",
    certificateId: "CPD-SS-2026-0941",
  },
  {
    id: "cpd-grassroots-2025",
    title: "AFC Grassroots Coaching Workshop",
    organizer: "AFC · PSSI",
    hours: 8,
    completedAt: "2025-06-22",
    certificateId: "CPD-AFC-2025-2318",
  },
  {
    id: "cpd-first-aid-2025",
    title: "Pertolongan Pertama di Lapangan",
    organizer: "PSSI Sulawesi Selatan",
    hours: 4,
    completedAt: "2025-03-08",
    certificateId: "CPD-SS-2025-0417",
  },
];

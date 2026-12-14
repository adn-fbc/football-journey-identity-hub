export type Opportunity = {
  id: string;
  title: string;
  organizationId: string;
  organizationName: string;
  type: "trial" | "camp" | "scholarship";
  ageCategory: "U10" | "U12" | "U14" | "U16";
  birthYearMin: number;
  birthYearMax: number;
  location: string;
  dates: string;
  deadline: string;
  quota: number;
  applicantCount: number;
  description: string;
  requirements: string[];
};

export type OpportunityApplication = {
  id: string;
  opportunityId: string;
  playerId: string;
  playerName: string;
  footballId: string;
  guardianId: string;
  status: "awaiting_guardian_approval" | "under_review" | "invited" | "declined";
  appliedAt: string;
  sharedSections: string[];
  guardianApproved?: boolean;
};

export const OPPORTUNITIES: Opportunity[] = [
  {
    id: "opportunity-epa-u14-makassar",
    title: "Seleksi Terbuka Elite Pro Academy U-14 Makassar",
    organizationId: "psm-youth",
    organizationName: "Akademi PSM Makassar",
    type: "trial",
    ageCategory: "U14",
    birthYearMin: 2013,
    birthYearMax: 2014,
    location: "Lapangan Akademi PSM, Makassar",
    dates: "15–16 Maret 2027",
    deadline: "2027-03-01",
    quota: 40,
    applicantCount: 27,
    description:
      "Seleksi terbuka untuk pemain usia U-14 yang ingin mengikuti program pembinaan Elite Pro Academy.",
    requirements: ["Football ID aktif", "Surat izin wali", "Sepatu dan perlengkapan latihan"],
  },
  {
    id: "opportunity-garuda-scholarship-2027",
    title: "Beasiswa Pelatihan Intensif SSB Garuda 2027",
    organizationId: "garuda",
    organizationName: "SSB Garuda Makassar",
    type: "scholarship",
    ageCategory: "U12",
    birthYearMin: 2015,
    birthYearMax: 2016,
    location: "Lapangan Hasanuddin, Makassar",
    dates: "April–September 2027",
    deadline: "2027-03-20",
    quota: 12,
    applicantCount: 8,
    description: "Dukungan biaya latihan intensif enam bulan untuk pemain muda Sulawesi Selatan.",
    requirements: ["Pemain kelahiran 2015–2016", "Persetujuan wali", "Komitmen mengikuti latihan"],
  },
  {
    id: "opportunity-talent-camp-sulsel",
    title: "Talent Camp Usia Dini Sulsel",
    organizationId: "asprov-sulsel",
    organizationName: "PSSI Sulawesi Selatan",
    type: "camp",
    ageCategory: "U10",
    birthYearMin: 2017,
    birthYearMax: 2018,
    location: "Stadion Kalegowa, Gowa",
    dates: "10–11 April 2027",
    deadline: "2027-03-28",
    quota: 60,
    applicantCount: 54,
    description: "Akhir pekan pengembangan teknik dasar dan permainan untuk pemain usia dini.",
    requirements: ["Pemain kelahiran 2017–2018", "Surat izin wali", "Perlengkapan latihan pribadi"],
  },
];

export const OPPORTUNITY_APPLICATIONS: OpportunityApplication[] = [
  {
    id: "application-aisyah-talent-camp-2027",
    opportunityId: "opportunity-talent-camp-sulsel",
    playerId: "p-125",
    playerName: "Aisyah Putri Pratama",
    footballId: "FID-000125",
    guardianId: "g-1",
    status: "awaiting_guardian_approval",
    appliedAt: "2027-02-16T10:15:00+08:00",
    sharedSections: ["football_profile", "match_history"],
    guardianApproved: false,
  },
];

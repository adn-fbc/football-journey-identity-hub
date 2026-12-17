export type RefereeAssignment = {
  id: string;
  refereeFootballId: string;
  matchId: string;
  matchTitle: string;
  competitionName: string;
  scheduledAt: string;
  venue: string;
  role: "main" | "assistant_1" | "assistant_2" | "fourth_official";
  status: "confirmed" | "completed" | "pending";
};

export type MatchDisciplinaryEvent = {
  playerFootballId: string;
  playerName: string;
  teamName: string;
  minute: number;
  reason: string;
};

export type DigitalMatchReport = {
  id: string;
  matchId: string;
  refereeFootballId: string;
  homeScore: number;
  awayScore: number;
  yellowCards: MatchDisciplinaryEvent[];
  redCards: MatchDisciplinaryEvent[];
  matchIncidentsNotes: string;
  submittedAt: string;
  isConfirmedByOrganizer: boolean;
};

export type RefereeMatchContext = {
  matchId: string;
  competitionName: string;
  homeTeamName: string;
  awayTeamName: string;
};

export const DEFAULT_REFEREE_FOOTBALL_ID = "ref-ahmad-fauzi-001";

export const REFEREE_PROFILE = {
  refereeFootballId: DEFAULT_REFEREE_FOOTBALL_ID,
  fullName: "Ahmad Fauzi",
  licence: "Lisensi C1 Nasional",
  homeBase: "Makassar, Sulawesi Selatan",
};

export const REFEREE_ASSIGNMENTS: RefereeAssignment[] = [
  {
    id: "assign-myc-2027-001",
    refereeFootballId: DEFAULT_REFEREE_FOOTBALL_ID,
    matchId: "myc-2027-match-001",
    matchTitle: "U17 · SSB Garuda Makassar vs PSM Makassar",
    competitionName: "Makassar Youth Cup 2027",
    scheduledAt: "2027-02-14T15:30:00+08:00",
    venue: "Stadion Kalegowa, Gowa",
    role: "main",
    status: "completed",
  },
  {
    id: "assign-myc-2027-002",
    refereeFootballId: DEFAULT_REFEREE_FOOTBALL_ID,
    matchId: "myc-2027-match-002",
    matchTitle: "U17 · Makassar United vs SSB Mandiri",
    competitionName: "Makassar Youth Cup 2027",
    scheduledAt: "2027-02-20T16:00:00+08:00",
    venue: "Lapangan Karebosi, Makassar",
    role: "main",
    status: "confirmed",
  },
  {
    id: "assign-myc-2027-003",
    refereeFootballId: DEFAULT_REFEREE_FOOTBALL_ID,
    matchId: "myc-2027-match-003",
    matchTitle: "U15 · Akademi PSM vs SSB Hasanuddin",
    competitionName: "Makassar Youth Cup 2027",
    scheduledAt: "2027-02-23T14:00:00+08:00",
    venue: "Lapangan Mattoanging, Makassar",
    role: "assistant_1",
    status: "pending",
  },
];

export const REFEREE_MATCH_CONTEXTS: RefereeMatchContext[] = [
  {
    matchId: "myc-2027-match-001",
    competitionName: "Makassar Youth Cup 2027",
    homeTeamName: "SSB Garuda Makassar U17",
    awayTeamName: "PSM Makassar U17",
  },
  {
    matchId: "myc-2027-match-002",
    competitionName: "Makassar Youth Cup 2027",
    homeTeamName: "Makassar United U17",
    awayTeamName: "SSB Mandiri U17",
  },
  {
    matchId: "myc-2027-match-003",
    competitionName: "Makassar Youth Cup 2027",
    homeTeamName: "Akademi PSM U15",
    awayTeamName: "SSB Hasanuddin U15",
  },
];

export const DIGITAL_MATCH_REPORTS: DigitalMatchReport[] = [
  {
    id: "report-myc-2027-001",
    matchId: "myc-2027-match-001",
    refereeFootballId: DEFAULT_REFEREE_FOOTBALL_ID,
    homeScore: 2,
    awayScore: 1,
    yellowCards: [
      {
        playerFootballId: "player-mock-171",
        playerName: "Rizky Ramadhan",
        teamName: "PSM Makassar U17",
        minute: 38,
        reason: "Pelanggaran menghentikan serangan menjanjikan",
      },
    ],
    redCards: [],
    matchIncidentsNotes:
      "Pertandingan berjalan kondusif. Pemeriksaan perlengkapan dilakukan sebelum kick-off.",
    submittedAt: "2027-02-14T17:28:00+08:00",
    isConfirmedByOrganizer: true,
  },
];

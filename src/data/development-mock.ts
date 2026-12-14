export type DevelopmentPillarId = "technical" | "tactical" | "physical" | "social";
export type EvaluationStatus = "draft" | "published";

export interface CompetencySkillScore {
  name: string;
  score: number;
}

export interface CompetencyPillar {
  id: DevelopmentPillarId;
  label: string;
  skills: CompetencySkillScore[];
}

export interface QuarterlyAssessment {
  id: string;
  quarter: string;
  evaluatedAt: string;
  status: EvaluationStatus;
  pillars: CompetencyPillar[];
}

export interface PlayerGoal {
  id: string;
  skill: string;
  target: string;
  targetDate: string;
  progressStatus: "in_progress" | "completed";
}

export interface SeasonReview {
  season: string;
  summary: string;
  highlights: string[];
  nextFocus: string;
  reviewedBy: string;
  sharedWithGuardian: boolean;
}

export interface DevelopmentProfile {
  playerId: string;
  playerName: string;
  organization: string;
  teamName: string;
  ageGroup: string;
  quarterlyAssessments: QuarterlyAssessment[];
  playerGoals: PlayerGoal[];
  seasonReview: SeasonReview;
}

export const DEVELOPMENT_PLAYER_ID = "p-123";
export const DEVELOPMENT_DEFAULT_COACH = "Coach Budi Santoso";

export const DEVELOPMENT_ACTIVE_COACH_ASSIGNMENTS = [
  { coachName: DEVELOPMENT_DEFAULT_COACH, teamId: "garuda-u10", status: "active" as const },
];

export const DEVELOPMENT_GUARDIAN_CONSENTS = [
  {
    guardianId: "g-1",
    playerId: DEVELOPMENT_PLAYER_ID,
    categories: ["assessment", "goals", "season_review"] as const,
    status: "active" as const,
    effectiveUntil: "2027-12-31",
  },
];

export const DEVELOPMENT_SCOUT_CONSENTS: {
  scoutId: string;
  playerId: string;
  status: "active" | "revoked";
}[] = [];

const pillars = (scores: Record<DevelopmentPillarId, number>): CompetencyPillar[] => [
  {
    id: "technical",
    label: "Teknik",
    skills: [
      { name: "Passing", score: scores.technical },
      { name: "First Touch", score: Math.max(1, scores.technical - 1) },
      { name: "1v1", score: scores.technical },
    ],
  },
  {
    id: "tactical",
    label: "Taktik",
    skills: [
      { name: "Posisi", score: scores.tactical },
      { name: "Pengambilan Keputusan", score: scores.tactical },
    ],
  },
  {
    id: "physical",
    label: "Fisik",
    skills: [
      { name: "Kelincahan", score: scores.physical },
      { name: "Kecepatan", score: Math.max(1, scores.physical - 1) },
    ],
  },
  {
    id: "social",
    label: "Mental / Sosial",
    skills: [
      { name: "Kerjasama", score: scores.social },
      { name: "Disiplin", score: scores.social },
    ],
  },
];

export const DEVELOPMENT_PROFILES: DevelopmentProfile[] = [
  {
    playerId: DEVELOPMENT_PLAYER_ID,
    playerName: "Muhammad Rizky Pratama",
    organization: "SSB Garuda Makassar",
    teamName: "Garuda U10",
    ageGroup: "U10",
    quarterlyAssessments: [
      {
        id: "rizky-2026-q4",
        quarter: "2026-Q4",
        evaluatedAt: "2026-12-18",
        status: "published",
        pillars: pillars({ technical: 3, tactical: 3, physical: 4, social: 4 }),
      },
      {
        id: "rizky-2027-q1-draft",
        quarter: "2027-Q1",
        evaluatedAt: "2027-02-14",
        status: "draft",
        pillars: pillars({ technical: 4, tactical: 3, physical: 4, social: 5 }),
      },
    ],
    playerGoals: [
      {
        id: "goal-rizky-passing",
        skill: "Passing",
        target: "Mengalirkan bola akurat dengan kedua kaki saat bergerak.",
        targetDate: "2027-04-30",
        progressStatus: "in_progress",
      },
      {
        id: "goal-rizky-teamwork",
        skill: "Kerjasama",
        target: "Mencari teman yang bebas sebelum membawa bola sendiri.",
        targetDate: "2027-03-31",
        progressStatus: "completed",
      },
    ],
    seasonReview: {
      season: "2026/27",
      summary:
        "Rizky semakin berani meminta bola dan mencoba pilihan bermain yang berbeda. Konsistensinya dalam latihan membantu teman-teman membangun permainan bersama.",
      highlights: [
        "Kontrol bola pertama semakin tenang.",
        "Aktif memberi dukungan kepada rekan satu tim.",
      ],
      nextFocus:
        "Terus berlatih passing dengan kedua kaki dan menikmati proses belajar di setiap sesi.",
      reviewedBy: DEVELOPMENT_DEFAULT_COACH,
      sharedWithGuardian: true,
    },
  },
];

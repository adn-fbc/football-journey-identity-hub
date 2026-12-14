export interface Drill {
  id: string;
  title: string;
  category: "technical" | "tactical" | "physical";
  ageGroup: string;
  durationMin: number;
  description: string;
}

export type TrainingSessionStatus = "scheduled" | "draft" | "completed";

export interface TrainingSession {
  id: string;
  orgId: string;
  teamId: string;
  coachName: string;
  title: string;
  scheduledAt: string;
  venue: string;
  durationMin: number;
  drills: Drill[];
  coachNotes: string;
  status: TrainingSessionStatus;
}

export const TRAINING_COACH_ASSIGNMENTS = [
  { coachName: "Coach Budi Santoso", teamId: "garuda-u10", status: "active" as const },
];

export const TRAINING_DRILLS: Drill[] = [
  {
    id: "drill-u10-passing-gates",
    title: "Passing melalui gerbang",
    category: "technical",
    ageGroup: "U10",
    durationMin: 15,
    description: "Pemain berpasangan mengalirkan bola melalui gerbang kecil dengan dua sentuhan.",
  },
  {
    id: "drill-u10-first-touch",
    title: "Kontrol sentuhan pertama",
    category: "technical",
    ageGroup: "U10",
    durationMin: 15,
    description: "Terima bola dari berbagai arah lalu arahkan sentuhan pertama ke ruang terbuka.",
  },
  {
    id: "drill-u10-small-sided",
    title: "Permainan 3 lawan 3",
    category: "tactical",
    ageGroup: "U10",
    durationMin: 20,
    description: "Permainan area kecil untuk melatih dukungan dan keputusan saat menguasai bola.",
  },
  {
    id: "drill-u10-agility",
    title: "Lintasan kelincahan bola",
    category: "physical",
    ageGroup: "U10",
    durationMin: 10,
    description: "Gerak koordinasi ringan melewati cone dengan bola, diselingi waktu pemulihan.",
  },
  {
    id: "drill-u8-ball-familiarity",
    title: "Kenalan dengan bola",
    category: "technical",
    ageGroup: "U8",
    durationMin: 12,
    description: "Eksplorasi gerak sederhana sambil menjaga bola tetap dekat dengan kaki.",
  },
];

const drill = (id: string) => TRAINING_DRILLS.find((item) => item.id === id)!;

export const TRAINING_SESSIONS: TrainingSession[] = [
  {
    id: "training-garuda-u10-2027-02-20",
    orgId: "garuda",
    teamId: "garuda-u10",
    coachName: "Coach Budi Santoso",
    title: "Kombinasi passing dan kontrol",
    scheduledAt: "2027-02-20T16:00:00",
    venue: "Lapangan Hasanuddin, Makassar",
    durationMin: 75,
    drills: [
      drill("drill-u10-passing-gates"),
      drill("drill-u10-first-touch"),
      drill("drill-u10-small-sided"),
    ],
    coachNotes: "Mulai dengan pemanasan dinamis. Akhiri dengan permainan bebas terarah.",
    status: "scheduled",
  },
  {
    id: "training-garuda-u10-2027-02-24",
    orgId: "garuda",
    teamId: "garuda-u10",
    coachName: "Coach Budi Santoso",
    title: "Kelincahan dan penguasaan ruang",
    scheduledAt: "2027-02-24T16:00:00",
    venue: "Lapangan Hasanuddin, Makassar",
    durationMin: 70,
    drills: [drill("drill-u10-agility"), drill("drill-u10-small-sided")],
    coachNotes: "Jaga intensitas sesuai cuaca dan sediakan jeda minum.",
    status: "scheduled",
  },
];

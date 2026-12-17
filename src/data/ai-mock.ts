import type { RoleId } from "@/config/roles";

export interface AssistantPrompt {
  label: string;
  question: string;
}

export interface AssistantContext {
  trainingDate: string;
  trainingTime: string;
  trainingVenue: string;
  linkedChildren: string[];
  guardianScheduleConsent: boolean;
  visibleScoutProspectCount: number;
  expiringCoachLicences: number;
  squadAttendance: string;
}

export const ASSISTANT_PROMPTS: Record<RoleId, AssistantPrompt[]> = {
  player: [
    { label: "My next activity", question: "When is my next training?" },
    { label: "My identity", question: "What is my Football ID status?" },
  ],
  parent: [
    {
      label: "Upcoming training schedule",
      question: "Show the upcoming training schedule for my child.",
    },
    { label: "Consent settings", question: "What information can I see?" },
  ],
  coach: [
    { label: "Check squad attendance", question: "Check squad attendance." },
    { label: "Next training", question: "When is our next training?" },
  ],
  org_admin: [
    { label: "License expiry warning", question: "Which coach licenses are expiring?" },
    { label: "Organization status", question: "Summarize our registry status." },
  ],
  competition_organizer: [
    { label: "Competition schedule", question: "When is the next competition activity?" },
    { label: "Team attendance", question: "Check squad attendance." },
  ],
  referee: [{ label: "Assigned matches", question: "What is in my match assignment?" }],
  scout: [
    { label: "Approved watchlist", question: "How many consent-approved prospects are visible?" },
  ],
  association: [{ label: "Registry overview", question: "Summarize the national registry." }],
};

export const ASSISTANT_CONTEXT: AssistantContext = {
  trainingDate: "2026-12-17",
  trainingTime: "16:00",
  trainingVenue: "Lapangan Karebosi, Makassar",
  linkedChildren: ["Nadia"],
  guardianScheduleConsent: true,
  visibleScoutProspectCount: 2,
  expiringCoachLicences: 3,
  squadAttendance: "17 of 20 players are marked present; 2 are excused and 1 is unconfirmed.",
};

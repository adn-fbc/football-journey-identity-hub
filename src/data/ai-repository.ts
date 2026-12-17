import type { RoleId } from "@/config/roles";
import { ASSISTANT_CONTEXT, ASSISTANT_PROMPTS } from "./ai-mock";

export type { AssistantPrompt } from "./ai-mock";

export const getAssistantPrompts = (role: RoleId) =>
  ASSISTANT_PROMPTS[role].map((prompt) => ({ ...prompt }));

export function answerAssistantQuestion(role: RoleId, question: string) {
  const query = question.toLowerCase();
  if (
    (query.includes("health") || query.includes("medical") || query.includes("private")) &&
    role === "parent"
  ) {
    return "I can't access private or medical information. This preview only uses Football ID records shared with your guardian account.";
  }

  if (role === "parent" && (query.includes("schedule") || query.includes("training"))) {
    if (!ASSISTANT_CONTEXT.guardianScheduleConsent)
      return "The training schedule is not shared with your guardian account.";
    const child = ASSISTANT_CONTEXT.linkedChildren[0];
    return child
      ? `${child}'s next training is ${ASSISTANT_CONTEXT.trainingDate} at ${ASSISTANT_CONTEXT.trainingTime}, ${ASSISTANT_CONTEXT.trainingVenue}. I can only show information for children linked to your Football ID and shared through guardian consent.`
      : "No child is linked to this guardian account in the preview data.";
  }
  if (role === "coach" && query.includes("attendance")) return ASSISTANT_CONTEXT.squadAttendance;
  if (role === "org_admin" && (query.includes("licen") || query.includes("expiry"))) {
    return `${ASSISTANT_CONTEXT.expiringCoachLicences} coach licenses in SSB Garuda Makassar are due for renewal within 30 days.`;
  }
  if (role === "scout" && (query.includes("prospect") || query.includes("watchlist"))) {
    return `${ASSISTANT_CONTEXT.visibleScoutProspectCount} prospects have opted into scouting visibility and have guardian approval. No other player profiles are included.`;
  }
  if (role === "competition_organizer" && query.includes("competition"))
    return "Makassar Youth Cup 2027 is the only competition in this preview workspace.";
  if (role === "referee" && query.includes("match"))
    return "You have 2 assigned matches in the preview schedule. Match-level details are not included in this assistant mock.";
  if (role === "association" && query.includes("registry"))
    return "The mock national registry includes SSB accreditation, verified Football ID passports, coach licenses and competition sanctions.";
  if (role === "player" && (query.includes("identity") || query.includes("football id")))
    return "Your Football ID is active in this preview. This answer does not include information from other players.";

  return "I can answer only from the role-scoped Football ID mock data in this preview. I don't have a matching shared record for that question.";
}

import type { RoleId } from "@/config/roles";

const ASSISTANT_ROLES: RoleId[] = [
  "player",
  "parent",
  "coach",
  "org_admin",
  "competition_organizer",
  "referee",
  "scout",
  "association",
];

export function canUseAssistant(role: RoleId) {
  return ASSISTANT_ROLES.includes(role);
}

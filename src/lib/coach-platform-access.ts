import type { RoleId } from "@/config/roles";
import type { CoachLicence } from "@/data/coach-platform-mock";

export interface CoachPlatformActor {
  role: RoleId;
  coachFootballId?: string;
}

export function canManageCoachPassport(actor: CoachPlatformActor, coachFootballId: string) {
  return actor.role === "coach" && actor.coachFootballId === coachFootballId;
}

export function canViewCoachCareer(actor: CoachPlatformActor, coachFootballId: string) {
  return canManageCoachPassport(actor, coachFootballId);
}

export function canViewCoachLicence(actor: CoachPlatformActor, licence: CoachLicence) {
  return (
    canManageCoachPassport(actor, licence.coachFootballId) || licence.visibility === "public"
  );
}
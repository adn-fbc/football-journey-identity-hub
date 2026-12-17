import type { RoleId } from "@/config/roles";
import {
  COACHING_HISTORY,
  COACH_LICENCES,
  COACH_PROFILE,
  CPD_COURSES,
  DEFAULT_COACH_FOOTBALL_ID,
  type CoachLicence,
  type CoachingHistoryRecord,
  type CpdCourse,
} from "@/data/coach-platform-mock";
import {
  canManageCoachPassport,
  canViewCoachCareer,
  canViewCoachLicence,
  type CoachPlatformActor,
} from "@/lib/coach-platform-access";

export type { CoachLicence, CoachingHistoryRecord, CpdCourse } from "@/data/coach-platform-mock";
export { DEFAULT_COACH_FOOTBALL_ID } from "@/data/coach-platform-mock";

let licences = COACH_LICENCES.map((licence) => ({ ...licence }));

export function getCoachPlatformActor(role: RoleId): CoachPlatformActor {
  return role === "coach" ? { role, coachFootballId: DEFAULT_COACH_FOOTBALL_ID } : { role };
}

export function getCoachProfile(actor: CoachPlatformActor, coachFootballId: string) {
  if (
    !canViewCoachCareer(actor, coachFootballId) ||
    coachFootballId !== COACH_PROFILE.coachFootballId
  ) {
    return undefined;
  }
  return { ...COACH_PROFILE };
}

export function listCoachLicences(
  actor: CoachPlatformActor,
  coachFootballId: string,
): CoachLicence[] {
  return licences
    .filter((licence) => licence.coachFootballId === coachFootballId)
    .filter((licence) => canViewCoachLicence(actor, licence))
    .map((licence) => ({ ...licence }));
}

export function listCoachingHistory(
  actor: CoachPlatformActor,
  coachFootballId: string,
): CoachingHistoryRecord[] {
  if (!canViewCoachCareer(actor, coachFootballId)) return [];
  return COACHING_HISTORY.filter((record) => record.coachFootballId === coachFootballId).map(
    (record) => ({ ...record }),
  );
}

export function listCpdCourses(actor: CoachPlatformActor): CpdCourse[] {
  if (!canManageCoachPassport(actor, DEFAULT_COACH_FOOTBALL_ID)) return [];
  return CPD_COURSES.map((course) => ({ ...course }));
}

export type CoachLicenceVisibilityResult =
  { ok: true; licence: CoachLicence } | { ok: false; reason: "forbidden" | "licence_not_found" };

export function updateCoachLicenceVisibility(
  actor: CoachPlatformActor,
  licenceId: string,
  visibility: CoachLicence["visibility"],
): CoachLicenceVisibilityResult {
  const licence = licences.find((item) => item.id === licenceId);
  if (!licence) return { ok: false, reason: "licence_not_found" };
  if (!canManageCoachPassport(actor, licence.coachFootballId)) {
    return { ok: false, reason: "forbidden" };
  }
  const updated = { ...licence, visibility };
  licences = licences.map((item) => (item.id === licenceId ? updated : item));
  return { ok: true, licence: { ...updated } };
}

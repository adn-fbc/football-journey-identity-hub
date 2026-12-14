import type { RoleId } from "@/config/roles";
import {
  getOrganization,
  getCurrentGuardianId,
  getCurrentPlayerId,
  getTeam,
} from "@/data/repository";
import {
  TRAINING_DRILLS,
  TRAINING_SESSIONS,
  type Drill,
  type TrainingSession,
} from "@/data/training-mock";
import {
  canEditTrainingSession,
  canManageTrainingLibrary,
  canViewTrainingSession,
  type TrainingActor,
} from "@/lib/training-access";

export type { Drill, TrainingSession } from "@/data/training-mock";

export type TrainingSessionView = Omit<TrainingSession, "coachNotes"> & {
  organizationName: string;
  teamName: string;
  coachNotes?: string;
};

export type TrainingSaveResult =
  | { ok: true; session: TrainingSession }
  | { ok: false; reason: "forbidden" | "invalid_session" | "duplicate_session" };

let sessions = TRAINING_SESSIONS.map((session) => ({
  ...session,
  drills: session.drills.map((drill) => ({ ...drill })),
}));

export function getTrainingActor(role: RoleId): TrainingActor {
  if (role === "coach") return { role, coachName: "Coach Budi Santoso" };
  if (role === "org_admin") return { role, organizationId: "garuda" };
  if (role === "player") return { role, playerId: getCurrentPlayerId() };
  if (role === "parent") {
    const guardianId = getCurrentGuardianId();
    return guardianId
      ? { role, guardianId, playerId: getCurrentPlayerId() }
      : { role, playerId: getCurrentPlayerId() };
  }
  return { role };
}

export function listTrainingSessions(actor: TrainingActor): TrainingSessionView[] {
  return sessions
    .filter((session) => canViewTrainingSession(actor, session))
    .sort((left, right) => left.scheduledAt.localeCompare(right.scheduledAt))
    .map((session) => {
      const { drills, coachNotes, ...sessionFields } = session;
      const sessionView: TrainingSessionView = {
        ...sessionFields,
        organizationName: getOrganization(session.orgId)?.name ?? "Organisasi",
        teamName: getTeam(session.teamId)?.name ?? "Tim",
        drills: drills.map((drill) => ({ ...drill })),
      };
      return canEditTrainingSession(actor, session) ? { ...sessionView, coachNotes } : sessionView;
    });
}

export function listDrills(
  actor: TrainingActor,
  filters: { ageGroup?: string; category?: Drill["category"] } = {},
): Drill[] {
  if (!canManageTrainingLibrary(actor)) return [];
  return TRAINING_DRILLS.filter((drill) => !filters.ageGroup || drill.ageGroup === filters.ageGroup)
    .filter((drill) => !filters.category || drill.category === filters.category)
    .map((drill) => ({ ...drill }));
}

export function saveTrainingSession(
  actor: TrainingActor,
  session: TrainingSession,
): TrainingSaveResult {
  if (!canEditTrainingSession(actor, session)) return { ok: false, reason: "forbidden" };
  if (
    !session.title.trim() ||
    !session.venue.trim() ||
    !Number.isFinite(Date.parse(session.scheduledAt)) ||
    !Number.isFinite(session.durationMin) ||
    session.durationMin < 1
  ) {
    return { ok: false, reason: "invalid_session" };
  }
  if (sessions.some((existing) => existing.id === session.id)) {
    return { ok: false, reason: "duplicate_session" };
  }

  const saved = {
    ...session,
    drills: session.drills.map((drill) => ({ ...drill })),
  };
  sessions = [...sessions, saved];
  return { ok: true, session: { ...saved, drills: saved.drills.map((drill) => ({ ...drill })) } };
}

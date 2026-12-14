import type { RoleId } from "@/config/roles";
import { getCurrentGuardianId, getCurrentPlayerId, getReferenceDate } from "@/data/repository";
import {
  DEVELOPMENT_DEFAULT_COACH,
  DEVELOPMENT_GUARDIAN_CONSENTS,
  DEVELOPMENT_PLAYER_ID,
  DEVELOPMENT_PROFILES,
  DEVELOPMENT_SCOUT_CONSENTS,
  type CompetencyPillar,
  type DevelopmentPillarId,
  type DevelopmentProfile,
  type EvaluationStatus,
  type QuarterlyAssessment,
} from "@/data/development-mock";
import {
  canEditDevelopment,
  canViewDevelopment,
  type DevelopmentActor,
} from "@/lib/development-access";

export type {
  DevelopmentPillarId,
  EvaluationStatus,
  QuarterlyAssessment,
} from "@/data/development-mock";

export type EvaluationScores = Record<DevelopmentPillarId, number>;

export type EvaluationUpdateResult =
  | { ok: true; status: EvaluationStatus; assessment: QuarterlyAssessment }
  | { ok: false; reason: "forbidden" | "player_not_found" | "invalid_evaluation" };

const evaluationUpdates = new Map<string, QuarterlyAssessment[]>();

function clonePillars(pillars: CompetencyPillar[]): CompetencyPillar[] {
  return pillars.map((pillar) => ({
    ...pillar,
    skills: pillar.skills.map((skill) => ({ ...skill })),
  }));
}

function cloneAssessment(assessment: QuarterlyAssessment): QuarterlyAssessment {
  return { ...assessment, pillars: clonePillars(assessment.pillars) };
}

function hasGuardianDevelopmentConsent(guardianId: string, playerId: string) {
  const consent = DEVELOPMENT_GUARDIAN_CONSENTS.find(
    (item) =>
      item.guardianId === guardianId && item.playerId === playerId && item.status === "active",
  );
  return Boolean(
    consent &&
    consent.effectiveUntil >= getReferenceDate() &&
    ["assessment", "goals", "season_review"].every((category) =>
      consent.categories.includes(category as (typeof consent.categories)[number]),
    ),
  );
}

function hasScoutDevelopmentConsent(scoutId: string | undefined, playerId: string) {
  return Boolean(
    scoutId &&
    DEVELOPMENT_SCOUT_CONSENTS.some(
      (consent) =>
        consent.scoutId === scoutId && consent.playerId === playerId && consent.status === "active",
    ),
  );
}

function resolveConsent(actor: DevelopmentActor, playerId: string): DevelopmentActor {
  if (actor.role === "parent" && actor.guardianId) {
    return {
      ...actor,
      explicitConsent: hasGuardianDevelopmentConsent(actor.guardianId, playerId),
    };
  }
  if (actor.role === "scout") {
    return { ...actor, explicitConsent: hasScoutDevelopmentConsent(actor.scoutId, playerId) };
  }
  return actor;
}

export function getDevelopmentActor(role: RoleId): DevelopmentActor {
  if (role === "player") return { role, playerId: getCurrentPlayerId() };
  if (role === "parent") {
    const guardianId = getCurrentGuardianId();
    return guardianId ? { role, guardianId } : { role };
  }
  if (role === "coach") return { role, coachName: DEVELOPMENT_DEFAULT_COACH };
  if (role === "scout") return { role, scoutId: "mock-scout" };
  return { role };
}

function profileFor(playerId: string): DevelopmentProfile | undefined {
  return DEVELOPMENT_PROFILES.find((profile) => profile.playerId === playerId);
}

export function getDevelopmentSnapshot(
  actor: DevelopmentActor,
  playerId = DEVELOPMENT_PLAYER_ID,
): DevelopmentProfile | undefined {
  const profile = profileFor(playerId);
  if (!profile || !canViewDevelopment(resolveConsent(actor, playerId), playerId)) return undefined;

  const assessments = evaluationUpdates.get(playerId) ?? profile.quarterlyAssessments;
  const canViewDrafts = actor.role === "coach";
  return {
    ...profile,
    quarterlyAssessments: assessments
      .filter((assessment) => canViewDrafts || assessment.status === "published")
      .map(cloneAssessment),
    playerGoals: profile.playerGoals.map((goal) => ({ ...goal })),
    seasonReview: {
      ...profile.seasonReview,
      highlights: [...profile.seasonReview.highlights],
    },
  };
}

export function updateDevelopmentEvaluation(
  actor: DevelopmentActor,
  playerId: string,
  evaluation: { quarter: string; scores: EvaluationScores },
  status: EvaluationStatus,
): EvaluationUpdateResult {
  if (!canEditDevelopment(actor, playerId)) return { ok: false, reason: "forbidden" };
  const profile = profileFor(playerId);
  if (!profile) return { ok: false, reason: "player_not_found" };

  const scoreValues = Object.values(evaluation.scores);
  if (
    !/^\d{4}-Q[1-4]$/.test(evaluation.quarter) ||
    scoreValues.length !== 4 ||
    scoreValues.some((score) => !Number.isInteger(score) || score < 1 || score > 5)
  ) {
    return { ok: false, reason: "invalid_evaluation" };
  }

  const currentAssessments = evaluationUpdates.get(playerId) ?? profile.quarterlyAssessments;
  const existing = currentAssessments.find(
    (assessment) => assessment.quarter === evaluation.quarter,
  );
  const pillars = existing
    ? existing.pillars.map((pillar) => ({
        ...pillar,
        skills: pillar.skills.map((skill) => ({ ...skill, score: evaluation.scores[pillar.id] })),
      }))
    : [];
  if (pillars.length === 0) return { ok: false, reason: "invalid_evaluation" };

  const updated: QuarterlyAssessment = {
    ...existing!,
    status,
    evaluatedAt: getReferenceDate(),
    pillars,
  };
  const nextAssessments = currentAssessments.map((assessment) =>
    assessment.quarter === evaluation.quarter ? updated : assessment,
  );
  evaluationUpdates.set(playerId, nextAssessments);
  return { ok: true, status, assessment: cloneAssessment(updated) };
}

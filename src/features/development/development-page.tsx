import { useEffect, useState } from "react";
import { Check, ClipboardList, LockKeyhole, Save, Send, Target, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState, LoadingState, PermissionState } from "@/components/ds/states";
import { FilterSelect } from "@/components/ds/filter-bar";
import { PageHeader } from "@/components/ds/page-header";
import { PrototypeNotice } from "@/components/ds/prototype-notice";
import { Section } from "@/components/ds/section";
import { StatCard } from "@/components/ds/stat-card";
import { StatusBadge } from "@/components/ds/status-badge";
import {
  getDevelopmentActor,
  getDevelopmentSnapshot,
  updateDevelopmentEvaluation,
  type DevelopmentPillarId,
  type EvaluationScores,
  type EvaluationStatus,
  type QuarterlyAssessment,
} from "@/data/development-repository";
import { fmtDate } from "@/lib/format";
import { useRole } from "@/lib/role-context";

const PILLAR_LABELS: Record<DevelopmentPillarId, string> = {
  technical: "Teknik",
  tactical: "Taktik",
  physical: "Fisik",
  social: "Mental / Sosial",
};

const EMPTY_SCORES: EvaluationScores = {
  technical: 3,
  tactical: 3,
  physical: 3,
  social: 3,
};

function averagePillarScore(assessment: QuarterlyAssessment, pillarId: DevelopmentPillarId) {
  const pillar = assessment.pillars.find((item) => item.id === pillarId);
  if (!pillar?.skills.length) return 0;
  return pillar.skills.reduce((total, skill) => total + skill.score, 0) / pillar.skills.length;
}

function getScores(assessment: QuarterlyAssessment): EvaluationScores {
  return {
    technical: Math.round(averagePillarScore(assessment, "technical")),
    tactical: Math.round(averagePillarScore(assessment, "tactical")),
    physical: Math.round(averagePillarScore(assessment, "physical")),
    social: Math.round(averagePillarScore(assessment, "social")),
  };
}

export function DevelopmentPage() {
  const { role, ready } = useRole();
  const actor = getDevelopmentActor(role);
  const profile = getDevelopmentSnapshot(actor);
  const isCoach = role === "coach";
  const [selectedQuarter, setSelectedQuarter] = useState("2027-Q1");
  const [scores, setScores] = useState<EvaluationScores>(EMPTY_SCORES);
  const [evaluationVersion, setEvaluationVersion] = useState(0);

  const assessment =
    profile?.quarterlyAssessments.find((item) => item.quarter === selectedQuarter) ??
    profile?.quarterlyAssessments.at(-1);

  useEffect(() => {
    const currentProfile = getDevelopmentSnapshot(getDevelopmentActor(role));
    const currentAssessment =
      currentProfile?.quarterlyAssessments.find((item) => item.quarter === selectedQuarter) ??
      currentProfile?.quarterlyAssessments.at(-1);
    if (currentAssessment) setScores(getScores(currentAssessment));
  }, [evaluationVersion, role, selectedQuarter]);

  if (!ready) return <LoadingState rows={4} />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Player Development · Preview"
        title="Player Development"
        description="Perkembangan adalah perjalanan anak. Catatan ini hanya tersedia untuk pemain, wali dengan consent aktif, dan pelatih tim yang ditugaskan."
      />
      <PrototypeNotice moduleId="development" />

      {!profile ? (
        <PermissionState
          title="Catatan perkembangan bersifat privat"
          description="Akses memerlukan identitas pemain, relasi wali dengan consent yang sesuai, atau penugasan coach aktif. Scout tidak memperoleh akses tanpa persetujuan eksplisit pemain."
        />
      ) : (
        <DevelopmentWorkspace
          profile={profile}
          isCoach={isCoach}
          selectedQuarter={assessment?.quarter ?? selectedQuarter}
          setSelectedQuarter={setSelectedQuarter}
          scores={scores}
          setScores={setScores}
          onEvaluationSaved={(status) => {
            setEvaluationVersion((version) => version + 1);
            toast.success(
              status === "published" ? "Evaluasi dipublikasikan" : "Draft evaluasi tersimpan",
            );
          }}
        />
      )}
    </div>
  );
}

function DevelopmentWorkspace({
  profile,
  isCoach,
  selectedQuarter,
  setSelectedQuarter,
  scores,
  setScores,
  onEvaluationSaved,
}: {
  profile: NonNullable<ReturnType<typeof getDevelopmentSnapshot>>;
  isCoach: boolean;
  selectedQuarter: string;
  setSelectedQuarter: (quarter: string) => void;
  scores: EvaluationScores;
  setScores: (scores: EvaluationScores) => void;
  onEvaluationSaved: (status: EvaluationStatus) => void;
}) {
  const assessment =
    profile.quarterlyAssessments.find((item) => item.quarter === selectedQuarter) ??
    profile.quarterlyAssessments.at(-1);
  const quarterOptions = profile.quarterlyAssessments.map((item) => ({
    value: item.quarter,
    label: item.quarter.replace("-Q", " · Q"),
  }));
  const completedGoals = profile.playerGoals.filter(
    (goal) => goal.progressStatus === "completed",
  ).length;
  const changeQuarter = (quarter: string) => {
    const nextAssessment = profile.quarterlyAssessments.find((item) => item.quarter === quarter);
    if (nextAssessment) setScores(getScores(nextAssessment));
    setSelectedQuarter(quarter);
  };

  const saveEvaluation = (status: EvaluationStatus) => {
    const result = updateDevelopmentEvaluation(
      getDevelopmentActor("coach"),
      profile.playerId,
      { quarter: selectedQuarter, scores },
      status,
    );
    if (!result.ok) {
      toast.error("Evaluasi belum tersimpan", {
        description: "Periksa kembali penugasan tim dan nilai kompetensi.",
      });
      return;
    }
    onEvaluationSaved(status);
  };

  return (
    <div className="space-y-6">
      <Section
        title={profile.playerName}
        description={`${profile.teamName} · ${profile.organization} · ${profile.ageGroup}`}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <StatCard
            label="Target selesai"
            value={`${completedGoals} / ${profile.playerGoals.length}`}
            hint="Kemajuan target keterampilan"
            icon={Target}
          />
          <StatCard
            label="Pilar kompetensi"
            value="4"
            hint="Teknik · Taktik · Fisik · Mental/Sosial"
            icon={TrendingUp}
          />
        </div>
      </Section>

      <Tabs defaultValue="progress" className="space-y-5">
        <TabsList className="h-auto flex-wrap justify-start">
          <TabsTrigger value="progress">Kompetensi</TabsTrigger>
          <TabsTrigger value="goals">Player Goals</TabsTrigger>
          <TabsTrigger value="review">Season Review</TabsTrigger>
          {isCoach && <TabsTrigger value="evaluation">Form Evaluasi</TabsTrigger>}
        </TabsList>

        <TabsContent value="progress">
          {!assessment ? (
            <EmptyState
              title="Belum ada evaluasi terbit"
              description="Kompetensi akan ditampilkan setelah evaluasi dipublikasikan."
            />
          ) : (
            <Section
              title="Skor kompetensi per kuartal"
              description="Skala perkembangan 1–5. Setiap pilar diringkas dari keterampilan yang diamati."
              action={
                quarterOptions.length > 1 ? (
                  <FilterSelect
                    value={assessment.quarter}
                    onChange={changeQuarter}
                    options={quarterOptions}
                    placeholder="Pilih kuartal"
                  />
                ) : undefined
              }
            >
              <div className="grid gap-4 lg:grid-cols-2">
                {assessment.pillars.map((pillar) => {
                  const score = averagePillarScore(assessment, pillar.id);
                  return (
                    <article key={pillar.id} className="rounded-lg border p-4">
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="font-semibold text-foreground">{pillar.label}</h3>
                        <span className="font-display text-xl font-semibold text-foreground">
                          {score.toFixed(1)}
                          <span className="text-small font-normal text-muted-foreground"> / 5</span>
                        </span>
                      </div>
                      <ul className="mt-4 space-y-3">
                        {pillar.skills.map((skill) => (
                          <li key={skill.name}>
                            <div className="mb-1 flex items-center justify-between gap-3 text-small">
                              <span>{skill.name}</span>
                              <span className="text-muted-foreground">{skill.score}/5</span>
                            </div>
                            <div
                              role="meter"
                              aria-label={`${skill.name} score`}
                              aria-valuemin={1}
                              aria-valuemax={5}
                              aria-valuenow={skill.score}
                              className="h-2 overflow-hidden rounded-full bg-muted"
                            >
                              <div
                                className="h-full rounded-full bg-primary"
                                style={{ width: `${skill.score * 20}%` }}
                              />
                            </div>
                          </li>
                        ))}
                      </ul>
                    </article>
                  );
                })}
              </div>
              <p className="mt-4 text-small text-muted-foreground">
                Evaluasi {assessment.quarter} · {fmtDate(assessment.evaluatedAt)} ·{" "}
                {assessment.status === "published" ? "Dibagikan" : "Draft coach"}
              </p>
            </Section>
          )}
        </TabsContent>

        <TabsContent value="goals">
          <Section
            title="Player Goals"
            description="Target kecil yang dipilih untuk membantu anak berkembang dengan percaya diri."
          >
            <ul className="divide-y">
              {profile.playerGoals.map((goal) => (
                <li
                  key={goal.id}
                  className="flex flex-col gap-3 py-4 first:pt-0 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0">
                    <h3 className="font-semibold text-foreground">{goal.skill}</h3>
                    <p className="mt-1 text-small text-muted-foreground">{goal.target}</p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Target: {fmtDate(goal.targetDate)}
                    </p>
                  </div>
                  <StatusBadge
                    status={goal.progressStatus === "completed" ? "completed" : "active"}
                    label={goal.progressStatus === "completed" ? "Tercapai" : "Sedang berlatih"}
                  />
                </li>
              ))}
            </ul>
          </Section>
        </TabsContent>

        <TabsContent value="review">
          <Section
            title={`Ulasan musim ${profile.seasonReview.season}`}
            description={`Dibagikan oleh ${profile.seasonReview.reviewedBy}`}
            action={<StatusBadge status="verified" label="Dibagikan ke wali" />}
          >
            <div className="max-w-3xl space-y-5">
              <p className="text-body leading-relaxed text-foreground">
                {profile.seasonReview.summary}
              </p>
              <div>
                <h3 className="text-label text-muted-foreground">Hal yang berkembang</h3>
                <ul className="mt-2 space-y-2">
                  {profile.seasonReview.highlights.map((highlight) => (
                    <li key={highlight} className="flex gap-2 text-small text-foreground">
                      <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />{" "}
                      {highlight}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-lg bg-accent/50 p-4">
                <h3 className="flex items-center gap-2 text-small font-semibold text-accent-foreground">
                  <Target className="size-4" aria-hidden="true" /> Fokus berikutnya
                </h3>
                <p className="mt-2 text-small text-accent-foreground">
                  {profile.seasonReview.nextFocus}
                </p>
              </div>
            </div>
          </Section>
        </TabsContent>

        {isCoach && (
          <TabsContent value="evaluation">
            <Section
              title="Form Evaluasi"
              description="Catatan ini privat sampai coach meninjau dan memublikasikannya untuk pemain dan wali berizin."
              action={
                <StatusBadge
                  status={assessment?.status === "published" ? "verified" : "draft"}
                  label={assessment?.status === "published" ? "Published" : "Draft"}
                />
              }
            >
              <div className="mb-5 flex items-center gap-2 rounded-md bg-muted/50 px-3 py-2 text-small text-muted-foreground">
                <LockKeyhole className="size-4 shrink-0" aria-hidden="true" /> Hanya coach tim aktif
                yang dapat mengubah atau menerbitkan evaluasi.
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {(Object.keys(PILLAR_LABELS) as DevelopmentPillarId[]).map((pillarId) => (
                  <label key={pillarId} className="space-y-1.5 text-small font-medium">
                    {PILLAR_LABELS[pillarId]} · nilai 1–5
                    <Input
                      type="number"
                      min={1}
                      max={5}
                      value={scores[pillarId]}
                      onChange={(event) =>
                        setScores({ ...scores, [pillarId]: Number(event.target.value) })
                      }
                    />
                  </label>
                ))}
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => saveEvaluation("draft")}>
                  <Save aria-hidden="true" /> Simpan Draft
                </Button>
                <Button onClick={() => saveEvaluation("published")}>
                  <Send aria-hidden="true" /> Publish ke pemain & wali
                </Button>
              </div>
            </Section>
          </TabsContent>
        )}
      </Tabs>

      {!isCoach && (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <ClipboardList className="size-4" aria-hidden="true" /> Penilaian privat hanya ditampilkan
          setelah dipublikasikan oleh coach.
        </p>
      )}
    </div>
  );
}

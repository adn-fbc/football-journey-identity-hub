import { useState, type FormEvent } from "react";
import { CalendarDays, Clock3, Dumbbell, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState, LoadingState, PermissionState } from "@/components/ds/states";
import { FilterBar, FilterSelect } from "@/components/ds/filter-bar";
import { InfoList, Section } from "@/components/ds/section";
import { PageHeader } from "@/components/ds/page-header";
import { PrototypeNotice } from "@/components/ds/prototype-notice";
import { StatusBadge } from "@/components/ds/status-badge";
import {
  getTrainingActor,
  listDrills,
  listTrainingSessions,
  saveTrainingSession,
  type Drill,
  type TrainingSession,
  type TrainingSessionView,
} from "@/data/training-repository";
import { useRole } from "@/lib/role-context";
import { fmtDate } from "@/lib/format";

const AGE_GROUP_OPTIONS = [
  { value: "all", label: "Semua kategori usia" },
  { value: "U8", label: "U8" },
  { value: "U10", label: "U10" },
  { value: "U12", label: "U12" },
  { value: "U14", label: "U14" },
];

const CATEGORY_OPTIONS = [
  { value: "all", label: "Semua kategori drill" },
  { value: "technical", label: "Teknik" },
  { value: "tactical", label: "Taktik" },
  { value: "physical", label: "Fisik" },
];

const CATEGORY_LABELS: Record<Drill["category"], string> = {
  technical: "Teknik",
  tactical: "Taktik",
  physical: "Fisik",
};

export function TrainingPage() {
  const { role, ready } = useRole();
  const isStaff = role === "coach" || role === "org_admin";
  const isFamily = role === "parent" || role === "player";
  const [ageGroup, setAgeGroup] = useState("U10");
  const [category, setCategory] = useState("all");
  const [refreshKey, setRefreshKey] = useState(0);
  const actor = getTrainingActor(role);
  const sessions = listTrainingSessions(actor);
  const drills = listDrills(actor, {
    ...(ageGroup !== "all" ? { ageGroup } : {}),
    ...(category !== "all" ? { category: category as Drill["category"] } : {}),
  });

  if (!ready) return <LoadingState rows={3} />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Club operations · Preview"
        title="Training"
        description={
          isFamily
            ? "Jadwal latihan tim dan informasi praktis untuk keluarga."
            : "Rencanakan sesi latihan dan kelola drill sesuai kelompok usia."
        }
      />
      <PrototypeNotice moduleId="training" />

      {!isStaff && !isFamily ? (
        <PermissionState
          title="Training untuk anggota tim dan staf"
          description="Jadwal keluarga tersedia untuk pemain dan wali terdaftar. Pengelolaan sesi hanya untuk coach dan admin organisasi."
        />
      ) : (
        <Tabs defaultValue="sessions" key={`${role}-${refreshKey}`} className="space-y-5">
          <TabsList className="h-auto flex-wrap justify-start">
            <TabsTrigger value="sessions">Upcoming Sessions</TabsTrigger>
            {isStaff && <TabsTrigger value="drills">Drill Library</TabsTrigger>}
            {isStaff && <TabsTrigger value="planner">Session Planner</TabsTrigger>}
          </TabsList>

          <TabsContent value="sessions" className="space-y-4">
            {isFamily && (
              <p className="max-w-3xl text-small text-muted-foreground">
                Jadwal ini hanya menampilkan sesi tim Anda. Catatan internal pelatih tidak dibagikan
                di tampilan keluarga.
              </p>
            )}
            {sessions.length ? (
              sessions.map((session) => (
                <SessionCard key={session.id} session={session} familyView={isFamily} />
              ))
            ) : (
              <EmptyState
                icon={CalendarDays}
                title="Belum ada sesi latihan"
                description="Sesi latihan untuk cakupan tim ini akan muncul di sini."
              />
            )}
          </TabsContent>

          {isStaff && (
            <>
              <TabsContent value="drills" className="space-y-5">
                <FilterBar>
                  <FilterSelect
                    value={ageGroup}
                    onChange={setAgeGroup}
                    options={AGE_GROUP_OPTIONS}
                    placeholder="Kelompok usia"
                  />
                  <FilterSelect
                    value={category}
                    onChange={setCategory}
                    options={CATEGORY_OPTIONS}
                    placeholder="Kategori drill"
                  />
                </FilterBar>
                {drills.length ? (
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {drills.map((drill) => (
                      <DrillCard key={drill.id} drill={drill} />
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    title="Drill tidak ditemukan"
                    description="Coba pilih kelompok usia atau kategori yang berbeda."
                  />
                )}
              </TabsContent>
              <TabsContent value="planner">
                <SessionPlanner
                  actor={actor}
                  drills={listDrills(actor)}
                  onSaved={() => setRefreshKey((key) => key + 1)}
                />
              </TabsContent>
            </>
          )}
        </Tabs>
      )}
    </div>
  );
}

function SessionCard({
  session,
  familyView,
}: {
  session: TrainingSessionView;
  familyView: boolean;
}) {
  return (
    <Section
      title={session.title}
      description={`${session.organizationName} · ${session.teamName}`}
      action={
        <StatusBadge
          status={
            session.status === "draft"
              ? "draft"
              : session.status === "completed"
                ? "completed"
                : "scheduled"
          }
        />
      }
    >
      <InfoList
        items={[
          { label: "Jadwal", value: fmtDate(session.scheduledAt, "EEEE, d MMM yyyy · HH:mm") },
          { label: "Lokasi", value: session.venue },
          { label: "Durasi", value: `${session.durationMin} menit` },
          { label: "Coach", value: session.coachName },
        ]}
        className="grid-cols-1 sm:grid-cols-2 xl:grid-cols-4"
      />
      {!familyView && session.coachNotes && (
        <div className="mt-5 border-t pt-4">
          <p className="text-label text-muted-foreground">Catatan internal coach</p>
          <p className="mt-1 text-small text-foreground">{session.coachNotes}</p>
        </div>
      )}
      {session.drills.length > 0 && (
        <div className="mt-5 border-t pt-4">
          <p className="text-label text-muted-foreground">Rangkaian latihan</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {session.drills.map((drill) => (
              <li key={drill.id} className="rounded-md border bg-muted/40 px-2.5 py-1 text-small">
                {drill.title} · {drill.durationMin} mnt
              </li>
            ))}
          </ul>
        </div>
      )}
    </Section>
  );
}

function DrillCard({ drill }: { drill: Drill }) {
  return (
    <article className="surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-h3">{drill.title}</h3>
          <p className="mt-1 text-small text-muted-foreground">
            {CATEGORY_LABELS[drill.category]} · {drill.ageGroup}
          </p>
        </div>
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground">
          <Dumbbell className="size-4" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-4 text-small text-foreground">{drill.description}</p>
      <p className="mt-4 flex items-center gap-2 text-small text-muted-foreground">
        <Clock3 className="size-4" aria-hidden="true" /> {drill.durationMin} menit
      </p>
    </article>
  );
}

function SessionPlanner({
  actor,
  drills,
  onSaved,
}: {
  actor: ReturnType<typeof getTrainingActor>;
  drills: Drill[];
  onSaved: () => void;
}) {
  const [title, setTitle] = useState("");
  const [scheduledAt, setScheduledAt] = useState("2027-02-27T16:00");
  const [venue, setVenue] = useState("Lapangan Hasanuddin, Makassar");
  const [durationMin, setDurationMin] = useState("75");
  const [coachNotes, setCoachNotes] = useState("");
  const [selectedDrillIds, setSelectedDrillIds] = useState<string[]>([]);
  const [error, setError] = useState("");

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const coachName = actor.coachName ?? "Coach Budi Santoso";
    const session: TrainingSession = {
      id: `training-planned-${Date.now()}`,
      orgId: "garuda",
      teamId: "garuda-u10",
      coachName,
      title,
      scheduledAt,
      venue,
      durationMin: Number(durationMin),
      drills: drills.filter((drill) => selectedDrillIds.includes(drill.id)),
      coachNotes,
      status: "draft",
    };
    const result = saveTrainingSession(actor, session);
    if (!result.ok) {
      setError("Sesi belum tersimpan. Periksa isian dan akses tim.");
      return;
    }
    setError("");
    setTitle("");
    setCoachNotes("");
    setSelectedDrillIds([]);
    onSaved();
  };

  return (
    <Section
      title="Session Planner"
      description="Rencana sesi milik organisasi; tidak memuat data pribadi pemain."
    >
      <form className="space-y-5" onSubmit={submit}>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-small font-medium">
            Judul sesi
            <Input
              required
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Contoh: Kombinasi dan penyelesaian"
            />
          </label>
          <label className="space-y-1.5 text-small font-medium">
            Jadwal
            <Input
              required
              type="datetime-local"
              value={scheduledAt}
              onChange={(event) => setScheduledAt(event.target.value)}
            />
          </label>
          <label className="space-y-1.5 text-small font-medium">
            Lokasi
            <Input required value={venue} onChange={(event) => setVenue(event.target.value)} />
          </label>
          <label className="space-y-1.5 text-small font-medium">
            Durasi (menit)
            <Input
              required
              min={1}
              max={240}
              type="number"
              value={durationMin}
              onChange={(event) => setDurationMin(event.target.value)}
            />
          </label>
        </div>

        <fieldset className="space-y-3">
          <legend className="text-label text-muted-foreground">Pilih drill</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {drills.map((drill) => (
              <label key={drill.id} className="flex items-start gap-3 rounded-md border p-3">
                <Checkbox
                  checked={selectedDrillIds.includes(drill.id)}
                  onCheckedChange={(checked) =>
                    setSelectedDrillIds((current) =>
                      checked === true
                        ? [...current, drill.id]
                        : current.filter((id) => id !== drill.id),
                    )
                  }
                  aria-label={`Pilih ${drill.title}`}
                />
                <span className="min-w-0">
                  <span className="block text-small font-semibold">{drill.title}</span>
                  <span className="block text-xs text-muted-foreground">
                    {CATEGORY_LABELS[drill.category]} · {drill.durationMin} menit
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <label className="block space-y-1.5 text-small font-medium">
          Catatan internal coach
          <Textarea
            value={coachNotes}
            onChange={(event) => setCoachNotes(event.target.value)}
            placeholder="Fokus instruksional, alur latihan, atau kebutuhan peralatan"
          />
        </label>
        {error && (
          <p role="alert" className="text-small text-destructive">
            {error}
          </p>
        )}
        <Button type="submit">
          <Save aria-hidden="true" /> Simpan draft sesi
        </Button>
      </form>
    </Section>
  );
}

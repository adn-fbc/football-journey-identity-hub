import { useState, type FormEvent } from "react";
import { CalendarDays, Check, Clock3, MapPin, Plus, ShieldAlert, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/ds/page-header";
import {
  PageTabs,
  PageTabsContent,
  PageTabsList,
  PageTabsTrigger,
} from "@/components/ds/page-tabs";
import { PrototypeNotice } from "@/components/ds/prototype-notice";
import { Section } from "@/components/ds/section";
import { EmptyState, LoadingState, PermissionState } from "@/components/ds/states";
import { StatusBadge } from "@/components/ds/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  getRefereePlatformActor,
  getRefereeProfile,
  listDigitalMatchReports,
  listRefereeAssignments,
  submitDigitalMatchReport,
  type DigitalMatchReport,
  type MatchDisciplinaryEvent,
  type RefereeAssignment,
} from "@/data/referee-repository";
import { useRole } from "@/lib/role-context";
import type { RefereePlatformActor } from "@/lib/referee-access";

const dateTimeLabel = (value: string) =>
  new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));

const roleLabel: Record<RefereeAssignment["role"], string> = {
  main: "Wasit utama",
  assistant_1: "Asisten wasit 1",
  assistant_2: "Asisten wasit 2",
  fourth_official: "Ofisial keempat",
};

const statusLabel: Record<RefereeAssignment["status"], string> = {
  confirmed: "Dikonfirmasi",
  completed: "Selesai",
  pending: "Menunggu konfirmasi",
};

const assignmentBadgeStatus: Record<
  RefereeAssignment["status"],
  "scheduled" | "completed" | "pending"
> = {
  confirmed: "scheduled",
  completed: "completed",
  pending: "pending",
};

export function RefereePage() {
  const { role, ready } = useRole();
  const [refreshKey, setRefreshKey] = useState(0);
  const [submissionNotice, setSubmissionNotice] = useState("");
  const actor = getRefereePlatformActor(role);
  const assignments = actor?.role === "referee" ? listRefereeAssignments(actor) : [];
  const reports = actor ? listDigitalMatchReports(actor) : [];
  const profile = actor?.role === "referee" ? getRefereeProfile(actor) : undefined;

  if (!ready) return <LoadingState rows={3} />;
  if (!actor) {
    return (
      <PermissionState
        title="Referee Platform tidak tersedia"
        description="Jadwal hanya tersedia untuk wasit yang ditugaskan. Rincian laporan dibatasi untuk organizer kompetisi dan tim peserta."
      />
    );
  }

  const isReferee = actor.role === "referee";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Professional Network · Preview"
        title="Referee Platform"
        description={
          isReferee
            ? "Kelola penugasan dan kirim laporan pertandingan resmi."
            : "Tinjau laporan resmi untuk kompetisi yang Anda kelola."
        }
      />
      <PrototypeNotice moduleId="referee" />

      {profile && (
        <Section title={profile.fullName} description={`${profile.licence} · ${profile.homeBase}`}>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status="verified" label="Lisensi terverifikasi" />
            <span className="rounded-md border px-3 py-1.5 font-mono text-small">
              {profile.refereeFootballId}
            </span>
          </div>
        </Section>
      )}

      {submissionNotice && (
        <p
          role="status"
          className="flex items-center gap-2 rounded-md border border-success/30 bg-success/5 px-4 py-3 text-small"
        >
          <Check className="size-4 shrink-0 text-success" aria-hidden="true" /> {submissionNotice}
        </p>
      )}

      <PageTabs defaultValue="schedule" key={`${role}-${refreshKey}`}>
        <PageTabsList aria-label="Bagian Referee Platform">
          <PageTabsTrigger value="schedule">Jadwal Tugas Pertandingan</PageTabsTrigger>
          <PageTabsTrigger value="report">Kirim Laporan Resmi (Match Report)</PageTabsTrigger>
          <PageTabsTrigger value="history">Riwayat Pertandingan</PageTabsTrigger>
        </PageTabsList>

        <PageTabsContent value="schedule" className="space-y-4">
          {isReferee ? (
            assignments.length ? (
              assignments.map((assignment) => (
                <AssignmentSection key={assignment.id} assignment={assignment} />
              ))
            ) : (
              <EmptyState
                icon={CalendarDays}
                title="Belum ada penugasan"
                description="Penugasan pertandingan untuk Football ID ini akan muncul di sini."
              />
            )
          ) : (
            <EmptyState
              icon={CalendarDays}
              title="Jadwal pribadi wasit"
              description="Jadwal hanya dapat dilihat oleh wasit yang menerima penugasan."
            />
          )}
        </PageTabsContent>

        <PageTabsContent value="report">
          {actor.role === "referee" ? (
            <MatchReportForm
              key={refreshKey}
              actor={actor}
              assignments={assignments.filter((assignment) => assignment.status === "confirmed")}
              onSaved={(reportId) => {
                setSubmissionNotice(
                  `Laporan ${reportId} tersimpan untuk organizer. Rincian disiplin tidak ditampilkan kembali pada akun wasit.`,
                );
                setRefreshKey((key) => key + 1);
              }}
            />
          ) : (
            <ReportList reports={reports} emptyMessage="Belum ada laporan untuk kompetisi ini." />
          )}
        </PageTabsContent>

        <PageTabsContent value="history">
          {actor.role === "referee" ? (
            <Section
              title="Riwayat penugasan"
              description="Ringkasan pertandingan yang telah ditangani. Catatan disiplin tidak tersedia di tampilan wasit."
            >
              <ul className="divide-y">
                {assignments
                  .filter((assignment) => assignment.status === "completed")
                  .map((assignment) => (
                    <li
                      key={assignment.id}
                      className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">{assignment.matchTitle}</p>
                        <p className="mt-1 text-small text-muted-foreground">
                          {assignment.competitionName} · {dateTimeLabel(assignment.scheduledAt)}
                        </p>
                      </div>
                      <StatusBadge status="completed" label="Laporan dikirim" />
                    </li>
                  ))}
              </ul>
            </Section>
          ) : (
            <ReportList reports={reports} emptyMessage="Belum ada laporan untuk kompetisi ini." />
          )}
        </PageTabsContent>
      </PageTabs>
    </div>
  );
}

function AssignmentSection({ assignment }: { assignment: RefereeAssignment }) {
  return (
    <Section
      title={assignment.matchTitle}
      description={`${assignment.competitionName} · ${roleLabel[assignment.role]}`}
      action={
        <StatusBadge
          status={assignmentBadgeStatus[assignment.status]}
          label={statusLabel[assignment.status]}
        />
      }
    >
      <div className="grid grid-cols-1 gap-3 text-small sm:grid-cols-2">
        <p className="flex items-start gap-2">
          <CalendarDays
            className="mt-0.5 size-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          {dateTimeLabel(assignment.scheduledAt)}
        </p>
        <p className="flex items-start gap-2">
          <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          {assignment.venue}
        </p>
      </div>
    </Section>
  );
}

function blankEvent(teamName = ""): MatchDisciplinaryEvent {
  return { playerFootballId: "", playerName: "", teamName, minute: 1, reason: "" };
}

function MatchReportForm({
  actor,
  assignments,
  onSaved,
}: {
  actor: Extract<RefereePlatformActor, { role: "referee" }>;
  assignments: RefereeAssignment[];
  onSaved: (reportId: string) => void;
}) {
  const [matchId, setMatchId] = useState(assignments[0]?.matchId ?? "");
  const [homeScore, setHomeScore] = useState("0");
  const [awayScore, setAwayScore] = useState("0");
  const [yellowCards, setYellowCards] = useState<MatchDisciplinaryEvent[]>([]);
  const [redCards, setRedCards] = useState<MatchDisciplinaryEvent[]>([]);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const assignment = assignments.find((item) => item.matchId === matchId);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!assignment) {
      setError("Pilih pertandingan yang berada dalam penugasan Anda.");
      return;
    }
    const report: DigitalMatchReport = {
      id: `report-${assignment.matchId}-${Date.now()}`,
      matchId: assignment.matchId,
      refereeFootballId: actor.refereeFootballId,
      homeScore: Number(homeScore),
      awayScore: Number(awayScore),
      yellowCards,
      redCards,
      matchIncidentsNotes: notes,
      submittedAt: new Date().toISOString(),
      isConfirmedByOrganizer: false,
    };
    const result = submitDigitalMatchReport(actor, report);
    if (!result.ok) {
      setError(
        result.reason === "forbidden"
          ? "Laporan hanya dapat dikirim oleh wasit yang ditugaskan."
          : "Periksa skor, menit, tim, dan rincian laporan.",
      );
      return;
    }
    setError("");
    onSaved(result.reportId);
  };

  if (!assignments.length) {
    return (
      <EmptyState
        icon={CalendarDays}
        title="Tidak ada pertandingan untuk dilaporkan"
        description="Form laporan hanya tersedia untuk laga dengan penugasan Anda yang belum selesai."
      />
    );
  }

  return (
    <Section
      title="Laporan pertandingan digital"
      description="Isi setelah peluit akhir. Laporan akan dikirim kepada penyelenggara kompetisi."
    >
      <form className="space-y-5" onSubmit={submit}>
        <label className="block space-y-1.5 text-small font-medium">
          Pertandingan yang ditugaskan
          <select
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-small"
            value={matchId}
            onChange={(event) => setMatchId(event.target.value)}
          >
            {assignments.map((item) => (
              <option key={item.id} value={item.matchId}>
                {item.matchTitle}
              </option>
            ))}
          </select>
        </label>

        {assignment && (
          <p className="flex items-center gap-2 text-small text-muted-foreground">
            <Clock3 className="size-4" aria-hidden="true" />
            {dateTimeLabel(assignment.scheduledAt)} · {assignment.venue}
          </p>
        )}

        <fieldset className="border-t pt-4">
          <legend className="px-1 text-label font-semibold">Skor akhir</legend>
          <div className="grid grid-cols-2 gap-3 sm:max-w-sm">
            <label className="space-y-1.5 text-small">
              Skor tuan rumah
              <Input
                required
                type="number"
                min="0"
                max="99"
                value={homeScore}
                onChange={(event) => setHomeScore(event.target.value)}
              />
            </label>
            <label className="space-y-1.5 text-small">
              Skor tim tamu
              <Input
                required
                type="number"
                min="0"
                max="99"
                value={awayScore}
                onChange={(event) => setAwayScore(event.target.value)}
              />
            </label>
          </div>
        </fieldset>

        <EventEditor title="Kartu kuning" events={yellowCards} onChange={setYellowCards} />
        <EventEditor title="Kartu merah" events={redCards} onChange={setRedCards} />

        <label className="block space-y-1.5 border-t pt-4 text-small font-medium">
          Catatan insiden pertandingan
          <Textarea
            maxLength={4000}
            rows={4}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Catat insiden penting secara faktual dan ringkas."
          />
        </label>

        {error && (
          <p role="alert" className="text-small text-destructive">
            {error}
          </p>
        )}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-small text-muted-foreground">
            Detail disiplin hanya dapat diakses organizer dan tim yang bertanding.
          </p>
          <Button type="submit" disabled={!assignment} className="w-full sm:w-auto">
            <Check aria-hidden="true" /> Kirim laporan resmi
          </Button>
        </div>
      </form>
    </Section>
  );
}

function EventEditor({
  title,
  events,
  onChange,
}: {
  title: string;
  events: MatchDisciplinaryEvent[];
  onChange: (events: MatchDisciplinaryEvent[]) => void;
}) {
  const changeEvent = (index: number, patch: Partial<MatchDisciplinaryEvent>) => {
    onChange(
      events.map((event, eventIndex) => (eventIndex === index ? { ...event, ...patch } : event)),
    );
  };

  return (
    <fieldset className="space-y-4 border-t pt-4">
      <legend className="px-1 text-label font-semibold">
        {title} <span className="font-normal text-muted-foreground">({events.length})</span>
      </legend>
      {events.map((event, index) => (
        <div key={`${title}-${index}`} className="space-y-3 rounded-md border p-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="space-y-1.5 text-small">
              Nama pemain
              <Input
                required
                value={event.playerName}
                onChange={(change) => changeEvent(index, { playerName: change.target.value })}
              />
            </label>
            <label className="space-y-1.5 text-small">
              Football ID pemain
              <Input
                required
                value={event.playerFootballId}
                onChange={(change) => changeEvent(index, { playerFootballId: change.target.value })}
              />
            </label>
            <label className="space-y-1.5 text-small">
              Tim
              <Input
                required
                value={event.teamName}
                onChange={(change) => changeEvent(index, { teamName: change.target.value })}
                placeholder="Nama tim peserta"
              />
            </label>
            <label className="space-y-1.5 text-small">
              Menit
              <Input
                required
                type="number"
                min="1"
                max="130"
                value={event.minute}
                onChange={(change) => changeEvent(index, { minute: Number(change.target.value) })}
              />
            </label>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="min-w-0 flex-1 space-y-1.5 text-small">
              Alasan
              <Input
                required
                value={event.reason}
                onChange={(change) => changeEvent(index, { reason: change.target.value })}
              />
            </label>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label={`Hapus ${title.toLowerCase()} ${index + 1}`}
              onClick={() => onChange(events.filter((_, eventIndex) => eventIndex !== index))}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </div>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => onChange([...events, blankEvent()])}
      >
        <Plus aria-hidden="true" /> Tambah {title.toLowerCase()}
      </Button>
    </fieldset>
  );
}

function ReportList({
  reports,
  emptyMessage,
}: {
  reports: DigitalMatchReport[];
  emptyMessage: string;
}) {
  if (!reports.length)
    return (
      <EmptyState
        icon={CalendarDays}
        title="Belum ada laporan pertandingan"
        description={emptyMessage}
      />
    );

  return (
    <div className="space-y-4">
      {reports.map((report) => (
        <Section
          key={report.id}
          title={`Laporan ${report.matchId}`}
          description={`Dikirim ${dateTimeLabel(report.submittedAt)}`}
          action={
            <StatusBadge
              status={report.isConfirmedByOrganizer ? "verified" : "pending"}
              label={report.isConfirmedByOrganizer ? "Dikonfirmasi" : "Menunggu review"}
            />
          }
        >
          <p className="text-h3">
            Skor {report.homeScore} – {report.awayScore}
          </p>
          <div className="mt-4 grid grid-cols-1 gap-4 border-t pt-4 sm:grid-cols-2">
            <div>
              <h3 className="font-semibold">Kartu kuning ({report.yellowCards.length})</h3>
              <ul className="mt-2 space-y-2 text-small">
                {report.yellowCards.map((card, index) => (
                  <li key={`${card.playerFootballId}-${index}`}>
                    {card.playerName} · {card.teamName} · menit {card.minute}
                    <span className="block text-muted-foreground">{card.reason}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="font-semibold">Kartu merah ({report.redCards.length})</h3>
              <ul className="mt-2 space-y-2 text-small">
                {report.redCards.map((card, index) => (
                  <li key={`${card.playerFootballId}-${index}`}>
                    {card.playerName} · {card.teamName} · menit {card.minute}
                    <span className="block text-muted-foreground">{card.reason}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="mt-4 border-t pt-4">
            <h3 className="flex items-center gap-2 font-semibold">
              <ShieldAlert className="size-4" aria-hidden="true" /> Catatan insiden
            </h3>
            <p className="mt-2 whitespace-pre-wrap text-small">
              {report.matchIncidentsNotes || "Tidak ada catatan insiden."}
            </p>
          </div>
        </Section>
      ))}
    </div>
  );
}

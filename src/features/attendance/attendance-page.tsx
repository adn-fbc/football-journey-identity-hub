import { useState, type FormEvent } from "react";
import { CalendarCheck, ClipboardCheck, Users } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ds/confirm-dialog";
import { DataTable, type Column } from "@/components/ds/data-table";
import { FilterBar, FilterSelect } from "@/components/ds/filter-bar";
import { PageHeader } from "@/components/ds/page-header";
import {
  PageTabs,
  PageTabsContent,
  PageTabsList,
  PageTabsTrigger,
} from "@/components/ds/page-tabs";
import { Section } from "@/components/ds/section";
import { StatCard } from "@/components/ds/stat-card";
import { EmptyState, LoadingState, PermissionState } from "@/components/ds/states";
import { StatusBadge } from "@/components/ds/status-badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { AttendanceRecord, AttendanceStatus, Player, ScheduleItem } from "@/data/types";
import {
  calculateAttendanceSummary,
  calculateTeamAttendanceRate,
  getAttendanceAbsenceNotices,
  getAttendanceSession,
  getCurrentGuardianId,
  getCurrentPlayerId,
  getPlayer,
  getReferenceDate,
  getTeamAttendanceSummary,
  guardianSelfCheckIn,
  listAttendanceRecords,
  listAttendanceRoster,
  listAttendanceSessions,
  listCurrentGuardianChildren,
  listTeams,
  playerSelfCheckIn,
  reportGuardianAbsence,
  saveCoachAttendance,
} from "@/data/repository";
import {
  canCoachAccessAttendanceTeam,
  canGuardianAccessAttendancePlayer,
  canViewAttendanceAbsenceReason,
  isGuardianCheckInWindowOpen,
} from "@/lib/attendance-access";
import { fmtDate } from "@/lib/format";
import { useRole } from "@/lib/role-context";

const COACH_NAME = "Coach Hendra Saputra";
const COACH_ACTOR_ID = "coach-hendra";
const STATUS_CYCLE: AttendanceStatus[] = ["present", "late", "excused", "absent"];
const BADGE_STATUS: Record<AttendanceStatus, "active" | "pending" | "verified" | "cancelled"> = {
  present: "active",
  late: "pending",
  excused: "verified",
  absent: "cancelled",
};
const STATUS_LABEL: Record<AttendanceStatus, string> = {
  present: "Present",
  late: "Late",
  excused: "Excused",
  absent: "Absent",
};

function previewNow() {
  const clock = new Date().toTimeString().slice(0, 8);
  return new Date(`${getReferenceDate()}T${clock}`);
}

function previewTimestamp() {
  return previewNow().toISOString();
}

function sessionStart(session: ScheduleItem) {
  return `${session.date}T${session.start}:00`;
}

function sessionLabel(session: ScheduleItem) {
  return `${fmtDate(session.date, "EEE d MMM")} · ${session.start} · ${session.title}`;
}

function badgeFor(status: AttendanceStatus | undefined) {
  return status ? (
    <StatusBadge status={BADGE_STATUS[status]} label={STATUS_LABEL[status]} />
  ) : (
    <StatusBadge status="scheduled" label="Not marked" />
  );
}

export function AttendancePage() {
  const { role, ready } = useRole();

  if (!ready) return <LoadingState rows={4} />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Attendance"
        title="Attendance"
        description="Session check-ins, personal history and team participation rates."
      />
      {role === "coach" ? (
        <CoachAttendance />
      ) : role === "org_admin" ? (
        <AdminAttendance />
      ) : role === "parent" || role === "player" ? (
        <PersonalAttendance role={role} />
      ) : (
        <PermissionState
          title="Attendance unavailable"
          description="Attendance is available to players, guardians, coaches and organization admins."
        />
      )}
    </div>
  );
}

function CoachAttendance() {
  const teams = listTeams().filter((team) => canCoachAccessAttendanceTeam(team.id, COACH_NAME));
  const [teamId, setTeamId] = useState(teams[0]?.id ?? "");
  const activeTeam = teams.find((team) => team.id === teamId) ?? teams[0];
  const sessions = activeTeam ? listAttendanceSessions(activeTeam.id) : [];
  const [sessionId, setSessionId] = useState("s0");
  const session = sessions.find((item) => item.id === sessionId) ?? sessions[0];
  const selectedSessionId = session?.id ?? "";
  const [marksSessionId, setMarksSessionId] = useState("");
  const [marks, setMarks] = useState<Record<string, AttendanceStatus>>({});
  const [, setRefresh] = useState(0);

  if (!teams.length)
    return (
      <PermissionState
        title="No assigned teams"
        description="Attendance rosters are visible only for teams assigned to your Coach role."
      />
    );
  if (!activeTeam || !session)
    return (
      <EmptyState
        icon={CalendarCheck}
        title="No upcoming sessions"
        description="Training sessions and matches for your assigned teams will appear here."
      />
    );

  const roster = listAttendanceRoster(selectedSessionId);
  const savedStatuses = Object.fromEntries(
    listAttendanceRecords({ sessionId: selectedSessionId }).map((record) => [
      record.playerId,
      record.status,
    ]),
  ) as Record<string, AttendanceStatus>;
  const visibleMarks = marksSessionId === selectedSessionId ? marks : savedStatuses;
  const setPlayerStatus = (playerId: string) => {
    const current = visibleMarks[playerId];
    const next = current
      ? STATUS_CYCLE[(STATUS_CYCLE.indexOf(current) + 1) % STATUS_CYCLE.length]!
      : STATUS_CYCLE[0]!;
    setMarksSessionId(selectedSessionId);
    setMarks((currentMarks) => ({
      ...(marksSessionId === selectedSessionId ? currentMarks : savedStatuses),
      [playerId]: next,
    }));
  };
  const rosterColumns: Column<Player>[] = [
    {
      key: "player",
      header: "Player",
      cell: (player) => <span className="font-semibold">{player.name}</span>,
    },
    { key: "team", header: "Team", cell: () => activeTeam.name, hideBelow: "md" },
    {
      key: "status",
      header: "Attendance",
      cell: (player) => (
        <Button
          size="sm"
          variant="outline"
          aria-label={`Change ${player.name} attendance status`}
          onClick={() => setPlayerStatus(player.id)}
        >
          {badgeFor(visibleMarks[player.id])}
        </Button>
      ),
    },
    {
      key: "absence",
      header: "Guardian note",
      cell: (player) => {
        const notice = getAttendanceAbsenceNotices(activeTeam.id, {
          role: "coach",
          coachName: COACH_NAME,
        }).find((item) => item.sessionId === selectedSessionId && item.playerId === player.id);
        return notice ? (
          <span className="text-small text-muted-foreground">{notice.reason}</span>
        ) : (
          <span className="text-small text-muted-foreground">—</span>
        );
      },
      hideBelow: "lg",
    },
  ];

  return (
    <PageTabs defaultValue="roster">
      <PageTabsList aria-label="Attendance views">
        <PageTabsTrigger value="roster">Session roster</PageTabsTrigger>
        <PageTabsTrigger value="summary">Team summary</PageTabsTrigger>
      </PageTabsList>
      <PageTabsContent value="roster" className="space-y-4">
        <FilterBar>
          {teams.length > 1 && (
            <FilterSelect
              value={activeTeam.id}
              onChange={(value) => {
                setTeamId(value);
                setSessionId(listAttendanceSessions(value)[0]?.id ?? "");
              }}
              options={teams.map((team) => ({ value: team.id, label: team.name }))}
              placeholder="Team"
            />
          )}
          <FilterSelect
            value={selectedSessionId}
            onChange={(value) => {
              setSessionId(value);
              setMarksSessionId("");
              setMarks({});
            }}
            options={sessions.map((item) => ({ value: item.id, label: sessionLabel(item) }))}
            placeholder="Session"
            className="sm:w-72"
          />
        </FilterBar>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-small text-muted-foreground">
            {sessionLabel(session)} · {roster.length} players
          </p>
          <ConfirmDialog
            trigger={
              <Button disabled={Object.keys(visibleMarks).length === 0}>
                <ClipboardCheck /> Save attendance
              </Button>
            }
            title="Save session attendance?"
            description="These attendance records will be stored with your coach identity and submission time."
            confirmLabel="Save marks"
            onConfirm={() => {
              const result = saveCoachAttendance({
                sessionId: selectedSessionId,
                coachName: COACH_NAME,
                actorId: COACH_ACTOR_ID,
                recordedAt: previewTimestamp(),
                updates: Object.entries(visibleMarks).map(([playerId, status]) => ({
                  playerId,
                  status,
                })),
              });
              if (!result.ok) toast.error(result.message);
              else {
                toast.success("Attendance saved", {
                  description: `${result.records.length} player records updated.`,
                });
                setRefresh((value) => value + 1);
              }
            }}
          />
        </div>
        <DataTable
          rows={roster}
          columns={rosterColumns}
          getRowId={(player) => player.id}
          empty={<EmptyState title="No players on this roster" />}
        />
      </PageTabsContent>
      <PageTabsContent value="summary" className="space-y-4">
        <TeamSummary teamId={activeTeam.id} />
      </PageTabsContent>
    </PageTabs>
  );
}

function AdminAttendance() {
  const teams = listTeams("garuda");
  const [teamId, setTeamId] = useState(teams[0]?.id ?? "");
  const activeTeam = teams.find((team) => team.id === teamId) ?? teams[0];
  if (!activeTeam || !canViewAttendanceAbsenceReason("org_admin", activeTeam.id)) {
    return (
      <PermissionState
        title="Organization scope unavailable"
        description="Team attendance is limited to your organization."
      />
    );
  }

  return (
    <div className="space-y-5">
      <FilterBar>
        <FilterSelect
          value={activeTeam.id}
          onChange={setTeamId}
          options={teams.map((team) => ({ value: team.id, label: team.name }))}
          placeholder="Team"
        />
      </FilterBar>
      <TeamSummary teamId={activeTeam.id} showPrivateNotes />
    </div>
  );
}

function TeamSummary({
  teamId,
  showPrivateNotes = false,
}: {
  teamId: string;
  showPrivateNotes?: boolean;
}) {
  const summary = getTeamAttendanceSummary(teamId);
  const totalSessions = summary.reduce((total, item) => total + item.totalSessions, 0);
  const teamRate = calculateTeamAttendanceRate(summary);
  const rows = summary.map((item) => ({
    ...item,
    playerName: getPlayer(item.playerId)?.name ?? item.playerId,
  }));
  const columns: Column<(typeof rows)[number]>[] = [
    {
      key: "player",
      header: "Player",
      cell: (row) => <span className="font-semibold">{row.playerName}</span>,
    },
    {
      key: "rate",
      header: "30-day rate",
      cell: (row) => (
        <StatusBadge
          status={row.rate >= 80 ? "active" : row.rate >= 60 ? "pending" : "cancelled"}
          label={`${row.rate}%`}
        />
      ),
    },
    { key: "sessions", header: "Sessions", cell: (row) => row.totalSessions },
    { key: "excused", header: "Excused", cell: (row) => row.excusedSessions, hideBelow: "sm" },
    { key: "absent", header: "Absent", cell: (row) => row.absentSessions, hideBelow: "md" },
  ];
  const notices = showPrivateNotes
    ? getAttendanceAbsenceNotices(teamId, { role: "org_admin" })
    : [];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          label="Team attendance rate"
          value={`${teamRate}%`}
          hint="Present and late count as attended"
          icon={Users}
        />
        <StatCard
          label="Attendance records"
          value={totalSessions}
          hint="Across players · last 30 days"
          icon={CalendarCheck}
        />
        <StatCard
          label="Players tracked"
          value={summary.length}
          hint="Current team roster"
          icon={ClipboardCheck}
        />
      </div>
      <DataTable
        rows={rows}
        columns={columns}
        getRowId={(row) => row.playerId}
        empty={
          <EmptyState
            title="No attendance recorded"
            description="Records will appear after a session is checked in."
          />
        }
      />
      {showPrivateNotes && (
        <Section
          title="Guardian absence notes"
          description="Private reasons are visible only to coaches assigned to this team and its organization admins."
          flush
        >
          {notices.length ? (
            <ul className="divide-y">
              {notices.map((notice) => (
                <li key={notice.id} className="px-5 py-3">
                  <p className="font-semibold">
                    {getPlayer(notice.playerId)?.name ?? notice.playerId}
                  </p>
                  <p className="mt-1 text-small text-muted-foreground">{notice.reason}</p>
                </li>
              ))}
            </ul>
          ) : (
            <div className="p-5">
              <EmptyState
                title="No advance absence reports"
                description="Guardian-reported reasons will appear here for authorized staff."
              />
            </div>
          )}
        </Section>
      )}
    </div>
  );
}

function PersonalAttendance({ role }: { role: "parent" | "player" }) {
  const guardianId = role === "parent" ? getCurrentGuardianId() : undefined;
  const accessibleChildren =
    role === "parent" && guardianId
      ? listCurrentGuardianChildren().filter((player) =>
          canGuardianAccessAttendancePlayer(guardianId, player.id),
        )
      : [];
  const currentPlayerId = role === "player" ? getCurrentPlayerId() : "";
  const [selectedPlayerId, setSelectedPlayerId] = useState(
    accessibleChildren[0]?.id ?? currentPlayerId,
  );
  const playerId = role === "parent" ? selectedPlayerId : currentPlayerId;
  const player = getPlayer(playerId);
  const sessions = player?.teamId ? listAttendanceSessions(player.teamId) : [];
  const [sessionId, setSessionId] = useState("s0");
  const session = sessions.find((item) => item.id === sessionId) ?? sessions[0];
  const [, setRefresh] = useState(0);

  if (role === "parent" && !accessibleChildren.length) {
    return (
      <EmptyState
        title="No attendance sharing enabled"
        description="Children appear here only when linked, verified and granted attendance access."
      />
    );
  }
  if (!player || !player.teamId) {
    return (
      <PermissionState
        title="Player attendance unavailable"
        description="Attendance history is available only to the player or their verified guardian."
      />
    );
  }

  const summary =
    getTeamAttendanceSummary(player.teamId).find((item) => item.playerId === player.id) ??
    calculateAttendanceSummary(player.id, []);
  const records = listAttendanceRecords({ playerId: player.id }).sort((a, b) =>
    b.recordedAt.localeCompare(a.recordedAt),
  );
  const historyColumns: Column<AttendanceRecord>[] = [
    { key: "date", header: "Date", cell: (record) => fmtDate(record.recordedAt.slice(0, 10)) },
    {
      key: "session",
      header: "Session",
      cell: (record) => getAttendanceSession(record.sessionId)?.title ?? "Training session",
    },
    { key: "status", header: "Status", cell: (record) => badgeFor(record.status) },
  ];
  const checkInWindowOpen = session
    ? isGuardianCheckInWindowOpen(sessionStart(session), previewNow())
    : false;
  const onCheckIn = () => {
    if (!session) return;
    const result =
      role === "parent" && guardianId
        ? guardianSelfCheckIn({
            sessionId: session.id,
            guardianId,
            playerId: player.id,
            now: previewNow(),
          })
        : playerSelfCheckIn({ sessionId: session.id, playerId: player.id, now: previewNow() });
    if (!result.ok) toast.error(result.message);
    else {
      toast.success("Check-in recorded", { description: `${player.name} · present` });
      setRefresh((value) => value + 1);
    }
  };

  return (
    <PageTabs defaultValue="check-in">
      <PageTabsList aria-label="Personal attendance views">
        <PageTabsTrigger value="check-in">Check in</PageTabsTrigger>
        <PageTabsTrigger value="history">My history</PageTabsTrigger>
      </PageTabsList>
      <PageTabsContent value="check-in" className="space-y-5">
        {role === "parent" && accessibleChildren.length > 1 && (
          <FilterBar>
            <FilterSelect
              value={player.id}
              onChange={setSelectedPlayerId}
              options={accessibleChildren.map((child) => ({ value: child.id, label: child.name }))}
              placeholder="Child"
            />
          </FilterBar>
        )}
        <FilterBar>
          {sessions.length > 0 && (
            <FilterSelect
              value={session?.id ?? ""}
              onChange={setSessionId}
              options={sessions.map((item) => ({ value: item.id, label: sessionLabel(item) }))}
              placeholder="Session"
              className="sm:w-72"
            />
          )}
        </FilterBar>
        {session ? (
          <Section
            title={`${player.name} · ${session.title}`}
            description={`${fmtDate(session.date)} · ${session.start} · ${session.venue}`}
          >
            <p className="text-small text-muted-foreground">
              Check-in is available from 30 minutes before until 15 minutes after session start.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button onClick={onCheckIn} disabled={!checkInWindowOpen}>
                <CalendarCheck /> Check in as present
              </Button>
              {!checkInWindowOpen && (
                <span className="text-small text-muted-foreground">
                  Check-in window is currently closed.
                </span>
              )}
            </div>
            {role === "parent" && guardianId && (
              <AbsenceReportForm
                session={session}
                guardianId={guardianId}
                playerId={player.id}
                onSaved={() => setRefresh((value) => value + 1)}
              />
            )}
          </Section>
        ) : (
          <EmptyState
            title="No upcoming sessions"
            description="Upcoming training and match sessions for this team will appear here."
          />
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatCard
            label="30-day attendance rate"
            value={`${summary.rate}%`}
            hint="Excused sessions excluded"
            icon={ClipboardCheck}
          />
          <StatCard
            label="Attended"
            value={summary.attendedSessions}
            hint="Present or late"
            icon={CalendarCheck}
          />
          <StatCard
            label="Excused"
            value={summary.excusedSessions}
            hint="Not counted as absences"
            icon={Users}
          />
        </div>
      </PageTabsContent>
      <PageTabsContent value="history">
        <DataTable
          rows={records}
          columns={historyColumns}
          getRowId={(record) => record.id}
          empty={
            <EmptyState
              title="No attendance history yet"
              description="Check-ins and coach-recorded sessions will appear here."
            />
          }
        />
      </PageTabsContent>
    </PageTabs>
  );
}

function AbsenceReportForm({
  session,
  guardianId,
  playerId,
  onSaved,
}: {
  session: ScheduleItem;
  guardianId: string;
  playerId: string;
  onSaved: () => void;
}) {
  const [reason, setReason] = useState("");
  const startsAt = new Date(sessionStart(session)).getTime();
  const canReport = previewNow().getTime() < startsAt;
  const submit = (event: FormEvent<HTMLFormElement>) => event.preventDefault();
  return (
    <form className="mt-5 space-y-3 border-t pt-4" onSubmit={submit}>
      <label htmlFor="absence-reason" className="text-sm font-semibold">
        Report an absence in advance
      </label>
      <Textarea
        id="absence-reason"
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        placeholder="Private note for the coach"
        maxLength={500}
      />
      <p className="text-small text-muted-foreground">
        This reason is private to coaches assigned to the team and its organization admins.
      </p>
      <ConfirmDialog
        trigger={
          <Button type="button" variant="outline" disabled={!canReport || !reason.trim()}>
            Submit absence report
          </Button>
        }
        title="Report this absence?"
        description="The player will be marked excused. The reason is shared only with the assigned coach and organization admins."
        confirmLabel="Submit report"
        onConfirm={() => {
          const result = reportGuardianAbsence({
            sessionId: session.id,
            guardianId,
            playerId,
            reason,
            now: previewNow(),
          });
          if (!result.ok) toast.error(result.message);
          else {
            setReason("");
            onSaved();
            toast.success("Absence reported", {
              description: "The coach can see the private note.",
            });
          }
        }}
      />
    </form>
  );
}

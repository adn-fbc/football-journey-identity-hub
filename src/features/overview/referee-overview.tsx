import { ClipboardCheck, Flag, Swords } from "lucide-react";
import { PageHeader } from "@/components/ds/page-header";
import { Section } from "@/components/ds/section";
import { StatCard } from "@/components/ds/stat-card";
import { StatusBadge } from "@/components/ds/status-badge";

const assignedMatches = [
  {
    id: "R-274",
    fixture: "Garuda Makassar U15 vs Bintang Surabaya U15",
    venue: "Stadion Kalegowa",
    date: "18 Dec · 15:30",
    status: "Upcoming",
  },
  {
    id: "R-281",
    fixture: "Akademi Muda Bandung U13 vs Persada Bali U13",
    venue: "Lapangan Karebosi",
    date: "20 Dec · 09:00",
    status: "Upcoming",
  },
];
const reportQueue = [
  "R-261 · Makassar United U15 vs SSB Antang U15",
  "R-249 · PSM Academy U13 vs Toraja Raya U13",
];
const disciplinaryLogs = [
  "R-261 · Caution · 72' · Unsporting behaviour",
  "R-233 · Dismissal · 58' · Serious foul play",
];

export function RefereeOverview() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Referee workspace"
        title="Matchday Overview"
        description="Your assigned fixtures, outstanding reports and recent disciplinary records."
      />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          label="Assigned matches"
          value={assignedMatches.length}
          hint="Next 7 days"
          icon={Swords}
        />
        <StatCard
          label="Reports to submit"
          value={reportQueue.length}
          hint="Completed fixtures"
          icon={ClipboardCheck}
        />
        <StatCard
          label="Disciplinary records"
          value={disciplinaryLogs.length}
          hint="Recent match logs"
          icon={Flag}
        />
      </div>
      <Section
        title="Assigned matches"
        description="Fixtures assigned to your referee account."
        flush
      >
        <ul className="divide-y">
          {assignedMatches.map((match) => (
            <li key={match.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{match.fixture}</p>
                <p className="mt-1 text-small text-muted-foreground">
                  {match.id} · {match.date} · {match.venue}
                </p>
              </div>
              <StatusBadge status="scheduled" label={match.status} />
            </li>
          ))}
        </ul>
      </Section>
      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Match report submission queue" flush>
          <ul className="divide-y">
            {reportQueue.map((report) => (
              <li key={report} className="px-5 py-3 text-sm">
                {report}
                <p className="mt-1 text-small text-muted-foreground">Submission pending</p>
              </li>
            ))}
          </ul>
        </Section>
        <Section title="Disciplinary logs" flush>
          <ul className="divide-y">
            {disciplinaryLogs.map((log) => (
              <li key={log} className="px-5 py-3 text-sm">
                {log}
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </div>
  );
}

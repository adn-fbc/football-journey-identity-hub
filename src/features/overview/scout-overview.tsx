import { CalendarDays, Eye, Telescope } from "lucide-react";
import { PageHeader } from "@/components/ds/page-header";
import { Section } from "@/components/ds/section";
import { StatCard } from "@/components/ds/stat-card";
import { EmptyState } from "@/components/ds/states";
import {
  getConsentApprovedProspects,
  type ScoutOverviewProspect,
} from "@/lib/scout-overview-access";

const watchlist: ScoutOverviewProspect[] = [
  {
    id: "prospect-01",
    name: "Alya Putri",
    position: "Midfielder",
    ageGroup: "U13",
    guardianApproved: true,
    scoutingVisible: true,
  },
  {
    id: "prospect-02",
    name: "Rafi Pratama",
    position: "Goalkeeper",
    ageGroup: "U15",
    guardianApproved: true,
    scoutingVisible: true,
  },
  {
    id: "prospect-03",
    name: "Restricted profile",
    position: "Forward",
    ageGroup: "U13",
    guardianApproved: false,
    scoutingVisible: true,
  },
  {
    id: "prospect-04",
    name: "Opted-out profile",
    position: "Defender",
    ageGroup: "U15",
    guardianApproved: true,
    scoutingVisible: false,
  },
];
const observations = [
  {
    id: "obs-01",
    match: "Garuda Makassar U13 vs PSM Academy U13",
    date: "19 Dec · 09:00",
    venue: "Lapangan Karebosi",
  },
  {
    id: "obs-02",
    match: "Makassar Youth Cup · U15 semi-final",
    date: "21 Dec · 14:30",
    venue: "Stadion Kalegowa",
  },
];

export function ScoutOverview() {
  const visibleProspects = getConsentApprovedProspects(watchlist);
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Scout workspace"
        title="Talent Watchlist"
        description="Consent-approved prospects and your upcoming match observations."
      />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <StatCard
          label="Visible prospects"
          value={visibleProspects.length}
          hint="Guardian approved and opted in"
          icon={Eye}
        />
        <StatCard
          label="Upcoming observations"
          value={observations.length}
          hint="Your match calendar"
          icon={CalendarDays}
        />
      </div>
      <Section
        title="Consent-approved watchlist"
        description="Only profiles with active guardian approval and scouting visibility are shown."
        flush
      >
        {visibleProspects.length ? (
          <ul className="divide-y">
            {visibleProspects.map((prospect) => (
              <li key={prospect.id} className="flex items-center gap-3 px-5 py-4">
                <span className="flex size-9 items-center justify-center rounded-full bg-muted">
                  <Telescope className="size-4" />
                </span>
                <div>
                  <p className="font-semibold">{prospect.name}</p>
                  <p className="mt-1 text-small text-muted-foreground">
                    {prospect.position} · {prospect.ageGroup}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="p-5">
            <EmptyState
              title="No approved prospects"
              description="Profiles appear only when guardian approval and scouting visibility are both active."
            />
          </div>
        )}
      </Section>
      <Section title="Match observation calendar" flush>
        <ul className="divide-y">
          {observations.map((observation) => (
            <li key={observation.id} className="px-5 py-4">
              <p className="font-semibold">{observation.match}</p>
              <p className="mt-1 text-small text-muted-foreground">
                {observation.date} · {observation.venue}
              </p>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

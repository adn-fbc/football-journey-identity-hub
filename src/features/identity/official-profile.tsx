import { differenceInCalendarDays, parseISO } from "date-fns";
import { BadgeCheck, CalendarClock, ClipboardCheck } from "lucide-react";
import { InfoList, Section } from "@/components/ds/section";
import { PageHeader } from "@/components/ds/page-header";
import { PersonAvatar } from "@/components/ds/avatars";
import { FootballIdTag } from "@/components/ds/football-id";
import { StatCard } from "@/components/ds/stat-card";
import { StatusBadge } from "@/components/ds/status-badge";
import { getReferenceDate } from "@/data/repository";
import { PlayerVerifierSection } from "@/features/identity/player-verifier";
import {
  getOfficialProfileSnapshot,
  type OfficialRole,
} from "@/features/identity/official-profile-model";
import { fmtDate } from "@/lib/format";

const roleLabels: Record<OfficialRole, string> = {
  referee: "Wasit",
  scout: "Pemandu bakat",
  competition_organizer: "Penyelenggara kompetisi",
  association: "Pengurus asosiasi",
};

export function OfficialProfile({ role }: { role: OfficialRole }) {
  const profile = getOfficialProfileSnapshot(role);
  const daysUntilExpiry = differenceInCalendarDays(
    parseISO(profile.validUntil),
    parseISO(getReferenceDate()),
  );
  const licenseStatusLabel = {
    active: "Lisensi aktif",
    verified: "Kredensial terverifikasi",
    pending: "Menunggu verifikasi",
  }[profile.licenseStatus];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Official credential passport"
        title={profile.name}
        description={profile.title}
        actions={<StatusBadge status={profile.licenseStatus} label={roleLabels[role]} />}
      />

      <Section
        title="Identitas resmi"
        description="Kredensial melekat pada identitas individu, bukan dimiliki organisasi."
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <PersonAvatar name={profile.name} size="xl" ring />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-h2">{profile.name}</h2>
              <span className="inline-flex items-center gap-1 rounded-md bg-info/12 px-2 py-1 text-small font-semibold text-info">
                <BadgeCheck aria-hidden="true" className="size-4" />
                Official {roleLabels[role]}
              </span>
            </div>
            <FootballIdTag id={profile.footballId} />
            <p className="text-small text-muted-foreground">
              Terafiliasi dengan {profile.organization}
            </p>
          </div>
        </div>
      </Section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(16rem,0.6fr)]">
        <Section
          title="Official License & Accreditation"
          description="Lisensi dan akreditasi resmi yang terhubung dengan Football ID."
        >
          <InfoList
            items={[
              { label: "Jenis / tingkat", value: profile.title },
              {
                label: "Nomor lisensi",
                value: <span className="font-mono">{profile.licenseNumber}</span>,
              },
              { label: "Organisasi penerbit", value: profile.organization },
              {
                label: "Status",
                value: <StatusBadge status={profile.licenseStatus} label={licenseStatusLabel} />,
              },
              { label: "Berlaku sampai", value: fmtDate(profile.validUntil) },
            ]}
            className="grid-cols-1 sm:grid-cols-2"
          />
          <div className="mt-6 border-t pt-5">
            <h3 className="text-label text-muted-foreground">Akreditasi</h3>
            <ul className="mt-3 divide-y">
              {profile.accreditations.map((accreditation) => (
                <li
                  key={`${accreditation.name}-${accreditation.year}`}
                  className="flex flex-col gap-1 py-3 first:pt-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="font-semibold text-foreground">{accreditation.name}</span>
                  <span className="text-small text-muted-foreground">
                    {accreditation.issuer} · {accreditation.year}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </Section>

        <div className="space-y-6">
          <StatCard
            label="Masa berlaku lisensi"
            value={daysUntilExpiry > 0 ? `${daysUntilExpiry} hari` : "Kedaluwarsa"}
            hint={`Berakhir ${fmtDate(profile.validUntil)}`}
            icon={CalendarClock}
            trend={daysUntilExpiry > 0 ? "up" : "down"}
          />
          <Section title="Organisasi afiliasi">
            <div className="flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground">
                <ClipboardCheck className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="font-semibold text-foreground">{profile.organization}</p>
                <p className="mt-1 text-small text-muted-foreground">Hubungan akreditasi resmi</p>
              </div>
            </div>
          </Section>
        </div>
      </div>

      <Section
        title="Current Assignments & Events"
        description="Penugasan pertandingan dan agenda observasi yang tercatat untuk official ini."
      >
        <ul className="divide-y">
          {profile.activeAssignments.map((assignment) => (
            <li
              key={assignment.id}
              className="grid gap-3 py-4 first:pt-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
            >
              <div className="min-w-0">
                <p className="font-semibold text-foreground">{assignment.matchOrEvent}</p>
                <p className="mt-1 text-small text-muted-foreground">
                  {assignment.competition} · {assignment.role}
                </p>
              </div>
              <div className="flex items-center justify-between gap-3 sm:justify-end">
                <time dateTime={assignment.date} className="text-small text-muted-foreground">
                  {fmtDate(assignment.date)}
                </time>
                <StatusBadge status="scheduled" label="Terjadwal" />
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <PlayerVerifierSection />
    </div>
  );
}

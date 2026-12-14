import { CalendarDays, MapPin, Users } from "lucide-react";
import { Section } from "@/components/ds/section";
import { StatusBadge } from "@/components/ds/status-badge";
import { Button } from "@/components/ui/button";
import type { Opportunity, OpportunityApplication } from "@/data/opportunities-repository";

const typeLabel: Record<Opportunity["type"], string> = {
  trial: "Seleksi",
  camp: "Talent camp",
  scholarship: "Beasiswa",
};

const applicationStatus: Record<
  OpportunityApplication["status"],
  { badge: "pending" | "active" | "verified" | "cancelled"; label: string }
> = {
  awaiting_guardian_approval: { badge: "pending", label: "Menunggu persetujuan wali" },
  under_review: { badge: "active", label: "Dalam peninjauan" },
  invited: { badge: "verified", label: "Diundang" },
  declined: { badge: "cancelled", label: "Tidak dilanjutkan" },
};

export function OpportunityCard({
  opportunity,
  birthYear,
  application,
  canApply,
  onApply,
}: {
  opportunity: Opportunity;
  birthYear?: number | undefined;
  application?: OpportunityApplication | undefined;
  canApply: boolean;
  onApply: () => void;
}) {
  const isEligible =
    birthYear === undefined ||
    (birthYear >= opportunity.birthYearMin && birthYear <= opportunity.birthYearMax);
  const isFull = opportunity.applicantCount >= opportunity.quota;

  return (
    <Section
      title={opportunity.title}
      description={opportunity.organizationName}
      action={<StatusBadge status="active" label={typeLabel[opportunity.type]} />}
    >
      <div className="flex flex-wrap gap-2">
        <StatusBadge
          status={isEligible ? "verified" : "archived"}
          label={`Kelahiran ${opportunity.birthYearMin}–${opportunity.birthYearMax}`}
        />
        {application && (
          <StatusBadge
            status={applicationStatus[application.status].badge}
            label={applicationStatus[application.status].label}
          />
        )}
        {isFull && <StatusBadge status="cancelled" label="Kuota penuh" />}
        {!isEligible && <StatusBadge status="archived" label="Belum sesuai usia" />}
      </div>
      <p className="mt-4 text-small text-foreground">{opportunity.description}</p>
      <div className="mt-4 grid grid-cols-1 gap-2 border-t pt-4 text-small sm:grid-cols-2">
        <p className="flex items-start gap-2">
          <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          {opportunity.location}
        </p>
        <p className="flex items-start gap-2">
          <CalendarDays
            className="mt-0.5 size-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          {opportunity.dates}
        </p>
        <p className="flex items-start gap-2">
          <Users className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          {opportunity.applicantCount} dari {opportunity.quota} pelamar · batas{" "}
          {opportunity.deadline}
        </p>
      </div>
      <ul className="mt-4 flex flex-wrap gap-2" aria-label="Persyaratan">
        {opportunity.requirements.map((requirement) => (
          <li key={requirement} className="rounded-md border bg-muted/40 px-2.5 py-1 text-small">
            {requirement}
          </li>
        ))}
      </ul>
      {canApply && (
        <div className="mt-5 border-t pt-4">
          {!isEligible && birthYear !== undefined && (
            <p className="mb-3 text-small text-muted-foreground">
              Kesempatan ini untuk pemain kelahiran {opportunity.birthYearMin}–
              {opportunity.birthYearMax}.
            </p>
          )}
          <Button
            className="w-full sm:w-auto"
            disabled={!isEligible || isFull || Boolean(application)}
            onClick={onApply}
          >
            {application
              ? applicationStatus[application.status].label
              : isFull
                ? "Pendaftaran ditutup"
                : "Lamar dengan Football ID"}
          </Button>
        </div>
      )}
    </Section>
  );
}

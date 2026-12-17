import { useState } from "react";
import { BadgeCheck, Building2, Flag, ShieldCheck, UserRoundCheck } from "lucide-react";
import { PageHeader } from "@/components/ds/page-header";
import {
  PageTabs,
  PageTabsContent,
  PageTabsList,
  PageTabsTrigger,
} from "@/components/ds/page-tabs";
import { PrototypeNotice } from "@/components/ds/prototype-notice";
import { Section } from "@/components/ds/section";
import { StatCard } from "@/components/ds/stat-card";
import { LoadingState, PermissionState } from "@/components/ds/states";
import { StatusBadge } from "@/components/ds/status-badge";
import { Button } from "@/components/ui/button";
import {
  getFederationMetrics,
  listAccreditationQueue,
  listCoachLicences,
  listNationalSanctions,
  listPlayerPassports,
  type AccreditationRecord,
  type NationalSanction,
} from "@/data/federation-repository";
import { canManageFederation, canViewFederation } from "@/lib/federation-access";
import { useRole } from "@/lib/role-context";

export function FederationPage() {
  const { role, ready } = useRole();
  const [accreditations, setAccreditations] = useState(listAccreditationQueue);
  const [sanctions, setSanctions] = useState(listNationalSanctions);
  const passports = listPlayerPassports();
  const licences = listCoachLicences();
  const metrics = getFederationMetrics();
  const canManage = canManageFederation(role);

  if (!ready) return <LoadingState rows={3} />;
  if (!canViewFederation(role)) {
    return (
      <PermissionState
        title="Federation registry unavailable"
        description="This registry is not available in the active role."
      />
    );
  }

  const updateAccreditation = (id: string, status: AccreditationRecord["status"]) => {
    setAccreditations((records) =>
      records.map((record) => (record.id === id ? { ...record, status } : record)),
    );
  };
  const updateSanction = (id: string, status: NationalSanction["status"]) => {
    setSanctions((records) =>
      records.map((record) => (record.id === id ? { ...record, status } : record)),
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Preview · PSSI national registry"
        title="Federation"
        description="National SSB accreditation, Football ID verification and coaching credentials."
      />
      <PrototypeNotice moduleId="federation" />
      <p className="text-small text-muted-foreground">
        {canManage
          ? "Association and competition governance access · preview actions are local only."
          : "Read-only national registry preview."}
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          label="Accredited SSBs"
          value={metrics.accreditedSsbs.toLocaleString("id-ID")}
          hint="Across provincial associations"
          icon={Building2}
        />
        <StatCard
          label="Verified player passports"
          value={metrics.verifiedPlayers.toLocaleString("id-ID")}
          hint="National Football ID registry"
          icon={UserRoundCheck}
        />
        <StatCard
          label="Licensed coaches"
          value={metrics.licensedCoaches.toLocaleString("id-ID")}
          hint="Active coach credentials"
          icon={BadgeCheck}
        />
      </div>

      <PageTabs defaultValue="accreditation">
        <PageTabsList aria-label="Federation registry sections">
          <PageTabsTrigger value="accreditation">Accreditation queue</PageTabsTrigger>
          <PageTabsTrigger value="sanctions">National sanctions</PageTabsTrigger>
          <PageTabsTrigger value="credentials">Passports &amp; licences</PageTabsTrigger>
        </PageTabsList>
        <PageTabsContent value="accreditation">
          <Section
            title="SSB accreditation verification"
            description="Review submitted accreditation tiers against the national registry."
            flush
          >
            <ul className="divide-y">
              {accreditations.map((record) => (
                <li
                  key={record.id}
                  className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 font-semibold">
                      <span>{record.organization}</span>
                      <StatusBadge
                        status={
                          record.status === "pending"
                            ? "pending"
                            : record.status === "verified"
                              ? "verified"
                              : "archived"
                        }
                        label={record.status}
                      />
                    </div>
                    <p className="mt-1 text-small text-muted-foreground">
                      {record.region} · {record.tier} · submitted {record.submittedAt}
                    </p>
                  </div>
                  {canManage && record.status === "pending" && (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => updateAccreditation(record.id, "returned")}
                      >
                        Return
                      </Button>
                      <Button size="sm" onClick={() => updateAccreditation(record.id, "verified")}>
                        <ShieldCheck /> Verify
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </Section>
        </PageTabsContent>
        <PageTabsContent value="sanctions">
          <Section
            title="National competition sanctions"
            description="Competition sanctioning requests registered with the national federation."
            flush
          >
            <ul className="divide-y">
              {sanctions.map((record) => (
                <li
                  key={record.id}
                  className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 font-semibold">
                      <span>{record.competition}</span>
                      <StatusBadge
                        status={
                          record.status === "pending"
                            ? "pending"
                            : record.status === "sanctioned"
                              ? "verified"
                              : "archived"
                        }
                        label={record.status}
                      />
                    </div>
                    <p className="mt-1 text-small text-muted-foreground">
                      {record.organizer} · {record.region} · submitted {record.submittedAt}
                    </p>
                  </div>
                  {canManage && record.status === "pending" && (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => updateSanction(record.id, "returned")}
                      >
                        Return
                      </Button>
                      <Button size="sm" onClick={() => updateSanction(record.id, "sanctioned")}>
                        <Flag /> Sanction
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </Section>
        </PageTabsContent>
        <PageTabsContent value="credentials">
          <div className="grid gap-6 lg:grid-cols-2">
            <Section
              title="Player passport verification"
              description="Masked Football ID references; identity details are not shown here."
              flush
            >
              <ul className="divide-y">
                {passports.map((record) => (
                  <li
                    key={record.maskedFootballId}
                    className="flex items-center justify-between gap-3 px-5 py-4"
                  >
                    <div>
                      <p className="font-semibold">{record.maskedFootballId}</p>
                      <p className="mt-1 text-small text-muted-foreground">
                        {record.region} · verified {record.verifiedAt}
                      </p>
                    </div>
                    <StatusBadge status="verified" label="Verified" />
                  </li>
                ))}
              </ul>
            </Section>
            <Section
              title="Coach licence registry"
              description="National coaching credentials and renewal status."
              flush
            >
              <ul className="divide-y">
                {licences.map((record) => (
                  <li
                    key={record.credentialId}
                    className="flex items-center justify-between gap-3 px-5 py-4"
                  >
                    <div>
                      <p className="font-semibold">
                        {record.level} · {record.credentialId}
                      </p>
                      <p className="mt-1 text-small text-muted-foreground">
                        {record.region} · valid until {record.validUntil}
                      </p>
                    </div>
                    <StatusBadge
                      status={record.status === "active" ? "active" : "pending"}
                      label={record.status}
                    />
                  </li>
                ))}
              </ul>
            </Section>
          </div>
        </PageTabsContent>
      </PageTabs>
    </div>
  );
}

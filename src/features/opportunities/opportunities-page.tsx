import { useState } from "react";
import { CalendarDays, Check, X } from "lucide-react";
import { EmptyState, LoadingState, PermissionState } from "@/components/ds/states";
import { FilterBar, FilterSelect } from "@/components/ds/filter-bar";
import { PageHeader } from "@/components/ds/page-header";
import {
  PageTabs,
  PageTabsContent,
  PageTabsList,
  PageTabsTrigger,
} from "@/components/ds/page-tabs";
import { PrototypeNotice } from "@/components/ds/prototype-notice";
import { Section } from "@/components/ds/section";
import { StatusBadge } from "@/components/ds/status-badge";
import { Button } from "@/components/ui/button";
import {
  decideGuardianApproval,
  getApplicationsForGuardian,
  getApplicationsForHost,
  getApplicationsForPlayer,
  getOpportunityById,
  getOpportunities,
  submitApplication,
  type Opportunity,
  type OpportunityApplication,
} from "@/data/opportunities-repository";
import {
  getCurrentGuardianId,
  getCurrentPlayerId,
  getPlayer,
  listCurrentGuardianChildren,
} from "@/data/repository";
import {
  canApproveOpportunityApplication,
  canBrowseOpportunities,
  canHostViewApplication,
  canReviewOpportunityApplications,
} from "@/lib/opportunities-access";
import { useRole } from "@/lib/role-context";
import { ApplyModal } from "@/features/opportunities/apply-modal";
import { OpportunityCard } from "@/features/opportunities/opportunity-card";

const statusInfo: Record<
  OpportunityApplication["status"],
  { badge: "pending" | "active" | "verified" | "cancelled"; label: string }
> = {
  awaiting_guardian_approval: { badge: "pending", label: "Menunggu persetujuan wali" },
  under_review: { badge: "active", label: "Dalam peninjauan" },
  invited: { badge: "verified", label: "Diundang" },
  declined: { badge: "cancelled", label: "Tidak dilanjutkan" },
};

const sharedSectionLabel: Record<string, string> = {
  football_profile: "Profil Football ID",
  development_summary: "Ringkasan perkembangan",
  match_history: "Riwayat pertandingan",
};

export function OpportunitiesPage() {
  const { role, ready } = useRole();
  const guardianId = role === "parent" ? getCurrentGuardianId() : undefined;
  const players =
    role === "parent"
      ? listCurrentGuardianChildren()
      : role === "player"
        ? [getPlayer(getCurrentPlayerId())].filter((player) => player !== undefined)
        : [];
  const [selectedPlayerId, setSelectedPlayerId] = useState(players[0]?.id ?? "");
  const [refreshKey, setRefreshKey] = useState(0);
  const [typeFilter, setTypeFilter] = useState("all");
  const [ageFilter, setAgeFilter] = useState("all");
  const [selectedOpportunity, setSelectedOpportunity] = useState<Opportunity>();
  const [notice, setNotice] = useState("");
  const selectedPlayer = players.find((player) => player.id === selectedPlayerId) ?? players[0];
  const opportunities = getOpportunities({
    ...(typeFilter !== "all" ? { type: typeFilter as Opportunity["type"] } : {}),
    ...(ageFilter !== "all" ? { ageCategory: ageFilter as Opportunity["ageCategory"] } : {}),
  });
  const playerApplications = selectedPlayer ? getApplicationsForPlayer(selectedPlayer.id) : [];
  const guardianApplications = guardianId ? getApplicationsForGuardian(guardianId) : [];
  const hostApplications = getApplicationsForHost("garuda");

  if (!ready) return <LoadingState rows={3} />;
  if (!canBrowseOpportunities(role) && !canReviewOpportunityApplications(role)) {
    return (
      <PermissionState
        title="Opportunities tidak tersedia"
        description="Direktori kesempatan tersedia untuk pemain dan wali. Pengelolaan pelamar tersedia untuk organisasi penyelenggara."
      />
    );
  }

  const apply = (sharedSections: string[]) => {
    if (!selectedPlayer || !selectedOpportunity) return;
    const playerGuardianId = guardianId ?? selectedPlayer.guardianIds[0] ?? "";
    const result = submitApplication({
      opportunityId: selectedOpportunity.id,
      playerId: selectedPlayer.id,
      playerName: selectedPlayer.name,
      footballId: selectedPlayer.footballId,
      guardianId: playerGuardianId,
      birthYear: selectedPlayer.birthYear,
      sharedSections,
    });
    if (!result.ok) {
      setNotice(
        result.reason === "at_capacity"
          ? "Pendaftaran untuk kesempatan ini telah mencapai kuota."
          : result.reason === "not_eligible"
            ? "Tahun kelahiran pemain belum memenuhi persyaratan."
            : "Aplikasi belum dapat dikirim.",
      );
      return;
    }
    setSelectedOpportunity(undefined);
    setNotice("Aplikasi terkirim dan menunggu persetujuan wali sebelum ditinjau penyelenggara.");
    setRefreshKey((key) => key + 1);
  };

  const decide = (application: OpportunityApplication, approve: boolean) => {
    if (!guardianId || !canApproveOpportunityApplication(role, application, guardianId)) return;
    const result = decideGuardianApproval(application.id, approve, guardianId);
    if (result.ok) {
      setNotice(
        approve
          ? "Aplikasi disetujui dan diteruskan ke penyelenggara."
          : "Aplikasi ditolak dan tidak dibagikan kepada penyelenggara.",
      );
      setRefreshKey((key) => key + 1);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Professional Networks · Preview"
        title="Opportunities"
        description={
          role === "org_admin"
            ? "Tinjau hanya aplikasi yang telah disetujui wali untuk SSB Garuda Makassar."
            : "Temukan seleksi, talent camp, dan beasiswa yang sesuai dengan pemain."
        }
      />
      <PrototypeNotice moduleId="opportunities" />
      {notice && (
        <p role="status" className="rounded-md border bg-muted/40 px-4 py-3 text-small">
          {notice}
        </p>
      )}

      {canReviewOpportunityApplications(role) ? (
        <Section
          title="Pelamar seleksi klub"
          description="Aplikasi yang menunggu persetujuan wali tidak ditampilkan kepada penyelenggara."
        >
          {hostApplications.length ? (
            <ul className="divide-y">
              {hostApplications
                .filter((application) => canHostViewApplication(role, application))
                .map((application) => (
                  <li
                    key={application.id}
                    className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{application.playerName}</p>
                      <p className="mt-1 font-mono text-small text-muted-foreground">
                        {application.footballId} ·{" "}
                        {getOpportunityById(application.opportunityId)?.title}
                      </p>
                      <p className="mt-2 text-small">
                        Bagian yang disetujui:{" "}
                        {application.sharedSections
                          .map((section) => sharedSectionLabel[section] ?? section)
                          .join(", ")}
                      </p>
                    </div>
                    <StatusBadge
                      status={statusInfo[application.status].badge}
                      label={statusInfo[application.status].label}
                    />
                  </li>
                ))}
            </ul>
          ) : (
            <EmptyState
              icon={CalendarDays}
              title="Belum ada aplikasi yang disetujui"
              description="Aplikasi akan terlihat setelah wali memberikan persetujuan."
            />
          )}
          {hostApplications.length > 0 && (
            <p className="mt-4 border-t pt-3 text-small text-muted-foreground">
              {hostApplications.length} aplikasi telah melewati persetujuan wali.
            </p>
          )}
        </Section>
      ) : (
        <PageTabs defaultValue="discover" key={`${role}-${refreshKey}`}>
          <PageTabsList aria-label="Bagian Opportunities">
            <PageTabsTrigger value="discover">Direktori Kesempatan</PageTabsTrigger>
            <PageTabsTrigger value="applications">Lamaran Aktif</PageTabsTrigger>
            {role === "parent" && (
              <PageTabsTrigger value="approvals">Persetujuan Wali</PageTabsTrigger>
            )}
          </PageTabsList>
          <PageTabsContent value="discover" className="space-y-4">
            {role === "parent" && players.length > 0 && (
              <FilterBar>
                <FilterSelect
                  value={selectedPlayer?.id ?? ""}
                  onChange={setSelectedPlayerId}
                  options={players.map((player) => ({ value: player.id, label: player.name }))}
                  placeholder="Pilih pemain"
                />
              </FilterBar>
            )}
            <FilterBar>
              <FilterSelect
                value={typeFilter}
                onChange={setTypeFilter}
                options={[
                  { value: "all", label: "Semua jenis" },
                  { value: "trial", label: "Seleksi" },
                  { value: "camp", label: "Talent camp" },
                  { value: "scholarship", label: "Beasiswa" },
                ]}
                placeholder="Jenis kesempatan"
              />
              <FilterSelect
                value={ageFilter}
                onChange={setAgeFilter}
                options={[
                  { value: "all", label: "Semua usia" },
                  { value: "U10", label: "U-10" },
                  { value: "U12", label: "U-12" },
                  { value: "U14", label: "U-14" },
                  { value: "U16", label: "U-16" },
                ]}
                placeholder="Kategori usia"
              />
            </FilterBar>
            {!selectedPlayer ? (
              <EmptyState
                title="Profil pemain belum tersedia"
                description="Hubungkan Football ID untuk melihat eligibility dan mengajukan lamaran."
              />
            ) : (
              <div className="grid gap-4 xl:grid-cols-2">
                {opportunities.map((opportunity) => (
                  <OpportunityCard
                    key={opportunity.id}
                    opportunity={opportunity}
                    birthYear={selectedPlayer.birthYear}
                    application={playerApplications.find(
                      (application) => application.opportunityId === opportunity.id,
                    )}
                    canApply
                    onApply={() => setSelectedOpportunity(opportunity)}
                  />
                ))}
              </div>
            )}
          </PageTabsContent>
          <PageTabsContent value="applications">
            <ApplicationList applications={playerApplications} />
          </PageTabsContent>
          {role === "parent" && (
            <PageTabsContent value="approvals">
              <Section
                title="Persetujuan aplikasi anak"
                description="Penyelenggara baru melihat aplikasi setelah Anda menyetujui bagian profil yang dipilih keluarga."
              >
                {guardianApplications.filter(
                  (application) => application.status === "awaiting_guardian_approval",
                ).length ? (
                  <ul className="divide-y">
                    {guardianApplications
                      .filter((application) => application.status === "awaiting_guardian_approval")
                      .map((application) => (
                        <li
                          key={application.id}
                          className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold">{application.playerName}</p>
                            <p className="mt-1 text-small text-muted-foreground">
                              {getOpportunityById(application.opportunityId)?.title}
                            </p>
                            <p className="mt-1 text-small">
                              Dibagikan:{" "}
                              {application.sharedSections
                                .map((section) => sharedSectionLabel[section] ?? section)
                                .join(", ")}
                            </p>
                          </div>
                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => decide(application, false)}
                            >
                              <X aria-hidden="true" /> Tolak
                            </Button>
                            <Button size="sm" onClick={() => decide(application, true)}>
                              <Check aria-hidden="true" /> Setujui
                            </Button>
                          </div>
                        </li>
                      ))}
                  </ul>
                ) : (
                  <EmptyState
                    title="Tidak ada persetujuan tertunda"
                    description="Aplikasi baru dari anak yang terhubung akan muncul di sini."
                  />
                )}
              </Section>
            </PageTabsContent>
          )}
        </PageTabs>
      )}

      <ApplyModal
        open={Boolean(selectedOpportunity)}
        opportunity={selectedOpportunity}
        player={selectedPlayer}
        onOpenChange={(open) => {
          if (!open) setSelectedOpportunity(undefined);
        }}
        onSubmit={apply}
      />
    </div>
  );
}

function ApplicationList({ applications }: { applications: OpportunityApplication[] }) {
  if (!applications.length)
    return (
      <EmptyState
        title="Belum ada lamaran aktif"
        description="Lamaran yang dikirim dengan Football ID akan tampil di sini."
      />
    );
  return (
    <Section
      title="Status lamaran"
      description="Status aplikasi hanya terlihat oleh pemain dan wali yang terhubung."
    >
      <ul className="divide-y">
        {applications.map((application) => (
          <li
            key={application.id}
            className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
          >
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {getOpportunityById(application.opportunityId)?.title}
              </p>
              <p className="mt-1 text-small text-muted-foreground">
                {application.playerName} · {application.appliedAt.slice(0, 10)}
              </p>
            </div>
            <StatusBadge
              status={statusInfo[application.status].badge}
              label={statusInfo[application.status].label}
            />
          </li>
        ))}
      </ul>
    </Section>
  );
}

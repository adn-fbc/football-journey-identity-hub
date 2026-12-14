import { useState } from "react";
import { Check, ShieldCheck, X } from "lucide-react";
import { EmptyState, LoadingState, PermissionState } from "@/components/ds/states";
import { FilterBar, FilterSelect, SearchInput } from "@/components/ds/filter-bar";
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
  decideContactRequest,
  getContactRequestsForGuardian,
  getContactRequestsForOrganization,
  getDiscoverablePlayers,
  getScoutProfile,
  getScoutViewLogForGuardian,
  getScoutingActor,
  getWatchlist,
  sendContactRequest,
  toggleWatchlist,
  type DiscoverablePlayer,
  type ScoutContactRequest,
} from "@/data/scouting-repository";
import { getCurrentGuardianId } from "@/data/repository";
import {
  canApproveContactRequest,
  canSearchForTalents,
  canViewGuardianScoutingLog,
} from "@/lib/scouting-access";
import { useRole } from "@/lib/role-context";
import { ContactRequestDialog } from "@/features/scouting/contact-request-dialog";
import { TalentCard } from "@/features/scouting/talent-card";

const requestStatus: Record<
  ScoutContactRequest["status"],
  { badge: "pending" | "active" | "verified" | "cancelled"; label: string }
> = {
  pending_guardian: { badge: "pending", label: "Menunggu wali" },
  pending_club: { badge: "active", label: "Menunggu SSB asal" },
  approved: { badge: "verified", label: "Disetujui kedua pihak" },
  rejected: { badge: "cancelled", label: "Ditolak" },
};

export function ScoutingPage() {
  const { role, ready } = useRole();
  const actor = getScoutingActor(role);
  const scoutId = actor?.role === "scout" ? actor.scoutId : undefined;
  const guardianId = role === "parent" ? getCurrentGuardianId() : undefined;
  const organizationId = actor?.role === "org_admin" ? actor.organizationId : undefined;
  const scout = scoutId ? getScoutProfile(scoutId) : undefined;
  const [refreshKey, setRefreshKey] = useState(0);
  const [tab, setTab] = useState("search");
  const [ageFilter, setAgeFilter] = useState("all");
  const [positionFilter, setPositionFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [selectedPlayer, setSelectedPlayer] = useState<DiscoverablePlayer>();
  const [notice, setNotice] = useState("");
  const players = scoutId
    ? getDiscoverablePlayers({
        scoutId,
        search,
        ...(ageFilter !== "all" ? { ageGroup: ageFilter } : {}),
        ...(positionFilter !== "all" ? { position: positionFilter } : {}),
      })
    : [];
  const watchlist = scoutId ? getWatchlist(scoutId) : [];
  const guardianRequests = guardianId ? getContactRequestsForGuardian(guardianId) : [];
  const viewLogs = guardianId ? getScoutViewLogForGuardian(guardianId) : [];
  const clubRequests = organizationId ? getContactRequestsForOrganization(organizationId) : [];

  if (!ready) return <LoadingState rows={3} />;
  if (!actor || (role === "scout" && !canSearchForTalents(role, scout))) {
    return (
      <PermissionState
        title="Scouting tidak tersedia"
        description="Pencarian bakat hanya tersedia untuk scout dengan lisensi terverifikasi. Log dan persetujuan tersedia untuk wali terhubung dan pengurus SSB asal."
      />
    );
  }

  const requestContact = (purpose: string) => {
    if (!scoutId || !selectedPlayer) return;
    const result = sendContactRequest({ scoutId, playerId: selectedPlayer.playerId, purpose });
    if (!result.ok) {
      setNotice(
        result.reason === "request_already_pending"
          ? "Permintaan untuk pemain ini sudah menunggu keputusan."
          : "Permintaan kontak belum dapat dikirim.",
      );
      return;
    }
    setSelectedPlayer(undefined);
    setNotice(
      "Permintaan dikirim ke wali. Kontak baru dapat dibuka setelah wali dan SSB asal menyetujui.",
    );
    setRefreshKey((key) => key + 1);
  };

  const decide = (request: ScoutContactRequest, approve: boolean) => {
    const actorScopeId = role === "parent" ? guardianId : organizationId;
    if (!actorScopeId || !canApproveContactRequest(role, request, actorScopeId)) return;
    const result = decideContactRequest(request.id, role, approve, actorScopeId);
    if (result.ok) {
      setNotice(
        approve
          ? role === "parent"
            ? "Persetujuan wali tercatat. Permintaan diteruskan ke SSB asal."
            : "Persetujuan klub tercatat. Kedua pihak telah menyetujui permintaan."
          : "Permintaan ditolak dan kontak tidak dibuka.",
      );
      setRefreshKey((key) => key + 1);
    }
  };

  const title =
    role === "scout"
      ? "Scouting"
      : role === "parent"
        ? "Scouting & Privasi Anak"
        : "Persetujuan Scout untuk Pemain Klub";
  const description =
    role === "scout"
      ? "Temukan pemain yang memilih untuk discoverable dan ajukan kontak resmi melalui wali serta SSB asal."
      : role === "parent"
        ? "Pantau siapa yang melihat profil discoverable anak dan kelola persetujuan kontak."
        : "Tinjau permintaan kontak scout setelah disetujui wali.";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Professional Networks · Preview"
        title={title}
        description={description}
      />
      <PrototypeNotice moduleId="scouting" />
      {notice && (
        <p role="status" className="rounded-md border bg-muted/40 px-4 py-3 text-small">
          {notice}
        </p>
      )}

      {scout && (
        <Section
          title={scout.name}
          description={`${scout.organization} · ${scout.specialization}`}
          action={
            <StatusBadge
              status="verified"
              label={`Lisensi Scout Terverifikasi ${scout.licenseNumber}`}
            />
          }
        >
          <div className="flex items-center gap-2 text-small text-muted-foreground">
            <ShieldCheck className="size-4 text-success" aria-hidden="true" /> Scout terverifikasi ·
            profil pemain tidak memuat kontak pribadi.
          </div>
        </Section>
      )}

      {role === "scout" ? (
        <PageTabs value={tab} onValueChange={setTab} key={`${role}-${refreshKey}`}>
          <PageTabsList aria-label="Bagian Scouting">
            <PageTabsTrigger value="search">Cari Talenta</PageTabsTrigger>
            <PageTabsTrigger value="watchlist">Watchlist ({watchlist.length})</PageTabsTrigger>
          </PageTabsList>
          <PageTabsContent value="search" className="space-y-4">
            <FilterBar>
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Cari pemain, posisi, atau SSB"
                className="sm:min-w-64"
              />
              <FilterSelect
                value={ageFilter}
                onChange={setAgeFilter}
                options={[
                  { value: "all", label: "Semua usia" },
                  { value: "U-10", label: "U-10" },
                  { value: "U-11", label: "U-11" },
                  { value: "U-12", label: "U-12" },
                ]}
                placeholder="Kelompok usia"
              />
              <FilterSelect
                value={positionFilter}
                onChange={setPositionFilter}
                options={[
                  { value: "all", label: "Semua posisi" },
                  { value: "Gelandang Serang", label: "Gelandang Serang" },
                  { value: "Bek Tengah", label: "Bek Tengah" },
                ]}
                placeholder="Posisi"
              />
            </FilterBar>
            {players.length ? (
              <div className="grid gap-4 xl:grid-cols-2">
                {players.map((player) => (
                  <TalentCard
                    key={player.playerId}
                    player={player}
                    watching={watchlist.some((item) => item.playerId === player.playerId)}
                    onToggleWatchlist={() => {
                      const result = toggleWatchlist(scoutId!, player.playerId);
                      if (result.ok) setRefreshKey((key) => key + 1);
                    }}
                    onContact={() => setSelectedPlayer(player)}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                title="Tidak ada pemain yang cocok"
                description="Hasil hanya menampilkan pemain dengan izin discoverability aktif."
              />
            )}
          </PageTabsContent>
          <PageTabsContent value="watchlist">
            {watchlist.length ? (
              <div className="grid gap-4 xl:grid-cols-2">
                {watchlist.map((player) => (
                  <TalentCard
                    key={player.playerId}
                    player={player}
                    watching
                    onToggleWatchlist={() => {
                      toggleWatchlist(scoutId!, player.playerId);
                      setRefreshKey((key) => key + 1);
                    }}
                    onContact={() => setSelectedPlayer(player)}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                title="Watchlist kosong"
                description="Simpan pemain discoverable untuk ditinjau kembali."
              />
            )}
          </PageTabsContent>
        </PageTabs>
      ) : role === "parent" ? (
        <PageTabs defaultValue="activity" key={`${role}-${refreshKey}`}>
          <PageTabsList aria-label="Aktivitas scouting keluarga">
            <PageTabsTrigger value="activity">Log Pemantauan</PageTabsTrigger>
            <PageTabsTrigger value="requests">Permintaan Kontak</PageTabsTrigger>
          </PageTabsList>
          <PageTabsContent value="activity">
            <Section
              title="Siapa yang melihat profil"
              description="Setiap pencarian scout atas profil discoverable dicatat dan terlihat oleh wali."
            >
              {viewLogs.filter((log) =>
                canViewGuardianScoutingLog(role, guardianId ?? "", log.guardianId),
              ).length ? (
                <ul className="divide-y">
                  {viewLogs
                    .filter((log) =>
                      canViewGuardianScoutingLog(role, guardianId ?? "", log.guardianId),
                    )
                    .map((log) => (
                      <li
                        key={log.id}
                        className="flex flex-col gap-1 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <p className="font-semibold">{log.scoutName}</p>
                          <p className="mt-1 text-small text-muted-foreground">
                            {log.scoutOrg} · melihat {log.playerName}
                          </p>
                        </div>
                        <time className="text-small text-muted-foreground">
                          {new Intl.DateTimeFormat("id-ID", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          }).format(new Date(log.viewedAt))}
                        </time>
                      </li>
                    ))}
                </ul>
              ) : (
                <EmptyState
                  title="Belum ada aktivitas scouting"
                  description="Log akan muncul jika scout terverifikasi melihat profil anak yang discoverable."
                />
              )}
            </Section>
          </PageTabsContent>
          <PageTabsContent value="requests">
            <ContactRequestList
              requests={guardianRequests}
              role="parent"
              scopeId={guardianId ?? ""}
              onDecide={decide}
            />
          </PageTabsContent>
        </PageTabs>
      ) : (
        <ContactRequestList
          requests={clubRequests}
          role="org_admin"
          scopeId={organizationId ?? ""}
          onDecide={decide}
        />
      )}

      <ContactRequestDialog
        player={selectedPlayer}
        open={Boolean(selectedPlayer)}
        onOpenChange={(open) => {
          if (!open) setSelectedPlayer(undefined);
        }}
        onSubmit={requestContact}
      />
    </div>
  );
}

function ContactRequestList({
  requests,
  role,
  scopeId,
  onDecide,
}: {
  requests: ScoutContactRequest[];
  role: "parent" | "org_admin";
  scopeId: string;
  onDecide: (request: ScoutContactRequest, approve: boolean) => void;
}) {
  if (!requests.length)
    return (
      <EmptyState
        title="Belum ada permintaan kontak"
        description="Permintaan resmi scout akan muncul di sini untuk ditinjau."
      />
    );
  return (
    <Section
      title={role === "parent" ? "Permintaan untuk anak" : "Permintaan untuk pemain klub"}
      description="Kontak hanya dibuka setelah persetujuan wali dan SSB asal."
    >
      <ul className="divide-y">
        {requests.map((request) => (
          <li
            key={request.id}
            className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start"
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-semibold">{request.scoutName}</p>
                <StatusBadge
                  status={requestStatus[request.status].badge}
                  label={requestStatus[request.status].label}
                />
              </div>
              <p className="mt-1 text-small text-muted-foreground">
                {request.scoutOrg} · untuk {request.playerName}
              </p>
              <p className="mt-2 text-small">{request.purpose}</p>
              <p className="mt-1 text-small text-muted-foreground">
                Dikirim{" "}
                {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(
                  new Date(request.createdAt),
                )}
              </p>
            </div>
            {canApproveContactRequest(role, request, scopeId) && (
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => onDecide(request, false)}>
                  <X aria-hidden="true" /> Tolak
                </Button>
                <Button size="sm" onClick={() => onDecide(request, true)}>
                  <Check aria-hidden="true" /> Setujui
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}

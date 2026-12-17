import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, BadgeCheck, ShieldAlert, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FilterBar, SearchInput } from "@/components/ds/filter-bar";
import { PersonAvatar } from "@/components/ds/avatars";
import { FootballIdTag } from "@/components/ds/football-id";
import { Section } from "@/components/ds/section";
import { StatusBadge } from "@/components/ds/status-badge";
import { verifyPlayerEligibility } from "@/features/identity/official-profile-model";
import type { PlayerEligibilityResult } from "@/features/identity/official-profile-model";

export function PlayerVerifier() {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<PlayerEligibilityResult | undefined>();
  const [searched, setSearched] = useState(false);

  const search = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setResult(verifyPlayerEligibility(query));
    setSearched(true);
  };

  return (
    <div className="space-y-5">
      <form onSubmit={search}>
        <FilterBar>
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Cari Football ID atau nama pemain"
            className="min-w-0 flex-1"
          />
          <Button type="submit" className="shrink-0">
            <BadgeCheck aria-hidden="true" />
            Verifikasi pemain
          </Button>
        </FilterBar>
      </form>

      {result?.found ? (
        <PlayerVerificationSummary result={result} />
      ) : searched ? (
        <div role="status" className="rounded-lg border border-dashed px-4 py-6 text-center">
          <ShieldAlert className="mx-auto size-5 text-muted-foreground" />
          <p className="mt-2 text-sm font-semibold text-foreground">Pemain tidak ditemukan</p>
          <p className="mt-1 text-small text-muted-foreground">
            Masukkan nama pemain atau Football ID dengan format IDN-FB-YYYY-XXXXXX.
          </p>
        </div>
      ) : (
        <p className="text-small text-muted-foreground">
          Verifikasi identitas dan kelayakan pemain sebelum pertandingan atau sesi observasi.
        </p>
      )}
    </div>
  );
}

function PlayerVerificationSummary({
  result,
}: {
  result: Extract<PlayerEligibilityResult, { found: true }>;
}) {
  const { player, checks, eligible } = result;
  const relationshipLabel = {
    active: "Aktif",
    pending: "Menunggu verifikasi",
    ended: "Berakhir",
  }[player.relationshipStatus];

  return (
    <div className="surface overflow-hidden" aria-live="polite">
      <div className="flex flex-col gap-4 border-b p-4 sm:flex-row sm:items-center">
        <PersonAvatar name={player.name} src={player.photo} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-h3">{player.name}</h3>
            <StatusBadge
              status={eligible ? "active" : "pending"}
              label={eligible ? "Layak bermain" : "Perlu pemeriksaan"}
            />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
            <FootballIdTag id={player.footballId} />
            <span className="text-small text-muted-foreground">
              Lahir {player.birthYear} · Kategori {player.ageCategory}
            </span>
          </div>
        </div>
        <Button asChild variant="outline" className="shrink-0">
          <Link to="/players/$playerId" params={{ playerId: player.id }}>
            Detail pemain <ArrowUpRight aria-hidden="true" />
          </Link>
        </Button>
      </div>

      <div className="grid gap-5 p-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] md:p-5">
        <div>
          <p className="text-label text-muted-foreground">Afiliasi klub / SSB</p>
          <p className="mt-1 font-semibold text-foreground">{player.organization}</p>
          <StatusBadge
            status={player.relationshipStatus === "ended" ? "archived" : player.relationshipStatus}
            label={`Hubungan ${relationshipLabel.toLocaleLowerCase("id-ID")}`}
            className="mt-2"
          />
        </div>

        <ul className="grid gap-3 sm:grid-cols-3">
          <VerificationCheck
            label="Akta Kelahiran / KK"
            detail="Identitas terverifikasi"
            passed={checks.identityVerified}
          />
          <VerificationCheck
            label="Persetujuan wali"
            detail="Izin bermain"
            passed={checks.guardianConsent}
          />
          <VerificationCheck
            label="Status disiplin"
            detail="Bersih · layak"
            passed={checks.disciplinaryClear}
          />
        </ul>
      </div>
    </div>
  );
}

function VerificationCheck({
  label,
  detail,
  passed,
}: {
  label: string;
  detail: string;
  passed: boolean;
}) {
  return (
    <li className="flex min-w-0 items-start gap-2 rounded-md border p-3">
      {passed ? (
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
      ) : (
        <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
      )}
      <div className="min-w-0">
        <p className="text-small font-semibold text-foreground">{label}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {passed ? detail : "Belum terverifikasi"}
        </p>
      </div>
    </li>
  );
}

export function PlayerVerifierSection() {
  return (
    <Section
      title="Field Identity & Eligibility Verifier"
      description="Pemeriksaan cepat identitas dan kelayakan pemain untuk daftar pertandingan atau sesi observasi."
    >
      <PlayerVerifier />
    </Section>
  );
}

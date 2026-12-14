import { Eye, MapPin, Star } from "lucide-react";
import { Section } from "@/components/ds/section";
import { StatusBadge } from "@/components/ds/status-badge";
import { Button } from "@/components/ui/button";
import type { DiscoverablePlayer } from "@/data/scouting-repository";

export function TalentCard({
  player,
  watching,
  onToggleWatchlist,
  onContact,
}: {
  player: DiscoverablePlayer;
  watching: boolean;
  onToggleWatchlist: () => void;
  onContact: () => void;
}) {
  return (
    <Section
      title={player.name}
      description={`${player.position} · ${player.ageGroup} · kelahiran ${player.birthYear}`}
      action={<StatusBadge status="verified" label="Discoverable atas izin wali" />}
    >
      <p className="flex items-center gap-2 text-small text-muted-foreground">
        <MapPin className="size-4" aria-hidden="true" />
        {player.organizationName}
      </p>
      <div className="mt-4 grid grid-cols-3 gap-2 border-y py-3 text-center">
        <div>
          <p className="font-display text-xl font-semibold tabular-nums">
            {player.statsSummary.matches}
          </p>
          <p className="text-label text-muted-foreground">Laga</p>
        </div>
        <div>
          <p className="font-display text-xl font-semibold tabular-nums">
            {player.statsSummary.goals}
          </p>
          <p className="text-label text-muted-foreground">Gol</p>
        </div>
        <div>
          <p className="font-display text-xl font-semibold tabular-nums">
            {player.statsSummary.attendanceRate}%
          </p>
          <p className="text-label text-muted-foreground">Kehadiran</p>
        </div>
      </div>
      <div className="mt-4">
        <p className="text-label font-semibold">Atribut teknis</p>
        <ul className="mt-2 flex flex-wrap gap-2">
          {player.keyAttributes.map((attribute) => (
            <li key={attribute} className="rounded-md border bg-muted/40 px-2.5 py-1 text-small">
              {attribute}
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-4 text-small text-muted-foreground">
        Kaki dominan: {player.dominantFoot} · {player.footballId}
      </p>
      <div className="mt-5 flex flex-col gap-2 border-t pt-4 sm:flex-row">
        <Button className="flex-1" onClick={onContact}>
          <Eye aria-hidden="true" /> Minta kontak resmi
        </Button>
        <Button
          className="w-full sm:w-auto"
          variant="outline"
          onClick={onToggleWatchlist}
          aria-label={watching ? "Hapus dari watchlist" : "Tambahkan ke watchlist"}
        >
          <Star aria-hidden="true" /> {watching ? "Di watchlist" : "Watchlist"}
        </Button>
      </div>
    </Section>
  );
}

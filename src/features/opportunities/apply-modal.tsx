import { useState, type FormEvent } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Player } from "@/data/types";
import type { Opportunity } from "@/data/opportunities-repository";

const SHAREABLE_SECTIONS = [
  { id: "football_profile", label: "Profil Football ID" },
  { id: "development_summary", label: "Ringkasan perkembangan" },
  { id: "match_history", label: "Riwayat pertandingan" },
];

export function ApplyModal({
  open,
  opportunity,
  player,
  onOpenChange,
  onSubmit,
}: {
  open: boolean;
  opportunity: Opportunity | undefined;
  player: Player | undefined;
  onOpenChange: (open: boolean) => void;
  onSubmit: (sharedSections: string[]) => void;
}) {
  const [sharedSections, setSharedSections] = useState<string[]>(["football_profile"]);
  const [error, setError] = useState("");

  const toggleSection = (section: string, checked: boolean | "indeterminate") => {
    setSharedSections((current) =>
      checked === true
        ? [...new Set([...current, section])]
        : current.filter((value) => value !== section),
    );
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!sharedSections.length) {
      setError("Pilih minimal satu bagian profil untuk dibagikan.");
      return;
    }
    setError("");
    onSubmit(sharedSections);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Lamar dengan Football ID</DialogTitle>
          <DialogDescription>
            {opportunity?.title ?? "Pilih kesempatan yang ingin dilamar."}
          </DialogDescription>
        </DialogHeader>
        {opportunity && player && (
          <form className="space-y-5" onSubmit={submit}>
            <div className="rounded-md border p-4">
              <p className="text-label text-muted-foreground">Snapshot pemain</p>
              <p className="mt-1 font-semibold">{player.name}</p>
              <p className="mt-1 font-mono text-small">{player.footballId}</p>
              <p className="mt-1 text-small text-muted-foreground">
                Lahir {player.birthYear} · {player.positionLabel} ·{" "}
                {player.orgId ? "Anggota terverifikasi" : "Football ID"}
              </p>
            </div>
            <fieldset className="space-y-3">
              <legend className="mb-2 text-small font-semibold">
                Bagian profil yang dibagikan
              </legend>
              {SHAREABLE_SECTIONS.map((section) => (
                <label key={section.id} className="flex min-h-10 items-center gap-3 text-small">
                  <Checkbox
                    checked={sharedSections.includes(section.id)}
                    onCheckedChange={(checked) => toggleSection(section.id, checked)}
                  />
                  {section.label}
                </label>
              ))}
            </fieldset>
            <p className="rounded-md bg-muted/50 px-3 py-2 text-small text-muted-foreground">
              Karena pemain masih di bawah umur, aplikasi akan dikirim ke wali untuk persetujuan.
              Penyelenggara belum dapat melihat aplikasi sebelum disetujui.
            </p>
            {error && (
              <p role="alert" className="text-small text-destructive">
                {error}
              </p>
            )}
            <DialogFooter>
              <Button type="submit">
                <Check aria-hidden="true" /> Kirim ke wali
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

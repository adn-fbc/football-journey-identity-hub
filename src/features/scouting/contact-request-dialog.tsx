import { useState, type FormEvent } from "react";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import type { DiscoverablePlayer } from "@/data/scouting-repository";

export function ContactRequestDialog({
  player,
  open,
  onOpenChange,
  onSubmit,
}: {
  player: DiscoverablePlayer | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (purpose: string) => void;
}) {
  const [purpose, setPurpose] = useState("");
  const [error, setError] = useState("");

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (purpose.trim().length < 12) {
      setError("Jelaskan tujuan permintaan secara singkat dan spesifik.");
      return;
    }
    setError("");
    onSubmit(purpose.trim());
    setPurpose("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Permintaan kontak resmi</DialogTitle>
          <DialogDescription>
            {player
              ? `${player.name} · ${player.organizationName}`
              : "Permintaan akan diteruskan melalui platform."}
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={submit}>
          <label className="block space-y-1.5 text-small font-medium">
            Tujuan permintaan
            <Textarea
              required
              minLength={12}
              maxLength={500}
              rows={4}
              value={purpose}
              onChange={(event) => setPurpose(event.target.value)}
              placeholder="Contoh: undangan observasi latihan resmi untuk evaluasi program U-11."
            />
          </label>
          <p className="text-small text-muted-foreground">
            Permintaan menunggu persetujuan wali, lalu SSB asal. Informasi kontak anak tidak
            dibagikan kepada scout.
          </p>
          {error && (
            <p role="alert" className="text-small text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="submit">
              <Send aria-hidden="true" /> Kirim permintaan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

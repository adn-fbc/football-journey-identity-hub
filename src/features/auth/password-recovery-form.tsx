import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export function PasswordRecoveryForm({ onComplete }: { onComplete: () => void }) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage("");
    if (password !== confirmation) {
      setErrorMessage("Kata sandi belum sama.");
      return;
    }

    setIsSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      toast.success("Kata sandi berhasil diperbarui");
      onComplete();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Kata sandi tidak dapat diperbarui. Coba lagi.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="mx-auto max-w-md space-y-5">
      <div>
        <h1 className="text-h2">Buat kata sandi baru</h1>
        <p className="mt-1 text-small text-muted-foreground">Gunakan minimal 8 karakter.</p>
      </div>
      <form className="space-y-4" onSubmit={handleSubmit}>
        <div className="space-y-1.5">
          <Label htmlFor="new-password">Kata sandi baru</Label>
          <Input
            id="new-password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            value={password}
            onChange={(event) => setPassword(event.currentTarget.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="confirm-password">Ulangi kata sandi</Label>
          <Input
            id="confirm-password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            value={confirmation}
            onChange={(event) => setConfirmation(event.currentTarget.value)}
          />
        </div>
        {errorMessage && (
          <p role="alert" className="text-small text-error">
            {errorMessage}
          </p>
        )}
        <Button className="w-full" type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Memproses..." : "Perbarui kata sandi"}
        </Button>
      </form>
    </section>
  );
}

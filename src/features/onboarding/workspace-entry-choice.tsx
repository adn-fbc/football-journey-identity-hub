import { Building2, UserRound } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export function WorkspaceEntryChoice() {
  return (
    <section className="mx-auto max-w-3xl space-y-8 py-8" aria-labelledby="workspace-entry-title">
      <header className="space-y-3">
        <p className="text-label font-semibold uppercase text-primary">Workspace baru</p>
        <h1 id="workspace-entry-title" className="text-h1">
          Pilih pendaftaran
        </h1>
        <p className="text-body text-muted-foreground">
          Pendaftaran peran dan pendaftaran organisasi adalah dua proses terpisah.
        </p>
      </header>

      <div className="divide-y border-y">
        <section className="flex flex-wrap items-center justify-between gap-5 py-6">
          <div className="flex min-w-0 items-start gap-4">
            <UserRound className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-h3">Pendaftaran peran</h2>
              <p className="text-small text-muted-foreground">
                Ajukan peran untuk akun Anda atau identitas pemain yang Anda wakili.
              </p>
            </div>
          </div>
          <Button asChild>
            <Link to="/onboarding">Lanjutkan pendaftaran peran</Link>
          </Button>
        </section>

        <section className="flex flex-wrap items-center justify-between gap-5 py-6">
          <div className="flex min-w-0 items-start gap-4">
            <Building2 className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-h3">Pendaftaran organisasi</h2>
              <p className="text-small text-muted-foreground">
                Daftarkan SSB, Club, atau Akademi untuk diperiksa oleh validator.
              </p>
            </div>
          </div>
          <Button asChild variant="outline">
            <Link to="/organization-registration">Daftarkan organisasi</Link>
          </Button>
        </section>
      </div>
    </section>
  );
}
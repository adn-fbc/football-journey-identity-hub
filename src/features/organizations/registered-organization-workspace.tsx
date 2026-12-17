import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { getOrganizationWorkspaceServerFn } from "@/features/organization-registration/organization-registration.server";

type Workspace = Awaited<ReturnType<typeof getOrganizationWorkspaceServerFn>>;

export function RegisteredOrganizationWorkspace({ organizationId }: { organizationId: string }) {
  const [workspace, setWorkspace] = useState<Workspace>();
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMessage("");
    void getOrganizationWorkspaceServerFn({ data: { organizationId } })
      .then((result) => {
        if (active) setWorkspace(result);
      })
      .catch((error: unknown) => {
        if (active) {
          setWorkspace(undefined);
          setErrorMessage(
            error instanceof Error ? error.message : "Workspace organisasi tidak dapat dibuka.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [organizationId]);

  if (loading) {
    return (
      <p role="status" className="py-16 text-center text-small text-muted-foreground">
        Memuat workspace organisasi...
      </p>
    );
  }

  if (!workspace) {
    return (
      <section className="mx-auto max-w-2xl space-y-4 py-8" aria-labelledby="workspace-error-title">
        <h1 id="workspace-error-title" className="text-h2">
          Workspace tidak tersedia
        </h1>
        <p role="alert" className="text-small text-destructive">
          {errorMessage || "Akses organisasi ini tidak tersedia."}
        </p>
        <Button asChild variant="outline">
          <Link to="/">Kembali ke organisasi Anda</Link>
        </Button>
      </section>
    );
  }

  return (
    <main className="mx-auto max-w-4xl space-y-8 py-6">
      <header className="space-y-3 border-b pb-6">
        <p className="text-label font-semibold uppercase text-primary">
          Workspace organisasi aktif
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-h1">{workspace.name}</h1>
          <span className="rounded border border-success/40 bg-success/10 px-2 py-1 text-xs font-medium text-success">
            Terverifikasi
          </span>
        </div>
        <p className="text-body text-muted-foreground">
          {workspace.org_type} · {workspace.city}, {workspace.province}
        </p>
      </header>

      <section className="space-y-4" aria-labelledby="organization-access-title">
        <h2 id="organization-access-title" className="text-h3">
          Akses organisasi
        </h2>
        <dl className="grid gap-4 border-y py-4 sm:grid-cols-2">
          <div>
            <dt className="text-small text-muted-foreground">Nama singkat</dt>
            <dd className="font-medium">{workspace.short_name}</dd>
          </div>
          <div>
            <dt className="text-small text-muted-foreground">Membership</dt>
            <dd className="font-medium">{workspace.roleTitle}</dd>
          </div>
          <div>
            <dt className="text-small text-muted-foreground">Status organisasi</dt>
            <dd className="font-medium">Verified</dd>
          </div>
          <div>
            <dt className="text-small text-muted-foreground">Admin utama</dt>
            <dd className="font-medium">{workspace.isPrimaryAdmin ? "Ya" : "Tidak"}</dd>
          </div>
        </dl>
      </section>

      <Button asChild variant="outline">
        <Link to="/">Kembali ke organisasi Anda</Link>
      </Button>
    </main>
  );
}

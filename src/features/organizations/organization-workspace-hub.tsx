import { useEffect, useState } from "react";
import { Building2, RefreshCw } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { getMyOrganizationWorkspacesServerFn } from "@/features/organization-registration/organization-registration.server";

type Workspaces = Awaited<ReturnType<typeof getMyOrganizationWorkspacesServerFn>>["workspaces"];

export function OrganizationWorkspaceHub() {
  const [workspaces, setWorkspaces] = useState<Workspaces>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const refresh = async () => {
    setLoading(true);
    try {
      const result = await getMyOrganizationWorkspacesServerFn();
      setWorkspaces(result.workspaces);
      setErrorMessage("");
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Workspace organisasi tidak dapat dimuat.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  return (
    <main className="mx-auto max-w-4xl space-y-8 py-6">
      <header className="space-y-2 border-b pb-5">
        <p className="text-label font-semibold uppercase text-primary">Workspace organisasi</p>
        <h1 className="text-h1">Organisasi Anda</h1>
        <p className="text-body text-muted-foreground">
          Hanya organisasi terverifikasi dengan membership aktif yang dapat dibuka.
        </p>
      </header>

      {errorMessage && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
          <p role="alert" className="text-small text-destructive">
            {errorMessage}
          </p>
          <Button type="button" variant="outline" onClick={() => void refresh()}>
            <RefreshCw aria-hidden="true" /> Coba lagi
          </Button>
        </div>
      )}

      {loading ? (
        <p role="status" className="py-10 text-center text-small text-muted-foreground">
          Memuat organisasi...
        </p>
      ) : workspaces.length ? (
        <ul className="divide-y border-y">
          {workspaces.map((workspace) => (
            <li
              key={workspace.id}
              className="flex flex-wrap items-center justify-between gap-4 py-5"
            >
              <div className="flex min-w-0 items-start gap-3">
                <Building2 className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
                <div className="min-w-0 space-y-1">
                  <h2 className="text-h3">{workspace.name}</h2>
                  <p className="text-small text-muted-foreground">
                    {workspace.org_type} · {workspace.city}, {workspace.province}
                  </p>
                  <p className="text-small text-muted-foreground">{workspace.roleTitle}</p>
                </div>
              </div>
              <Button asChild>
                <Link
                  to="/organization-workspace/$orgId"
                  params={{ orgId: workspace.id }}
                >
                  Buka workspace
                </Link>
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <section className="space-y-3 border-y py-8">
          <h2 className="text-h3">Belum ada workspace aktif</h2>
          <p className="text-small text-muted-foreground">
            Workspace tersedia setelah organisasi diverifikasi dan membership admin Anda aktif.
          </p>
          <Button asChild variant="outline">
            <Link to="/organization-registration">Lihat pendaftaran organisasi</Link>
          </Button>
        </section>
      )}
    </main>
  );
}

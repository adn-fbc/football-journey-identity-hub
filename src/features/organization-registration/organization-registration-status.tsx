import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { getMyOrganizationRegistrationApplicationsServerFn } from "./organization-registration.server";

type Dashboard = Awaited<ReturnType<typeof getMyOrganizationRegistrationApplicationsServerFn>>;

const statusLabels: Record<string, string> = {
  draft: "Draft",
  submitted: "Menunggu pemeriksaan",
  in_review: "Sedang diperiksa",
  needs_revision: "Perlu perbaikan",
  approved: "Disetujui",
  rejected: "Ditolak",
};

function applicationStatusLabel(application: Dashboard["applications"][number]) {
  if (application.status === "rejected") return "Ditolak";
  if (application.adminAssignmentStatus === "released") return "Penunjukan admin berakhir";
  if (application.adminAssignmentStatus === "active") return "Aktif";
  if (application.adminAssignmentStatus === "pending_acceptance") {
    return "Disetujui · menunggu penerimaan admin";
  }
  return statusLabels[application.status] ?? application.status;
}

export function OrganizationRegistrationStatus({
  showWorkspaces = true,
}: {
  showWorkspaces?: boolean;
}) {
  const [dashboard, setDashboard] = useState<Dashboard>();
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let active = true;
    void getMyOrganizationRegistrationApplicationsServerFn()
      .then((result) => {
        if (active) {
          setDashboard(result);
          setErrorMessage("");
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setErrorMessage(
            error instanceof Error ? error.message : "Status organisasi tidak dapat dimuat.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (
    !loading &&
    !errorMessage &&
    !dashboard?.applications.length &&
    !dashboard?.pendingAdminAssignments.length &&
    (!showWorkspaces || !dashboard?.workspaces.length)
  ) {
    return null;
  }

  return (
    <section className="mb-6 space-y-3 border-y py-5" aria-labelledby="organization-status-title">
      <div>
        <p className="text-label font-semibold uppercase text-primary">Status organisasi</p>
        <h2 id="organization-status-title" className="text-h3">
          Pendaftaran dan workspace organisasi
        </h2>
      </div>

      {loading && (
        <p role="status" className="text-small text-muted-foreground">
          Memuat status organisasi...
        </p>
      )}

      {errorMessage && (
        <p role="alert" className="text-small text-destructive">
          {errorMessage}
        </p>
      )}

      {dashboard?.applications.length ? (
        <ul className="divide-y border-y">
          {dashboard.applications.map((application) => (
            <li
              key={application.id}
              className="flex flex-wrap items-start justify-between gap-3 py-3"
            >
              <div>
                <p className="font-medium">{application.organization_name}</p>
                <p className="text-small text-muted-foreground">
                  {application.org_type} · {applicationStatusLabel(application)}
                </p>
                {application.review_note && (
                  <p className="mt-1 text-small text-muted-foreground">
                    Catatan: {application.review_note}
                  </p>
                )}
              </div>
              <Button asChild size="sm" variant="outline">
                <Link to="/organization-registration">Lihat rincian</Link>
              </Button>
            </li>
          ))}
        </ul>
      ) : null}

      {dashboard?.pendingAdminAssignments.length ? (
        <ul className="divide-y border-y">
          {dashboard.pendingAdminAssignments.map((assignment) => (
            <li
              key={assignment.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div>
                <p className="font-medium">{assignment.organization_name}</p>
                <p className="text-small text-muted-foreground">
                  {assignment.status === "approved"
                    ? "Disetujui · menunggu penerimaan Anda"
                    : (statusLabels[assignment.status] ?? assignment.status)}
                </p>
                {assignment.review_note && (
                  <p className="mt-1 text-small text-muted-foreground">
                    Catatan: {assignment.review_note}
                  </p>
                )}
              </div>
              <Button asChild size="sm" variant="outline">
                <Link to="/organization-registration">
                  {assignment.status === "approved" ? "Terima penunjukan" : "Lihat rincian"}
                </Link>
              </Button>
            </li>
          ))}
        </ul>
      ) : null}

      {showWorkspaces && dashboard?.workspaces.length ? (
        <ul className="divide-y border-y">
          {dashboard.workspaces.map((workspace) => (
            <li
              key={workspace.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div>
                <p className="font-medium">{workspace.name}</p>
                <p className="text-small text-muted-foreground">
                  {workspace.org_type} · {workspace.city}, {workspace.province}
                </p>
              </div>
              <Button asChild size="sm">
                <Link to="/organization-workspace/$orgId" params={{ orgId: workspace.id }}>
                  Buka workspace
                </Link>
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

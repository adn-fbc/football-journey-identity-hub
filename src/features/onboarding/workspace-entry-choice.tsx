import { useEffect, useState } from "react";
import { Building2, UserRound } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { getMyOrganizationRegistrationApplicationsServerFn } from "@/features/organization-registration/organization-registration.server";
import { RoleApplicationStatus } from "./role-application-status";
import { RegistrationWorkspaceSupport } from "./registration-workspace-support";
import { useRole } from "@/lib/role-context";

type OrganizationDashboard = Awaited<
  ReturnType<typeof getMyOrganizationRegistrationApplicationsServerFn>
>;
const organizationStatusLabels: Record<string, string> = {
  draft: "Draft",
  submitted: "Menunggu pemeriksaan",
  in_review: "Sedang diperiksa",
  needs_revision: "Perlu perbaikan",
  approved: "Disetujui",
  rejected: "Ditolak",
};

function getApplicationStatusLabel(application: {
  status: string;
  adminAssignmentStatus?: string | undefined;
}) {
  if (application.status === "rejected") return "Ditolak";
  if (application.adminAssignmentStatus === "released") return "Penunjukan admin berakhir";
  if (application.status === "approved" && application.adminAssignmentStatus === "active") {
    return "Aktif";
  }
  if (
    application.status === "approved" &&
    application.adminAssignmentStatus === "pending_acceptance"
  ) {
    return "Disetujui · menunggu penerimaan admin";
  }
  return organizationStatusLabels[application.status] ?? application.status;
}

export function WorkspaceEntryChoice() {
  const { availableRoles, refreshAccess } = useRole();
  const hasOrgAdminRole = availableRoles.includes("org_admin");
  const [dashboard, setDashboard] = useState<OrganizationDashboard>();
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const applications = Array.isArray(dashboard?.applications) ? dashboard.applications : [];
  const pendingAdminAssignments = Array.isArray(dashboard?.pendingAdminAssignments)
    ? dashboard.pendingAdminAssignments
    : [];
  const workspaces = Array.isArray(dashboard?.workspaces) ? dashboard.workspaces : [];

  useEffect(() => {
    let active = true;
    setLoading(true);
    void getMyOrganizationRegistrationApplicationsServerFn()
      .then(async (result) => {
        if (!active) return;
        const nextDashboard = {
          ...result,
          applications: Array.isArray(result.applications) ? result.applications : [],
          pendingAdminAssignments: Array.isArray(result.pendingAdminAssignments)
            ? result.pendingAdminAssignments
            : [],
          workspaces: Array.isArray(result.workspaces) ? result.workspaces : [],
        } as OrganizationDashboard;
        setDashboard(nextDashboard);
        setErrorMessage("");
        if (nextDashboard.workspaces.length && !hasOrgAdminRole) {
          await refreshAccess();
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
  }, [hasOrgAdminRole, refreshAccess]);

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

      {errorMessage && (
        <p role="alert" className="border-y py-3 text-small text-destructive">
          {errorMessage}
        </p>
      )}

      {loading && (
        <p role="status" className="text-small text-muted-foreground">
          Memuat status organisasi...
        </p>
      )}

      {applications.length ? (
        <section className="space-y-3 border-y py-5" aria-labelledby="organization-status-title">
          <h2 id="organization-status-title" className="text-h3">
            Status pendaftaran organisasi
          </h2>
          <ul className="divide-y">
            {applications.map((application) => (
              <li
                key={application.id}
                className="flex flex-wrap items-start justify-between gap-3 py-3"
              >
                <div>
                  <p className="font-medium">{application.organization_name}</p>
                  <p className="text-small text-muted-foreground">
                    {application.org_type} ·{" "}
                    {application.legal_form === "legal_entity" ? "Badan hukum" : "Komunitas"}
                  </p>
                  {application.review_note && (
                    <p className="mt-1 text-small text-muted-foreground">
                      Catatan: {application.review_note}
                    </p>
                  )}
                </div>
                <span className="text-small">{getApplicationStatusLabel(application)}</span>
              </li>
            ))}
          </ul>
          <Button asChild size="sm" variant="outline">
            <Link to="/organization-registration">Lihat rincian pendaftaran</Link>
          </Button>
        </section>
      ) : null}

      {pendingAdminAssignments.length ? (
        <section className="space-y-3 border-y py-5" aria-labelledby="admin-assignment-title">
          <h2 id="admin-assignment-title" className="text-h3">
            Penunjukan admin organisasi
          </h2>
          <ul className="divide-y">
            {pendingAdminAssignments.map((assignment) => (
              <li
                key={assignment.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <p className="font-medium">{assignment.organization_name}</p>
                  <p className="text-small text-muted-foreground">
                    {assignment.status === "approved"
                      ? "Disetujui, menunggu penerimaan Anda"
                      : (organizationStatusLabels[assignment.status] ?? assignment.status)}
                  </p>
                </div>
                {assignment.status === "approved" && (
                  <Button asChild size="sm" variant="outline">
                    <Link to="/organization-registration">Terima penunjukan</Link>
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <RoleApplicationStatus />

      {workspaces.length ? (
        <section className="space-y-3 border-y py-5" aria-labelledby="active-organization-title">
          <h2 id="active-organization-title" className="text-h3">
            Workspace organisasi aktif
          </h2>
          <ul className="divide-y">
            {workspaces.map((workspace) => (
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
        </section>
      ) : null}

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
      <RegistrationWorkspaceSupport />
    </section>
  );
}

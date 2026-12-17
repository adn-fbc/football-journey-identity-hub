import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { ROLE_APPLICATION_OPTIONS } from "./role-onboarding-model";
import { getMyRoleApplicationStatusesServerFn } from "./onboarding.server";

type Applications = Awaited<
  ReturnType<typeof getMyRoleApplicationStatusesServerFn>
>["applications"];

const statusLabels: Record<string, string> = {
  draft: "Draft",
  submitted: "Menunggu verifikasi",
  in_review: "Sedang ditinjau",
  needs_revision: "Perlu perbaikan",
  approved: "Disetujui",
  rejected: "Ditolak",
  identity_verified: "Identitas pemain terverifikasi",
};

export function RoleApplicationStatus() {
  const [applications, setApplications] = useState<Applications>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let active = true;
    void getMyRoleApplicationStatusesServerFn()
      .then((result) => {
        if (active) {
          setApplications(Array.isArray(result.applications) ? result.applications : []);
          setErrorMessage("");
        }
      })
      .catch(() => {
        if (active) setErrorMessage("Status pendaftaran peran tidak dapat dimuat.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const visibleApplications = applications.filter((application) => application.status !== "draft");
  if (!loading && !errorMessage && visibleApplications.length === 0) return null;

  return (
    <section className="space-y-3 border-y py-5" aria-labelledby="role-status-title">
      <h2 id="role-status-title" className="text-h3">
        Status pendaftaran peran
      </h2>
      {loading && (
        <p role="status" className="text-small text-muted-foreground">
          Memuat status peran...
        </p>
      )}
      {errorMessage && (
        <p role="alert" className="text-small text-destructive">
          {errorMessage}
        </p>
      )}
      {visibleApplications.length > 0 && (
        <>
          <ul className="divide-y">
            {visibleApplications.map((application) => (
              <li
                key={application.id}
                className="flex flex-wrap items-start justify-between gap-3 py-3"
              >
                <div>
                  <p className="font-medium">
                    {ROLE_APPLICATION_OPTIONS.find(({ id }) => id === application.requested_role)
                      ?.label ?? application.requested_role}
                  </p>
                  {application.review_note && (
                    <p className="mt-1 text-small text-muted-foreground">
                      Catatan: {application.review_note}
                    </p>
                  )}
                </div>
                <span className="text-small text-muted-foreground">
                  {statusLabels[application.status] ?? application.status}
                </span>
              </li>
            ))}
          </ul>
          <Button asChild size="sm" variant="outline">
            <Link to="/onboarding">Lihat rincian pengajuan peran</Link>
          </Button>
        </>
      )}
    </section>
  );
}

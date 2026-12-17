import { createFileRoute } from "@tanstack/react-router";
import { PermissionState } from "@/components/ds/states";
import { useRole } from "@/lib/role-context";
import { OrgAdminOverview } from "@/features/overview/org-admin-overview";
import { ParentOverview } from "@/features/overview/parent-overview";
import { PlayerOverview } from "@/features/overview/player-overview";
import { CoachOverview } from "@/features/overview/coach-overview";
import { OrganizerOverview } from "@/features/overview/organizer-overview";
import { RefereeOverview } from "@/features/overview/referee-overview";
import { ScoutOverview } from "@/features/overview/scout-overview";
import { OrganizationWorkspaceHub } from "@/features/organizations/organization-workspace-hub";
import { OrganizationRegistrationStatus } from "@/features/organization-registration/organization-registration-status";
import { RoleApplicationStatus } from "@/features/onboarding/role-application-status";
import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Overview · Football ID" },
      {
        name: "description",
        content: "Your role-aware home for players, guardians, coaches, clubs and competitions.",
      },
      { property: "og:title", content: "Overview · Football ID" },
      {
        property: "og:description",
        content: "Your role-aware home for players, guardians, coaches, clubs and competitions.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Overview,
});

function Overview() {
  const { role, ready, authenticated } = useRole();
  if (!ready) {
    return (
      <PermissionState
        title="Overview unavailable"
        description="The active workspace scope has not been resolved."
      />
    );
  }
  const roleOverview = (() => {
    switch (role) {
      case "parent":
        return <ParentOverview />;
      case "player":
        return <PlayerOverview />;
      case "coach":
        return <CoachOverview />;
      case "competition_organizer":
        return <OrganizerOverview />;
      case "association":
        return <AssociationRootRedirect />;
      case "referee":
        return <RefereeOverview />;
      case "scout":
        return <ScoutOverview />;
      case "org_admin":
        return authenticated ? <OrganizationWorkspaceHub /> : <OrgAdminOverview />;
      default:
        return (
          <PermissionState
            title="Overview unavailable"
            description="No dashboard is available for the active workspace role."
          />
        );
    }
  })();

  return (
    <>
      {authenticated && <OrganizationRegistrationStatus showWorkspaces={role !== "org_admin"} />}
      {authenticated && <RoleApplicationStatus />}
      {roleOverview}
    </>
  );
}

function AssociationRootRedirect() {
  const navigate = useNavigate();

  useEffect(() => {
    void navigate({ to: "/association", replace: true });
  }, [navigate]);

  return (
    <PermissionState
      title="Opening Association workspace"
      description="PSSI Sulawesi Selatan workspace is loading."
    />
  );
}

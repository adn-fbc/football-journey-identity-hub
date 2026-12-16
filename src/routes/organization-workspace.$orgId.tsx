import { createFileRoute } from "@tanstack/react-router";
import { RegisteredOrganizationWorkspace } from "@/features/organizations/registered-organization-workspace";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/organization-workspace/$orgId")({
  head: () => pageHead("Organization workspace", "Verified organization workspace."),
  component: OrganizationWorkspaceRoute,
});

function OrganizationWorkspaceRoute() {
  const { orgId } = Route.useParams();
  return <RegisteredOrganizationWorkspace organizationId={orgId} />;
}

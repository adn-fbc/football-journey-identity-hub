import { Link } from "@tanstack/react-router";
import { PageHeader } from "@/components/ds/page-header";
import {
  PageTabs,
  PageTabsContent,
  PageTabsList,
  PageTabsTrigger,
} from "@/components/ds/page-tabs";
import { LoadingState, PermissionState } from "@/components/ds/states";
import { Button } from "@/components/ui/button";
import { OrganizationRegistrationReviewPage } from "@/features/organization-registration/organization-registration-review-page";
import { getAssociationView } from "@/lib/association-access";
import { useRole } from "@/lib/role-context";
import { AssociationSanctioningPanel } from "./association-sanctioning-panel";

export function AssociationWorkspace() {
  const { role, ready } = useRole();
  const view = getAssociationView(role);

  if (!ready) return <LoadingState rows={3} />;

  if (view === "none") {
    return (
      <PermissionState
        title="Association is for officials, organization admins and organizers"
        description="Switch to Association, Organization Admin or Competition Organizer to open the relevant workspace."
      />
    );
  }

  if (view === "organization") {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Association workspace"
          title="Organization registration"
          description="Manage your organization's registration application and review status."
          actions={
            <Button asChild size="sm">
              <Link to="/organization-registration">Open registration</Link>
            </Button>
          }
        />
      </div>
    );
  }

  if (view === "organizer") {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Association workspace"
          title="Competition sanctioning"
          description="Submit and track sanction requests for competitions you manage."
        />
        <AssociationSanctioningPanel />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Association workspace"
        title="Regional governance"
        description="Review organization applications and competition sanction requests."
        actions={
          <Button asChild size="sm" variant="outline">
            <Link to="/association/role-applications">Role applications</Link>
          </Button>
        }
      />
      <PageTabs defaultValue="registrations">
        <PageTabsList>
          <PageTabsTrigger value="registrations">Organization registrations</PageTabsTrigger>
          <PageTabsTrigger value="sanctioning">Competition sanctioning</PageTabsTrigger>
        </PageTabsList>
        <PageTabsContent value="registrations">
          <OrganizationRegistrationReviewPage />
        </PageTabsContent>
        <PageTabsContent value="sanctioning">
          <AssociationSanctioningPanel />
        </PageTabsContent>
      </PageTabs>
    </div>
  );
}

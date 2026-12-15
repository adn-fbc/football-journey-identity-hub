import { createFileRoute } from "@tanstack/react-router";
import { OrganizationRegistrationPage } from "@/features/organization-registration/organization-registration-page";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/organization-registration")({
  head: () => pageHead("Pendaftaran Organisasi", "Pengajuan pendaftaran SSB, Club, atau Akademi."),
  component: OrganizationRegistrationRoute,
});

function OrganizationRegistrationRoute() {
  return <OrganizationRegistrationPage />;
}

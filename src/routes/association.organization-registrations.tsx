import { createFileRoute } from "@tanstack/react-router";
import { OrganizationRegistrationReviewPage } from "@/features/organization-registration/organization-registration-review-page";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/association/organization-registrations")({
  head: () =>
    pageHead(
      "Validasi Pendaftaran Organisasi",
      "Antrean pengajuan organisasi untuk validator berwenang.",
    ),
  component: OrganizationRegistrationReviewRoute,
});

function OrganizationRegistrationReviewRoute() {
  return <OrganizationRegistrationReviewPage />;
}

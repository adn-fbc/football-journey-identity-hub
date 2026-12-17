import { createFileRoute } from "@tanstack/react-router";
import { RoleApplicationReviewPage } from "@/features/onboarding/role-application-review-page";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/association/role-applications")({
  head: () =>
    pageHead("Validasi Pengajuan Role", "Antrean role untuk reviewer asosiasi berwenang."),
  component: RoleApplicationReviewRoute,
});

function RoleApplicationReviewRoute() {
  return <RoleApplicationReviewPage />;
}

import { createFileRoute } from "@tanstack/react-router";
import { IdentityOnboarding } from "@/features/identity/identity-onboarding";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/identity")({
  head: () =>
    pageHead(
      "Identity setup",
      "Preview identity setup with synthetic adult data. No account or Football ID is created.",
    ),
  component: IdentityRoute,
});

function IdentityRoute() {
  return <IdentityOnboarding />;
}

import { createFileRoute } from "@tanstack/react-router";
import { FederationPage } from "@/features/federation/federation-page";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/federation")({
  head: () =>
    pageHead(
      "Federation (preview)",
      "National SSB accreditation, verified player passports, coach licensing and competition sanctions.",
    ),
  component: FederationPage,
});

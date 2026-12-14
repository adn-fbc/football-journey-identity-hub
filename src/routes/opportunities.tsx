import { createFileRoute } from "@tanstack/react-router";
import { OpportunitiesPage } from "@/features/opportunities/opportunities-page";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/opportunities")({
  head: () => pageHead("Opportunities", "Trials, selection camps and scholarships."),
  component: OpportunitiesPage,
});

import { createFileRoute } from "@tanstack/react-router";
import { ScoutingPage } from "@/features/scouting/scouting-page";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/scouting")({
  head: () => pageHead("Scouting", "Consent-based talent discovery and watchlist."),
  component: ScoutingPage,
});

import { createFileRoute, notFound } from "@tanstack/react-router";
import { EmptyState } from "@/components/ds/states";
import { PublicCompetitionPortal } from "@/features/competition-public/public-competition-portal";
import { getPublicCompetitionSnapshot } from "@/features/competition-public/public-competition-model";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/public/competitions/$competitionId")({
  loader: ({ params }) => {
    const snapshot = getPublicCompetitionSnapshot(params.competitionId);
    if (!snapshot) throw notFound();
    return snapshot;
  },
  head: ({ loaderData }) =>
    loaderData
      ? pageHead(
          "Public Match Center & Standings",
          `Open competition portal for ${loaderData.competition.name}, with public fixtures, results, standings and team information.`,
          {
            fullTitle: "Public Match Center & Standings · Football ID",
            robots: "index, follow",
          },
        )
      : pageHead(
          "Competition unavailable",
          "This competition is not published for public viewing.",
          {
            fullTitle: "Competition unavailable · Football ID",
            robots: "noindex",
          },
        ),
  notFoundComponent: () => (
    <main className="mx-auto flex min-h-screen max-w-xl items-center px-4">
      <EmptyState
        title="Competition unavailable"
        description="This competition is not published for public viewing."
      />
    </main>
  ),
  component: PublicCompetitionRoute,
});

function PublicCompetitionRoute() {
  const snapshot = Route.useLoaderData();
  return <PublicCompetitionPortal snapshot={snapshot} />;
}

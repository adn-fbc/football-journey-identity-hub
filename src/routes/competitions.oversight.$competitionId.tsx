import { createFileRoute, notFound } from "@tanstack/react-router";
import { CompetitionOversightDetail } from "@/features/competitions/competition-oversight-detail";
import { getCompetition } from "@/data/repository";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/competitions/oversight/$competitionId")({
  loader: ({ params }) => {
    const competition = getCompetition(params.competitionId);

    if (!competition) {
      throw notFound();
    }

    return { competition };
  },
  head: () =>
    pageHead(
      "Competition Governance & Oversight",
      "Governance records, sanctioning decisions and oversight activity for authorized competition staff.",
      {
        fullTitle: "Competition Governance & Oversight · Football ID",
        robots: "noindex, nofollow",
      },
    ),
  component: CompetitionOversightDetailRoute,
});

function CompetitionOversightDetailRoute() {
  const { competition } = Route.useLoaderData();

  return <CompetitionOversightDetail competition={competition} />;
}

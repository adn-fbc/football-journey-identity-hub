import { createFileRoute, notFound } from "@tanstack/react-router";
import { MemberDetail } from "@/features/members/member-detail";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/members/$memberId")({
  loader: ({ params }) => {
    if (!params.memberId) throw notFound();
    return { memberId: params.memberId };
  },
  head: ({ loaderData }) =>
    loaderData
      ? pageHead(
          "Member Profile & Affiliation",
          "Member identity, organization affiliation, membership status, roles and credentials.",
          {
            fullTitle: "Member Profile & Affiliation · Football ID",
            robots: "noindex",
          },
        )
      : pageHead("Member detail unavailable", "Member details are unavailable.", {
          fullTitle: "Member detail unavailable · Football ID",
          robots: "noindex",
        }),
  notFoundComponent: () => (
    <MemberDetail notFound />
  ),
  component: MemberDetailPage,
});

function MemberDetailPage() {
  return <MemberDetail />;
}

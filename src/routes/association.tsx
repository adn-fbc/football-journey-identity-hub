import { createFileRoute } from "@tanstack/react-router";
import { AssociationWorkspace } from "@/features/association/association-workspace";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/association")({
  head: () =>
    pageHead("Association", "Organization registration review and competition sanctioning."),
  component: AssociationWorkspace,
});

import { createFileRoute } from "@tanstack/react-router";
import { RefereePage } from "@/features/referee/referee-page";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/referee")({
  head: () =>
    pageHead(
      "Referee Platform (preview)",
      "Manage assigned football fixtures and submit official digital match reports.",
    ),
  component: RefereePage,
});

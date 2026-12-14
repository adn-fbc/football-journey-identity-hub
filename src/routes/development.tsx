import { createFileRoute } from "@tanstack/react-router";
import { DevelopmentPage } from "@/features/development/development-page";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/development")({
  head: () =>
    pageHead(
      "Player Development (preview)",
      "Private youth football competency progress, player goals, and coach season reviews.",
    ),
  component: DevelopmentPage,
});

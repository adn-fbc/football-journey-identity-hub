import { createFileRoute } from "@tanstack/react-router";
import { CoachPlatformPage } from "@/features/coach-platform/coach-platform-page";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/coach")({
  head: () =>
    pageHead(
      "Coach Platform (preview)",
      "A personal coaching passport for licences, coaching career history and continuing professional development.",
    ),
  component: CoachPlatformPage,
});

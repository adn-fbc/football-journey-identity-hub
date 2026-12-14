import { createFileRoute } from "@tanstack/react-router";
import { TrainingPage } from "@/features/training/training-page";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/training")({
  head: () =>
    pageHead(
      "Training (preview)",
      "Organization-owned training sessions and age-group drill planning for youth football teams.",
    ),
  component: TrainingPage,
});

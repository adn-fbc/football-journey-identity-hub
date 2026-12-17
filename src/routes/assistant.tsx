import { createFileRoute } from "@tanstack/react-router";
import { AiPage } from "@/features/ai/ai-page";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/assistant")({
  head: () =>
    pageHead(
      "AI Assistant (preview)",
      "Role-scoped answers from Football ID preview data and guardian consent settings.",
    ),
  component: AiPage,
});

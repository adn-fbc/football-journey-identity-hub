import { describe, expect, it } from "vitest";
import { answerAssistantQuestion, getAssistantPrompts } from "./ai-repository";

describe("AI assistant mock repository", () => {
  it("offers prompts tailored to the active role", () => {
    expect(getAssistantPrompts("coach").map((prompt) => prompt.label)).toContain(
      "Check squad attendance",
    );
    expect(getAssistantPrompts("parent").map((prompt) => prompt.label)).toContain(
      "Upcoming training schedule",
    );
    expect(getAssistantPrompts("org_admin").map((prompt) => prompt.label)).toContain(
      "License expiry warning",
    );
  });

  it("answers a guardian schedule question only for linked children with consent", () => {
    expect(
      answerAssistantQuestion("parent", "Show the upcoming training schedule for my child."),
    ).toContain("Nadia's next training");
    expect(answerAssistantQuestion("parent", "Check squad attendance.")).toContain(
      "don't have a matching shared record",
    );
    expect(answerAssistantQuestion("parent", "Tell me private medical information.")).toContain(
      "can't access private or medical information",
    );
  });

  it("limits responses to mock data available to the active role", () => {
    expect(answerAssistantQuestion("coach", "Check squad attendance.")).toContain(
      "17 of 20 players",
    );
    expect(
      answerAssistantQuestion("scout", "How many consent-approved prospects are visible?"),
    ).toContain("guardian approval");
    expect(answerAssistantQuestion("player", "Which coach licenses are expiring?")).toContain(
      "only from the role-scoped",
    );
  });
});

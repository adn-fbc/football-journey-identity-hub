import { useState, type FormEvent } from "react";
import { Bot, Send, UserRound } from "lucide-react";
import { PageHeader } from "@/components/ds/page-header";
import { PrototypeNotice } from "@/components/ds/prototype-notice";
import { Section } from "@/components/ds/section";
import { LoadingState, PermissionState } from "@/components/ds/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { answerAssistantQuestion, getAssistantPrompts } from "@/data/ai-repository";
import { canUseAssistant } from "@/lib/ai-access";
import { useRole } from "@/lib/role-context";

interface ChatMessage {
  id: number;
  role: "user" | "assistant";
  text: string;
}

export function AiPage() {
  const { role, ready } = useRole();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState("");
  const prompts = getAssistantPrompts(role);

  const ask = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const nextId = messages.length;
    setMessages((current) => [
      ...current,
      { id: nextId, role: "user", text: trimmed },
      { id: nextId + 1, role: "assistant", text: answerAssistantQuestion(role, trimmed) },
    ]);
    setQuestion("");
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    ask(question);
  };

  if (!ready) return <LoadingState rows={3} />;
  if (!canUseAssistant(role)) {
    return (
      <PermissionState
        title="Assistant unavailable"
        description="The assistant is not available in the active role."
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Preview · Football ID"
        title="AI Assistant"
        description="A role-scoped assistant using only the Football ID preview records."
      />
      <PrototypeNotice moduleId="ai" />
      <Section
        title="Ask about your football workspace"
        description="Responses use mock records only and respect role access and guardian consent."
      >
        <div className="flex flex-wrap gap-2" aria-label="Suggested questions">
          {prompts.map((prompt) => (
            <Button
              key={prompt.label}
              size="sm"
              variant="outline"
              onClick={() => ask(prompt.question)}
            >
              {prompt.label}
            </Button>
          ))}
        </div>
        <div className="mt-5 min-h-40 space-y-3" aria-live="polite">
          {messages.length === 0 ? (
            <p className="py-8 text-center text-small text-muted-foreground">
              Choose a suggested question or ask about records available to your role.
            </p>
          ) : (
            messages.map((message) => (
              <div
                key={message.id}
                className={`flex gap-3 ${message.role === "user" ? "justify-end" : "justify-start"}`}
              >
                {message.role === "assistant" && (
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted">
                    <Bot className="size-4" />
                  </span>
                )}
                <p className="max-w-[85%] rounded-md border bg-background px-4 py-3 text-sm">
                  {message.text}
                </p>
                {message.role === "user" && (
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted">
                    <UserRound className="size-4" />
                  </span>
                )}
              </div>
            ))
          )}
        </div>
        <form className="mt-4 flex gap-2" onSubmit={submit}>
          <Input
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="Ask about your shared Football ID data"
            aria-label="Your question"
          />
          <Button type="submit" aria-label="Send question" disabled={!question.trim()}>
            <Send />
          </Button>
        </form>
      </Section>
    </div>
  );
}

import { useCallback, useEffect, useState } from "react";
import { Check, RefreshCw, ShieldCheck, X } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ds/confirm-dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/ds/states";
import { StatusBadge } from "@/components/ds/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  decideCompetitionSanctionRequest,
  getAssociationSanctionSnapshot,
  submitCompetitionSanctionRequest,
  type AssociationSanctionSnapshot,
  type SanctionDecision,
  type SanctionStatus,
} from "@/data/association-sanction-repository";
import { useRole } from "@/lib/role-context";
import { fmtDate } from "@/lib/format";

const badgeFor = (status: SanctionStatus) =>
  status === "approved"
    ? { status: "verified" as const, label: "Sanctioned" }
    : status === "rejected"
      ? { status: "cancelled" as const, label: "Declined" }
      : { status: "pending" as const, label: "Awaiting review" };

export function AssociationSanctioningPanel() {
  const { role, authenticated, ready } = useRole();
  const [snapshot, setSnapshot] = useState<AssociationSanctionSnapshot>();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [declineNotes, setDeclineNotes] = useState<Record<string, string>>({});

  const refresh = useCallback(async () => {
    if (role !== "association" && role !== "competition_organizer") return;
    setLoading(true);
    try {
      setSnapshot(await getAssociationSanctionSnapshot(role));
      setErrorMessage("");
    } catch (error) {
      setSnapshot(undefined);
      setErrorMessage(error instanceof Error ? error.message : "Data sanction tidak dapat dimuat.");
    } finally {
      setLoading(false);
    }
  }, [role]);

  useEffect(() => {
    if (!ready) return;
    if (!authenticated) {
      setLoading(false);
      setErrorMessage("Masuk untuk melihat permintaan sanction dari database.");
      return;
    }
    void refresh();
  }, [authenticated, ready, refresh]);

  const runAction = async (key: string, action: () => Promise<void>, success: string) => {
    setBusy(key);
    setErrorMessage("");
    try {
      await action();
      await refresh();
      toast.success(success);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Perubahan sanction gagal.");
    } finally {
      setBusy("");
    }
  };

  if (!ready || loading) return <LoadingState rows={3} />;

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b pb-3">
        <div>
          <p className="text-label font-semibold uppercase text-primary">
            {snapshot?.associationName ?? "PSSI Sulawesi Selatan"}
          </p>
          <h2 className="text-h3">Competition sanctioning</h2>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={loading}
          onClick={() => void refresh()}
        >
          <RefreshCw aria-hidden="true" /> Refresh
        </Button>
      </header>

      {errorMessage && (
        <ErrorState
          title="Sanction data unavailable"
          description={errorMessage}
          onRetry={() => void refresh()}
          className="py-5"
        />
      )}

      {!errorMessage && role === "association" && (
        <ReviewerQueue
          snapshot={snapshot}
          busy={busy}
          declineNotes={declineNotes}
          onNoteChange={(id, value) => setDeclineNotes((current) => ({ ...current, [id]: value }))}
          onDecision={(requestId, decision, note) =>
            void runAction(
              requestId,
              () => decideCompetitionSanctionRequest(requestId, decision, note),
              decision === "approved" ? "Kompetisi disahkan." : "Permintaan sanction ditolak.",
            )
          }
        />
      )}

      {!errorMessage && role === "competition_organizer" && (
        <OrganizerCompetitions
          snapshot={snapshot}
          busy={busy}
          onSubmit={(competitionId) =>
            void runAction(
              competitionId,
              () => submitCompetitionSanctionRequest(competitionId),
              "Permintaan sanction terkirim ke PSSI Sulawesi Selatan.",
            )
          }
        />
      )}
    </div>
  );
}

function ReviewerQueue({
  snapshot,
  busy,
  declineNotes,
  onNoteChange,
  onDecision,
}: {
  snapshot: AssociationSanctionSnapshot | undefined;
  busy: string;
  declineNotes: Record<string, string>;
  onNoteChange: (requestId: string, value: string) => void;
  onDecision: (requestId: string, decision: SanctionDecision, note?: string) => void;
}) {
  const requests = snapshot?.requests ?? [];
  return (
    <>
      {requests.length ? (
        <ul className="divide-y border-y">
          {requests.map((request) => {
            const badge = badgeFor(request.status);
            const note = declineNotes[request.id] ?? "";
            return (
              <li key={request.id} className="space-y-3 py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-semibold">{request.competitionName}</h3>
                    <p className="text-small text-muted-foreground">
                      Season {request.season} · Submitted{" "}
                      {fmtDate(request.submittedAt.slice(0, 10))}
                    </p>
                    {request.decisionNote && (
                      <p className="mt-1 text-small text-muted-foreground">
                        Decision note: {request.decisionNote}
                      </p>
                    )}
                  </div>
                  <StatusBadge status={badge.status} label={badge.label} />
                </div>
                {request.status === "pending" && (
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <Input
                      value={note}
                      onChange={(event) => onNoteChange(request.id, event.target.value)}
                      placeholder="Alasan penolakan (wajib, minimal 5 karakter)"
                      aria-label={`Alasan penolakan ${request.competitionName}`}
                      maxLength={1000}
                    />
                    <div className="flex shrink-0 gap-2">
                      <ConfirmDialog
                        trigger={
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy === request.id || note.trim().length < 5}
                          >
                            <X /> Decline
                          </Button>
                        }
                        title={`Decline sanction for ${request.competitionName}?`}
                        description={`Decision note: ${note.trim()}`}
                        confirmLabel="Decline request"
                        destructive
                        onConfirm={() => onDecision(request.id, "rejected", note.trim())}
                      />
                      <ConfirmDialog
                        trigger={
                          <Button size="sm" disabled={busy === request.id}>
                            <Check /> Approve
                          </Button>
                        }
                        title={`Approve sanction for ${request.competitionName}?`}
                        description="The competition page will show the approved sanction status."
                        confirmLabel="Approve request"
                        onConfirm={() => onDecision(request.id, "approved")}
                      />
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState
          title="No sanction requests"
          description="Permintaan dari organizer akan muncul di sini."
        />
      )}

      {snapshot?.events.length ? (
        <section className="space-y-2">
          <h3 className="text-label font-semibold">Recent decisions</h3>
          <ol className="divide-y border-y">
            {snapshot.events.map((event) => (
              <li key={event.id} className="flex flex-wrap justify-between gap-2 py-3 text-small">
                <span>
                  <span className="font-semibold">{event.eventType}</span> · {event.competitionName}
                  {event.note && <span className="text-muted-foreground"> · {event.note}</span>}
                </span>
                <time className="text-muted-foreground">
                  {fmtDate(event.createdAt.slice(0, 10))}
                </time>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </>
  );
}

function OrganizerCompetitions({
  snapshot,
  busy,
  onSubmit,
}: {
  snapshot: AssociationSanctionSnapshot | undefined;
  busy: string;
  onSubmit: (competitionId: string) => void;
}) {
  const requestsByCompetition = new Map(
    [...(snapshot?.requests ?? [])].reverse().map((request) => [request.competitionId, request]),
  );
  const competitions = snapshot?.competitions ?? [];

  if (!competitions.length) {
    return (
      <EmptyState
        icon={ShieldCheck}
        title="No competitions to sanction"
        description="Competitions you own will appear here when available."
      />
    );
  }

  return (
    <ul className="divide-y border-y">
      {competitions.map((competition) => {
        const request = requestsByCompetition.get(competition.id);
        const badge = request ? badgeFor(request.status) : undefined;
        const canRequest = !request || request.status === "rejected";
        return (
          <li
            key={competition.id}
            className="flex flex-wrap items-center justify-between gap-3 py-4"
          >
            <div className="min-w-0">
              <h3 className="font-semibold">{competition.name}</h3>
              <p className="text-small text-muted-foreground">Season {competition.season}</p>
              {request?.decisionNote && (
                <p className="mt-1 text-small text-muted-foreground">
                  Reviewer note: {request.decisionNote}
                </p>
              )}
            </div>
            {badge ? (
              <StatusBadge status={badge.status} label={badge.label} />
            ) : competition.associationSanctionStatus === "approved" ? (
              <StatusBadge status="verified" label="Sanctioned" />
            ) : null}
            {canRequest && competition.associationSanctionStatus !== "approved" && (
              <Button
                size="sm"
                disabled={busy === competition.id}
                onClick={() => onSubmit(competition.id)}
              >
                <ShieldCheck /> Request sanction
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

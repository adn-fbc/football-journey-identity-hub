import { useEffect, useState } from "react";
import { useNavigate, useParams } from "@tanstack/react-router";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ds/page-header";
import { useRole } from "@/lib/role-context";
import {
  decideAssociationMember,
  getAssociationMemberDetail,
  type AssociationMemberDetail,
  type AssociationMemberDecision,
} from "@/data/association-member-repository";

export function MembershipReviewDetail() {
  const navigate = useNavigate();
  const params = useParams({ strict: false }) as { reviewId?: string };
  const { role } = useRole();
  const [member, setMember] = useState<AssociationMemberDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (role !== "association" || !params.reviewId) return;
    let active = true;
    setLoading(true);
    getAssociationMemberDetail(params.reviewId)
      .then((row) => {
        if (!active) return;
        setMember(row);
        setErrorMessage("");
      })
      .catch((error) => {
        if (!active) return;
        setMember(null);
        setErrorMessage(
          error instanceof Error ? error.message : "Review member tidak dapat dimuat.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params.reviewId, role]);

  if (role !== "association") {
    return (
      <div className="space-y-6">
        <PageHeader title="Membership review detail" description="Restricted review access" />
        <div className="surface rounded-xl border border-warning/20 bg-warning/5 p-6">
          <ShieldAlert className="mb-3 size-4 text-warning" />
          <p className="text-sm text-muted-foreground">
            You do not have authority to review Association memberships.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Membership review detail" description="Loading scoped member record." />
      </div>
    );
  }

  if (errorMessage) {
    return (
      <div className="space-y-6">
        <PageHeader title="Membership review detail" description="Authorized review context" />
        <div className="surface rounded-xl p-6 text-sm text-destructive">{errorMessage}</div>
      </div>
    );
  }

  if (!member) {
    return (
      <div className="space-y-6">
        <PageHeader title="Membership review detail" description="Authorized review context" />
        <div className="surface rounded-xl p-6 text-sm text-muted-foreground">
          Review member not found in the current Association scope.
        </div>
      </div>
    );
  }

  const runDecision = async (decision: AssociationMemberDecision) => {
    setBusy(true);
    setErrorMessage("");
    try {
      await decideAssociationMember(member.id, decision, note || undefined);
      const refreshed = await getAssociationMemberDetail(member.id);
      setMember(refreshed);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Keputusan gagal disimpan.");
    } finally {
      setBusy(false);
    }
  };

  const actions: Array<{ label: string; decision: AssociationMemberDecision }> =
    member.membershipStatus === "active"
      ? [
          { label: "Suspend", decision: "suspended" },
          { label: "Revoke", decision: "revoked" },
        ]
      : member.membershipStatus === "suspended" || member.membershipStatus === "revoked"
        ? [{ label: "Reactivate", decision: "reactivated" }]
        : [
            { label: "Approve", decision: "approved" },
            { label: "Reject", decision: "rejected" },
          ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Membership review detail"
        description={`${member.memberNumber} · ${member.membershipStatus}`}
        actions={
          <Button variant="outline" onClick={() => navigate({ to: "/members/review" })}>
            <ArrowLeft className="mr-2 size-4" /> Back to review queue
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="surface rounded-xl p-5">
          <p className="text-small font-semibold uppercase tracking-wide text-muted-foreground">
            Member context
          </p>
          <h1 className="mt-2 text-h1">{member.fullName ?? "Nama belum tersedia"}</h1>
          <dl className="mt-5 grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">Member number</dt>
              <dd className="mt-1 font-semibold">{member.memberNumber}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Primary role</dt>
              <dd className="mt-1 font-semibold">{member.primaryRole}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Status</dt>
              <dd className="mt-1 font-semibold">{member.membershipStatus}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Valid until</dt>
              <dd className="mt-1 font-semibold">{member.validUntil ?? "Belum ditetapkan"}</dd>
            </div>
          </dl>
        </div>

        <div className="surface rounded-xl p-5">
          <p className="text-small font-semibold uppercase tracking-wide text-muted-foreground">
            Decision area
          </p>
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className="mt-4 min-h-24 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            placeholder="Alasan keputusan"
          />
          <div className="mt-4 space-y-2">
            {actions.map((action) => (
              <Button
                key={action.decision}
                className="w-full"
                variant={
                  action.decision === "rejected" || action.decision === "revoked"
                    ? "destructive"
                    : "default"
                }
                disabled={busy}
                onClick={() => void runDecision(action.decision)}
              >
                {action.label}
              </Button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

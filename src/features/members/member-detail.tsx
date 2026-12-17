import { useEffect, useState } from "react";
import {
  ArrowLeft,
  BadgeCheck,
  Copy,
  FileText,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { useNavigate, useParams } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ds/page-header";
import { Section } from "@/components/ds/section";
import { StatusBadge } from "@/components/ds/status-badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { EmptyState, ErrorState, LoadingState, PermissionState } from "@/components/ds/states";
import { useRole } from "@/lib/role-context";
import {
  getAssociationMemberDetail,
  type AssociationMemberDetail,
} from "@/data/association-member-repository";

export function MemberDetail() {
  const navigate = useNavigate();
  const params = useParams({ strict: false }) as { memberId?: string };
  const { role } = useRole();
  const [member, setMember] = useState<AssociationMemberDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (role !== "association" || !params.memberId) return;
    let active = true;
    setLoading(true);
    getAssociationMemberDetail(params.memberId)
      .then((row) => {
        if (!active) return;
        setMember(row);
        setErrorMessage("");
      })
      .catch((error) => {
        if (!active) return;
        setMember(null);
        setErrorMessage(error instanceof Error ? error.message : "Data member tidak dapat dimuat.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params.memberId, role]);

  if (role !== "association") {
    return (
      <PermissionState
        title="Limited member access"
        description="This member detail is restricted to authorized Association roles."
      />
    );
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Unified member detail"
          description="Authorized member context across identity, membership, roles and credentials."
        />
        <LoadingState rows={6} />
      </div>
    );
  }

  if (errorMessage) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Unified member detail"
          description="Authorized member context across identity, membership, roles and credentials."
        />
        <ErrorState title="Membership information could not be loaded" description={errorMessage} />
      </div>
    );
  }

  if (!member) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Unified member detail"
          description="Authorized member context across identity, membership, roles and credentials."
        />
        <EmptyState
          title="Member not available"
          description="This member record is not available in your current authorized scope."
          action={
            <Button variant="outline" onClick={() => navigate({ to: "/members" })}>
              <ArrowLeft className="size-4" /> Back to member directory
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Unified member detail"
        description="Authorized member context across identity, membership, roles and credentials."
        actions={
          <Button variant="outline" size="sm" onClick={() => navigate({ to: "/members" })}>
            <ArrowLeft className="size-4" /> Back to directory
          </Button>
        }
      />

      <div className="surface rounded-xl p-5 md:p-6">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <Avatar className="size-16">
              <AvatarFallback>MR</AvatarFallback>
            </Avatar>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-h1">{member.fullName ?? "Nama belum tersedia"}</h1>
                <BadgeCheck className="size-5 text-info" />
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-small text-muted-foreground">
                <span className="font-medium text-foreground">Primary role</span>
                <span className="rounded-md border bg-muted px-2 py-1 text-[11px] font-medium">
                  {member.primaryRole}
                </span>
                <span className="rounded-md border bg-background px-2 py-1 text-[11px] font-medium text-muted-foreground">
                  {member.memberNumber}
                </span>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              status={member.membershipStatus === "active" ? "active" : "pending"}
              label={member.membershipStatus}
            />
            <StatusBadge
              status={member.ktaStatus === "active" ? "verified" : "pending"}
              label={member.ktaStatus ?? "no KTA"}
            />
          </div>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-4">
          <div className="rounded-lg border bg-muted/30 p-3">
            <div className="text-label text-muted-foreground">Member number</div>
            <div className="mt-1 font-semibold">{member.memberNumber}</div>
          </div>
          <div className="rounded-lg border bg-muted/30 p-3">
            <div className="text-label text-muted-foreground">Football ID</div>
            <div className="mt-1 font-semibold">{member.footballId ?? "Tidak berlaku"}</div>
          </div>
          <div className="rounded-lg border bg-muted/30 p-3">
            <div className="text-label text-muted-foreground">Association relationship</div>
            <div className="mt-1 font-semibold">{member.organizationName ?? "Tidak tercatat"}</div>
          </div>
          <div className="rounded-lg border bg-muted/30 p-3">
            <div className="text-label text-muted-foreground">Valid until</div>
            <div className="mt-1 font-semibold">{member.validUntil ?? "Tidak terbatas"}</div>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section
          title="Status summary"
          description="Membership, verification and attention context."
        >
          <dl className="grid gap-3 text-sm">
            <div className="flex items-center justify-between gap-3 rounded-md border bg-muted/20 px-3 py-2">
              <dt className="text-muted-foreground">Membership</dt>
              <dd>
                <StatusBadge
                  status={member.membershipStatus === "active" ? "active" : "pending"}
                  label={member.membershipStatus}
                />
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-md border bg-muted/20 px-3 py-2">
              <dt className="text-muted-foreground">Verification</dt>
              <dd>
                <StatusBadge
                  status={member.ktaStatus === "active" ? "verified" : "pending"}
                  label={member.ktaStatus ?? "no KTA"}
                />
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-md border bg-muted/20 px-3 py-2">
              <dt className="text-muted-foreground">Digital KTA</dt>
              <dd>
                <StatusBadge status="active" label="Available" />
              </dd>
            </div>
          </dl>

          <div className="mt-4 flex items-start gap-3 rounded-lg border border-warning/20 bg-warning/8 p-3">
            <ShieldAlert className="mt-0.5 size-4 text-warning" />
            <div>
              <div className="font-semibold text-foreground">Attention</div>
              <p className="text-small text-muted-foreground">
                {member.ktaStatus === "active" ? "KTA aktif" : "KTA memerlukan review"}
              </p>
            </div>
          </div>
        </Section>

        <Section
          title="Identity"
          description="Authorized identity context for this Association record."
        >
          <dl className="grid gap-3 text-sm">
            <div>
              <dt className="text-label text-muted-foreground">Full name</dt>
              <dd className="mt-1 font-semibold">{member.fullName ?? "Nama belum tersedia"}</dd>
            </div>
            <div>
              <dt className="text-label text-muted-foreground">Football ID</dt>
              <dd className="mt-1 font-semibold">{member.footballId ?? "Tidak berlaku"}</dd>
            </div>
            <div>
              <dt className="text-label text-muted-foreground">Profile context</dt>
              <dd className="mt-1 text-muted-foreground">Authorized member identity only</dd>
            </div>
          </dl>
        </Section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Membership" description="Association membership scope and validity period.">
          <dl className="grid gap-3 text-sm">
            <div>
              <dt className="text-label text-muted-foreground">Member number</dt>
              <dd className="mt-1 font-semibold">{member.memberNumber}</dd>
            </div>
            <div>
              <dt className="text-label text-muted-foreground">Status</dt>
              <dd className="mt-1">
                <StatusBadge
                  status={member.membershipStatus === "active" ? "active" : "pending"}
                  label={member.membershipStatus}
                />
              </dd>
            </div>
            <div>
              <dt className="text-label text-muted-foreground">Valid until</dt>
              <dd className="mt-1 font-semibold">{member.validUntil ?? "Tidak terbatas"}</dd>
            </div>
            <div>
              <dt className="text-label text-muted-foreground">Membership started</dt>
              <dd className="mt-1 font-semibold">{member.validFrom ?? "Belum tercatat"}</dd>
            </div>
          </dl>
        </Section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section
          title="Roles"
          description="Role context without exposing full permission configuration."
        >
          <div className="flex flex-wrap gap-2">
            {[member.primaryRole].map((role) => (
              <span
                key={role}
                className="rounded-full border bg-background px-3 py-1.5 text-sm font-semibold"
              >
                {role}
              </span>
            ))}
          </div>
          <div className="mt-5 grid gap-3">
            <div className="flex items-center justify-between rounded-md border bg-muted/20 px-3 py-2">
              <span className="text-sm font-medium">Primary role</span>
              <StatusBadge status="verified" label={member.primaryRole} />
            </div>
            <div className="flex items-center justify-between rounded-md border bg-muted/20 px-3 py-2">
              <span className="text-sm font-medium">Additional role</span>
              <StatusBadge status="archived" label="Additional role unavailable" />
            </div>
          </div>
        </Section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section
          title="Digital KTA"
          description="Current membership representation and availability status."
        >
          <div className="rounded-md border bg-muted/20 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-label text-muted-foreground">Status</div>
                <div className="mt-1 font-semibold">Available</div>
              </div>
              <StatusBadge status="active" label="Available" />
            </div>
            <div className="mt-3 text-small text-muted-foreground">Last issued 12 Jan 2026</div>
            <Button
              variant="outline"
              className="mt-4"
              onClick={() =>
                navigate({ to: "/members/$memberId/kta", params: { memberId: member.id } })
              }
            >
              <Sparkles className="size-4" /> View Digital KTA
            </Button>
          </div>
        </Section>
      </div>

      <Section title="Contextual actions" description="Permission-aware actions only.">
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => navigator.clipboard?.writeText(member.memberNumber)}
          >
            <Copy className="size-4" /> Copy member number
          </Button>
        </div>
      </Section>
    </div>
  );
}

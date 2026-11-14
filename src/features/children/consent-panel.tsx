import { Camera, Eye, Megaphone, ShieldCheck, Telescope, Trophy } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Section } from "@/components/ds/section";
import { getCurrentGuardianId, getCurrentUser } from "@/data/repository";
import { domainServices } from "@/data/domain-services";
import type { ConsentGrantRecord, ConsentRecipient } from "@/data/consent-service-contract";
import type { GuardianDataCategory, Player } from "@/data/types";

const CONSENT_OPTIONS: Array<{
  id: string;
  icon: typeof Camera;
  title: string;
  body: string;
  purposeCode: string;
  purpose: string;
  category: GuardianDataCategory;
  recipient: ConsentRecipient;
  recipientLabel: string;
  action: ConsentGrantRecord["action"];
}> = [
  {
    id: "scouting",
    icon: Telescope,
    title: "Allow a contact request",
    body: "One synthetic scout test recipient may request contact. This does not allow profile search or viewing.",
    purposeCode: "synthetic_scout_contact",
    purpose: "Synthetic test of a scout contact request",
    category: "profile",
    recipient: { type: "scout", id: "scout-preview-001" },
    recipientLabel: "Synthetic scout recipient",
    action: "request_contact",
  },
  {
    id: "photo",
    icon: Camera,
    title: "Show photo in a competition listing",
    body: "Allow a synthetic competition preview to display a selected media item.",
    purposeCode: "synthetic_competition_photo",
    purpose: "Synthetic competition listing photo preview",
    category: "media",
    recipient: { type: "competition", id: "competition-preview-001" },
    recipientLabel: "Synthetic competition recipient",
    action: "publish",
  },
  {
    id: "stats",
    icon: Trophy,
    title: "Publish match statistics preview",
    body: "Allow a synthetic competition preview to display a minimized statistics projection.",
    purposeCode: "synthetic_competition_stats",
    purpose: "Synthetic competition statistics preview",
    category: "matches",
    recipient: { type: "competition", id: "competition-preview-001" },
    recipientLabel: "Synthetic competition recipient",
    action: "publish_stats",
  },
  {
    id: "journey",
    icon: Eye,
    title: "Share a journey preview",
    body: "Allow one synthetic organization recipient to read a source-filtered journey preview.",
    purposeCode: "synthetic_transfer_history",
    purpose: "Synthetic transfer onboarding preview",
    category: "journey",
    recipient: { type: "organization", id: "organization-preview-001" },
    recipientLabel: "Synthetic organization recipient",
    action: "read",
  },
  {
    id: "media",
    icon: Megaphone,
    title: "Publish synthetic club media preview",
    body: "Allow one synthetic organization recipient to publish a mock media asset.",
    purposeCode: "synthetic_organization_media",
    purpose: "Synthetic organization media preview",
    category: "media",
    recipient: { type: "channel", id: "media-channel-preview-001" },
    recipientLabel: "Synthetic media channel",
    action: "publish",
  },
];

/** Local mock consent controls. They do not create legal consent or notify recipients. */
export function ConsentPanel({ child }: { child: Player }) {
  const [grants, setGrants] = useState<ConsentGrantRecord[]>([]);
  const [expiresOn, setExpiresOn] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string>();
  const [error, setError] = useState("");
  const guardianId = getCurrentGuardianId();
  const actorId = getCurrentUser().footballId;
  const name = child.nickname ?? child.name;

  useEffect(() => {
    let active = true;
    if (!guardianId) {
      setLoading(false);
      setError("No synthetic guardian test account is linked to this preview.");
      return () => {
        active = false;
      };
    }
    setLoading(true);
    void domainServices.consents
      .listForGuardian({ guardianId, playerId: child.id, actorId })
      .then((result) => {
        if (!active) return;
        if (result.ok) setGrants(result.value);
        else setError(result.error.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [actorId, child.id, guardianId]);

  const findGrant = (option: (typeof CONSENT_OPTIONS)[number]) =>
    [...grants]
      .filter(
        (grant) =>
          grant.status === "active" &&
          grant.guardianId === guardianId &&
          grant.playerId === child.id &&
          grant.purposeCode === option.purposeCode &&
          grant.category === option.category &&
          grant.recipient.type === option.recipient.type &&
          grant.recipient.id === option.recipient.id &&
          grant.action === option.action &&
          Date.parse(grant.effectiveFrom) <= Date.now() &&
          Date.parse(grant.expiresAt) > Date.now(),
      )
      .sort((left, right) => right.grantedAt.localeCompare(left.grantedAt))[0];

  const toggle = async (option: (typeof CONSENT_OPTIONS)[number], value: boolean) => {
    if (!guardianId) return;
    setSavingId(option.id);
    setError("");
    try {
      if (value) {
        if (!expiresOn) {
          setError("Choose an expiry date before saving a synthetic grant.");
          return;
        }
        const expiresAt = new Date(`${expiresOn}T23:59:59.999Z`);
        const result = await domainServices.consents.grant({
          guardianId,
          playerId: child.id,
          actorId,
          purposeCode: option.purposeCode,
          purpose: option.purpose,
          category: option.category,
          recipient: option.recipient,
          action: option.action,
          expiresAt: expiresAt.toISOString(),
          reasonCode: "synthetic_preview_only",
        });
        if (!result.ok) {
          setError(result.error.message);
          return;
        }
        setGrants((current) => [...current, result.value]);
        toast.success("Synthetic preview grant saved", { description: option.recipientLabel });
      } else {
        const existing = findGrant(option);
        if (!existing) return;
        const result = await domainServices.consents.revoke({
          grantId: existing.id,
          guardianId,
          playerId: child.id,
          actorId,
          reasonCode: "synthetic_preview_revocation",
        });
        if (!result.ok) {
          setError(result.error.message);
          return;
        }
        setGrants((current) =>
          current.map((grant) => (grant.id === result.value.id ? result.value : grant)),
        );
        toast.success("Synthetic preview grant revoked", { description: option.recipientLabel });
      }
    } catch {
      setError("The local consent preview could not be saved.");
    } finally {
      setSavingId(undefined);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-4 rounded-2xl bg-ink p-5 text-ink-foreground">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-signal text-signal-foreground">
          <ShieldCheck className="size-5" />
        </span>
        <div>
          <h2 className="font-display text-lg font-semibold">
            Synthetic consent preview for {name}
          </h2>
          <p className="mt-1 text-small text-ink-muted">
            Grants are off by default and stored only in this process's mock repository. No legal
            consent is collected and no recipient is notified.
          </p>
        </div>
      </div>

      <Section
        title="Preview expiry"
        description="Each synthetic grant must have an explicit end date."
      >
        <div className="max-w-xs space-y-2">
          <Label htmlFor="consent-preview-expiry">Grant expires on</Label>
          <Input
            id="consent-preview-expiry"
            type="date"
            min={new Date().toISOString().slice(0, 10)}
            value={expiresOn}
            onChange={(event) => setExpiresOn(event.target.value)}
          />
        </div>
      </Section>

      <Section title="Privacy & consent" flush>
        <ul className="divide-y">
          {CONSENT_OPTIONS.map((option) => {
            const activeGrant = findGrant(option);
            return (
              <li key={option.id} className="flex items-start gap-4 px-5 py-4">
                <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                  <option.icon className="size-4" />
                </span>
                <label htmlFor={`consent-${option.id}`} className="min-w-0 flex-1 cursor-pointer">
                  <span className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                    {option.title}
                  </span>
                  <span className="mt-0.5 block text-small text-muted-foreground">
                    {option.body}
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {option.category} · {option.action} · {option.recipientLabel}
                    {activeGrant
                      ? ` · expires ${activeGrant.expiresAt.slice(0, 10)}`
                      : " · no active grant"}
                  </span>
                </label>
                <div className="flex items-center gap-2 pt-1">
                  <span className="hidden w-7 text-right text-small font-semibold text-muted-foreground sm:block">
                    {activeGrant ? "On" : "Off"}
                  </span>
                  <Switch
                    id={`consent-${option.id}`}
                    aria-label={option.title}
                    checked={Boolean(activeGrant)}
                    disabled={loading || savingId !== undefined || (!activeGrant && !expiresOn)}
                    onCheckedChange={(value) => void toggle(option, value)}
                  />
                </div>
              </li>
            );
          })}
        </ul>
        {loading && (
          <p className="px-5 py-3 text-small text-muted-foreground" role="status">
            Loading mock consent history
          </p>
        )}
        {error && (
          <p className="px-5 py-3 text-small text-destructive" role="alert">
            {error}
          </p>
        )}
      </Section>

      <Section
        title="Synthetic recipients"
        description="These are test recipient IDs, not real organizations or accounts."
        flush
      >
        <ul className="divide-y">
          {[
            ...new Map(
              CONSENT_OPTIONS.map((option) => [
                `${option.recipient.type}:${option.recipient.id}`,
                option.recipientLabel,
              ]),
            ).entries(),
          ].map(([key, label]) => (
            <li key={key} className="px-5 py-3 text-small text-muted-foreground">
              {label}
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

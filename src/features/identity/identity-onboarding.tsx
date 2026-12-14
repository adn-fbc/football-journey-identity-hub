import { useState, type FormEvent } from "react";
import { Fingerprint, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { PageHeader } from "@/components/ds/page-header";
import { Section } from "@/components/ds/section";
import { PersonAvatar } from "@/components/ds/avatars";
import type { RoleId } from "@/config/roles";
import { FootballRoleList, IdentityRolePicker } from "./identity-roles";
import {
  SIGN_IN_UNAVAILABLE_MESSAGE,
  SYNTHETIC_ADULT_TEST_PLAYER,
  validatePreviewRoles,
  validateSyntheticAdultTestEmail,
  type OnboardingValidationError,
} from "./identity-onboarding-model";

const STEPS = [
  "Welcome",
  "Account registration",
  "Player identity",
  "Roles",
  "Profile",
  "Preview status",
] as const;

export function IdentityOnboarding() {
  const [step, setStep] = useState(0);
  const [accountMode, setAccountMode] = useState<"signup" | "signin">("signup");
  const [email, setEmail] = useState("");
  const [roles, setRoles] = useState<RoleId[]>(["player"]);
  const [error, setError] = useState<OnboardingValidationError | { message: string }>();

  const continueFlow = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(undefined);

    if (step === 1) {
      const emailError = validateSyntheticAdultTestEmail(email);
      if (emailError) {
        setError(emailError);
        return;
      }
      setEmail("");
      if (accountMode === "signin") {
        setError({ message: SIGN_IN_UNAVAILABLE_MESSAGE });
        return;
      }
    }

    if (step === 3) {
      const rolesError = validatePreviewRoles(roles);
      if (rolesError) {
        setError(rolesError);
        return;
      }
    }
    setStep((current) => Math.min(current + 1, STEPS.length - 1));
  };

  const goBack = () => {
    setError(undefined);
    setStep((current) => Math.max(current - 1, 0));
  };

  const restart = () => {
    setStep(0);
    setAccountMode("signup");
    setEmail("");
    setRoles(["player"]);
    setError(undefined);
  };
  const errorField = error && "field" in error ? error.field : undefined;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Identity preview"
        title="Identity setup preview"
        description="Preview account and player identity states. This flow creates no account or Football ID."
      />

      {step < STEPS.length - 1 ? (
        <Section
          title={step === 0 ? "Welcome to Football ID" : STEPS[step]}
          description={
            step === 0
              ? "One person. One identity. Every football role and relationship in one place."
              : undefined
          }
        >
          {step > 0 && (
            <div className="mb-6 space-y-2">
              <div className="flex items-center justify-between text-small">
                <span className="font-semibold">
                  Step {step} of {STEPS.length - 1}
                </span>
                <span className="text-muted-foreground">{STEPS[step]}</span>
              </div>
              <Progress
                value={(step / (STEPS.length - 1)) * 100}
                aria-label={`Step ${step} of ${STEPS.length - 1}`}
              />
            </div>
          )}

          <form
            aria-label="Account registration preview"
            onSubmit={continueFlow}
            className="space-y-5"
          >
            {step === 0 && (
              <div className="max-w-2xl space-y-4">
                <div className="grid size-12 place-items-center rounded-xl bg-ink text-signal">
                  <Fingerprint className="size-6" />
                </div>
                <h2 className="text-h2">The player owns the journey.</h2>
                <p className="text-body text-muted-foreground">
                  Account access, a Player record, verification, and Football ID issuance are
                  separate operations. This screen previews their states without performing them.
                </p>
                <div className="flex items-start gap-3 rounded-lg bg-muted/50 p-4 text-small text-muted-foreground">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
                  <span>
                    Only synthetic adult test data is shown. No credentials, identity documents, or
                    child-player registration are accepted by this preview.
                  </span>
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="max-w-md space-y-5">
                <div
                  className="inline-flex rounded-lg border bg-muted/40 p-1"
                  role="group"
                  aria-label="Account action"
                >
                  <button
                    type="button"
                    aria-pressed={accountMode === "signup"}
                    onClick={() => {
                      setAccountMode("signup");
                      setError(undefined);
                    }}
                    className={`rounded-md px-3 py-1.5 text-small font-semibold ${accountMode === "signup" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}
                  >
                    Create account preview
                  </button>
                  <button
                    type="button"
                    aria-pressed={accountMode === "signin"}
                    onClick={() => {
                      setAccountMode("signin");
                      setError(undefined);
                    }}
                    className={`rounded-md px-3 py-1.5 text-small font-semibold ${accountMode === "signin" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}
                  >
                    Sign in
                  </button>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="identity-email">Synthetic adult test email</Label>
                  <Input
                    id="identity-email"
                    type="email"
                    autoComplete="off"
                    required
                    value={email}
                    aria-invalid={errorField === "email"}
                    aria-describedby={
                      errorField === "email"
                        ? "account-preview-note onboarding-error"
                        : "account-preview-note"
                    }
                    onChange={(event) => {
                      setEmail(event.target.value);
                      setError(undefined);
                    }}
                    placeholder="adult.test@example.invalid"
                  />
                </div>
                <p id="account-preview-note" className="text-small text-muted-foreground">
                  No Auth provider is connected. No account is registered or linked, and no password
                  is requested or stored. Sign-in cannot check an existing account.
                </p>
              </div>
            )}

            {step === 2 && (
              <div className="max-w-lg space-y-4" aria-label="Synthetic Player identity preview">
                <div className="flex items-center gap-4">
                  <PersonAvatar name={SYNTHETIC_ADULT_TEST_PLAYER.name} size="lg" />
                  <div className="min-w-0">
                    <h2 className="text-h2">{SYNTHETIC_ADULT_TEST_PLAYER.name}</h2>
                    <p className="text-small text-muted-foreground">
                      Birth year {SYNTHETIC_ADULT_TEST_PLAYER.birthYear} · synthetic adult fixture
                    </p>
                  </div>
                </div>
                <p className="text-small text-muted-foreground">
                  This is a fixed preview fixture. No Player record is created, and no child
                  identity or personal data can be entered here.
                </p>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <p className="text-small text-muted-foreground">
                  Choose roles for display in this preview only. No account role or access grant is
                  assigned.
                </p>
                <IdentityRolePicker value={roles} onChange={setRoles} />
              </div>
            )}

            {step === 4 && (
              <div className="max-w-lg space-y-4">
                <h2 className="text-h2">{SYNTHETIC_ADULT_TEST_PLAYER.name}</h2>
                <p className="text-small text-muted-foreground">
                  Synthetic profile preview only. No profile fields are saved.
                </p>
                <div>
                  <div className="mb-2 text-label text-muted-foreground">Preview roles</div>
                  <FootballRoleList roles={roles} />
                </div>
              </div>
            )}

            {error && (
              <p
                id="onboarding-error"
                role="alert"
                aria-live="polite"
                className="text-small font-medium text-destructive"
              >
                {error.message}
              </p>
            )}

            <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-between">
              {step > 0 ? (
                <Button type="button" variant="ghost" onClick={goBack}>
                  Back
                </Button>
              ) : (
                <span />
              )}
              <Button
                type={step === 0 ? "button" : "submit"}
                onClick={step === 0 ? () => setStep(1) : undefined}
              >
                {step === 0
                  ? "Get started"
                  : step === 1 && accountMode === "signin"
                    ? "Check sign-in status"
                    : step === STEPS.length - 2
                      ? "Review preview status"
                      : "Continue"}
              </Button>
            </div>
          </form>
        </Section>
      ) : (
        <div className="space-y-6">
          <Section
            title="Identity lifecycle status"
            description="This is a local display fixture. No account or Player identity was created."
          >
            <dl className="grid gap-3 sm:grid-cols-2">
              {[
                ["Account registration", "Not performed"],
                ["Player identity creation", "Synthetic preview only; not saved"],
                ["Football ID issuance", "Not issued"],
                ["Identity verification", "Not started"],
                ["Duplicate/conflict check", "Not run; no registry lookup"],
              ].map(([label, status]) => (
                <div key={label} className="rounded-lg border p-4">
                  <dt className="text-label text-muted-foreground">{label}</dt>
                  <dd className="mt-1 text-sm font-semibold">{status}</dd>
                </div>
              ))}
            </dl>
          </Section>

          <div className="grid gap-6 lg:grid-cols-3">
            <Section
              title="Synthetic adult profile"
              description="A fixed fixture for preview only."
            >
              <div className="flex items-center gap-3">
                <PersonAvatar name={SYNTHETIC_ADULT_TEST_PLAYER.name} size="md" />
                <div>
                  <div className="text-sm font-semibold">{SYNTHETIC_ADULT_TEST_PLAYER.name}</div>
                  <div className="text-small text-muted-foreground">
                    Birth year {SYNTHETIC_ADULT_TEST_PLAYER.birthYear}
                  </div>
                </div>
              </div>
            </Section>
            <Section title="Football roles" description="Selected for display only.">
              <FootballRoleList roles={roles} />
            </Section>
            <Section title="Organization relationships" description="No affiliation was created.">
              <p className="text-small text-muted-foreground">None</p>
            </Section>
          </div>

          <div className="flex justify-end">
            <Button variant="outline" onClick={restart}>
              Restart preview
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

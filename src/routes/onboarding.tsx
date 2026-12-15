import { createFileRoute } from "@tanstack/react-router";
import { RoleOnboardingDashboard } from "@/features/onboarding/role-onboarding-dashboard";

export const Route = createFileRoute("/onboarding")({
  component: OnboardingRoute,
  head: () => ({
    meta: [
      { title: "Onboarding peran · Football ID" },
      {
        name: "description",
        content: "Lengkapi identitas dan pengajuan role sebelum membuka workspace.",
      },
    ],
  }),
});

function OnboardingRoute() {
  return <RoleOnboardingDashboard />;
}

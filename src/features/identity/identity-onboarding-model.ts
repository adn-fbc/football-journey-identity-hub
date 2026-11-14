import type { RoleId } from "@/config/roles";

export type AccountMode = "signup" | "signin";
export type OnboardingErrorField = "email" | "roles";

export interface OnboardingValidationError {
  field: OnboardingErrorField;
  message: string;
}

export const SYNTHETIC_ADULT_TEST_PLAYER = {
  name: "Adult Test Player",
  birthYear: 1990,
} as const;

export function validateSyntheticAdultTestEmail(
  email: string,
): OnboardingValidationError | undefined {
  const normalizedEmail = email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return { field: "email", message: "Enter a valid synthetic test email address." };
  }
  if (!normalizedEmail.toLowerCase().endsWith(".invalid")) {
    return { field: "email", message: "Use a synthetic adult test address ending in .invalid." };
  }
  return undefined;
}

export function validatePreviewRoles(roles: RoleId[]): OnboardingValidationError | undefined {
  return roles.length
    ? undefined
    : { field: "roles", message: "Choose at least one role for this local preview." };
}

export const SIGN_IN_UNAVAILABLE_MESSAGE =
  "Sign-in is unavailable in this preview. No account was looked up, authenticated, or linked.";

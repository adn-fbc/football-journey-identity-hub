import { describe, expect, it } from "vitest";
import {
  SIGN_IN_UNAVAILABLE_MESSAGE,
  SYNTHETIC_ADULT_TEST_PLAYER,
  validatePreviewRoles,
  validateSyntheticAdultTestEmail,
} from "@/features/identity/identity-onboarding-model";

describe("identity onboarding preview validation", () => {
  it("accepts only syntactically valid synthetic email addresses", () => {
    expect(validateSyntheticAdultTestEmail(" adult.test@example.invalid ")).toBeUndefined();
    expect(validateSyntheticAdultTestEmail("not-an-email")?.field).toBe("email");
    expect(validateSyntheticAdultTestEmail("adult@example.com")?.message).toContain(".invalid");
  });

  it("requires a role selection without changing application role state", () => {
    expect(validatePreviewRoles([])).toMatchObject({ field: "roles" });
    expect(validatePreviewRoles(["player"])).toBeUndefined();
  });

  it("uses a fixed synthetic adult profile and reports sign-in as unavailable", () => {
    expect(SYNTHETIC_ADULT_TEST_PLAYER).toEqual({ name: "Adult Test Player", birthYear: 1990 });
    expect(SIGN_IN_UNAVAILABLE_MESSAGE).toContain("No account was looked up");
  });
});

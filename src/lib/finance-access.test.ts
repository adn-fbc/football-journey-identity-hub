import { describe, expect, it } from "vitest";
import { canAccessFinance, canManageFinance, canViewGuardianFinance } from "@/lib/finance-access";

describe("finance access", () => {
  it("allows only organization admins and parents to open financial views", () => {
    expect(canAccessFinance("org_admin")).toBe(true);
    expect(canAccessFinance("parent")).toBe(true);
    expect(canAccessFinance("coach")).toBe(false);
    expect(canAccessFinance("player")).toBe(false);
    expect(canAccessFinance("referee")).toBe(false);
    expect(canAccessFinance("scout")).toBe(false);
    expect(canAccessFinance("competition_organizer")).toBe(false);
    expect(canAccessFinance("association")).toBe(false);
  });

  it("separates organization management from guardian invoice viewing", () => {
    expect(canManageFinance("org_admin")).toBe(true);
    expect(canManageFinance("parent")).toBe(false);
    expect(canViewGuardianFinance("parent")).toBe(true);
    expect(canViewGuardianFinance("org_admin")).toBe(false);
    expect(canViewGuardianFinance("coach")).toBe(false);
  });
});

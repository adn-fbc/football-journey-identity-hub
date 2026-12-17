import { describe, expect, it } from "vitest";
import { canManageFederation, canViewFederation } from "./federation-access";

describe("federation access", () => {
  it("allows association officials and competition organizers to manage the registry", () => {
    expect(canManageFederation("association")).toBe(true);
    expect(canManageFederation("competition_organizer")).toBe(true);
  });

  it("keeps other roles read-only while allowing registry visibility", () => {
    for (const role of ["player", "parent", "coach", "org_admin", "referee", "scout"] as const) {
      expect(canViewFederation(role), role).toBe(true);
      expect(canManageFederation(role), role).toBe(false);
    }
  });
});

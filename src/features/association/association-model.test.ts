import { describe, expect, it } from "vitest";
import { listRegistrations } from "@/data/association-repository";
import { approveRegistration, registrationState, submitRenewal } from "./association-model";

const TODAY = "2027-02-14";
const reg = (id: string) => listRegistrations().find((r) => r.id === id)!;

describe("association registrations", () => {
  it("shows registered with validity when approved and more than 60 days remain", () => {
    expect(registrationState(reg("reg-phinisi"), TODAY)).toBe("registered");
  });
  it("prompts renewal within 60 days of the validity end", () => {
    expect(registrationState(reg("reg-garuda"), TODAY)).toBe("expiring");
  });
  it("shows expired once the validity end date has passed", () => {
    expect(registrationState(reg("reg-alpha"), TODAY)).toBe("expired");
  });
  it("approval sets one year of validity and records approver and time", () => {
    const { registration, entry } = approveRegistration(reg("reg-gowa"), "Official A", "2027-02-14T09:00:00", "Gowa Football Academy");
    expect(registration.validTo).toBe("2028-02-14");
    expect(registration.decidedBy).toBe("Official A");
    expect(registration.decidedAt).toBe("2027-02-14T09:00:00");
    expect(entry.actor).toBe("Official A");
    expect(registrationState(registration, TODAY)).toBe("registered");
  });
  it("a submitted renewal waits for review", () => {
    expect(registrationState(submitRenewal(reg("reg-garuda"), "2027-02-14T09:00:00"), TODAY)).toBe("pending");
  });
});

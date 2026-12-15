import { describe, expect, it } from "vitest";
import { getAgeOnDate, getRequiredDocuments } from "./role-onboarding-model";

const AS_OF = new Date("2026-12-15T00:00:00.000Z");

describe("role onboarding requirements", () => {
  it("uses the under-18 boundary on the exact eighteenth birthday", () => {
    expect(getAgeOnDate("2008-12-15", AS_OF)).toBe(18);
    expect(getAgeOnDate("2008-12-16", AS_OF)).toBe(17);
  });

  it("requires birth, family, and education documents for a minor player", () => {
    expect(
      getRequiredDocuments("player", "2012-01-01", AS_OF, "1980-01-01").map(({ kind }) => kind),
    ).toEqual(["ktp", "birth_certificate", "family_card", "education_record"]);
  });

  it("requires KTP for an adult player and adds role credentials where needed", () => {
    expect(getRequiredDocuments("player", "2000-01-01", AS_OF).map(({ kind }) => kind)).toEqual([
      "ktp",
    ]);
    expect(getRequiredDocuments("coach", "1990-01-01", AS_OF).map(({ kind }) => kind)).toEqual([
      "ktp",
      "coach_license",
    ]);
  });

  it("requires adult account KTP plus child documents when a guardian links a minor", () => {
    expect(
      getRequiredDocuments("parent", "1980-01-01", AS_OF, "1980-01-01", true).map(
        ({ kind }) => kind,
      ),
    ).toEqual(["ktp", "birth_certificate", "family_card", "education_record"]);
  });

  it("does not offer association as a self-service role application", () => {
    expect(
      getRequiredDocuments("association", "1990-01-01", AS_OF).map(({ kind }) => kind),
    ).toEqual(["ktp"]);
  });

  it("rejects malformed or future dates as unknown age", () => {
    expect(getAgeOnDate("not-a-date", AS_OF)).toBeUndefined();
    expect(getAgeOnDate("2027-01-01", AS_OF)).toBeUndefined();
  });
});

import { describe, expect, it } from "vitest";
import {
  createOrganizationDuplicateKey,
  getRegistrationDocumentRequirements,
  validateBoardMembers,
} from "./registration-model";

describe("organization registration requirements", () => {
  it("requires legal registration evidence for a legal entity", () => {
    expect(getRegistrationDocumentRequirements("legal_entity").map(({ kind }) => kind)).toEqual([
      "legal_registration",
      "organization_authority",
    ]);
  });

  it("does not claim community groups are legal entities", () => {
    expect(getRegistrationDocumentRequirements("community").map(({ kind }) => kind)).toEqual([
      "organization_authority",
      "board_resolution",
      "operational_evidence",
    ]);
  });

  it("normalizes punctuation and casing when comparing duplicate candidates", () => {
    expect(
      createOrganizationDuplicateKey({
        name: "SSB Garuda-Makassar",
        city: "Makassar",
        province: "Sulawesi Selatan",
      }),
    ).toBe(
      createOrganizationDuplicateKey({
        name: "ssb garuda makassar",
        city: "MAKASSAR",
        province: "Sulawesi Selatan",
      }),
    );
  });

  it("requires a complete board and unique positions", () => {
    expect(validateBoardMembers([], 2026)).toContain("minimal satu");
    expect(
      validateBoardMembers(
        [
          { fullName: "Nama Satu", position: "Ketua", termStart: 2025, termEnd: 2028 },
          { fullName: "Nama Dua", position: "ketua", termStart: 2025, termEnd: 2028 },
        ],
        2026,
      ),
    ).toContain("berbeda");
  });
});

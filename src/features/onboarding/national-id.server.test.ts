import { describe, expect, it } from "vitest";
import {
  getNationalIdKeyMaterial,
  maskNationalId,
  normalizeNationalId,
  protectNationalId,
} from "./national-id.server";

const KEY_MATERIAL = {
  encryptionKey: "11".repeat(32),
  fingerprintKey: "22".repeat(32),
};

describe("national ID protection", () => {
  it("encrypts raw NIK with a fresh nonce and creates a stable keyed fingerprint", async () => {
    const first = await protectNationalId("1111111111111111", KEY_MATERIAL);
    const second = await protectNationalId("1111111111111111", KEY_MATERIAL);

    expect(first.ciphertext).not.toContain("1111111111111111");
    expect(first.ciphertext).not.toBe(second.ciphertext);
    expect(first.fingerprint).toBe(second.fingerprint);
    expect(first.fingerprint).toMatch(/^[0-9a-f]{64}$/);
  });

  it("requires a 16-digit NIK and masks all but the last four digits", () => {
    expect(normalizeNationalId("1111111111111111")).toBe("1111111111111111");
    expect(maskNationalId("1111111111111111")).toBe("************1111");
    expect(() => normalizeNationalId("12345")).toThrow("16 angka");
  });

  it("fails closed when server-only key material is missing or malformed", () => {
    expect(() => getNationalIdKeyMaterial({})).toThrow("not configured");
    expect(() =>
      protectNationalId("1111111111111111", {
        encryptionKey: "invalid",
        fingerprintKey: KEY_MATERIAL.fingerprintKey,
      }),
    ).rejects.toThrow("NIK_ENCRYPTION_KEY");
  });
});

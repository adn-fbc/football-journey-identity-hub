import { describe, expect, it } from "vitest";
import { createAuthCallbackUrl, safeAuthReturnTo } from "./auth-redirect";

describe("authentication redirects", () => {
  it("creates a callback URL that preserves an internal destination", () => {
    expect(createAuthCallbackUrl("https://football.example", "/players?id=1#profile")).toBe(
      "https://football.example/auth/callback?next=%2Fplayers%3Fid%3D1%23profile",
    );
  });

  it("marks password recovery callbacks explicitly", () => {
    expect(createAuthCallbackUrl("https://football.example", "/settings", "recovery")).toBe(
      "https://football.example/auth/callback?next=%2Fsettings&mode=recovery",
    );
  });

  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/auth/callback?next=/players",
  ])("falls back to the overview for unsafe destination %s", (candidate) => {
    expect(safeAuthReturnTo(candidate, "https://football.example")).toBe("/");
  });

  it("preserves a safe relative path, query, and fragment", () => {
    expect(safeAuthReturnTo("/schedule?view=week#today", "https://football.example")).toBe(
      "/schedule?view=week#today",
    );
  });
});

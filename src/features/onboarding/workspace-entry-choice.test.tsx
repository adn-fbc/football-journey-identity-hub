import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { WorkspaceEntryChoice } from "./workspace-entry-choice";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
}));

describe("workspace entry choice", () => {
  it("keeps role and organization registration as separate routes", () => {
    render(<WorkspaceEntryChoice />);

    expect(screen.getByRole("link", { name: "Lanjutkan pendaftaran peran" })).toHaveAttribute(
      "href",
      "/onboarding",
    );
    expect(screen.getByRole("link", { name: "Daftarkan organisasi" })).toHaveAttribute(
      "href",
      "/organization-registration",
    );
  });
});

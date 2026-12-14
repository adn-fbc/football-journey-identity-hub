import React, { useEffect } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Route } from "@/routes/football-id";
import { RoleProvider, useRole } from "@/lib/role-context";
import type { OfficialRole } from "@/features/identity/official-profile-model";

vi.mock("@tanstack/react-router", async () => {
  const actual =
    await vi.importActual<typeof import("@tanstack/react-router")>("@tanstack/react-router");
  return { ...actual, useNavigate: () => vi.fn() };
});

const routeComponent = Route.options.component;

function OfficialRoleHarness({ role }: { role: OfficialRole }) {
  const { setRole } = useRole();
  useEffect(() => setRole(role), [role, setRole]);
  return React.createElement(routeComponent!);
}

describe("/football-id official profiles", () => {
  it.each([
    ["referee", "Ahmad Fauzi"],
    ["scout", "Bambang Pamungkas"],
    ["competition_organizer", "Daeng Rahmat"],
    ["association", "H. Baso Amir"],
  ] as const)("renders the credential passport and verifier for %s", async (role, name) => {
    render(
      <RoleProvider>
        <OfficialRoleHarness role={role} />
      </RoleProvider>,
    );

    expect((await screen.findAllByText(name)).length).toBeGreaterThan(0);
    expect(screen.getByText("Official License & Accreditation")).toBeInTheDocument();
    expect(screen.getByText("Current Assignments & Events")).toBeInTheDocument();
    expect(screen.getByText("Field Identity & Eligibility Verifier")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /verifikasi pemain/i })).toBeInTheDocument();
  });
});

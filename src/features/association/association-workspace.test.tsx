import type { ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mobileModulesForRole, modulesForRole } from "@/config/modules";
import { IdentityRolePicker } from "@/features/identity/identity-roles";
import { AssociationWorkspace } from "@/features/association/association-workspace";

const mocks = vi.hoisted(() => ({ role: "association" as string }));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
}));

vi.mock("@/lib/role-context", () => ({
  useRole: () => ({ role: mocks.role, ready: true }),
}));

vi.mock("@/features/organization-registration/organization-registration-review-page", () => ({
  OrganizationRegistrationReviewPage: () => <div>Database registration queue</div>,
}));

vi.mock("@/features/association/association-sanctioning-panel", () => ({
  AssociationSanctioningPanel: () => <div>Database sanctioning workflow</div>,
}));

describe("AssociationWorkspace", () => {
  beforeEach(() => {
    mocks.role = "association";
  });

  it("routes officials to database-backed registration and sanctioning workflows", () => {
    render(<AssociationWorkspace />);

    expect(screen.getByText("Database registration queue")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Organization registrations" })).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Competition sanctioning" }), {
      button: 0,
    });
    expect(screen.getByText("Database sanctioning workflow")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Role applications" })).toHaveAttribute(
      "href",
      "/association/role-applications",
    );
  });

  it("limits organizers to their database-backed sanctioning workflow", () => {
    mocks.role = "competition_organizer";
    render(<AssociationWorkspace />);

    expect(screen.getByText("Database sanctioning workflow")).toBeInTheDocument();
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
  });

  it("links organization admins to their real registration application", () => {
    mocks.role = "org_admin";
    render(<AssociationWorkspace />);

    expect(screen.getByRole("link", { name: "Open registration" })).toHaveAttribute(
      "href",
      "/organization-registration",
    );
  });

  it("keeps Association out of self-selected identity roles", () => {
    render(<IdentityRolePicker value={[]} onChange={() => {}} />);
    expect(screen.queryByText("Association")).not.toBeInTheDocument();
  });

  it("keeps association access scoped to its role-specific modules", () => {
    const moduleIds = modulesForRole("association").map(({ id }) => id);
    expect(moduleIds).toContain("association");
    expect(moduleIds).not.toContain("overview");
    expect(moduleIds).not.toContain("players");
    expect(mobileModulesForRole("association")[0]?.id).toBe("association");
  });
});

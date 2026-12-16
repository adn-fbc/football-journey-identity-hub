import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WorkspaceEntryChoice } from "./workspace-entry-choice";
import { OrganizationRegistrationStatus } from "../organization-registration/organization-registration-status";

const mocks = vi.hoisted(() => ({
  getDashboard: vi.fn(),
  getRoleApplications: vi.fn(),
  refreshAccess: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
  useNavigate: () => vi.fn(),
}));

vi.mock("@/features/organization-registration/organization-registration.server", () => ({
  getMyOrganizationRegistrationApplicationsServerFn: mocks.getDashboard,
}));

vi.mock("./onboarding.server", () => ({
  getMyRoleApplicationStatusesServerFn: mocks.getRoleApplications,
}));

vi.mock("@/lib/role-context", () => ({
  useRole: () => ({ availableRoles: [], refreshAccess: mocks.refreshAccess }),
}));

beforeEach(() => {
  mocks.getDashboard.mockReset();
  mocks.getDashboard.mockResolvedValue({
    applications: [],
    pendingAdminAssignments: [],
    workspaces: [],
  });
  mocks.getRoleApplications.mockReset();
  mocks.getRoleApplications.mockResolvedValue({ applications: [] });
  mocks.refreshAccess.mockReset();
  mocks.refreshAccess.mockResolvedValue(undefined);
});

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

  it("handles a partial dashboard response without crashing", async () => {
    mocks.getDashboard.mockResolvedValue({
      applications: undefined,
      pendingAdminAssignments: null,
      workspaces: undefined,
    });

    render(<WorkspaceEntryChoice />);

    expect(await screen.findByRole("link", { name: "Daftarkan organisasi" })).toHaveAttribute(
      "href",
      "/organization-registration",
    );
  });

  it("shows organization review status in the unassigned workspace", async () => {
    mocks.getDashboard.mockResolvedValue({
      applications: [
        {
          id: "application-1",
          organization_name: "SSB Garuda",
          org_type: "SSB",
          legal_form: "community",
          status: "in_review",
          review_note: "Dokumen sedang diperiksa.",
        },
      ],
      pendingAdminAssignments: [],
      workspaces: [],
    });

    render(<WorkspaceEntryChoice />);

    expect(await screen.findByText("Status pendaftaran organisasi")).toBeInTheDocument();
    expect(screen.getByText("SSB Garuda")).toBeInTheDocument();
    expect(screen.getByText("Sedang diperiksa")).toBeInTheDocument();
    expect(screen.getByText("Catatan: Dokumen sedang diperiksa.")).toBeInTheDocument();
  });

  it("shows role application review status beside organization registration status", async () => {
    mocks.getRoleApplications.mockResolvedValue({
      applications: [
        {
          id: "role-application-1",
          requested_role: "coach",
          status: "in_review",
          review_note: "Sertifikat sedang diperiksa.",
        },
      ],
    });

    render(<WorkspaceEntryChoice />);

    expect(await screen.findByText("Status pendaftaran peran")).toBeInTheDocument();
    expect(screen.getByText("Pelatih")).toBeInTheDocument();
    expect(screen.getByText("Sedang ditinjau")).toBeInTheDocument();
    expect(screen.getByText("Catatan: Sertifikat sedang diperiksa.")).toBeInTheDocument();
  });

  it("keeps organization status visible when role status cannot be loaded", async () => {
    mocks.getDashboard.mockResolvedValue({
      applications: [
        {
          id: "organization-application-1",
          organization_name: "SSB Garuda",
          org_type: "SSB",
          legal_form: "community",
          status: "submitted",
        },
      ],
      pendingAdminAssignments: [],
      workspaces: [],
    });
    mocks.getRoleApplications.mockRejectedValue(new Error("unavailable"));

    render(<WorkspaceEntryChoice />);

    expect(await screen.findByText("SSB Garuda")).toBeInTheDocument();
    expect(screen.getByText("Status pendaftaran peran tidak dapat dimuat.")).toBeInTheDocument();
  });

  it("provides direct sign-out and a support section", async () => {
    render(<WorkspaceEntryChoice />);

    expect(await screen.findByRole("button", { name: "Keluar" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Bantuan validasi" })).toBeInTheDocument();
  });

  it("shows pending nominee status without an acceptance action", async () => {
    mocks.getDashboard.mockResolvedValue({
      applications: [],
      pendingAdminAssignments: [
        {
          id: "application-2",
          organization_name: "Akademi Garuda",
          status: "in_review",
        },
      ],
      workspaces: [],
    });

    render(<WorkspaceEntryChoice />);

    expect(await screen.findByText("Penunjukan admin organisasi")).toBeInTheDocument();
    expect(screen.getByText("Akademi Garuda")).toBeInTheDocument();
    expect(screen.getByText("Sedang diperiksa")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Terima penunjukan" })).not.toBeInTheDocument();
  });

  it("offers the nominee acceptance route after organization approval", async () => {
    mocks.getDashboard.mockResolvedValue({
      applications: [],
      pendingAdminAssignments: [
        {
          id: "application-3",
          organization_name: "Akademi Garuda",
          status: "approved",
        },
      ],
      workspaces: [],
    });

    render(<WorkspaceEntryChoice />);

    expect(await screen.findByText("Disetujui, menunggu penerimaan Anda")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Terima penunjukan" })).toHaveAttribute(
      "href",
      "/organization-registration",
    );
  });

  it("shows organization registration status for accounts with another assigned role", async () => {
    mocks.getDashboard.mockResolvedValue({
      applications: [
        {
          id: "application-4",
          organization_name: "SSB Garuda",
          org_type: "SSB",
          legal_form: "community",
          status: "submitted",
          adminAssignmentStatus: "reserved",
          review_note: null,
          organization_id: null,
        },
      ],
      pendingAdminAssignments: [],
      workspaces: [],
    });

    render(<OrganizationRegistrationStatus />);

    expect(await screen.findByText("SSB Garuda")).toBeInTheDocument();
    expect(screen.getByText(/Menunggu pemeriksaan/)).toBeInTheDocument();
  });

  it("shows active organization workspaces and refreshes the assigned role", async () => {
    mocks.getDashboard.mockResolvedValue({
      applications: [],
      pendingAdminAssignments: [],
      workspaces: [
        {
          id: "organization-1",
          name: "SSB Garuda",
          short_name: "Garuda",
          org_type: "SSB",
          city: "Bandung",
          province: "Jawa Barat",
          roleTitle: "Primary Organization Admin",
          isPrimaryAdmin: true,
        },
      ],
    });

    render(<WorkspaceEntryChoice />);

    expect(await screen.findByText("SSB Garuda")).toBeInTheDocument();
    expect(mocks.refreshAccess).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("link", { name: "Buka workspace" })).toHaveAttribute(
      "href",
      "/organization-workspace/$orgId",
    );
  });
});

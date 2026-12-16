import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OrganizationRegistrationPage } from "./organization-registration-page";

const mocks = vi.hoisted(() => ({
  getDashboard: vi.fn(),
  getProvinces: vi.fn(),
  getRegencies: vi.fn(),
  navigate: vi.fn(),
  submitApplication: vi.fn(),
  availableRoles: [] as string[],
}));

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mocks.navigate,
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => (
    <a href={to}>{children}</a>
  ),
}));

vi.mock("@/lib/role-context", () => ({
  useRole: () => ({ availableRoles: mocks.availableRoles, refreshAccess: vi.fn() }),
}));

vi.mock("./organization-registration.server", () => ({
  acceptOrganizationAdminAssignmentServerFn: vi.fn(),
  createOrganizationRegistrationDraftServerFn: vi.fn(),
  getMyOrganizationRegistrationApplicationsServerFn: mocks.getDashboard,
  submitOrganizationRegistrationServerFn: mocks.submitApplication,
  uploadOrganizationRegistrationDocumentServerFn: vi.fn(),
}));

vi.mock("./indonesian-regions", () => ({
  getIndonesianProvinces: mocks.getProvinces,
  getIndonesianRegencies: mocks.getRegencies,
}));

beforeEach(() => {
  mocks.availableRoles = [];
  mocks.getDashboard.mockReset();
  mocks.getDashboard.mockResolvedValue({ applications: [], workspaces: [] });
  mocks.navigate.mockReset();
  mocks.submitApplication.mockReset();
  mocks.getProvinces.mockReset();
  mocks.getProvinces.mockResolvedValue([{ id: "32", name: "Jawa Barat" }]);
  mocks.getRegencies.mockReset();
  mocks.getRegencies.mockResolvedValue([{ id: "32.73", name: "Kota Bandung" }]);
});

describe("organization registration dashboard", () => {
  it("only offers association-assisted submission to association users", async () => {
    const { rerender } = render(<OrganizationRegistrationPage />);

    await screen.findByLabelText("Cara pengajuan");
    expect(
      screen.queryByRole("option", { name: "Admin asosiasi/federasi mendaftarkan" }),
    ).not.toBeInTheDocument();

    mocks.availableRoles = ["association"];
    rerender(<OrganizationRegistrationPage />);
    expect(
      screen.getByRole("option", { name: "Admin asosiasi/federasi mendaftarkan" }),
    ).toBeInTheDocument();
  });

  it("renders when optional dashboard collections are missing", async () => {
    mocks.getDashboard.mockResolvedValue({ applications: [], workspaces: [] });

    render(<OrganizationRegistrationPage />);

    expect(
      await screen.findByRole("heading", { name: "Daftarkan SSB, Club, atau Akademi" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("updates board-member fields from input events", async () => {
    render(<OrganizationRegistrationPage />);

    const fullNameInput = await screen.findByLabelText("Nama lengkap");
    fireEvent.change(fullNameInput, { target: { value: "Ayu Putri" } });

    expect(fullNameInput).toHaveValue("Ayu Putri");
  });

  it("loads city and regency options for the selected province", async () => {
    render(<OrganizationRegistrationPage />);

    const provinceSelect = await screen.findByLabelText("Provinsi");
    await screen.findByRole("option", { name: "Jawa Barat" });
    fireEvent.change(provinceSelect, { target: { value: "32" } });

    const regencyOption = await screen.findByRole("option", { name: "Kota Bandung" });
    expect(regencyOption).toBeInTheDocument();
    expect(mocks.getRegencies).toHaveBeenCalledWith("32");

    const citySelect = screen.getByLabelText("Kota/Kabupaten");
    fireEvent.change(citySelect, { target: { value: "Kota Bandung" } });
    expect(citySelect).toHaveValue("Kota Bandung");
  });

  it("keeps registration status available when workspace access cannot be checked", async () => {
    mocks.getDashboard.mockResolvedValue({
      applications: [],
      documents: [],
      pendingAdminAssignments: [],
      workspaces: [],
      workspaceLoadError: true,
    });

    render(<OrganizationRegistrationPage />);

    expect(
      await screen.findByRole("heading", { name: "Daftarkan SSB, Club, atau Akademi" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Status pendaftaran tersedia, tetapi akses workspace/),
    ).toBeInTheDocument();
  });

  it("returns to the account workspace after successful organization submission", async () => {
    const application = {
      id: "application-1",
      organization_name: "SSB Garuda",
      org_type: "SSB",
      legal_form: "community",
      status: "draft",
      adminAssignmentStatus: "reserved",
      duplicate_review_status: "pending",
      review_note: null,
      nominee_email: "admin@example.test",
      created_at: "2026-12-16T00:00:00Z",
      submitted_at: null,
      organization_id: null,
    };
    const documents = ["organization_authority", "board_resolution", "operational_evidence"].map(
      (documentKind, index) => ({
        id: `document-${index}`,
        application_id: application.id,
        document_kind: documentKind,
        file_name: `${documentKind}.pdf`,
        status: "verified",
        review_note: null,
        uploaded_at: "2026-12-16T00:00:00Z",
      }),
    );
    mocks.getDashboard
      .mockResolvedValueOnce({
        applications: [application],
        documents,
        pendingAdminAssignments: [],
        workspaces: [],
      })
      .mockResolvedValueOnce({
        applications: [{ ...application, status: "submitted" }],
        documents,
        pendingAdminAssignments: [],
        workspaces: [],
      });
    mocks.submitApplication.mockResolvedValue({ submitted: true, missingDocuments: [] });

    render(<OrganizationRegistrationPage />);

    fireEvent.click(await screen.findByRole("button", { name: /Kirim ke validator/ }));

    expect(
      await screen.findByRole("heading", { name: "Daftarkan SSB, Club, atau Akademi" }),
    ).toBeInTheDocument();
    expect(mocks.submitApplication).toHaveBeenCalledWith({
      data: { applicationId: application.id },
    });
    expect(mocks.navigate).toHaveBeenCalledWith({ to: "/" });
  });
});

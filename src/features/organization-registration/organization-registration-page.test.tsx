import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OrganizationRegistrationPage } from "./organization-registration-page";

const mocks = vi.hoisted(() => ({
  getDashboard: vi.fn(),
  getProvinces: vi.fn(),
  getRegencies: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => (
    <a href={to}>{children}</a>
  ),
}));

vi.mock("@/lib/role-context", () => ({
  useRole: () => ({ availableRoles: [], refreshAccess: vi.fn() }),
}));

vi.mock("./organization-registration.server", () => ({
  acceptOrganizationAdminAssignmentServerFn: vi.fn(),
  createOrganizationRegistrationDraftServerFn: vi.fn(),
  getMyOrganizationRegistrationApplicationsServerFn: mocks.getDashboard,
  submitOrganizationRegistrationServerFn: vi.fn(),
  uploadOrganizationRegistrationDocumentServerFn: vi.fn(),
}));

vi.mock("./indonesian-regions", () => ({
  getIndonesianProvinces: mocks.getProvinces,
  getIndonesianRegencies: mocks.getRegencies,
}));

beforeEach(() => {
  mocks.getDashboard.mockReset();
  mocks.getDashboard.mockResolvedValue({ applications: [], workspaces: [] });
  mocks.getProvinces.mockReset();
  mocks.getProvinces.mockResolvedValue([{ id: "32", name: "Jawa Barat" }]);
  mocks.getRegencies.mockReset();
  mocks.getRegencies.mockResolvedValue([{ id: "32.73", name: "Kota Bandung" }]);
});

describe("organization registration dashboard", () => {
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

    expect(await screen.findByRole("heading", { name: "Daftarkan SSB, Club, atau Akademi" }))
      .toBeInTheDocument();
    expect(screen.getByText(/Status pendaftaran tersedia, tetapi akses workspace/)).toBeInTheDocument();
  });
});

import { act, render, screen, waitFor } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RoleProvider, useRole } from "./role-context";

type TestSession = { user: { id: string; email: string } };

const mocks = vi.hoisted(() => ({
  state: {
    roleRows: [] as { role: string }[],
    roleQueryError: false,
    profile: null as { full_name: string; avatar_url: string | null } | null,
    listener: null as ((event: string, session: TestSession | null) => void) | null,
  },
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  from: vi.fn(),
  hydrateReferenceData: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: mocks.getSession,
      onAuthStateChange: mocks.onAuthStateChange,
    },
    from: mocks.from,
  },
}));

vi.mock("@/data/repository", () => ({
  hydrateReferenceData: mocks.hydrateReferenceData,
  resetReferenceData: vi.fn(),
}));

function RoleReadinessProbe() {
  const { role, ready, availableRoles, authenticated, roleLoadError, refreshAccess } = useRole();
  return (
    <>
      <div>{ready ? `ready:${role}` : "not-ready"}</div>
      <div data-testid="available-roles">{availableRoles.join(",")}</div>
      <div data-testid="auth-state">{authenticated ? "authenticated" : "preview"}</div>
      <div data-testid="role-load-error">{roleLoadError ? "error" : "clear"}</div>
      <button type="button" onClick={() => void refreshAccess()}>
        Refresh access
      </button>
    </>
  );
}

afterEach(() => {
  window.localStorage.removeItem("fid.activeRole");
});

beforeEach(() => {
  mocks.state.roleRows = [];
  mocks.state.roleQueryError = false;
  mocks.state.profile = null;
  mocks.state.listener = null;
  mocks.getSession.mockResolvedValue({ data: { session: null }, error: null });
  mocks.hydrateReferenceData.mockResolvedValue(undefined);
  mocks.from.mockImplementation((table: string) => {
    const result =
      table === "user_roles"
        ? {
            data: mocks.state.roleRows.map((row) => ({ ...row })),
            error: mocks.state.roleQueryError ? new Error("Role query failed") : null,
          }
        : { data: mocks.state.profile, error: null };
    const query = {
      select: () => query,
      eq: () => query,
      maybeSingle: async () => result,
      then: (resolve: (value: typeof result) => unknown, reject?: (reason: unknown) => unknown) =>
        Promise.resolve(result).then(resolve, reject),
    };
    return query;
  });
  mocks.onAuthStateChange.mockImplementation(
    (listener: (event: string, session: TestSession | null) => void) => {
      mocks.state.listener = listener;
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    },
  );
});

describe("workspace role hydration", () => {
  it("does not resolve a default actor during server rendering", () => {
    const html = renderToString(
      <RoleProvider>
        <RoleReadinessProbe />
      </RoleProvider>,
    );

    expect(html).toContain("not-ready");
    expect(html).not.toContain("ready:org_admin");
  });

  it("waits for the saved role before marking the actor context ready", async () => {
    window.localStorage.setItem("fid.activeRole", "parent");
    render(
      <RoleProvider>
        <RoleReadinessProbe />
      </RoleProvider>,
    );

    await waitFor(() => expect(screen.getByText("ready:parent")).toBeInTheDocument());
  });

  it("activates the only role assigned to an authenticated user", async () => {
    window.localStorage.setItem("fid.activeRole", "coach");
    mocks.state.roleRows = [{ role: "parent" }];
    mocks.state.profile = { full_name: "Ayu Guardian", avatar_url: null };
    render(
      <RoleProvider>
        <RoleReadinessProbe />
      </RoleProvider>,
    );

    await waitFor(() => expect(screen.getByText("ready:coach")).toBeInTheDocument());
    act(() =>
      mocks.state.listener?.("SIGNED_IN", {
        user: { id: "user-1", email: "ayu@example.test" },
      }),
    );
    await waitFor(() => expect(screen.getByText("ready:parent")).toBeInTheDocument());

    expect(screen.getByTestId("available-roles")).toHaveTextContent("parent");
    expect(screen.getByTestId("auth-state")).toHaveTextContent("authenticated");
    expect(mocks.hydrateReferenceData).toHaveBeenCalledOnce();
  });

  it("keeps authenticated accounts without assigned roles unassigned", async () => {
    mocks.hydrateReferenceData.mockClear();
    render(
      <RoleProvider>
        <RoleReadinessProbe />
      </RoleProvider>,
    );

    await waitFor(() => expect(screen.getByText("ready:org_admin")).toBeInTheDocument());
    act(() =>
      mocks.state.listener?.("SIGNED_IN", {
        user: { id: "user-without-role", email: "new@example.test" },
      }),
    );

    await waitFor(() =>
      expect(screen.getByTestId("auth-state")).toHaveTextContent("authenticated"),
    );
    expect(screen.getByTestId("available-roles")).toHaveTextContent("");
    expect(mocks.hydrateReferenceData).not.toHaveBeenCalled();
  });

  it("distinguishes role lookup errors from accounts with no assigned role", async () => {
    mocks.hydrateReferenceData.mockClear();
    mocks.state.roleQueryError = true;
    render(
      <RoleProvider>
        <RoleReadinessProbe />
      </RoleProvider>,
    );

    act(() =>
      mocks.state.listener?.("SIGNED_IN", {
        user: { id: "user-role-error", email: "retry@example.test" },
      }),
    );

    await waitFor(() => expect(screen.getByTestId("role-load-error")).toHaveTextContent("error"));
    expect(screen.getByTestId("available-roles")).toHaveTextContent("");
    expect(mocks.hydrateReferenceData).not.toHaveBeenCalled();
  });

  it("uses a saved role only when it is assigned by user_roles", async () => {
    window.localStorage.setItem("fid.activeRole", "coach");
    mocks.state.roleRows = [{ role: "parent" }, { role: "coach" }, { role: "association" }];
    render(
      <RoleProvider>
        <RoleReadinessProbe />
      </RoleProvider>,
    );

    await waitFor(() => expect(screen.getByText("ready:coach")).toBeInTheDocument());
    act(() =>
      mocks.state.listener?.("SIGNED_IN", {
        user: { id: "user-2", email: "coach@example.test" },
      }),
    );
    await waitFor(() => expect(screen.getByText("ready:coach")).toBeInTheDocument());
    expect(screen.getByTestId("available-roles")).toHaveTextContent("parent,coach,association");
  });

  it("does not expose role values that are not in the role registry", async () => {
    mocks.state.roleRows = [{ role: "federation" }, { role: "parent" }];
    render(
      <RoleProvider>
        <RoleReadinessProbe />
      </RoleProvider>,
    );

    await waitFor(() => expect(screen.getByText("ready:org_admin")).toBeInTheDocument());
    act(() =>
      mocks.state.listener?.("SIGNED_IN", {
        user: { id: "user-3", email: "parent@example.test" },
      }),
    );
    await waitFor(() => expect(screen.getByText("ready:parent")).toBeInTheDocument());
    expect(screen.getByTestId("available-roles")).toHaveTextContent("parent");
  });

  it("refreshes role assignments after organization access is activated", async () => {
    mocks.getSession.mockResolvedValue({
      data: { session: { user: { id: "org-admin", email: "admin@example.test" } } },
      error: null,
    });
    render(
      <RoleProvider>
        <RoleReadinessProbe />
      </RoleProvider>,
    );

    await waitFor(() =>
      expect(screen.getByTestId("auth-state")).toHaveTextContent("authenticated"),
    );
    expect(screen.getByTestId("available-roles")).toHaveTextContent("");
    mocks.state.roleRows = [{ role: "org_admin" }];
    mocks.hydrateReferenceData.mockClear();

    screen.getByRole("button", { name: "Refresh access" }).click();

    await waitFor(() =>
      expect(screen.getByTestId("available-roles")).toHaveTextContent("org_admin"),
    );
    expect(mocks.hydrateReferenceData).toHaveBeenCalledOnce();
  });
});

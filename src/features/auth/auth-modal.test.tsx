import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthModal } from "@/features/auth/auth-modal";

const mocks = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  signInWithOtp: vi.fn(),
  signInWithOAuth: vi.fn(),
  signUp: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      signInWithPassword: mocks.signInWithPassword,
      signInWithOtp: mocks.signInWithOtp,
      signInWithOAuth: mocks.signInWithOAuth,
      signUp: mocks.signUp,
    },
  },
}));

vi.mock("sonner", () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}));

describe("authentication modal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.signInWithPassword.mockResolvedValue({ error: null });
    mocks.signInWithOtp.mockResolvedValue({ error: null });
    mocks.signInWithOAuth.mockResolvedValue({ error: null });
    mocks.signUp.mockResolvedValue({ error: null });
  });

  it("signs in with an email and password", async () => {
    render(<AuthModal />);
    fireEvent.click(screen.getByRole("button", { name: "Masuk / Akun" }));
    await screen.findByRole("dialog");
    fireEvent.change(screen.getByRole("textbox", { name: "Email" }), {
      target: { value: "player@example.test" },
    });
    fireEvent.change(screen.getByLabelText("Kata sandi"), {
      target: { value: "secure-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Masuk$/ }));

    await waitFor(() =>
      expect(mocks.signInWithPassword).toHaveBeenCalledWith({
        email: "player@example.test",
        password: "secure-password",
      }),
    );
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Berhasil masuk");
  });

  it("requests an email magic link", async () => {
    render(<AuthModal />);
    fireEvent.click(screen.getByRole("button", { name: "Masuk / Akun" }));
    await screen.findByRole("dialog");
    fireEvent.click(screen.getByRole("button", { name: "Magic link" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Email" }), {
      target: { value: "guardian@example.test" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Masuk$/ }));

    await waitFor(() =>
      expect(mocks.signInWithOtp).toHaveBeenCalledWith({
        email: "guardian@example.test",
        options: { emailRedirectTo: window.location.origin },
      }),
    );
  });

  it("stores the requested signup role as untrusted metadata only", async () => {
    render(<AuthModal />);
    fireEvent.click(screen.getByRole("button", { name: "Masuk / Akun" }));
    await screen.findByRole("dialog");
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Daftar Baru" }), { button: 0 });
    fireEvent.change(screen.getByRole("textbox", { name: "Nama lengkap" }), {
      target: { value: "Ayu Guardian" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Email" }), {
      target: { value: "ayu@example.test" },
    });
    fireEvent.change(screen.getByLabelText("Buat kata sandi"), {
      target: { value: "secure-password" },
    });
    fireEvent.change(screen.getByLabelText("Identitas awal"), {
      target: { value: "parent" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Buat akun" }));

    await waitFor(() =>
      expect(mocks.signUp).toHaveBeenCalledWith({
        email: "ayu@example.test",
        password: "secure-password",
        options: {
          data: { full_name: "Ayu Guardian", requested_role: "parent" },
          emailRedirectTo: window.location.origin,
        },
      }),
    );
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      "Pendaftaran diterima",
      expect.objectContaining({ description: expect.stringContaining("user_roles") }),
    );
  });

  it("starts OAuth with the configured provider", async () => {
    render(<AuthModal />);
    fireEvent.click(screen.getByRole("button", { name: "Masuk / Akun" }));
    await screen.findByRole("dialog");
    fireEvent.click(screen.getByRole("button", { name: "Google" }));

    await waitFor(() =>
      expect(mocks.signInWithOAuth).toHaveBeenCalledWith({
        provider: "google",
        options: { redirectTo: window.location.href },
      }),
    );
  });
});
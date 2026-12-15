import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PasswordRecoveryForm } from "./password-recovery-form";

const mocks = vi.hoisted(() => ({
  updateUser: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { updateUser: mocks.updateUser } },
}));

vi.mock("sonner", () => ({ toast: { success: mocks.toastSuccess } }));

describe("password recovery form", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.updateUser.mockResolvedValue({ error: null });
  });

  it("rejects mismatched passwords without calling Auth", async () => {
    render(<PasswordRecoveryForm onComplete={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Kata sandi baru"), {
      target: { value: "new-password" },
    });
    fireEvent.change(screen.getByLabelText("Ulangi kata sandi"), {
      target: { value: "different-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Perbarui kata sandi" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Kata sandi belum sama.");
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });

  it("updates the password and completes the callback", async () => {
    const onComplete = vi.fn();
    render(<PasswordRecoveryForm onComplete={onComplete} />);
    fireEvent.change(screen.getByLabelText("Kata sandi baru"), {
      target: { value: "new-password" },
    });
    fireEvent.change(screen.getByLabelText("Ulangi kata sandi"), {
      target: { value: "new-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Perbarui kata sandi" }));

    await waitFor(() =>
      expect(mocks.updateUser).toHaveBeenCalledWith({ password: "new-password" }),
    );
    expect(onComplete).toHaveBeenCalledOnce();
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Kata sandi berhasil diperbarui");
  });
});

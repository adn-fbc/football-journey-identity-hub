import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { IdentityOnboarding } from "@/features/identity/identity-onboarding";

function beginPreview() {
  fireEvent.click(screen.getByRole("button", { name: "Get started" }));
}

function submitAccountPreview() {
  fireEvent.submit(screen.getByRole("form", { name: "Account registration preview" }));
}

describe("IdentityOnboarding preview", () => {
  it("does not collect a password or submit an account to an Auth provider", () => {
    render(<IdentityOnboarding />);
    beginPreview();

    expect(screen.getByLabelText("Synthetic adult test email")).toBeInTheDocument();
    expect(screen.queryByLabelText(/password/i)).not.toBeInTheDocument();
    expect(screen.getByText(/No Auth provider is connected/i)).toBeInTheDocument();
  });

  it("keeps sign-in unavailable and does not continue or claim an account link", () => {
    render(<IdentityOnboarding />);
    beginPreview();
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    fireEvent.change(screen.getByLabelText("Synthetic adult test email"), {
      target: { value: "adult.test@example.invalid" },
    });
    submitAccountPreview();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Sign-in is unavailable in this preview. No account was looked up, authenticated, or linked.",
    );
    expect(screen.getByRole("heading", { name: "Account registration" })).toBeInTheDocument();
  });

  it("rejects malformed or non-synthetic email values accessibly", () => {
    render(<IdentityOnboarding />);
    beginPreview();
    const email = screen.getByLabelText("Synthetic adult test email");
    fireEvent.change(email, { target: { value: "adult@example.com" } });
    submitAccountPreview();

    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("ending in .invalid");
    expect(screen.getByRole("heading", { name: "Account registration" })).toBeInTheDocument();
  });

  it("shows account, Player, issuance, and verification outcomes as separate states", () => {
    render(<IdentityOnboarding />);
    beginPreview();
    fireEvent.change(screen.getByLabelText("Synthetic adult test email"), {
      target: { value: "adult.test@example.invalid" },
    });
    submitAccountPreview();

    expect(screen.getByText("Adult Test Player")).toBeInTheDocument();
    expect(screen.queryByLabelText(/full name|birth year/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    fireEvent.click(screen.getByRole("button", { name: "Review preview status" }));

    expect(screen.getByText("Account registration")).toBeInTheDocument();
    expect(screen.getByText("Not performed")).toBeInTheDocument();
    expect(screen.getByText("Synthetic preview only; not saved")).toBeInTheDocument();
    expect(screen.getByText("Not issued")).toBeInTheDocument();
    expect(screen.getByText("Not started")).toBeInTheDocument();
    expect(screen.getByText("Not run; no registry lookup")).toBeInTheDocument();
    expect(screen.queryByText(/IDN-FB-/)).not.toBeInTheDocument();
    expect(screen.queryByText("Active")).not.toBeInTheDocument();
  });

  it("resets only local preview state when restarted", () => {
    render(<IdentityOnboarding />);
    beginPreview();
    fireEvent.change(screen.getByLabelText("Synthetic adult test email"), {
      target: { value: "adult.test@example.invalid" },
    });
    submitAccountPreview();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    fireEvent.click(screen.getByRole("button", { name: "Review preview status" }));
    fireEvent.click(screen.getByRole("button", { name: "Restart preview" }));

    expect(screen.getByRole("button", { name: "Get started" })).toBeInTheDocument();
  });
});

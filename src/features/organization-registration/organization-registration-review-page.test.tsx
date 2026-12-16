import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OrganizationRegistrationReviewPage } from "./organization-registration-review-page";

const mocks = vi.hoisted(() => ({ getQueue: vi.fn() }));

vi.mock("./organization-registration.server", () => ({
  decideOrganizationRegistrationServerFn: vi.fn(),
  getOrganizationRegistrationDocumentUrlServerFn: vi.fn(),
  getOrganizationRegistrationReviewQueueServerFn: mocks.getQueue,
  resolveOrganizationRegistrationDuplicateServerFn: vi.fn(),
  reviewOrganizationRegistrationDocumentServerFn: vi.fn(),
}));

describe("OrganizationRegistrationReviewPage", () => {
  beforeEach(() => {
    mocks.getQueue.mockReset().mockResolvedValue({});
  });

  it("reports an invalid queue response instead of crashing while rendering", async () => {
    render(<OrganizationRegistrationReviewPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Format antrean review tidak valid.",
    );
  });
});

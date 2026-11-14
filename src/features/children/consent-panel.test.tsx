import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ConsentPanel } from "@/features/children/consent-panel";
import { getCurrentGuardianId, getCurrentUser } from "@/data/repository";
import { domainServices } from "@/data/domain-services";
import { players } from "@/data/mock";

const syntheticChild = players.find((player) => player.id === "p-123")!;

describe("ConsentPanel mock persistence preview", () => {
  it("starts off, persists an explicit scoped grant across remount, then records revocation", async () => {
    const guardianId = getCurrentGuardianId();
    if (!guardianId) throw new Error("Expected the synthetic guardian fixture");
    const actorId = getCurrentUser().footballId;
    const { unmount } = render(<ConsentPanel child={syntheticChild} />);

    const contactSwitch = await screen.findByRole("switch", { name: "Allow a contact request" });
    expect(contactSwitch).not.toBeChecked();
    expect(contactSwitch).toBeDisabled();
    expect(
      screen.getByText(/No legal consent is collected and no recipient is notified/i),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Grant expires on"), {
      target: { value: "2099-12-31" },
    });
    fireEvent.click(contactSwitch);
    await waitFor(() => expect(contactSwitch).toBeChecked());

    const saved = await domainServices.consents.listForGuardian({
      guardianId,
      playerId: syntheticChild.id,
      actorId,
    });
    expect(saved.ok && saved.value).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          purposeCode: "synthetic_scout_contact",
          category: "profile",
          recipient: { type: "scout", id: "scout-preview-001" },
          action: "request_contact",
          status: "active",
        }),
      ]),
    );

    unmount();
    render(<ConsentPanel child={syntheticChild} />);
    const reloadedSwitch = await screen.findByRole("switch", { name: "Allow a contact request" });
    expect(reloadedSwitch).toBeChecked();
    fireEvent.click(reloadedSwitch);
    await waitFor(() => expect(reloadedSwitch).not.toBeChecked());

    const afterRevoke = await domainServices.consents.listForGuardian({
      guardianId,
      playerId: syntheticChild.id,
      actorId,
    });
    if (!afterRevoke.ok) throw new Error("Expected the consent history to remain readable");
    const revokedGrant = afterRevoke.value.find(
      (grant) => grant.purposeCode === "synthetic_scout_contact",
    );
    expect(revokedGrant?.status).toBe("revoked");
    const audit = revokedGrant
      ? await domainServices.consents.listAuditEvents({
          grantId: revokedGrant.id,
          guardianId,
          playerId: syntheticChild.id,
          actorId,
        })
      : undefined;
    expect(audit).toMatchObject({
      ok: true,
      value: expect.arrayContaining([
        expect.objectContaining({ action: "grant.created" }),
        expect.objectContaining({
          action: "grant.revoked",
          reasonCode: "synthetic_preview_revocation",
        }),
      ]),
    });
  });
});

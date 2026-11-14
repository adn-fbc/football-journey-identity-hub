import { describe, expect, it } from "vitest";
import { MockPlayerAffiliationRepository } from "@/data/mock-affiliation-repository";
import { getWorkspaceActor } from "@/data/repository";

describe("PlayerAffiliationRepository contract", () => {
  it("reads a player's affiliation history through the async contract", async () => {
    const repository = new MockPlayerAffiliationRepository();
    const result = await repository.listForPlayer("p-123");

    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("Expected affiliation history");
    expect(result.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "p-123-org-garuda", kind: "organization", status: "active" }),
        expect.objectContaining({ id: "p-123-team-garuda-u10", kind: "team", status: "active" }),
      ]),
    );
  });

  it("supports read, assign, and remove with consistent results", async () => {
    const repository = new MockPlayerAffiliationRepository();
    const actor = getWorkspaceActor("org_admin", "garuda-u10");
    const before = await repository.listForPlayer("p-148");
    expect(before.ok).toBe(true);

    const assigned = await repository.assignToTeam({
      playerId: "p-148",
      teamId: "garuda-u10",
      actor,
    });
    expect(assigned).toMatchObject({
      ok: true,
      data: { kind: "team", teamId: "garuda-u10", status: "active" },
    });

    const afterAssign = await repository.listForPlayer("p-148");
    expect(afterAssign).toMatchObject({
      ok: true,
      data: expect.arrayContaining([assigned.ok ? assigned.data : null]),
    });

    const removed = await repository.removeFromTeam({
      playerId: "p-148",
      teamId: "garuda-u10",
      actor,
    });
    expect(removed).toMatchObject({
      ok: true,
      data: { kind: "team", teamId: "garuda-u10", status: "ended" },
    });
  });
});

describe("MockPlayerAffiliationRepository", () => {
  it("returns typed not-found and forbidden failures without throwing", async () => {
    const repository = new MockPlayerAffiliationRepository();
    const actor = getWorkspaceActor("org_admin", "garuda-u10");

    await expect(
      repository.assignToTeam({ playerId: "missing", teamId: "garuda-u10", actor }),
    ).resolves.toEqual({
      ok: false,
      error: { code: "not_found", message: "Player or team was not found." },
    });
    await expect(
      repository.assignToTeam({
        playerId: "p-148",
        teamId: "garuda-u10",
        actor: { ...actor, subjectId: "other-user" },
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "forbidden" } });
  });

  it("returns validation and conflict failures in the same envelope", async () => {
    const repository = new MockPlayerAffiliationRepository();
    const actor = getWorkspaceActor("org_admin", "garuda-u10");

    await expect(
      repository.assignToTeam({ playerId: "p-123", teamId: "garuda-u10", actor }),
    ).resolves.toMatchObject({ ok: false, error: { code: "conflict" } });
    await expect(
      repository.assignToTeam({ playerId: "p-148", teamId: "garuda-u8", actor }),
    ).resolves.toMatchObject({ ok: false, error: { code: "forbidden" } });
  });
});

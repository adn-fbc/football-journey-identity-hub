import { beforeEach, describe, expect, it, vi } from "vitest";
import { competitions, matches, organizations, players, teams } from "@/data/mock";

const mocks = vi.hoisted(() => ({
  rows: {} as Record<string, unknown[]>,
  errors: {} as Record<string, unknown>,
  from: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: mocks.from },
}));

import {
  getCompetitions,
  getMatches,
  getOrganizations,
  getPlayers,
  getTeams,
  listCompetitions,
  listMatches,
  listOrganizations,
  listPlayers,
  listTeams,
  resetReferenceData,
} from "@/data/repository";

describe("persistent reference data repository", () => {
  beforeEach(() => {
    resetReferenceData();
    mocks.rows = {};
    mocks.errors = {};
    mocks.from.mockImplementation((table: string) => ({
      select: () =>
        Promise.resolve({ data: mocks.rows[table] ?? [], error: mocks.errors[table] ?? null }),
    }));
  });

  it("maps rows from all five Supabase tables into domain records", async () => {
    mocks.rows["players"] = [
      {
        id: "player-db-1",
        football_id: "IDN-FB-2016-100001",
        full_name: "Database Player",
        nickname: null,
        date_of_birth: "2016-02-01",
        birth_year: null,
        gender: "M",
        primary_position: "FW",
        dominant_foot: "Left",
        photo_url: null,
        verification_status: "verified",
        scout_discoverable: false,
        created_at: "2026-01-01T00:00:00.000Z",
      },
    ];
    mocks.rows["organizations"] = [
      {
        id: "org-db-1",
        name: "Database Academy",
        short_name: "DBA",
        org_type: "Academy",
        city: "Makassar",
        province: "Sulawesi Selatan",
        founded_year: 2020,
        verification_status: "verified",
        crest_color: "160",
        home_venue: null,
        description: null,
        created_at: "2026-01-01T00:00:00.000Z",
      },
    ];
    mocks.rows["teams"] = [
      {
        id: "team-db-1",
        organization_id: "org-db-1",
        name: "Database U10",
        age_category: "U10",
        season: "2026/27",
        head_coach_name: "Coach Database",
        status: "active",
        created_at: "2026-01-01T00:00:00.000Z",
      },
    ];
    mocks.rows["competitions"] = [
      {
        id: "competition-db-1",
        organizer_id: "org-db-1",
        name: "Database Cup",
        season: "2026/27",
        start_date: "2026-06-01",
        end_date: "2026-06-03",
        venue: "Makassar",
        status: "active",
        association_sanction_status: "approved",
        created_at: "2026-01-01T00:00:00.000Z",
      },
    ];
    mocks.rows["matches"] = [
      {
        id: "match-db-1",
        competition_id: "competition-db-1",
        home_team_id: "team-db-1",
        away_team_id: "team-db-2",
        scheduled_at: "2026-06-01T09:30:00.000Z",
        venue: "Makassar",
        home_score: 2,
        away_score: 1,
        status: "completed",
        referee_id: null,
        match_report: null,
        created_at: "2026-06-01T10:30:00.000Z",
      },
    ];

    await Promise.all([
      getPlayers(),
      getOrganizations(),
      getTeams(),
      getCompetitions(),
      getMatches(),
    ]);

    expect(listPlayers()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "player-db-1",
          name: "Database Player",
          position: "FW",
          birthYear: 2016,
        }),
      ]),
    );
    expect(listOrganizations()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "org-db-1", short: "DBA", type: "Academy" }),
      ]),
    );
    expect(listTeams()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "team-db-1", orgId: "org-db-1", coach: "Coach Database" }),
      ]),
    );
    expect(listCompetitions()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "competition-db-1", organizer: "org-db-1" }),
      ]),
    );
    expect(listMatches()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "match-db-1",
          competitionId: "competition-db-1",
          score: { home: 2, away: 1 },
        }),
      ]),
    );
  });

  it("uses mock fixtures when a database table is empty", async () => {
    expect(await getPlayers()).toEqual(players);
    expect(await getOrganizations()).toEqual(organizations);
    expect(await getTeams()).toEqual(teams);
    expect(await getCompetitions()).toEqual(competitions);
    expect(new Set((await getMatches()).map((match) => match.id))).toEqual(
      new Set(matches.map((match) => match.id)),
    );
  });

  it("uses mock fixtures when a query throws because the network is unavailable", async () => {
    mocks.from.mockImplementationOnce(() => {
      throw new TypeError("Failed to fetch");
    });

    expect(await getPlayers()).toEqual(players);
  });
});

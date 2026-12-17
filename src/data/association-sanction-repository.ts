import type { RoleId } from "@/config/roles";
import { supabase } from "@/integrations/supabase/client";

export type SanctionDecision = "approved" | "rejected";
export type SanctionStatus = "pending" | SanctionDecision;

export interface SanctionCompetition {
  id: string;
  name: string;
  season: string;
  associationSanctionStatus: SanctionStatus;
}

export interface SanctionRequestView {
  id: string;
  competitionId: string;
  competitionName: string;
  season: string;
  status: SanctionStatus;
  submittedAt: string;
  decidedAt: string | null;
  decisionNote: string | null;
}

export interface SanctionEventView {
  id: string;
  competitionName: string;
  eventType: SanctionStatus | "submitted";
  note: string | null;
  createdAt: string;
}

export interface AssociationSanctionSnapshot {
  associationName: string;
  competitions: SanctionCompetition[];
  requests: SanctionRequestView[];
  events: SanctionEventView[];
}

interface CompetitionRecord {
  id: string;
  name: string;
  season: string;
  association_sanction_status: string;
}

function requireData<T>(data: T | null, error: { message: string } | null, label: string): T {
  if (error || data === null) throw new Error(label);
  return data;
}

export async function getAssociationSanctionSnapshot(
  role: Extract<RoleId, "association" | "competition_organizer">,
): Promise<AssociationSanctionSnapshot> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) throw new Error("Sesi pengguna tidak tersedia.");

  let associationName = "PSSI Sulawesi Selatan";
  let requests;
  if (role === "association") {
    const workspaceResult = await supabase.rpc("get_my_association_workspace");
    const workspaces = requireData(
      workspaceResult.data,
      workspaceResult.error,
      "Workspace Association tidak dapat diverifikasi.",
    );
    if (!workspaces.length)
      throw new Error("Membership reviewer PSSI Sulawesi Selatan tidak aktif.");
    associationName = workspaces[0]!.name;

    const requestResult = await supabase
      .from("competition_sanction_requests")
      .select(
        "id, association_id, competition_id, season, status, submitted_at, decided_at, decision_note",
      )
      .order("submitted_at", { ascending: false });
    requests = requireData(
      requestResult.data,
      requestResult.error,
      "Antrean sanction tidak dapat dimuat.",
    );
  } else {
    const requestResult = await supabase
      .from("competition_sanction_requests")
      .select(
        "id, association_id, competition_id, season, status, submitted_at, decided_at, decision_note",
      )
      .eq("submitted_by_user_id", user.id)
      .order("submitted_at", { ascending: false });
    requests = requireData(
      requestResult.data,
      requestResult.error,
      "Permintaan sanction tidak dapat dimuat.",
    );
  }

  let competitionRows: CompetitionRecord[];
  if (role === "competition_organizer") {
    const competitionResult = await supabase
      .from("competitions")
      .select("id, name, season, association_sanction_status")
      .eq("organizer_id", user.id)
      .order("name");
    competitionRows = requireData(
      competitionResult.data,
      competitionResult.error,
      "Kompetisi yang Anda kelola tidak dapat dimuat.",
    );
  } else {
    const competitionIds = [...new Set(requests.map(({ competition_id }) => competition_id))];
    if (!competitionIds.length) {
      competitionRows = [];
    } else {
      const competitionResult = await supabase
        .from("competitions")
        .select("id, name, season, association_sanction_status")
        .in("id", competitionIds);
      competitionRows = requireData(
        competitionResult.data,
        competitionResult.error,
        "Rincian kompetisi dalam antrean tidak dapat dimuat.",
      );
    }
  }

  const competitionById = new Map(
    competitionRows.map((competition) => [competition.id, competition]),
  );
  const requestsView = requests.map((request) => ({
    id: request.id,
    competitionId: request.competition_id,
    competitionName: competitionById.get(request.competition_id)?.name ?? request.competition_id,
    season: request.season,
    status: request.status as SanctionStatus,
    submittedAt: request.submitted_at,
    decidedAt: request.decided_at,
    decisionNote: request.decision_note,
  }));

  let events: SanctionEventView[] = [];
  if (requests.length) {
    const eventResult = await supabase
      .from("competition_sanction_events")
      .select("id, request_id, event_type, note, created_at")
      .in(
        "request_id",
        requests.map(({ id }) => id),
      )
      .order("created_at", { ascending: false });
    const eventRows = requireData(
      eventResult.data,
      eventResult.error,
      "Riwayat sanction tidak dapat dimuat.",
    );
    const requestById = new Map(requestsView.map((request) => [request.id, request]));
    events = eventRows.map((event) => ({
      id: event.id,
      competitionName: requestById.get(event.request_id)?.competitionName ?? event.request_id,
      eventType: event.event_type as SanctionEventView["eventType"],
      note: event.note,
      createdAt: event.created_at,
    }));
  }

  return {
    associationName,
    competitions: competitionRows.map((competition) => ({
      id: competition.id,
      name: competition.name,
      season: competition.season,
      associationSanctionStatus:
        competition.association_sanction_status === "approved" ||
        competition.association_sanction_status === "rejected"
          ? competition.association_sanction_status
          : "pending",
    })),
    requests: requestsView,
    events,
  };
}

export async function submitCompetitionSanctionRequest(competitionId: string) {
  const { error } = await supabase.rpc("submit_competition_sanction_request", {
    _competition_id: competitionId,
  });
  if (error) {
    if (error.message.includes("SANCTION_REQUEST_ALREADY_OPEN_OR_APPROVED")) {
      throw new Error("Permintaan sanction untuk kompetisi dan musim ini sudah ada.");
    }
    throw new Error("Permintaan sanction gagal disimpan.");
  }
}

export async function decideCompetitionSanctionRequest(
  requestId: string,
  decision: SanctionDecision,
  note?: string,
) {
  const { error } = await supabase.rpc("decide_competition_sanction_request", {
    _request_id: requestId,
    _decision: decision,
    ...(note ? { _decision_note: note } : {}),
  });
  if (error) throw new Error("Keputusan sanction gagal disimpan.");
}

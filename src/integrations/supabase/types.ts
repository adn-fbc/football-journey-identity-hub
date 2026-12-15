export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Table<Row, Required extends keyof Row, Forbidden extends keyof Row = never> = {
	Row: Row;
	Insert: Pick<Row, Required> &
		Partial<Omit<Row, Required | Forbidden>> & { [Key in Forbidden]?: never };
	Update: Partial<Row>;
	Relationships: [];
};

type ProfileRow = {
	id: string;
	full_name: string;
	avatar_url: string | null;
	phone: string | null;
	city: string | null;
	province: string | null;
	created_at: string;
	updated_at: string;
};

type UserRoleRow = {
	id: string;
	user_id: string;
	role: Database["public"]["Enums"]["app_role"];
	created_at: string;
};

type OrganizationRow = {
	id: string;
	name: string;
	short_name: string;
	org_type: string;
	city: string;
	province: string;
	founded_year: number;
	verification_status: string;
	crest_color: string;
	home_venue: string | null;
	description: string | null;
	created_at: string;
};

type OrganizationMemberRow = {
	id: string;
	organization_id: string;
	user_id: string;
	role_title: string;
	is_primary_admin: boolean;
	joined_at: string;
};

type TeamRow = {
	id: string;
	organization_id: string;
	name: string;
	age_category: string;
	season: string;
	head_coach_name: string;
	status: string;
	created_at: string;
};

type PlayerRow = {
	id: string;
	football_id: string;
	full_name: string;
	nickname: string | null;
	date_of_birth: string;
	birth_year: number;
	gender: string;
	primary_position: string;
	dominant_foot: string;
	photo_url: string | null;
	verification_status: string;
	scout_discoverable: boolean;
	created_at: string;
};

type IdentityDocumentRow = {
	id: string;
	player_id: string;
	document_kind: "birth_certificate" | "family_card";
	storage_path: string;
	file_name: string;
	file_size: number;
	mime_type: string;
	status: "pending" | "verified" | "rejected";
	verification_notes: string | null;
	verified_at: string | null;
	verified_by: string | null;
	created_at: string;
	updated_at: string;
};

type GuardianRow = {
	id: string;
	user_id: string;
	relationship_type: string;
	verified: boolean;
	created_at: string;
};

type GuardianPlayerRow = {
	id: string;
	guardian_id: string;
	player_id: string;
	is_primary: boolean;
	access_status: string;
	created_at: string;
};

type OrganizationPlayerRow = {
	id: string;
	organization_id: string;
	player_id: string;
	team_id: string | null;
	jersey_number: number | null;
	membership_status: string;
	start_date: string;
	end_date: string | null;
	created_at: string;
};

type ConsentGrantRow = {
	id: string;
	guardian_id: string;
	player_id: string;
	scope: Database["public"]["Enums"]["consent_scope"];
	granted: boolean;
	granted_at: string;
	expires_at: string | null;
	notes: string | null;
};

type PlayerJourneyEventRow = {
	id: string;
	player_id: string;
	event_type: string;
	title: string;
	organization_name: string;
	event_date: string;
	metadata: Json;
	created_at: string;
};

type CompetitionRow = {
	id: string;
	organizer_id: string;
	name: string;
	season: string;
	start_date: string;
	end_date: string;
	venue: string;
	status: string;
	association_sanction_status: string;
	created_at: string;
};

type MatchRow = {
	id: string;
	competition_id: string;
	home_team_id: string;
	away_team_id: string;
	scheduled_at: string;
	venue: string;
	home_score: number | null;
	away_score: number | null;
	status: string;
	referee_id: string | null;
	match_report: Json | null;
	created_at: string;
};

export type Database = {
	public: {
		Tables: {
			profiles: Table<ProfileRow, "id" | "full_name">;
			user_roles: Table<UserRoleRow, "user_id" | "role">;
			organizations: Table<
				OrganizationRow,
				"name" | "short_name" | "org_type" | "city" | "province" | "founded_year"
			>;
			organization_members: Table<OrganizationMemberRow, "organization_id" | "user_id">;
			teams: Table<
				TeamRow,
				"organization_id" | "name" | "age_category" | "season" | "head_coach_name"
			>;
			players: Table<
				PlayerRow,
				"football_id" | "full_name" | "date_of_birth" | "gender" | "primary_position" | "dominant_foot",
				"birth_year"
			>;
			identity_documents: Table<
				IdentityDocumentRow,
				"player_id" | "document_kind" | "storage_path" | "file_name" | "file_size" | "mime_type",
				"id"
			>;
			guardians: Table<GuardianRow, "user_id">;
			guardian_players: Table<GuardianPlayerRow, "guardian_id" | "player_id">;
			organization_players: Table<OrganizationPlayerRow, "organization_id" | "player_id">;
			consent_grants: Table<ConsentGrantRow, "guardian_id" | "player_id" | "scope">;
			player_journey_events: Table<
				PlayerJourneyEventRow,
				"player_id" | "event_type" | "title" | "organization_name" | "event_date"
			>;
			competitions: Table<
				CompetitionRow,
				"organizer_id" | "name" | "season" | "start_date" | "end_date" | "venue"
			>;
			matches: Table<
				MatchRow,
				"competition_id" | "home_team_id" | "away_team_id" | "scheduled_at" | "venue"
			>;
		};
		Views: { [_ in never]: never };
		Functions: { [_ in never]: never };
		Enums: {
			app_role:
				| "player"
				| "parent"
				| "coach"
				| "org_admin"
				| "competition_organizer"
				| "referee"
				| "scout"
				| "association";
			entity_status:
				| "active"
				| "pending"
				| "verified"
				| "draft"
				| "completed"
				| "cancelled"
				| "archived";
			consent_scope:
				| "scouting_directory"
				| "public_profile"
				| "media_coverage"
				| "medical_records"
				| "competition_registration";
		};
		CompositeTypes: { [_ in never]: never };
	};
};

export type Tables<T extends keyof Database["public"]["Tables"]> =
	Database["public"]["Tables"][T]["Row"];
export type TablesInsert<T extends keyof Database["public"]["Tables"]> =
	Database["public"]["Tables"][T]["Insert"];
export type TablesUpdate<T extends keyof Database["public"]["Tables"]> =
	Database["public"]["Tables"][T]["Update"];
export type Enums<T extends keyof Database["public"]["Enums"]> = Database["public"]["Enums"][T];
export type CompositeTypes<T extends keyof Database["public"]["CompositeTypes"]> =
	Database["public"]["CompositeTypes"][T];

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "player",
        "parent",
        "coach",
        "org_admin",
        "competition_organizer",
        "referee",
        "scout",
        "association",
      ],
      consent_scope: [
        "scouting_directory",
        "public_profile",
        "media_coverage",
        "medical_records",
        "competition_registration",
      ],
      entity_status: [
        "active",
        "pending",
        "verified",
        "draft",
        "completed",
        "cancelled",
        "archived",
      ],
    },
  },
} as const

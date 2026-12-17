export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  public: {
    Tables: {
      association_digital_kta: {
        Row: {
          created_at: string;
          id: string;
          issued_at: string;
          issued_by: string | null;
          kta_status: string;
          member_record_id: string;
          review_note: string | null;
          updated_at: string;
          valid_until: string | null;
          verification_code: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          issued_at?: string;
          issued_by?: string | null;
          kta_status?: string;
          member_record_id: string;
          review_note?: string | null;
          updated_at?: string;
          valid_until?: string | null;
          verification_code: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          issued_at?: string;
          issued_by?: string | null;
          kta_status?: string;
          member_record_id?: string;
          review_note?: string | null;
          updated_at?: string;
          valid_until?: string | null;
          verification_code?: string;
        };
        Relationships: [
          {
            foreignKeyName: "association_digital_kta_member_record_id_fkey";
            columns: ["member_record_id"];
            isOneToOne: true;
            referencedRelation: "association_member_records";
            referencedColumns: ["id"];
          },
        ];
      };
      association_member_events: {
        Row: {
          actor_user_id: string;
          created_at: string;
          event_type: string;
          id: string;
          member_record_id: string;
          note: string | null;
        };
        ComputedFields: never;
        Insert: {
          actor_user_id: string;
          created_at?: string;
          event_type: string;
          id?: string;
          member_record_id: string;
          note?: string | null;
        };
        Update: {
          actor_user_id?: string;
          created_at?: string;
          event_type?: string;
          id?: string;
          member_record_id?: string;
          note?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "association_member_events_member_record_id_fkey";
            columns: ["member_record_id"];
            isOneToOne: false;
            referencedRelation: "association_member_records";
            referencedColumns: ["id"];
          },
        ];
      };
      association_member_records: {
        Row: {
          account_user_id: string | null;
          association_id: string;
          created_at: string;
          id: string;
          member_number: string;
          membership_status: string;
          organization_id: string | null;
          person_identity_id: string | null;
          player_id: string | null;
          primary_role: Database["public"]["Enums"]["app_role"];
          review_note: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          role_application_id: string | null;
          updated_at: string;
          valid_from: string | null;
          valid_until: string | null;
        };
        ComputedFields: never;
        Insert: {
          account_user_id?: string | null;
          association_id: string;
          created_at?: string;
          id?: string;
          member_number: string;
          membership_status?: string;
          organization_id?: string | null;
          person_identity_id?: string | null;
          player_id?: string | null;
          primary_role: Database["public"]["Enums"]["app_role"];
          review_note?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          role_application_id?: string | null;
          updated_at?: string;
          valid_from?: string | null;
          valid_until?: string | null;
        };
        Update: {
          account_user_id?: string | null;
          association_id?: string;
          created_at?: string;
          id?: string;
          member_number?: string;
          membership_status?: string;
          organization_id?: string | null;
          person_identity_id?: string | null;
          player_id?: string | null;
          primary_role?: Database["public"]["Enums"]["app_role"];
          review_note?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          role_application_id?: string | null;
          updated_at?: string;
          valid_from?: string | null;
          valid_until?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "association_member_records_association_id_fkey";
            columns: ["association_id"];
            isOneToOne: false;
            referencedRelation: "associations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "association_member_records_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "association_member_records_person_identity_id_fkey";
            columns: ["person_identity_id"];
            isOneToOne: false;
            referencedRelation: "person_identities";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "association_member_records_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "association_member_records_role_application_id_fkey";
            columns: ["role_application_id"];
            isOneToOne: false;
            referencedRelation: "role_applications";
            referencedColumns: ["id"];
          },
        ];
      };
      association_memberships: {
        Row: {
          assigned_by: string | null;
          assignment_source: string;
          association_id: string;
          created_at: string;
          id: string;
          membership_status: string;
          user_id: string;
          valid_from: string;
          valid_until: string | null;
        };
        ComputedFields: never;
        Insert: {
          assigned_by?: string | null;
          assignment_source?: string;
          association_id: string;
          created_at?: string;
          id?: string;
          membership_status?: string;
          user_id: string;
          valid_from?: string;
          valid_until?: string | null;
        };
        Update: {
          assigned_by?: string | null;
          assignment_source?: string;
          association_id?: string;
          created_at?: string;
          id?: string;
          membership_status?: string;
          user_id?: string;
          valid_from?: string;
          valid_until?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "association_memberships_association_id_fkey";
            columns: ["association_id"];
            isOneToOne: false;
            referencedRelation: "associations";
            referencedColumns: ["id"];
          },
        ];
      };
      associations: {
        Row: {
          code: string;
          created_at: string;
          id: string;
          name: string;
          province: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          created_at?: string;
          id?: string;
          name: string;
          province: string;
          status?: string;
        };
        Update: {
          code?: string;
          created_at?: string;
          id?: string;
          name?: string;
          province?: string;
          status?: string;
        };
        Relationships: [];
      };
      competition_sanction_events: {
        Row: {
          actor_user_id: string;
          created_at: string;
          event_type: string;
          id: string;
          note: string | null;
          request_id: string;
        };
        ComputedFields: never;
        Insert: {
          actor_user_id: string;
          created_at?: string;
          event_type: string;
          id?: string;
          note?: string | null;
          request_id: string;
        };
        Update: {
          actor_user_id?: string;
          created_at?: string;
          event_type?: string;
          id?: string;
          note?: string | null;
          request_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "competition_sanction_events_request_id_fkey";
            columns: ["request_id"];
            isOneToOne: false;
            referencedRelation: "competition_sanction_requests";
            referencedColumns: ["id"];
          },
        ];
      };
      competition_sanction_requests: {
        Row: {
          association_id: string;
          competition_id: string;
          created_at: string;
          decided_at: string | null;
          decided_by_user_id: string | null;
          decision_note: string | null;
          id: string;
          season: string;
          status: string;
          submitted_at: string;
          submitted_by_user_id: string;
        };
        ComputedFields: never;
        Insert: {
          association_id: string;
          competition_id: string;
          created_at?: string;
          decided_at?: string | null;
          decided_by_user_id?: string | null;
          decision_note?: string | null;
          id?: string;
          season: string;
          status?: string;
          submitted_at?: string;
          submitted_by_user_id: string;
        };
        Update: {
          association_id?: string;
          competition_id?: string;
          created_at?: string;
          decided_at?: string | null;
          decided_by_user_id?: string | null;
          decision_note?: string | null;
          id?: string;
          season?: string;
          status?: string;
          submitted_at?: string;
          submitted_by_user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "competition_sanction_requests_association_id_fkey";
            columns: ["association_id"];
            isOneToOne: false;
            referencedRelation: "associations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "competition_sanction_requests_competition_id_fkey";
            columns: ["competition_id"];
            isOneToOne: false;
            referencedRelation: "competitions";
            referencedColumns: ["id"];
          },
        ];
      };
      competitions: {
        Row: {
          association_sanction_status: string;
          created_at: string;
          end_date: string;
          id: string;
          name: string;
          organizer_id: string;
          season: string;
          start_date: string;
          status: Database["public"]["Enums"]["entity_status"];
          venue: string;
        };
        ComputedFields: never;
        Insert: {
          association_sanction_status?: string;
          created_at?: string;
          end_date: string;
          id?: string;
          name: string;
          organizer_id: string;
          season: string;
          start_date: string;
          status?: Database["public"]["Enums"]["entity_status"];
          venue: string;
        };
        Update: {
          association_sanction_status?: string;
          created_at?: string;
          end_date?: string;
          id?: string;
          name?: string;
          organizer_id?: string;
          season?: string;
          start_date?: string;
          status?: Database["public"]["Enums"]["entity_status"];
          venue?: string;
        };
        Relationships: [];
      };
      consent_grants: {
        Row: {
          expires_at: string | null;
          granted: boolean;
          granted_at: string;
          guardian_id: string;
          id: string;
          notes: string | null;
          player_id: string;
          scope: Database["public"]["Enums"]["consent_scope"];
        };
        ComputedFields: never;
        Insert: {
          expires_at?: string | null;
          granted?: boolean;
          granted_at?: string;
          guardian_id: string;
          id?: string;
          notes?: string | null;
          player_id: string;
          scope: Database["public"]["Enums"]["consent_scope"];
        };
        Update: {
          expires_at?: string | null;
          granted?: boolean;
          granted_at?: string;
          guardian_id?: string;
          id?: string;
          notes?: string | null;
          player_id?: string;
          scope?: Database["public"]["Enums"]["consent_scope"];
        };
        Relationships: [
          {
            foreignKeyName: "consent_grants_guardian_id_fkey";
            columns: ["guardian_id"];
            isOneToOne: false;
            referencedRelation: "guardians";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "consent_grants_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["id"];
          },
        ];
      };
      drills: {
        Row: {
          category: string;
          coaching_points: string[];
          created_at: string;
          description: string;
          difficulty: string;
          duration_minutes: number;
          id: string;
          intensity: string;
          organization_id: string | null;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          category: string;
          coaching_points?: string[];
          created_at?: string;
          description: string;
          difficulty?: string;
          duration_minutes: number;
          id?: string;
          intensity?: string;
          organization_id?: string | null;
          title: string;
        };
        Update: {
          category?: string;
          coaching_points?: string[];
          created_at?: string;
          description?: string;
          difficulty?: string;
          duration_minutes?: number;
          id?: string;
          intensity?: string;
          organization_id?: string | null;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "drills_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      fee_plans: {
        Row: {
          amount_idr: number;
          billing_cycle: string;
          created_at: string;
          description: string | null;
          id: string;
          is_active: boolean;
          organization_id: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          amount_idr: number;
          billing_cycle: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          is_active?: boolean;
          organization_id: string;
          title: string;
        };
        Update: {
          amount_idr?: number;
          billing_cycle?: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          is_active?: boolean;
          organization_id?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "fee_plans_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      guardian_players: {
        Row: {
          access_status: string;
          created_at: string;
          guardian_id: string;
          id: string;
          is_primary: boolean;
          player_id: string;
        };
        ComputedFields: never;
        Insert: {
          access_status?: string;
          created_at?: string;
          guardian_id: string;
          id?: string;
          is_primary?: boolean;
          player_id: string;
        };
        Update: {
          access_status?: string;
          created_at?: string;
          guardian_id?: string;
          id?: string;
          is_primary?: boolean;
          player_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "guardian_players_guardian_id_fkey";
            columns: ["guardian_id"];
            isOneToOne: false;
            referencedRelation: "guardians";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "guardian_players_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["id"];
          },
        ];
      };
      guardians: {
        Row: {
          created_at: string;
          id: string;
          relationship_type: string;
          user_id: string;
          verified: boolean;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          relationship_type?: string;
          user_id: string;
          verified?: boolean;
        };
        Update: {
          created_at?: string;
          id?: string;
          relationship_type?: string;
          user_id?: string;
          verified?: boolean;
        };
        Relationships: [];
      };
      identity_documents: {
        Row: {
          created_at: string;
          document_kind: string;
          file_name: string;
          file_size: number;
          id: string;
          mime_type: string;
          player_id: string;
          status: string;
          storage_path: string;
          updated_at: string;
          verification_notes: string | null;
          verified_at: string | null;
          verified_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          document_kind: string;
          file_name: string;
          file_size: number;
          id?: string;
          mime_type: string;
          player_id: string;
          status?: string;
          storage_path: string;
          updated_at?: string;
          verification_notes?: string | null;
          verified_at?: string | null;
          verified_by?: string | null;
        };
        Update: {
          created_at?: string;
          document_kind?: string;
          file_name?: string;
          file_size?: number;
          id?: string;
          mime_type?: string;
          player_id?: string;
          status?: string;
          storage_path?: string;
          updated_at?: string;
          verification_notes?: string | null;
          verified_at?: string | null;
          verified_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "identity_documents_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["id"];
          },
        ];
      };
      invoices: {
        Row: {
          amount_idr: number;
          created_at: string;
          due_date: string;
          fee_plan_id: string | null;
          guardian_user_id: string;
          id: string;
          notes: string | null;
          organization_id: string;
          paid_at: string | null;
          player_id: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          amount_idr: number;
          created_at?: string;
          due_date: string;
          fee_plan_id?: string | null;
          guardian_user_id: string;
          id?: string;
          notes?: string | null;
          organization_id: string;
          paid_at?: string | null;
          player_id: string;
          status?: string;
        };
        Update: {
          amount_idr?: number;
          created_at?: string;
          due_date?: string;
          fee_plan_id?: string | null;
          guardian_user_id?: string;
          id?: string;
          notes?: string | null;
          organization_id?: string;
          paid_at?: string | null;
          player_id?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "invoices_fee_plan_id_fkey";
            columns: ["fee_plan_id"];
            isOneToOne: false;
            referencedRelation: "fee_plans";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoices_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoices_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["id"];
          },
        ];
      };
      matches: {
        Row: {
          away_score: number | null;
          away_team_id: string;
          competition_id: string;
          created_at: string;
          home_score: number | null;
          home_team_id: string;
          id: string;
          match_report: Json | null;
          referee_id: string | null;
          scheduled_at: string;
          status: string;
          venue: string;
        };
        ComputedFields: never;
        Insert: {
          away_score?: number | null;
          away_team_id: string;
          competition_id: string;
          created_at?: string;
          home_score?: number | null;
          home_team_id: string;
          id?: string;
          match_report?: Json | null;
          referee_id?: string | null;
          scheduled_at: string;
          status?: string;
          venue: string;
        };
        Update: {
          away_score?: number | null;
          away_team_id?: string;
          competition_id?: string;
          created_at?: string;
          home_score?: number | null;
          home_team_id?: string;
          id?: string;
          match_report?: Json | null;
          referee_id?: string | null;
          scheduled_at?: string;
          status?: string;
          venue?: string;
        };
        Relationships: [
          {
            foreignKeyName: "matches_away_team_id_fkey";
            columns: ["away_team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "matches_competition_id_fkey";
            columns: ["competition_id"];
            isOneToOne: false;
            referencedRelation: "competitions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "matches_home_team_id_fkey";
            columns: ["home_team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
        ];
      };
      organization_admin_assignment_events: {
        Row: {
          actor_user_id: string;
          created_at: string;
          event_type: string;
          id: string;
          organization_id: string;
          registration_application_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          actor_user_id: string;
          created_at?: string;
          event_type: string;
          id?: string;
          organization_id: string;
          registration_application_id: string;
          user_id: string;
        };
        Update: {
          actor_user_id?: string;
          created_at?: string;
          event_type?: string;
          id?: string;
          organization_id?: string;
          registration_application_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "organization_admin_assignment__registration_application_id_fkey";
            columns: ["registration_application_id"];
            isOneToOne: false;
            referencedRelation: "organization_registration_applications";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "organization_admin_assignment_events_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      organization_members: {
        Row: {
          approved_by: string | null;
          id: string;
          is_primary_admin: boolean;
          joined_at: string;
          membership_status: string;
          organization_id: string;
          registration_application_id: string | null;
          role_title: string;
          user_id: string;
          valid_from: string;
          valid_until: string | null;
        };
        ComputedFields: never;
        Insert: {
          approved_by?: string | null;
          id?: string;
          is_primary_admin?: boolean;
          joined_at?: string;
          membership_status?: string;
          organization_id: string;
          registration_application_id?: string | null;
          role_title?: string;
          user_id: string;
          valid_from?: string;
          valid_until?: string | null;
        };
        Update: {
          approved_by?: string | null;
          id?: string;
          is_primary_admin?: boolean;
          joined_at?: string;
          membership_status?: string;
          organization_id?: string;
          registration_application_id?: string | null;
          role_title?: string;
          user_id?: string;
          valid_from?: string;
          valid_until?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "organization_members_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "organization_members_registration_application_id_fkey";
            columns: ["registration_application_id"];
            isOneToOne: false;
            referencedRelation: "organization_registration_applications";
            referencedColumns: ["id"];
          },
        ];
      };
      organization_players: {
        Row: {
          created_at: string;
          end_date: string | null;
          id: string;
          jersey_number: number | null;
          membership_status: Database["public"]["Enums"]["entity_status"];
          organization_id: string;
          player_id: string;
          start_date: string;
          team_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          end_date?: string | null;
          id?: string;
          jersey_number?: number | null;
          membership_status?: Database["public"]["Enums"]["entity_status"];
          organization_id: string;
          player_id: string;
          start_date?: string;
          team_id?: string | null;
        };
        Update: {
          created_at?: string;
          end_date?: string | null;
          id?: string;
          jersey_number?: number | null;
          membership_status?: Database["public"]["Enums"]["entity_status"];
          organization_id?: string;
          player_id?: string;
          start_date?: string;
          team_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "organization_players_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "organization_players_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "organization_players_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
        ];
      };
      organization_registration_applications: {
        Row: {
          admin_assignment_status: string;
          applicant_email: string | null;
          applicant_full_name: string | null;
          board_members: NonNullable<Json>;
          city: string;
          created_at: string;
          created_by_user_id: string;
          description: string | null;
          duplicate_review_status: string;
          founded_year: number;
          home_venue: string | null;
          id: string;
          legal_form: string;
          legal_name: string | null;
          legal_registration_number: string | null;
          nominee_email: string | null;
          nominee_user_id: string | null;
          org_type: string;
          organization_id: string | null;
          organization_name: string;
          province: string;
          review_note: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          short_name: string;
          status: string;
          submission_mode: string;
          submitted_at: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          admin_assignment_status?: string;
          applicant_email?: string | null;
          applicant_full_name?: string | null;
          board_members?: NonNullable<Json>;
          city: string;
          created_at?: string;
          created_by_user_id: string;
          description?: string | null;
          duplicate_review_status?: string;
          founded_year: number;
          home_venue?: string | null;
          id?: string;
          legal_form: string;
          legal_name?: string | null;
          legal_registration_number?: string | null;
          nominee_email?: string | null;
          nominee_user_id?: string | null;
          org_type: string;
          organization_id?: string | null;
          organization_name: string;
          province: string;
          review_note?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          short_name: string;
          status?: string;
          submission_mode: string;
          submitted_at?: string | null;
          updated_at?: string;
        };
        Update: {
          admin_assignment_status?: string;
          applicant_email?: string | null;
          applicant_full_name?: string | null;
          board_members?: NonNullable<Json>;
          city?: string;
          created_at?: string;
          created_by_user_id?: string;
          description?: string | null;
          duplicate_review_status?: string;
          founded_year?: number;
          home_venue?: string | null;
          id?: string;
          legal_form?: string;
          legal_name?: string | null;
          legal_registration_number?: string | null;
          nominee_email?: string | null;
          nominee_user_id?: string | null;
          org_type?: string;
          organization_id?: string | null;
          organization_name?: string;
          province?: string;
          review_note?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          short_name?: string;
          status?: string;
          submission_mode?: string;
          submitted_at?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "organization_registration_applications_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      organization_registration_documents: {
        Row: {
          application_id: string;
          document_kind: string;
          file_name: string;
          file_size: number;
          id: string;
          mime_type: string;
          review_note: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          status: string;
          storage_path: string;
          uploaded_at: string;
        };
        ComputedFields: never;
        Insert: {
          application_id: string;
          document_kind: string;
          file_name: string;
          file_size: number;
          id?: string;
          mime_type: string;
          review_note?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: string;
          storage_path: string;
          uploaded_at?: string;
        };
        Update: {
          application_id?: string;
          document_kind?: string;
          file_name?: string;
          file_size?: number;
          id?: string;
          mime_type?: string;
          review_note?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: string;
          storage_path?: string;
          uploaded_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "organization_registration_documents_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "organization_registration_applications";
            referencedColumns: ["id"];
          },
        ];
      };
      organization_registration_review_events: {
        Row: {
          application_id: string;
          created_at: string;
          decision: string;
          document_id: string | null;
          event_type: string;
          id: string;
          note: string | null;
          reviewer_user_id: string;
        };
        ComputedFields: never;
        Insert: {
          application_id: string;
          created_at?: string;
          decision: string;
          document_id?: string | null;
          event_type: string;
          id?: string;
          note?: string | null;
          reviewer_user_id: string;
        };
        Update: {
          application_id?: string;
          created_at?: string;
          decision?: string;
          document_id?: string | null;
          event_type?: string;
          id?: string;
          note?: string | null;
          reviewer_user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "organization_registration_review_events_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "organization_registration_applications";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "organization_registration_review_events_document_id_fkey";
            columns: ["document_id"];
            isOneToOne: false;
            referencedRelation: "organization_registration_documents";
            referencedColumns: ["id"];
          },
        ];
      };
      organization_reviewer_scopes: {
        Row: {
          assigned_by: string;
          created_at: string;
          id: string;
          is_active: boolean;
          province: string;
          reviewer_user_id: string;
        };
        ComputedFields: never;
        Insert: {
          assigned_by: string;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          province: string;
          reviewer_user_id: string;
        };
        Update: {
          assigned_by?: string;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          province?: string;
          reviewer_user_id?: string;
        };
        Relationships: [];
      };
      organizations: {
        Row: {
          city: string;
          created_at: string;
          crest_color: string;
          description: string | null;
          founded_year: number;
          home_venue: string | null;
          id: string;
          legal_document_review_status: string;
          legal_form: string | null;
          legal_name: string | null;
          legal_registration_number: string | null;
          name: string;
          org_type: string;
          province: string;
          short_name: string;
          verification_status: Database["public"]["Enums"]["entity_status"];
        };
        ComputedFields: never;
        Insert: {
          city: string;
          created_at?: string;
          crest_color?: string;
          description?: string | null;
          founded_year: number;
          home_venue?: string | null;
          id?: string;
          legal_document_review_status?: string;
          legal_form?: string | null;
          legal_name?: string | null;
          legal_registration_number?: string | null;
          name: string;
          org_type: string;
          province: string;
          short_name: string;
          verification_status?: Database["public"]["Enums"]["entity_status"];
        };
        Update: {
          city?: string;
          created_at?: string;
          crest_color?: string;
          description?: string | null;
          founded_year?: number;
          home_venue?: string | null;
          id?: string;
          legal_document_review_status?: string;
          legal_form?: string | null;
          legal_name?: string | null;
          legal_registration_number?: string | null;
          name?: string;
          org_type?: string;
          province?: string;
          short_name?: string;
          verification_status?: Database["public"]["Enums"]["entity_status"];
        };
        Relationships: [];
      };
      person_identities: {
        Row: {
          created_at: string;
          created_by_user_id: string;
          custodian_user_id: string;
          date_of_birth: string;
          full_name: string;
          id: string;
          national_id_ciphertext: string;
          national_id_fingerprint: string;
          national_id_last4: string;
          organization_id: string | null;
          subject_kind: string;
          subject_user_id: string | null;
          updated_at: string;
          verification_status: string;
          verified_at: string | null;
          verified_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by_user_id: string;
          custodian_user_id: string;
          date_of_birth: string;
          full_name: string;
          id?: string;
          national_id_ciphertext: string;
          national_id_fingerprint: string;
          national_id_last4: string;
          organization_id?: string | null;
          subject_kind: string;
          subject_user_id?: string | null;
          updated_at?: string;
          verification_status?: string;
          verified_at?: string | null;
          verified_by?: string | null;
        };
        Update: {
          created_at?: string;
          created_by_user_id?: string;
          custodian_user_id?: string;
          date_of_birth?: string;
          full_name?: string;
          id?: string;
          national_id_ciphertext?: string;
          national_id_fingerprint?: string;
          national_id_last4?: string;
          organization_id?: string | null;
          subject_kind?: string;
          subject_user_id?: string | null;
          updated_at?: string;
          verification_status?: string;
          verified_at?: string | null;
          verified_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "person_identities_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      player_evaluations: {
        Row: {
          areas_for_growth: string[];
          coach_notes: string | null;
          coach_user_id: string;
          created_at: string;
          id: string;
          mental_social_score: number;
          organization_id: string;
          period: string;
          physical_score: number;
          player_id: string;
          published_at: string | null;
          status: string;
          strengths: string[];
          tactical_score: number;
          technical_score: number;
        };
        ComputedFields: never;
        Insert: {
          areas_for_growth?: string[];
          coach_notes?: string | null;
          coach_user_id: string;
          created_at?: string;
          id?: string;
          mental_social_score: number;
          organization_id: string;
          period: string;
          physical_score: number;
          player_id: string;
          published_at?: string | null;
          status?: string;
          strengths?: string[];
          tactical_score: number;
          technical_score: number;
        };
        Update: {
          areas_for_growth?: string[];
          coach_notes?: string | null;
          coach_user_id?: string;
          created_at?: string;
          id?: string;
          mental_social_score?: number;
          organization_id?: string;
          period?: string;
          physical_score?: number;
          player_id?: string;
          published_at?: string | null;
          status?: string;
          strengths?: string[];
          tactical_score?: number;
          technical_score?: number;
        };
        Relationships: [
          {
            foreignKeyName: "player_evaluations_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "player_evaluations_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["id"];
          },
        ];
      };
      player_journey_events: {
        Row: {
          created_at: string;
          event_date: string;
          event_type: string;
          id: string;
          metadata: NonNullable<Json>;
          organization_name: string;
          player_id: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          event_date: string;
          event_type: string;
          id?: string;
          metadata?: NonNullable<Json>;
          organization_name: string;
          player_id: string;
          title: string;
        };
        Update: {
          created_at?: string;
          event_date?: string;
          event_type?: string;
          id?: string;
          metadata?: NonNullable<Json>;
          organization_name?: string;
          player_id?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "player_journey_events_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["id"];
          },
        ];
      };
      players: {
        Row: {
          birth_year: number | null;
          created_at: string;
          date_of_birth: string;
          dominant_foot: string;
          football_id: string;
          full_name: string;
          gender: string;
          id: string;
          nickname: string | null;
          photo_url: string | null;
          primary_position: string;
          scout_discoverable: boolean;
          verification_status: Database["public"]["Enums"]["entity_status"];
        };
        ComputedFields: never;
        Insert: {
          birth_year?: never;
          created_at?: string;
          date_of_birth: string;
          dominant_foot: string;
          football_id: string;
          full_name: string;
          gender: string;
          id?: string;
          nickname?: string | null;
          photo_url?: string | null;
          primary_position: string;
          scout_discoverable?: boolean;
          verification_status?: Database["public"]["Enums"]["entity_status"];
        };
        Update: {
          birth_year?: never;
          created_at?: string;
          date_of_birth?: string;
          dominant_foot?: string;
          football_id?: string;
          full_name?: string;
          gender?: string;
          id?: string;
          nickname?: string | null;
          photo_url?: string | null;
          primary_position?: string;
          scout_discoverable?: boolean;
          verification_status?: Database["public"]["Enums"]["entity_status"];
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          city: string | null;
          created_at: string;
          full_name: string;
          id: string;
          phone: string | null;
          province: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          city?: string | null;
          created_at?: string;
          full_name: string;
          id: string;
          phone?: string | null;
          province?: string | null;
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          city?: string | null;
          created_at?: string;
          full_name?: string;
          id?: string;
          phone?: string | null;
          province?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      role_application_documents: {
        Row: {
          application_id: string;
          document_kind: string;
          file_name: string;
          file_size: number;
          id: string;
          identity_id: string;
          mime_type: string;
          review_note: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          status: string;
          storage_path: string;
          uploaded_at: string;
        };
        ComputedFields: never;
        Insert: {
          application_id: string;
          document_kind: string;
          file_name: string;
          file_size: number;
          id?: string;
          identity_id: string;
          mime_type: string;
          review_note?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: string;
          storage_path: string;
          uploaded_at?: string;
        };
        Update: {
          application_id?: string;
          document_kind?: string;
          file_name?: string;
          file_size?: number;
          id?: string;
          identity_id?: string;
          mime_type?: string;
          review_note?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: string;
          storage_path?: string;
          uploaded_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "role_application_documents_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "role_applications";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "role_application_documents_identity_id_fkey";
            columns: ["identity_id"];
            isOneToOne: false;
            referencedRelation: "person_identities";
            referencedColumns: ["id"];
          },
        ];
      };
      role_application_review_events: {
        Row: {
          application_id: string;
          created_at: string;
          decision: string;
          document_id: string | null;
          id: string;
          review_note: string | null;
          review_type: string;
          reviewer_user_id: string;
        };
        ComputedFields: never;
        Insert: {
          application_id: string;
          created_at?: string;
          decision: string;
          document_id?: string | null;
          id?: string;
          review_note?: string | null;
          review_type?: string;
          reviewer_user_id: string;
        };
        Update: {
          application_id?: string;
          created_at?: string;
          decision?: string;
          document_id?: string | null;
          id?: string;
          review_note?: string | null;
          review_type?: string;
          reviewer_user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "role_application_review_events_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "role_applications";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "role_application_review_events_document_id_fkey";
            columns: ["document_id"];
            isOneToOne: false;
            referencedRelation: "role_application_documents";
            referencedColumns: ["id"];
          },
        ];
      };
      role_applications: {
        Row: {
          account_identity_id: string;
          applicant_user_id: string;
          created_at: string;
          details: NonNullable<Json>;
          id: string;
          organization_id: string | null;
          requested_role: Database["public"]["Enums"]["app_role"];
          review_note: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          status: string;
          subject_identity_id: string;
          submitted_at: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          account_identity_id: string;
          applicant_user_id: string;
          created_at?: string;
          details?: NonNullable<Json>;
          id?: string;
          organization_id?: string | null;
          requested_role: Database["public"]["Enums"]["app_role"];
          review_note?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: string;
          subject_identity_id: string;
          submitted_at?: string | null;
          updated_at?: string;
        };
        Update: {
          account_identity_id?: string;
          applicant_user_id?: string;
          created_at?: string;
          details?: NonNullable<Json>;
          id?: string;
          organization_id?: string | null;
          requested_role?: Database["public"]["Enums"]["app_role"];
          review_note?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: string;
          subject_identity_id?: string;
          submitted_at?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "role_applications_account_identity_id_fkey";
            columns: ["account_identity_id"];
            isOneToOne: false;
            referencedRelation: "person_identities";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "role_applications_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "role_applications_subject_identity_id_fkey";
            columns: ["subject_identity_id"];
            isOneToOne: false;
            referencedRelation: "person_identities";
            referencedColumns: ["id"];
          },
        ];
      };
      team_coach_assignments: {
        Row: {
          assigned_by: string | null;
          coach_user_id: string;
          created_at: string;
          id: string;
          is_active: boolean;
          team_id: string;
        };
        ComputedFields: never;
        Insert: {
          assigned_by?: string | null;
          coach_user_id: string;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          team_id: string;
        };
        Update: {
          assigned_by?: string | null;
          coach_user_id?: string;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          team_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "team_coach_assignments_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
        ];
      };
      teams: {
        Row: {
          age_category: string;
          created_at: string;
          head_coach_name: string;
          id: string;
          name: string;
          organization_id: string;
          season: string;
          status: Database["public"]["Enums"]["entity_status"];
        };
        ComputedFields: never;
        Insert: {
          age_category: string;
          created_at?: string;
          head_coach_name: string;
          id?: string;
          name: string;
          organization_id: string;
          season: string;
          status?: Database["public"]["Enums"]["entity_status"];
        };
        Update: {
          age_category?: string;
          created_at?: string;
          head_coach_name?: string;
          id?: string;
          name?: string;
          organization_id?: string;
          season?: string;
          status?: Database["public"]["Enums"]["entity_status"];
        };
        Relationships: [
          {
            foreignKeyName: "teams_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      training_session_staff_notes: {
        Row: {
          notes: string;
          session_id: string;
          updated_at: string;
          updated_by: string;
        };
        ComputedFields: never;
        Insert: {
          notes: string;
          session_id: string;
          updated_at?: string;
          updated_by?: string;
        };
        Update: {
          notes?: string;
          session_id?: string;
          updated_at?: string;
          updated_by?: string;
        };
        Relationships: [
          {
            foreignKeyName: "training_session_staff_notes_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: true;
            referencedRelation: "training_sessions";
            referencedColumns: ["id"];
          },
        ];
      };
      training_sessions: {
        Row: {
          coach_user_id: string;
          created_at: string;
          drill_ids: string[];
          end_time: string;
          focus_area: string;
          id: string;
          organization_id: string;
          pitch_area: string;
          session_date: string;
          start_time: string;
          status: string;
          team_id: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          coach_user_id: string;
          created_at?: string;
          drill_ids?: string[];
          end_time: string;
          focus_area: string;
          id?: string;
          organization_id: string;
          pitch_area: string;
          session_date: string;
          start_time: string;
          status?: string;
          team_id: string;
          title: string;
        };
        Update: {
          coach_user_id?: string;
          created_at?: string;
          drill_ids?: string[];
          end_time?: string;
          focus_area?: string;
          id?: string;
          organization_id?: string;
          pitch_area?: string;
          session_date?: string;
          start_time?: string;
          status?: string;
          team_id?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "training_sessions_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "training_sessions_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
        ];
      };
      user_roles: {
        Row: {
          created_at: string;
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      accept_organization_admin_assignment: {
        Args: { _application_id: string };
        Returns: string;
      };
      decide_association_member: {
        Args: { _decision: string; _member_id: string; _review_note?: string };
        Returns: string;
      };
      decide_competition_sanction_request: {
        Args: {
          _decision: string;
          _decision_note?: string;
          _request_id: string;
        };
        Returns: string;
      };
      decide_organization_registration: {
        Args: {
          _application_id: string;
          _decision: string;
          _review_note?: string;
        };
        Returns: string;
      };
      get_association_member_detail: {
        Args: { _member_id: string };
        Returns: {
          football_id: string;
          full_name: string;
          id: string;
          kta_status: string;
          kta_valid_until: string;
          member_number: string;
          membership_status: string;
          organization_id: string;
          organization_name: string;
          primary_role: Database["public"]["Enums"]["app_role"];
          valid_from: string;
          valid_until: string;
          verification_code: string;
        }[];
      };
      get_my_association_workspace: {
        Args: Record<PropertyKey, never>;
        Returns: {
          code: string;
          id: string;
          name: string;
          province: string;
        }[];
      };
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
      };
      is_guardian_of_player: { Args: { _player_id: string }; Returns: boolean };
      is_org_admin: { Args: { _org_id: string }; Returns: boolean };
      is_player_in_user_org: { Args: { _player_id: string }; Returns: boolean };
      list_association_members: {
        Args: { _limit?: number; _search?: string; _status_filter?: string };
        Returns: {
          football_id: string;
          full_name: string;
          id: string;
          kta_status: string;
          member_number: string;
          membership_status: string;
          organization_id: string;
          organization_name: string;
          primary_role: Database["public"]["Enums"]["app_role"];
          valid_from: string;
          valid_until: string;
        }[];
      };
      resolve_organization_registration_duplicate: {
        Args: {
          _application_id: string;
          _decision: string;
          _review_note: string;
        };
        Returns: string;
      };
      review_organization_registration_document: {
        Args: { _decision: string; _document_id: string; _review_note?: string };
        Returns: string;
      };
      review_role_application: {
        Args: {
          _application_id: string;
          _decision: string;
          _review_note?: string;
        };
        Returns: string;
      };
      review_role_application_document: {
        Args: { _decision: string; _document_id: string; _review_note?: string };
        Returns: string;
      };
      submit_competition_sanction_request: {
        Args: { _competition_id: string };
        Returns: string;
      };
    };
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
      consent_scope:
        | "scouting_directory"
        | "public_profile"
        | "media_coverage"
        | "medical_records"
        | "competition_registration";
      entity_status:
        "active" | "pending" | "verified" | "draft" | "completed" | "cancelled" | "archived";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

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
} as const;

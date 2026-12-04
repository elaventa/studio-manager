// HAND-WRITTEN STAND-IN for the generated Supabase types.
// It covers only the tables and functions the app uses so far. Once your
// project is linked, replace this whole file with the real thing:
//   npx supabase@latest gen types typescript --linked | Out-File -Encoding utf8 src\lib\database.types.ts
// Short names (Branch, Member, Role, ...) live in src/lib/types.ts, so they
// survive regenerating this file.

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type Vertical = "tattoo" | "piercing" | "salon" | "spa" | "clinic" | "other";
type Plan = "pilot" | "starter" | "studio" | "studio_plus" | "cancelled";
type Role = "owner" | "manager" | "staff";

export type Database = {
  public: {
    Tables: {
      businesses: {
        Row: {
          id: string;
          name: string;
          vertical: Vertical;
          modules: string[];
          plan: Plan;
          plan_renews_at: string | null;
          timezone: string;
          logo_path: string | null;
          settings: Json;
          privacy_contact_name: string | null;
          privacy_contact_email: string | null;
          privacy_contact_phone: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: never; // created only through create_business()
        Update: {
          name?: string;
          vertical?: Vertical;
          timezone?: string;
          logo_path?: string | null;
          settings?: Json;
          privacy_contact_name?: string | null;
          privacy_contact_email?: string | null;
          privacy_contact_phone?: string | null;
        };
        Relationships: [];
      };
      branches: {
        Row: {
          id: string;
          business_id: string;
          name: string;
          address: string | null;
          phone: string | null;
          google_review_url: string | null;
          opening_hours: Json;
          active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          name: string;
          address?: string | null;
          phone?: string | null;
          google_review_url?: string | null;
          opening_hours?: Json;
          active?: boolean;
        };
        Update: {
          name?: string;
          address?: string | null;
          phone?: string | null;
          google_review_url?: string | null;
          opening_hours?: Json;
          active?: boolean;
        };
        Relationships: [];
      };
      members: {
        Row: {
          id: string;
          business_id: string;
          user_id: string | null;
          display_name: string;
          phone: string | null;
          role: Role;
          is_artist: boolean;
          default_branch_id: string | null;
          active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          user_id?: string | null;
          display_name: string;
          phone?: string | null;
          role?: Role;
          is_artist?: boolean;
          default_branch_id?: string | null;
          active?: boolean;
        };
        Update: {
          user_id?: string | null;
          display_name?: string;
          phone?: string | null;
          role?: Role;
          is_artist?: boolean;
          default_branch_id?: string | null;
          active?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "members_business_id_fkey";
            columns: ["business_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id"];
          },
        ];
      };
      clients: {
        Row: {
          id: string;
          business_id: string;
          full_name: string;
          phone: string | null;
          email: string | null;
          date_of_birth: string | null;
          gender: string | null;
          custom: Json;
          notes: string | null;
          whatsapp_opt_in: boolean;
          whatsapp_opt_in_at: string | null;
          first_branch_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          business_id: string;
          full_name: string;
          phone?: string | null;
          email?: string | null;
          date_of_birth?: string | null;
          gender?: string | null;
          custom?: Json;
          notes?: string | null;
          whatsapp_opt_in?: boolean;
          whatsapp_opt_in_at?: string | null;
          first_branch_id?: string | null;
        };
        Update: {
          full_name?: string;
          phone?: string | null;
          email?: string | null;
          date_of_birth?: string | null;
          gender?: string | null;
          custom?: Json;
          notes?: string | null;
          whatsapp_opt_in?: boolean;
          whatsapp_opt_in_at?: string | null;
        };
        Relationships: [];
      };
      form_templates: {
        Row: {
          id: string;
          business_id: string;
          name: string;
          kind: "consent" | "intake" | "aftercare" | "feedback" | "other";
          service_types: string[] | null;
          current_version_id: string | null;
          archived: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          name: string;
          kind?: "consent" | "intake" | "aftercare" | "feedback" | "other";
          service_types?: string[] | null;
          current_version_id?: string | null;
          archived?: boolean;
        };
        Update: {
          name?: string;
          kind?: "consent" | "intake" | "aftercare" | "feedback" | "other";
          service_types?: string[] | null;
          current_version_id?: string | null;
          archived?: boolean;
        };
        Relationships: [];
      };
      form_template_versions: {
        Row: {
          id: string;
          business_id: string;
          template_id: string;
          version: number;
          schema: Json;
          published_at: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          template_id: string;
          version: number;
          schema: Json;
          published_at?: string | null;
          created_by?: string | null;
        };
        Update: {
          schema?: Json;
          published_at?: string | null;
        };
        Relationships: [];
      };
      intake_links: {
        Row: {
          id: string;
          business_id: string;
          branch_id: string;
          template_id: string;
          token: string;
          mode: "kiosk" | "single_use";
          expires_at: string;
          used_at: string | null;
          revoked_at: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          business_id: string;
          branch_id: string;
          template_id: string;
          mode?: "kiosk" | "single_use";
          expires_at?: string;
          created_by?: string | null;
        };
        Update: {
          revoked_at?: string | null;
        };
        Relationships: [];
      };
      form_submissions: {
        // Only these columns are granted to signed-in users. "answers" is
        // read through rpc("open_submission"), which logs the access.
        Row: {
          id: string;
          business_id: string;
          branch_id: string | null;
          client_id: string;
          visit_id: string | null;
          template_version_id: string;
          answers: Json;
          consent: Json;
          submitted_via: "kiosk" | "qr" | "staff";
          submitted_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      visits: {
        Row: {
          id: string;
          business_id: string;
          branch_id: string;
          client_id: string | null;
          artist_id: string | null;
          service_type: string | null;
          description: string | null;
          status: "checked_in" | "in_progress" | "completed" | "cancelled";
          visit_at: string;
          completed_at: string | null;
          amount: number | null;
          currency: string;
          notes: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          business_id: string;
          branch_id: string;
          client_id?: string | null;
          artist_id?: string | null;
          service_type?: string | null;
          description?: string | null;
          status?: "checked_in" | "in_progress" | "completed" | "cancelled";
          visit_at?: string;
          amount?: number | null;
          notes?: string | null;
          created_by?: string | null;
        };
        Update: {
          branch_id?: string;
          artist_id?: string | null;
          service_type?: string | null;
          description?: string | null;
          status?: "checked_in" | "in_progress" | "completed" | "cancelled";
          visit_at?: string;
          amount?: number | null;
          notes?: string | null;
        };
        Relationships: [];
      };
      files: {
        Row: {
          id: string;
          business_id: string;
          client_id: string | null;
          visit_id: string | null;
          submission_id: string | null;
          field_id: string | null;
          kind: "signature" | "id_document" | "area_photo" | "work_photo" | "healed_photo" | "other";
          sensitivity: "normal" | "health" | "id";
          bucket: string;
          path: string;
          mime_type: string | null;
          size_bytes: number | null;
          uploaded_by: string | null;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      follow_up_rules: {
        Row: {
          id: string;
          business_id: string;
          name: string;
          purpose: "aftercare" | "healed_photo" | "review" | "rebook" | "other";
          service_types: string[] | null;
          offset_days: number;
          message_template: string;
          requires_opt_in: boolean;
          active: boolean;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: never;
        Update: {
          name?: string;
          offset_days?: number;
          message_template?: string;
          active?: boolean;
        };
        Relationships: [];
      };
      follow_up_tasks: {
        Row: {
          id: string;
          business_id: string;
          rule_id: string;
          visit_id: string;
          client_id: string;
          branch_id: string;
          due_date: string;
          status: "pending" | "sent" | "skipped" | "failed";
          channel: "whatsapp_link" | "whatsapp_api" | "sms" | "manual";
          acted_by: string | null;
          acted_at: string | null;
          created_at: string;
        };
        Insert: never;
        // Only these columns are granted to signed-in users.
        Update: {
          status?: "pending" | "sent" | "skipped" | "failed";
          acted_by?: string | null;
          acted_at?: string | null;
        };
        Relationships: [];
      };
      access_log: {
        Row: {
          id: number;
          business_id: string;
          actor_user_id: string | null;
          actor_member_id: string | null;
          action: string;
          entity_type: string;
          entity_id: string | null;
          detail: Json;
          at: string;
        };
        Insert: {
          business_id: string;
          actor_user_id?: string | null;
          actor_member_id?: string | null;
          action: string;
          entity_type: string;
          entity_id?: string | null;
          detail?: Json;
        };
        Update: never;
        Relationships: [];
      };
    };
    Views: {
      // security_invoker view: the caller's RLS applies.
      visit_stats_daily: {
        Row: {
          business_id: string;
          branch_id: string;
          artist_id: string | null;
          day: string;
          visits: number;
          completed: number;
          amount: number;
        };
        Relationships: [];
      };
    };
    Functions: {
      create_business: {
        Args: { p_name: string; p_vertical?: string; p_owner_name?: string };
        Returns: string;
      };
      get_intake_form: {
        Args: { p_token: string };
        Returns: Json;
      };
      submit_intake: {
        Args: {
          p_token: string;
          p_template_version_id: string;
          p_client: Json;
          p_visit: Json;
          p_answers: Json;
          p_consent: Json;
          p_files?: Json;
        };
        Returns: string;
      };
      log_access: {
        Args: { p_business_id: string; p_action: string; p_entity_type: string; p_entity_id: string; p_detail?: Json };
        Returns: undefined;
      };
      open_submission: {
        Args: { p_submission_id: string };
        Returns: Database["public"]["Tables"]["form_submissions"]["Row"];
      };
      erase_client: {
        Args: { p_client_id: string; p_reason?: string };
        Returns: { bucket: string; path: string }[];
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

// HAND-WRITTEN STAND-IN for the generated Supabase types.
// It covers only the tables this scaffold uses. Once your project is linked,
// replace this whole file with the real thing:
//   npx supabase@latest gen types typescript --linked > src/lib/database.types.ts
// The generated file has the same shape, so no other code needs to change.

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
    };
    Views: { [_ in never]: never };
    Functions: {
      create_business: {
        Args: { p_name: string; p_vertical?: string; p_owner_name?: string };
        Returns: string;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

export type Tables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];
export type Business = Tables<"businesses">;
export type Branch = Tables<"branches">;
export type Member = Tables<"members">;
export type { Vertical, Plan, Role };

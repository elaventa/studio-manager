// Short names for table rows. Kept apart from database.types.ts so that
// regenerating that file (npx supabase gen types ...) doesn't remove them.
import type { Database } from "@/lib/database.types";

type PublicTables = Database["public"]["Tables"];

export type Tables<T extends keyof PublicTables> = PublicTables[T]["Row"];

export type Business = Tables<"businesses">;
export type Branch = Tables<"branches">;
export type Member = Tables<"members">;
export type FormTemplate = Tables<"form_templates">;
export type FormTemplateVersion = Tables<"form_template_versions">;
export type IntakeLink = Tables<"intake_links">;
export type Client = Tables<"clients">;
export type Visit = Tables<"visits">;
export type FileRow = Tables<"files">;
export type VisitStatus = Visit["status"];

export type Role = Member["role"];
export type Vertical = Business["vertical"];
export type Plan = Business["plan"];

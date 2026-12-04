// Studio Manager: form template format v1 (TypeScript types).
// Shared by the form builder, the tablet/QR renderer and server-side validation.
// The same FormField shape is used for client custom fields (client_field_defs.field).

/** Plain string, or one string per language code ("en", "hi", "ml", "kok"). "en" is required. */
export type LocalText = string | ({ en: string } & Record<string, string>);

export type Sensitivity = "normal" | "health" | "id";

/** Where an answer is copied when the form is submitted. */
export type MapsTo =
  | "client.full_name" | "client.phone" | "client.email" | "client.date_of_birth"
  | "client.gender" | "client.whatsapp_opt_in"
  | `client.custom.${string}`
  | "visit.artist_id" | "visit.service_type" | "visit.description" | "visit.amount"
  /** Saved in form_submissions.consent.guardian (DPDP: who consented for a minor). */
  | "consent.guardian_name" | "consent.guardian_relation";

/** Show a field or section only when another answer matches. */
export type ShowIf =
  | { field: string; equals: string | number | boolean }
  | { field: string; in: (string | number)[] }
  | { field: string; not_empty: true }
  | { field: string; age_under: number };          // for date_of_birth fields

export interface Option { value: string; label: LocalText }

interface Base {
  /** Stable key, snake_case. Never reuse a removed id for a different question. */
  id: string;
  label?: LocalText;
  help?: LocalText;
  required?: boolean;
  show_if?: ShowIf;
  maps_to?: MapsTo;
  sensitivity?: Sensitivity;      // default "normal"
  /** Hidden on the client's QR/kiosk view; staff fill it on their login. */
  staff_only?: boolean;
}

export type FormField =
  | (Base & { type: "paragraph"; text: LocalText })                        // display only
  | (Base & { type: "text"; max_length?: number; pattern?: string })
  | (Base & { type: "textarea"; max_length?: number })
  | (Base & { type: "number"; min?: number; max?: number; step?: number; unit?: string })
  | (Base & { type: "phone"; default_country?: string })                   // stored as E.164
  | (Base & { type: "email" })
  | (Base & { type: "date"; default?: "today"; min?: string; max?: string })
  | (Base & { type: "date_of_birth"; min_age?: number;
              under_age?: "block" | "require_guardian" })
  | (Base & { type: "single_choice"; options: Option[];
              display?: "radio" | "dropdown" | "buttons"; allow_other?: boolean })
  | (Base & { type: "multi_choice"; options: Option[]; min?: number; max?: number;
              none_option?: boolean; flag_if?: "any" })
  | (Base & { type: "yes_no"; details_if?: "yes" | "no"; details_label?: LocalText;
              flag_if?: "yes" | "no" })
  | (Base & { type: "consent"; statement: LocalText;
              purpose?: "notice" | "service" | "marketing" | "portfolio" })
  | (Base & { type: "signature"; signer: "client" | "guardian" | "staff" })
  | (Base & { type: "photo"; max_files?: number; capture?: "camera" | "any";
              file_kind?: "area_photo" | "work_photo" | "healed_photo" | "other" })
  | (Base & { type: "id_document";
              accepted: ("passport" | "driving_licence" | "voter_id" | "pan" | "aadhaar_masked")[];
              capture_number: "none" | "last4" | "full";
              photo?: { sides: ("front" | "back")[]; capture?: "camera" | "any" } })
  | (Base & { type: "body_area"; multiple?: boolean; allow_note?: boolean; areas?: Option[] })
  | (Base & { type: "staff_picker"; filter?: { is_artist?: boolean; branch?: "current" } });

export type FieldType = FormField["type"];

export interface Section {
  id: string;
  title?: LocalText;
  description?: LocalText;
  show_if?: ShowIf;
  fields: FormField[];
}

export interface FormTemplateV1 {
  format: 1;
  title: LocalText;
  languages?: string[];
  /** DPDP notice shown before the form. Its version is saved with every submission. */
  notice?: { version: string; text: LocalText; purposes: string[]; retention: string };
  sections: Section[];
}

// ---------- Answers (form_submissions.answers), keyed by field id ----------

export type Answer =
  | string                                            // text, textarea, email, phone (E.164), date, date_of_birth (YYYY-MM-DD), single_choice, staff_picker (members.id)
  | number                                            // number
  | string[]                                          // multi_choice
  | { answer: boolean; details?: string }             // yes_no
  | { accepted: boolean; at: string }                 // consent (ISO time)
  | { file_id: string }                               // signature (files.id)
  | { file_ids: string[] }                            // photo
  | { doc_type: string; number?: string; number_last4?: string; file_ids: string[] } // id_document
  | { areas: string[]; note?: string };               // body_area

export type Answers = Record<string, Answer | null>;

/** Saved in form_submissions.consent as evidence of what the client agreed to. */
export interface ConsentRecord {
  notice_version: string;
  language: string;
  agreed_at: string;
  accepted: string[];        // consent field ids ticked
  declined: string[];        // optional consent field ids left unticked
  user_agent?: string;
  ip_hash?: string;          // hash, not the raw IP
  guardian?: { name: string; relation: string };
}

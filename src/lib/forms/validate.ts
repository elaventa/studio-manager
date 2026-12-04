// Visibility rules and answer validation for form templates (format 1).
// Pure TypeScript with no server imports: the tablet/QR form runs it in the
// browser for quick feedback, and the submit route runs it again on the
// server, which is the check that counts.

import type { FormField, FormTemplateV1, Section, ShowIf } from "@/lib/form-template.types";
import { normalizePhone } from "@/lib/phone";

export type Audience = "client" | "staff";
export type Ctx = { today: string; audience: Audience };

/** What the browser holds while the form is being filled in. */
export type Draft = Record<string, unknown>;

/**
 * Checked answers, before files have ids. The submit route swaps
 * `path`/`paths` for `file_id`/`file_ids` once it has saved the files.
 */
export type CleanAnswer =
  | string
  | number
  | string[]
  | { answer: boolean; details?: string }
  | { accepted: boolean }
  | { path: string }
  | { paths: string[] }
  | { doc_type: string; number?: string; number_last4?: string; paths: string[] }
  | { areas: string[]; note?: string };

export type CleanAnswers = Record<string, CleanAnswer>;

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDate(s: unknown): s is string {
  if (typeof s !== "string" || !ISO_DATE.test(s)) return false;
  const d = new Date(s + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Whole years between a YYYY-MM-DD birth date and today (YYYY-MM-DD). */
export function ageOn(dob: string, today: string): number | null {
  if (!isValidDate(dob) || !isValidDate(today)) return null;
  const [y1, m1, d1] = dob.split("-").map(Number);
  const [y2, m2, d2] = today.split("-").map(Number);
  let age = y2 - y1;
  if (m2 < m1 || (m2 === m1 && d2 < d1)) age--;
  return age;
}

/** Today's date (YYYY-MM-DD) in a time zone such as Asia/Kolkata. */
export function todayIn(timeZone: string, now = new Date()): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

// ---------------------------------------------------------------------------
// Visibility
// ---------------------------------------------------------------------------

function comparable(v: unknown): unknown {
  if (v && typeof v === "object" && "answer" in v) return (v as { answer: unknown }).answer;
  if (v && typeof v === "object" && "accepted" in v) return (v as { accepted: unknown }).accepted;
  return v;
}

function matches(cond: ShowIf | undefined, values: Map<string, unknown>, today: string): boolean {
  if (!cond) return true;
  const v = comparable(values.get(cond.field));
  if ("equals" in cond) return v === cond.equals;
  if ("in" in cond) return (cond.in as unknown[]).includes(v);
  if ("not_empty" in cond) return !isEmptyValue(v);
  if ("age_under" in cond) {
    const age = typeof v === "string" ? ageOn(v, today) : null;
    return age !== null && age < cond.age_under;
  }
  return true;
}

export type Visibility = {
  /** Sections the person will see, in order. */
  sections: { section: Section; fields: FormField[] }[];
  /** Every shown field by id. */
  fields: Map<string, FormField>;
};

/**
 * Works out what is shown, in form order. A show_if rule only "sees" an
 * answer if that field is itself shown, so a hidden answer left over from
 * an earlier choice can't switch anything on.
 */
export function computeVisibility(schema: FormTemplateV1, draft: Draft, ctx: Ctx): Visibility {
  const shownValues = new Map<string, unknown>();
  const fields = new Map<string, FormField>();
  const sections: Visibility["sections"] = [];

  for (const section of schema.sections) {
    if (!matches(section.show_if, shownValues, ctx.today)) continue;
    const shown: FormField[] = [];
    for (const field of section.fields) {
      if (field.staff_only && ctx.audience === "client") continue;
      if (!matches(field.show_if, shownValues, ctx.today)) continue;
      shown.push(field);
      fields.set(field.id, field);
      shownValues.set(field.id, draft[field.id]);
    }
    if (shown.length) sections.push({ section, fields: shown });
  }
  return { sections, fields };
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

function isEmptyValue(v: unknown): boolean {
  if (v === undefined || v === null) return true;
  if (typeof v === "string") return v.trim() === "";
  if (Array.isArray(v)) return v.length === 0;
  return false;
}

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const strArray = (v: unknown) =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.length > 0 && x.length <= 300) : [];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const E164 = /^\+[1-9][0-9]{6,14}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Result = { error?: string; value?: CleanAnswer };

/** Check one shown field. No value and no error = not answered (allowed). */
export function validateField(field: FormField, raw: unknown, ctx: Ctx): Result {
  const required = !!field.required;
  const missing = (msg = "This is required."): Result => (required ? { error: msg } : {});

  switch (field.type) {
    case "paragraph":
      return {};

    case "text":
    case "textarea": {
      const s = str(raw);
      if (!s) return missing();
      const max = field.max_length ?? (field.type === "text" ? 500 : 5000);
      if (s.length > max) return { error: `Keep it under ${max} characters.` };
      if (field.type === "text" && field.pattern) {
        try {
          if (!new RegExp(`^(?:${field.pattern})$`).test(s)) return { error: "That doesn't look right." };
        } catch {
          /* bad pattern in the template: ignore it */
        }
      }
      return { value: s };
    }

    case "number": {
      if (isEmptyValue(raw)) return missing();
      const n = typeof raw === "number" ? raw : Number(str(raw));
      if (!Number.isFinite(n)) return { error: "Enter a number." };
      if (field.min !== undefined && n < field.min) return { error: `The lowest allowed is ${field.min}.` };
      if (field.max !== undefined && n > field.max) return { error: `The highest allowed is ${field.max}.` };
      return { value: n };
    }

    case "phone": {
      const s = str(raw);
      if (!s) return missing("Enter your mobile number.");
      const n = normalizePhone(s);
      if (!n || n === "invalid" || !E164.test(n)) {
        return { error: "Enter a 10-digit mobile number, or + and the country code." };
      }
      return { value: n };
    }

    case "email": {
      const s = str(raw).toLowerCase();
      if (!s) return missing();
      if (s.length > 254 || !EMAIL.test(s)) return { error: "Enter a valid email address." };
      return { value: s };
    }

    case "date": {
      const s = str(raw);
      if (!s) return missing("Pick a date.");
      if (!isValidDate(s)) return { error: "Pick a valid date." };
      if (field.min && s < field.min) return { error: `Pick a date on or after ${field.min}.` };
      if (field.max && s > field.max) return { error: `Pick a date on or before ${field.max}.` };
      return { value: s };
    }

    case "date_of_birth": {
      const s = str(raw);
      if (!s) return missing("Enter your date of birth.");
      const age = isValidDate(s) ? ageOn(s, ctx.today) : null;
      if (age === null || s > ctx.today || age > 120) return { error: "Enter a valid date of birth." };
      if (field.min_age !== undefined && age < field.min_age && field.under_age !== "require_guardian") {
        return { error: `You must be at least ${field.min_age} years old.` };
      }
      return { value: s };
    }

    case "single_choice": {
      const s = str(raw);
      if (!s) return missing("Choose one.");
      if (field.options.some((o) => o.value === s)) return { value: s };
      if (field.allow_other && s.length <= 200) return { value: s };
      return { error: "Choose one of the options." };
    }

    case "multi_choice": {
      const values = [...new Set(strArray(raw))];
      if (!values.length) return missing("Choose at least one" + (field.none_option ? ", or None." : "."));
      if (values.includes("none")) {
        if (!field.none_option) return { error: "Choose from the options." };
        if (values.length > 1) return { error: "Choose None, or the ones that apply, not both." };
        return { value: ["none"] };
      }
      if (!values.every((v) => field.options.some((o) => o.value === v))) return { error: "Choose from the options." };
      if (field.min !== undefined && values.length < field.min) return { error: `Choose at least ${field.min}.` };
      if (field.max !== undefined && values.length > field.max) return { error: `Choose at most ${field.max}.` };
      return { value: values };
    }

    case "yes_no": {
      const r = raw as { answer?: unknown; details?: unknown } | undefined;
      if (typeof r?.answer !== "boolean") return missing("Choose Yes or No.");
      const wantsDetails =
        (field.details_if === "yes" && r.answer) || (field.details_if === "no" && !r.answer);
      if (!wantsDetails) return { value: { answer: r.answer } };
      const details = str(r.details);
      if (!details) return { error: "Please give details." };
      if (details.length > 1000) return { error: "Keep it under 1000 characters." };
      return { value: { answer: r.answer, details } };
    }

    case "consent": {
      const accepted = raw === true || (raw as { accepted?: unknown } | undefined)?.accepted === true;
      if (required && !accepted) return { error: "Please tick to agree." };
      return { value: { accepted } };
    }

    case "signature": {
      const path = str((raw as { path?: unknown } | undefined)?.path);
      if (!path) return missing("Please sign, then tap Use this signature.");
      return { value: { path } };
    }

    case "photo": {
      const paths = strArray((raw as { paths?: unknown } | undefined)?.paths);
      if (!paths.length) return missing("Please add a photo.");
      const max = field.max_files ?? 3;
      if (paths.length > max) return { error: `Add at most ${max} photos.` };
      return { value: { paths } };
    }

    case "id_document": {
      const r = (raw ?? {}) as { doc_type?: unknown; number?: unknown; paths?: unknown };
      const docType = str(r.doc_type);
      const paths = strArray(r.paths);
      const number = str(r.number).replace(/\s/g, "");
      if (!docType && !paths.length && !number) return missing("Choose your ID and add a photo.");
      if (!field.accepted.includes(docType as never)) return { error: "Choose which ID you are showing." };

      const value: { doc_type: string; number?: string; number_last4?: string; paths: string[] } = {
        doc_type: docType,
        paths,
      };
      if (field.capture_number === "last4") {
        if (!/^[A-Za-z0-9]{4}$/.test(number)) return { error: "Enter the last 4 characters of the ID number." };
        value.number_last4 = number.toUpperCase();
      } else if (field.capture_number === "full") {
        if (!/^[A-Za-z0-9/-]{4,30}$/.test(number)) return { error: "Enter the ID number." };
        // Never keep a full Aadhaar number, even if the template asks for it.
        if (docType === "aadhaar_masked") value.number_last4 = number.slice(-4).toUpperCase();
        else value.number = number.toUpperCase();
      }
      const sides = field.photo?.sides.length ?? 0;
      if (paths.length < sides) return { error: sides > 1 ? "Add a photo of each side." : "Add a photo of the ID." };
      if (paths.length > Math.max(sides, 1)) return { error: "Too many photos." };
      return { value };
    }

    case "body_area": {
      const r = (raw ?? {}) as { areas?: unknown; note?: unknown };
      const areas = [...new Set(strArray(r.areas))];
      const note = str(r.note);
      if (!areas.length) return missing("Choose where on the body.");
      if (!field.multiple && areas.length > 1) return { error: "Choose one area." };
      if (field.areas && !areas.every((a) => field.areas!.some((o) => o.value === a))) {
        return { error: "Choose from the areas shown." };
      }
      if (!field.areas && !areas.every((a) => /^[a-z_]{2,40}$/.test(a))) return { error: "Choose from the areas shown." };
      if (note.length > 300) return { error: "Keep the note under 300 characters." };
      return { value: field.allow_note && note ? { areas, note } : { areas } };
    }

    case "staff_picker": {
      const s = str(raw);
      if (!s) return missing("Choose a person.");
      if (!UUID.test(s)) return { error: "Choose from the list." };
      return { value: s };
    }
  }
}

/**
 * Validate the shown fields (all of them, or one section's). Returns errors
 * by field id, and the cleaned answers of the shown, answered fields.
 */
export function validateAnswers(
  schema: FormTemplateV1,
  draft: Draft,
  ctx: Ctx,
  onlySectionId?: string,
): { errors: Record<string, string>; answers: CleanAnswers; visibility: Visibility } {
  const visibility = computeVisibility(schema, draft, ctx);
  const errors: Record<string, string> = {};
  const answers: CleanAnswers = {};
  for (const { section, fields } of visibility.sections) {
    if (onlySectionId && section.id !== onlySectionId) continue;
    for (const field of fields) {
      const r = validateField(field, draft[field.id], ctx);
      if (r.error) errors[field.id] = r.error;
      else if (r.value !== undefined) answers[field.id] = r.value;
    }
  }
  return { errors, answers, visibility };
}

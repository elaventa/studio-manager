// Checks a form template (format 1) before it is published. Published
// versions are frozen, so a mistake here would be stuck in every consent
// signed with that version. Strict objects catch typos in key names.

import { z } from "zod";
import type { FormField, FormTemplateV1 } from "@/lib/form-template.types";

const ID = /^[a-z][a-z0-9_]{0,39}$/;

const localText = z.union([
  z.string().min(1),
  z.object({ en: z.string().min(1) }).catchall(z.string()),
]);

const showIf = z.union([
  z.strictObject({ field: z.string(), equals: z.union([z.string(), z.number(), z.boolean()]) }),
  z.strictObject({ field: z.string(), in: z.array(z.union([z.string(), z.number()])).min(1) }),
  z.strictObject({ field: z.string(), not_empty: z.literal(true) }),
  z.strictObject({ field: z.string(), age_under: z.number().int().min(1).max(120) }),
]);

const mapsTo = z.union([
  z.enum([
    "client.full_name", "client.phone", "client.email", "client.date_of_birth",
    "client.gender", "client.whatsapp_opt_in",
    "visit.artist_id", "visit.service_type", "visit.description", "visit.amount",
    "consent.guardian_name", "consent.guardian_relation",
  ]),
  z.string().regex(/^client\.custom\.[a-z][a-z0-9_]{0,39}$/, "client.custom.<key> must be snake_case"),
]);

const option = z.strictObject({ value: z.string().regex(/^[a-z0-9_]{1,40}$/, "option values must be snake_case"), label: localText });

const base = {
  id: z.string().regex(ID, "field ids must be snake_case, starting with a letter"),
  label: localText.optional(),
  help: localText.optional(),
  required: z.boolean().optional(),
  show_if: showIf.optional(),
  maps_to: mapsTo.optional(),
  sensitivity: z.enum(["normal", "health", "id"]).optional(),
  staff_only: z.boolean().optional(),
};

const field = z.discriminatedUnion("type", [
  z.strictObject({ ...base, type: z.literal("paragraph"), text: localText }),
  z.strictObject({ ...base, type: z.literal("text"), max_length: z.number().int().positive().optional(), pattern: z.string().optional() }),
  z.strictObject({ ...base, type: z.literal("textarea"), max_length: z.number().int().positive().optional() }),
  z.strictObject({ ...base, type: z.literal("number"), min: z.number().optional(), max: z.number().optional(), step: z.number().positive().optional(), unit: z.string().optional() }),
  z.strictObject({ ...base, type: z.literal("phone"), default_country: z.string().length(2).optional() }),
  z.strictObject({ ...base, type: z.literal("email") }),
  z.strictObject({ ...base, type: z.literal("date"), default: z.literal("today").optional(), min: z.iso.date().optional(), max: z.iso.date().optional() }),
  z.strictObject({ ...base, type: z.literal("date_of_birth"), min_age: z.number().int().min(1).max(100).optional(), under_age: z.enum(["block", "require_guardian"]).optional() }),
  z.strictObject({ ...base, type: z.literal("single_choice"), options: z.array(option).min(1), display: z.enum(["radio", "dropdown", "buttons"]).optional(), allow_other: z.boolean().optional() }),
  z.strictObject({ ...base, type: z.literal("multi_choice"), options: z.array(option).min(1), min: z.number().int().min(0).optional(), max: z.number().int().min(1).optional(), none_option: z.boolean().optional(), flag_if: z.literal("any").optional() }),
  z.strictObject({ ...base, type: z.literal("yes_no"), details_if: z.enum(["yes", "no"]).optional(), details_label: localText.optional(), flag_if: z.enum(["yes", "no"]).optional() }),
  z.strictObject({ ...base, type: z.literal("consent"), statement: localText, purpose: z.enum(["notice", "service", "marketing", "portfolio"]).optional() }),
  z.strictObject({ ...base, type: z.literal("signature"), signer: z.enum(["client", "guardian", "staff"]) }),
  z.strictObject({ ...base, type: z.literal("photo"), max_files: z.number().int().min(1).max(10).optional(), capture: z.enum(["camera", "any"]).optional(), file_kind: z.enum(["area_photo", "work_photo", "healed_photo", "other"]).optional() }),
  z.strictObject({
    ...base,
    type: z.literal("id_document"),
    accepted: z.array(z.enum(["passport", "driving_licence", "voter_id", "pan", "aadhaar_masked"])).min(1),
    capture_number: z.enum(["none", "last4", "full"]),
    photo: z.strictObject({ sides: z.array(z.enum(["front", "back"])).min(1).max(2), capture: z.enum(["camera", "any"]).optional() }).optional(),
  }),
  z.strictObject({ ...base, type: z.literal("body_area"), multiple: z.boolean().optional(), allow_note: z.boolean().optional(), areas: z.array(option).min(1).optional() }),
  z.strictObject({ ...base, type: z.literal("staff_picker"), filter: z.strictObject({ is_artist: z.boolean().optional(), branch: z.literal("current").optional() }).optional() }),
]);

const section = z.strictObject({
  id: z.string().regex(ID, "section ids must be snake_case"),
  title: localText.optional(),
  description: localText.optional(),
  show_if: showIf.optional(),
  fields: z.array(field).min(1),
});

/** Which field types each maps_to target accepts. */
const MAPS_TO_TYPES: Record<string, FormField["type"][]> = {
  "client.full_name": ["text"],
  "client.phone": ["phone"],
  "client.email": ["email"],
  "client.date_of_birth": ["date_of_birth", "date"],
  "client.gender": ["single_choice", "text"],
  "client.whatsapp_opt_in": ["consent"],
  "visit.artist_id": ["staff_picker"],
  "visit.service_type": ["single_choice", "text"],
  "visit.description": ["text", "textarea"],
  "visit.amount": ["number"],
  "consent.guardian_name": ["text"],
  "consent.guardian_relation": ["single_choice", "text"],
};

export const formTemplateSchema = z
  .strictObject({
    format: z.literal(1),
    title: localText,
    languages: z.array(z.string().regex(/^[a-z]{2,3}$/)).optional(),
    notice: z.strictObject({
      version: z.string().min(1).max(40),
      text: localText,
      purposes: z.array(z.string()).min(1),
      retention: z.string().min(1),
    }),
    sections: z.array(section).min(1),
  })
  .superRefine((tpl, ctx) => {
    const seen = new Map<string, FormField>();
    const sectionIds = new Set<string>();
    const mapped = new Set<string>();
    const issue = (message: string, path: (string | number)[]) => ctx.addIssue({ code: "custom", message, path });

    if (tpl.languages && !tpl.languages.includes("en")) issue('languages must include "en"', ["languages"]);

    const checkShowIf = (s: { field: string } & Record<string, unknown>, path: (string | number)[]) => {
      const target = seen.get(s.field);
      if (!target) issue(`show_if refers to "${s.field}", which must be a field earlier in the form`, path);
      else if ("age_under" in s && target.type !== "date_of_birth" && target.type !== "date") {
        issue(`age_under needs a date_of_birth field, but "${s.field}" is ${target.type}`, path);
      }
    };

    tpl.sections.forEach((sec, si) => {
      if (sectionIds.has(sec.id)) issue(`section id "${sec.id}" is used twice`, ["sections", si, "id"]);
      sectionIds.add(sec.id);
      if (sec.show_if) checkShowIf(sec.show_if, ["sections", si, "show_if"]);

      sec.fields.forEach((f, fi) => {
        const path = ["sections", si, "fields", fi];
        if (seen.has(f.id)) issue(`field id "${f.id}" is used twice`, [...path, "id"]);
        if (f.show_if) checkShowIf(f.show_if, [...path, "show_if"]);
        if (f.type !== "paragraph" && f.type !== "consent" && !f.label) issue(`field "${f.id}" needs a label`, [...path, "label"]);

        if (f.maps_to) {
          if (mapped.has(f.maps_to)) issue(`two fields map to ${f.maps_to}`, [...path, "maps_to"]);
          mapped.add(f.maps_to);
          const allowed = f.maps_to.startsWith("client.custom.") ? null : MAPS_TO_TYPES[f.maps_to];
          if (allowed && !allowed.includes(f.type)) issue(`${f.maps_to} can't come from a ${f.type} field`, [...path, "maps_to"]);
          if (f.maps_to.startsWith("client.custom.") && ["signature", "photo", "id_document", "paragraph"].includes(f.type)) {
            issue(`a ${f.type} field can't be copied to a client custom field`, [...path, "maps_to"]);
          }
        }
        if (f.maps_to === "client.whatsapp_opt_in" && f.type === "consent" && f.required) {
          issue("WhatsApp marketing consent must be optional (DPDP: consent can't be forced)", [...path, "required"]);
        }
        if (f.type === "consent" && (f.purpose === "marketing" || f.purpose === "portfolio") && f.required && f.maps_to !== "client.whatsapp_opt_in") {
          issue("marketing and portfolio consents must be optional", [...path, "required"]);
        }
        if ((f.type === "single_choice" || f.type === "multi_choice") && new Set(f.options.map((o) => o.value)).size !== f.options.length) {
          issue(`field "${f.id}" has two options with the same value`, [...path, "options"]);
        }
        if (f.type === "text" && f.pattern) {
          try {
            new RegExp(f.pattern);
          } catch {
            issue(`field "${f.id}" has a pattern that isn't a valid regular expression`, [...path, "pattern"]);
          }
        }
        seen.set(f.id, f as FormField);
      });
    });

    const nameField = [...seen.values()].find((f) => f.maps_to === "client.full_name");
    if (!nameField) issue("one field must have maps_to: client.full_name", ["sections"]);
    else if (!nameField.required || nameField.staff_only || nameField.show_if) {
      issue("the client.full_name field must be required, always shown and not staff_only", ["sections"]);
    }
    const noticeConsent = [...seen.values()].find((f) => f.type === "consent" && f.purpose === "notice");
    if (!noticeConsent || !noticeConsent.required || noticeConsent.show_if || noticeConsent.staff_only) {
      issue('add a required, always-shown consent field with purpose "notice" (agreeing to the privacy notice)', ["sections"]);
    }
  });

export type TemplateCheck =
  | { ok: true; template: FormTemplateV1 }
  | { ok: false; errors: string[] };

/** Parse JSON text (or an object) and check it. Errors are human-readable lines. */
export function checkTemplate(input: string | unknown): TemplateCheck {
  let data: unknown = input;
  if (typeof input === "string") {
    try {
      data = JSON.parse(input);
    } catch (e) {
      return { ok: false, errors: [`Not valid JSON: ${(e as Error).message}`] };
    }
  }
  const parsed = formTemplateSchema.safeParse(data);
  if (parsed.success) return { ok: true, template: parsed.data as FormTemplateV1 };
  return {
    ok: false,
    errors: parsed.error.issues.slice(0, 20).map((i) => {
      const where = i.path.length ? describePath(data, i.path) + ": " : "";
      return where + i.message;
    }),
  };
}

/** "sections.2.fields.3.label" -> "section health, field allergies, label" */
function describePath(data: unknown, path: PropertyKey[]): string {
  const parts: string[] = [];
  let node: unknown = data;
  for (let i = 0; i < path.length; i++) {
    const key = path[i];
    const next = node && typeof node === "object" ? (node as Record<PropertyKey, unknown>)[key] : undefined;
    if ((key === "sections" || key === "fields") && typeof path[i + 1] === "number") {
      const item = (next as unknown[] | undefined)?.[path[i + 1] as number] as { id?: string } | undefined;
      parts.push(`${key === "sections" ? "section" : "field"} ${item?.id ?? "#" + ((path[i + 1] as number) + 1)}`);
      node = item;
      i++;
      continue;
    }
    parts.push(String(key));
    node = next;
  }
  return parts.join(", ");
}

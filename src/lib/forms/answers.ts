import type { FormField, FormTemplateV1 } from "@/lib/form-template.types";
import { DEFAULT_BODY_AREAS, ID_DOC_NAMES, t } from "@/lib/forms/text";

// Turns stored answers back into readable lines for staff, using the exact
// template version the client signed.

export type ShownAnswer =
  | { kind: "text"; field: FormField; text: string; flagged: boolean }
  | { kind: "files"; field: FormField; text?: string; fileIds: string[] };

const optionLabel = (field: FormField, value: string) => {
  const options =
    field.type === "single_choice" || field.type === "multi_choice"
      ? field.options
      : field.type === "body_area"
        ? field.areas ?? DEFAULT_BODY_AREAS
        : [];
  const o = options.find((x) => x.value === value);
  return o ? t(o.label, "en") : value;
};

export function readableAnswers(schema: FormTemplateV1, answers: Record<string, unknown>) {
  const sections: { title: string; items: ShownAnswer[] }[] = [];
  for (const section of schema.sections) {
    const items: ShownAnswer[] = [];
    for (const field of section.fields) {
      const a = answers[field.id];
      if (a === undefined || a === null || field.type === "paragraph") continue;
      const item = describe(field, a);
      if (item) items.push(item);
    }
    if (items.length) sections.push({ title: t(section.title, "en") || section.id, items });
  }
  return sections;
}

function describe(field: FormField, a: unknown): ShownAnswer | null {
  const text = (s: string, flagged = false): ShownAnswer => ({ kind: "text", field, text: s, flagged });
  switch (field.type) {
    case "yes_no": {
      const v = a as { answer: boolean; details?: string };
      const flagged = (field.flag_if === "yes" && v.answer) || (field.flag_if === "no" && !v.answer);
      return text(`${v.answer ? "Yes" : "No"}${v.details ? `: ${v.details}` : ""}`, flagged);
    }
    case "multi_choice": {
      const v = (a as string[]) ?? [];
      if (v.includes("none")) return text("None of these");
      return text(v.map((x) => optionLabel(field, x)).join(", "), field.flag_if === "any" && v.length > 0);
    }
    case "single_choice":
      return text(optionLabel(field, String(a)));
    case "consent": {
      const v = a as { accepted: boolean; at?: string };
      return text(v.accepted ? "Agreed" : "Did not agree");
    }
    case "body_area": {
      const v = a as { areas: string[]; note?: string };
      return text(v.areas.map((x) => optionLabel(field, x)).join(", ") + (v.note ? ` (${v.note})` : ""));
    }
    case "signature":
      return { kind: "files", field, fileIds: [(a as { file_id: string }).file_id] };
    case "photo":
      return { kind: "files", field, fileIds: (a as { file_ids: string[] }).file_ids ?? [] };
    case "id_document": {
      const v = a as { doc_type: string; number?: string; number_last4?: string; file_ids?: string[] };
      const num = v.number ? ` · ${v.number}` : v.number_last4 ? ` · ending ${v.number_last4}` : "";
      return { kind: "files", field, text: `${ID_DOC_NAMES[v.doc_type] ?? v.doc_type}${num}`, fileIds: v.file_ids ?? [] };
    }
    default:
      return text(String(a));
  }
}

/** Label for a field: its label, or for consent fields the statement. */
export function fieldTitle(field: FormField) {
  if (field.type === "consent") return t(field.statement, "en");
  return t(field.label, "en") || field.id;
}

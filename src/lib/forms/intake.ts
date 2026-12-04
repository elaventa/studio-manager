import "server-only";
import { createHmac, randomUUID } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ConsentRecord, FormField, FormTemplateV1 } from "@/lib/form-template.types";
import type { CleanAnswers, Visibility } from "@/lib/forms/validate";

// Server side of the public tablet / QR form. Everything here runs with the
// secret key, so every function starts from the link token and never trusts
// ids sent by the browser.

export const FILE_BUCKET = "client-files";
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
};

export type IntakeForm = {
  link_id: string;
  mode: "kiosk" | "single_use";
  expires_at: string;
  business: {
    id: string;
    name: string;
    timezone: string;
    privacy_contact_name: string | null;
    privacy_contact_email: string | null;
    privacy_contact_phone: string | null;
  };
  branch: { id: string; name: string };
  template_version_id: string;
  schema: FormTemplateV1;
};

const TOKEN = /^[0-9a-f]{48}$/;

/** The form behind a link, or null if the link is unknown, used, expired or revoked. */
export async function loadIntakeForm(token: string): Promise<IntakeForm | null> {
  if (!TOKEN.test(token)) return null;
  const { data, error } = await createAdminClient().rpc("get_intake_form", { p_token: token });
  if (error) throw new Error(`get_intake_form failed: ${error.message}`);
  if (!data || typeof data !== "object" || !("link_id" in data)) {
    // Migration 002 adds link_id. Without it, uploads can't be checked.
    if (data && typeof data === "object") {
      throw new Error("Run supabase/migrations/20261204120000_intake_submit_v2.sql first.");
    }
    return null;
  }
  return data as unknown as IntakeForm;
}

/** Folder for this link's uploads. submit_intake() checks the same prefix. */
export function uploadFolder(form: IntakeForm) {
  return `${form.business.id}/intake/${form.link_id}`;
}

export function newUploadPath(form: IntakeForm, mimeType: string) {
  return `${uploadFolder(form)}/${randomUUID()}.${IMAGE_TYPES[mimeType]}`;
}

/** Fields that take files, and which kind of file each one makes. */
export function fileKindFor(field: FormField): { kind: string; sensitivity: string } | null {
  switch (field.type) {
    case "signature":
      return { kind: "signature", sensitivity: field.sensitivity ?? "normal" };
    case "photo":
      return { kind: field.file_kind ?? "other", sensitivity: field.sensitivity ?? "normal" };
    case "id_document":
      return { kind: "id_document", sensitivity: "id" };
    default:
      return null;
  }
}

type StoredFile = {
  id: string;
  path: string;
  kind: string;
  sensitivity: string;
  field_id: string;
  mime_type: string | null;
  size_bytes: number | null;
};

/**
 * Swap upload paths in the answers for file ids, after checking that each
 * file really is in this link's folder. Returns the files rows to create.
 */
export async function attachFiles(
  form: IntakeForm,
  answers: CleanAnswers,
  visibility: Visibility,
): Promise<{ answers: Record<string, unknown>; files: StoredFile[] } | { error: string }> {
  const folder = uploadFolder(form);
  const { data: listed, error } = await createAdminClient()
    .storage.from(FILE_BUCKET)
    .list(folder, { limit: 1000 });
  if (error) return { error: `Could not check uploads: ${error.message}` };
  const objects = new Map((listed ?? []).map((o) => [`${folder}/${o.name}`, o]));

  const files: StoredFile[] = [];
  const out: Record<string, unknown> = { ...answers };
  const used = new Set<string>();

  const take = (fieldId: string, path: string): string | null => {
    const field = visibility.fields.get(fieldId);
    const kind = field && fileKindFor(field);
    const obj = objects.get(path);
    if (!kind || !obj || used.has(path)) return null;
    used.add(path);
    const meta = (obj.metadata ?? {}) as { size?: number; mimetype?: string };
    const id = randomUUID();
    files.push({
      id,
      path,
      field_id: fieldId,
      ...kind,
      mime_type: meta.mimetype ?? null,
      size_bytes: typeof meta.size === "number" ? meta.size : null,
    });
    return id;
  };

  for (const [fieldId, value] of Object.entries(answers)) {
    if (!value || typeof value !== "object" || Array.isArray(value)) continue;
    if ("path" in value) {
      const id = take(fieldId, value.path);
      if (!id) return { error: "A signature upload is missing. Please sign again." };
      out[fieldId] = { file_id: id };
    } else if ("paths" in value) {
      const ids: string[] = [];
      for (const p of value.paths) {
        const id = take(fieldId, p);
        if (!id) return { error: "A photo upload is missing. Please add it again." };
        ids.push(id);
      }
      const { paths: _paths, ...rest } = value as { paths: string[] } & Record<string, unknown>;
      void _paths;
      out[fieldId] = "doc_type" in value ? { ...rest, file_ids: ids } : { file_ids: ids };
    }
  }
  return { answers: out, files };
}

/** Copy answers onto the client and visit (maps_to), and build the DPDP consent record. */
export function mapAnswers(
  form: IntakeForm,
  answers: CleanAnswers,
  visibility: Visibility,
  meta: { language: string; userAgent: string | null; ip: string | null },
) {
  const now = new Date().toISOString();
  const client: Record<string, unknown> = { custom: {} as Record<string, unknown> };
  const visit: Record<string, unknown> = {};
  const guardian: { name?: string; relation?: string } = {};
  const accepted: string[] = [];
  const declined: string[] = [];
  const stamped: Record<string, unknown> = {};

  for (const [id, field] of visibility.fields) {
    const value = answers[id];
    if (field.type === "consent") {
      const yes = !!(value && typeof value === "object" && "accepted" in value && value.accepted);
      (yes ? accepted : declined).push(id);
      stamped[id] = { accepted: yes, at: now };
    }
    if (!field.maps_to || value === undefined) continue;

    const plain =
      field.type === "consent"
        ? (value as { accepted: boolean }).accepted
        : field.type === "yes_no"
          ? (value as { answer: boolean }).answer
          : value;

    const [target, key, sub] = field.maps_to.split(".");
    if (target === "client" && key === "custom" && sub) (client.custom as Record<string, unknown>)[sub] = plain;
    else if (target === "client") client[key] = plain;
    else if (target === "visit") visit[key] = plain;
    else if (field.maps_to === "consent.guardian_name") guardian.name = String(plain);
    else if (field.maps_to === "consent.guardian_relation") guardian.relation = String(plain);
  }

  const consent: ConsentRecord = {
    notice_version: form.schema.notice?.version ?? "none",
    language: meta.language,
    agreed_at: now,
    accepted,
    declined,
    user_agent: meta.userAgent?.slice(0, 300) ?? undefined,
    ip_hash: meta.ip ? hashIp(meta.ip) : undefined,
    ...(guardian.name ? { guardian: { name: guardian.name, relation: guardian.relation ?? "" } } : {}),
  };

  return { client, visit, consent, answers: { ...answers, ...stamped } as CleanAnswers };
}

/** A keyed hash, so the raw IP address is never stored (DPDP: data minimisation). */
function hashIp(ip: string) {
  const key = process.env.SUPABASE_SECRET_KEY ?? "studio-manager";
  return createHmac("sha256", key).update(ip).digest("hex").slice(0, 32);
}

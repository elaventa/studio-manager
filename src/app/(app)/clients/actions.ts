"use server";

import { redirect } from "next/navigation";
import { getMember, getUser, requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { zonedLocalToIso } from "@/lib/dates";
import { clientSchema, eraseSchema, fieldErrors, visitSchema, type FormState } from "@/lib/validation";

function clientError(error: { code?: string; message: string }): FormState {
  if (error.code === "23505") {
    return { error: "Another client already has this phone number. Search for them on the Clients page." };
  }
  return { error: `Could not save the client: ${error.message}` };
}

export async function addClient(_prev: FormState, formData: FormData): Promise<FormState> {
  const member = await getMember();
  const parsed = clientSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);
  const { stop_whatsapp: _ignored, ...v } = parsed.data;
  void _ignored;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("clients")
    .insert({ ...v, business_id: member.business_id, first_branch_id: member.default_branch_id })
    .select("id")
    .single();
  if (error) return clientError(error);
  redirect(`/clients/${data.id}?saved=1`);
}

export async function updateClientDetails(clientId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const member = await getMember();
  const parsed = clientSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);
  const { stop_whatsapp, ...v } = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("clients")
    .update({ ...v, ...(stop_whatsapp ? { whatsapp_opt_in: false } : {}) })
    .eq("id", clientId)
    .eq("business_id", member.business_id)
    .select("id");
  if (error) return clientError(error);
  if (!data?.length) return { error: "Client not found." };
  await supabase.rpc("log_access", {
    p_business_id: member.business_id,
    p_action: "update",
    p_entity_type: "client",
    p_entity_id: clientId,
    p_detail: stop_whatsapp ? { whatsapp_opt_in: "withdrawn" } : {},
  });
  redirect(`/clients/${clientId}?saved=1`);
}

/** Add a visit (visitId null) or change one. Completing a visit creates its follow-ups (database trigger). */
export async function saveVisit(
  clientId: string,
  visitId: string | null,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const member = await getMember();
  const user = await getUser();
  const parsed = visitSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);
  const v = parsed.data;
  const visitAt = zonedLocalToIso(v.visit_at, member.business.timezone);
  if (!visitAt) return { fieldErrors: { visit_at: ["Pick the date and time"] }, error: "Please fix the highlighted fields." };

  const row = { ...v, visit_at: visitAt };
  const supabase = await createClient();
  const result = visitId
    ? await supabase.from("visits").update(row).eq("id", visitId).eq("client_id", clientId).select("id, status")
    : await supabase
        .from("visits")
        .insert({ ...row, business_id: member.business_id, client_id: clientId, created_by: user.id })
        .select("id, status");
  if (result.error) return { error: `Could not save the visit: ${result.error.message}` };
  if (!result.data?.length) return { error: "Visit not found." };
  redirect(`/clients/${clientId}?visit=${result.data[0].status === "completed" ? "completed" : "saved"}`);
}

/**
 * DPDP erasure on the client's request. Deletes the client, their signed
 * forms, photos and follow-ups; visits stay without the client so totals
 * don't change. Then deletes the files from storage.
 */
export async function eraseClientData(clientId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireRole(["owner", "manager"]);
  const parsed = eraseSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);

  const supabase = await createClient();
  const { data: client } = await supabase.from("clients").select("id, full_name").eq("id", clientId).maybeSingle();
  if (!client) return { error: "Client not found." };
  if (client.full_name.trim().toLowerCase() !== parsed.data.confirm_name.toLowerCase()) {
    return { fieldErrors: { confirm_name: ["The name doesn't match."] }, error: "Please fix the highlighted fields." };
  }

  const { data: files, error } = await supabase.rpc("erase_client", { p_client_id: clientId, p_reason: parsed.data.reason });
  if (error) return { error: `Could not erase: ${error.message}` };

  // The rows are gone; now the bytes. The admin key is needed because the
  // bucket has no browser access at all.
  const byBucket = new Map<string, string[]>();
  for (const f of files ?? []) byBucket.set(f.bucket, [...(byBucket.get(f.bucket) ?? []), f.path]);
  const admin = createAdminClient();
  let failed = 0;
  for (const [bucket, paths] of byBucket) {
    for (let i = 0; i < paths.length; i += 100) {
      const { error: rmError } = await admin.storage.from(bucket).remove(paths.slice(i, i + 100));
      if (rmError) failed += paths.slice(i, i + 100).length;
    }
  }
  redirect(`/clients?erased=1${failed ? `&left=${failed}` : ""}`);
}

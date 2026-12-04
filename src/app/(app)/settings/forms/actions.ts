"use server";

import { redirect } from "next/navigation";
import { getUser, requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { checkTemplate } from "@/lib/forms/template-schema";
import type { Json } from "@/lib/database.types";
import type { FormState } from "@/lib/validation";
import starter from "../../../../../supabase/form-templates/form-template.tattoo-consent.v1.json";

/** Add the ready-made tattoo consent form (Prav Ink v1) as a new, published form. */
export async function addStarterForm(): Promise<void> {
  const member = await requireRole(["owner", "manager"]);
  const user = await getUser();
  const checked = checkTemplate(starter);
  if (!checked.ok) throw new Error("The starter template is invalid: " + checked.errors.join("; "));

  const supabase = await createClient();
  const { data: tpl, error } = await supabase
    .from("form_templates")
    .insert({ business_id: member.business_id, name: "Tattoo consent", kind: "consent", service_types: null })
    .select("id")
    .single();
  if (error) throw new Error(`Could not add the form: ${error.message}`);

  const published = await publish(member.business_id, tpl.id, 1, checked.template as unknown as Json, user.id);
  if (published.error) throw new Error(published.error);
  redirect(`/settings/forms/${tpl.id}?added=1`);
}

/** Save the edited JSON as the next version and make it the one new clients get. */
export async function publishNewVersion(templateId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const member = await requireRole(["owner", "manager"]);
  const user = await getUser();
  const name = String(formData.get("name") ?? "").trim();
  if (!name || name.length > 80) return { fieldErrors: { name: ["Give the form a name (up to 80 characters)."] }, error: "Please fix the highlighted fields." };

  const checked = checkTemplate(String(formData.get("schema") ?? ""));
  if (!checked.ok) return { error: "The form has problems:\n" + checked.errors.join("\n") };

  const supabase = await createClient();
  const { data: latest, error: readError } = await supabase
    .from("form_template_versions")
    .select("version")
    .eq("template_id", templateId)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (readError) return { error: `Could not read the form: ${readError.message}` };

  const result = await publish(member.business_id, templateId, (latest?.version ?? 0) + 1, checked.template as unknown as Json, user.id, name);
  if (result.error) return { error: result.error };
  redirect(`/settings/forms/${templateId}?published=${result.version}`);
}

export async function setArchived(templateId: string, archived: boolean): Promise<void> {
  const member = await requireRole(["owner", "manager"]);
  const supabase = await createClient();
  const { error } = await supabase
    .from("form_templates")
    .update({ archived })
    .eq("id", templateId)
    .eq("business_id", member.business_id);
  if (error) throw new Error(`Could not update the form: ${error.message}`);
  redirect(`/settings/forms/${templateId}`);
}

// Published versions are frozen by a database trigger, so a signed consent
// always points at the exact wording the client saw.
async function publish(businessId: string, templateId: string, version: number, schema: Json, userId: string, name?: string) {
  const supabase = await createClient();
  const { data: v, error } = await supabase
    .from("form_template_versions")
    .insert({
      business_id: businessId,
      template_id: templateId,
      version,
      schema,
      published_at: new Date().toISOString(),
      created_by: userId,
    })
    .select("id, version")
    .single();
  if (error) {
    if (error.code === "23505") return { error: "Someone else published a version just now. Reload and try again." };
    return { error: `Could not publish: ${error.message}` };
  }
  const { error: pointError } = await supabase
    .from("form_templates")
    .update({ current_version_id: v.id, ...(name ? { name } : {}) })
    .eq("id", templateId)
    .eq("business_id", businessId);
  if (pointError) return { error: `Version ${v.version} was saved but not switched on: ${pointError.message}` };
  return { version: v.version };
}

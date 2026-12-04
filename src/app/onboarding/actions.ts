"use server";

import { redirect } from "next/navigation";
import { findMember, getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fieldErrors, onboardingSchema, type FormState } from "@/lib/validation";

export async function createBusiness(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getUser();
  // Stop a double-submit from creating two businesses.
  if (await findMember()) redirect("/dashboard");

  const parsed = onboardingSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);
  const v = parsed.data;

  const supabase = await createClient();

  // 1. Business + owner membership + default follow-up rules (one DB function).
  const { data: businessId, error } = await supabase.rpc("create_business", {
    p_name: v.business_name,
    p_vertical: v.vertical,
    p_owner_name: v.owner_name,
  });
  if (error || !businessId) return { error: `Could not create the business: ${error?.message}` };

  // 2. DPDP: who clients contact about their data. Shown on every consent form.
  await supabase
    .from("businesses")
    .update({ privacy_contact_name: v.owner_name, privacy_contact_email: v.privacy_email })
    .eq("id", businessId);

  // 3. First branch. If this fails the business still exists, and the
  //    dashboard will ask them to add a branch, so nothing is lost.
  const { data: branch, error: branchError } = await supabase
    .from("branches")
    .insert({
      business_id: businessId,
      name: v.branch_name,
      address: v.branch_address,
      phone: v.branch_phone,
    })
    .select("id")
    .single();
  if (branchError) redirect("/settings/branches/new?first=1");

  // 4. Owner's own staff record: their branch, and whether they also tattoo.
  await supabase
    .from("members")
    .update({ default_branch_id: branch.id, is_artist: v.owner_is_artist })
    .eq("business_id", businessId)
    .eq("user_id", user.id);

  redirect("/dashboard?welcome=1");
}

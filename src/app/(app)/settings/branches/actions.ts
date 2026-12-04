"use server";

import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { branchSchema, fieldErrors, type FormState } from "@/lib/validation";

function friendly(error: { code?: string; message: string; hint?: string | null }): FormState {
  // Raised by the branch-limit trigger in the database.
  if (error.hint === "upgrade_plan" || /allows \d+ active branch/.test(error.message)) {
    return { error: `${error.message}. Upgrade your plan or switch off another branch first.` };
  }
  return { error: `Could not save the branch: ${error.message}` };
}

export async function createBranch(_prev: FormState, formData: FormData): Promise<FormState> {
  const member = await requireRole(["owner", "manager"]);
  const parsed = branchSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase
    .from("branches")
    .insert({ ...parsed.data, business_id: member.business_id });
  if (error) return friendly(error);
  redirect("/settings/branches?saved=1");
}

export async function updateBranch(
  branchId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const member = await requireRole(["owner", "manager"]);
  const parsed = branchSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("branches")
    .update(parsed.data)
    .eq("id", branchId)
    .eq("business_id", member.business_id)
    .select("id");
  if (error) return friendly(error);
  if (!data?.length) return { error: "Branch not found, or you can't edit it." };
  redirect("/settings/branches?saved=1");
}

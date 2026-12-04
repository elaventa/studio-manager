"use server";

import { redirect } from "next/navigation";
import { requireRole, type CurrentMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { fieldErrors, inviteSchema, memberSchema, type FormState } from "@/lib/validation";
import type { Role } from "@/lib/database.types";

// The database already blocks managers from touching owners and managers
// (RLS on members). These checks give a clear message instead of an error.
function roleNotAllowed(me: CurrentMember, role: Role): FormState | null {
  if (me.role === "manager" && role !== "staff") {
    return { error: "Managers can add and edit staff only. Ask the owner to change roles." };
  }
  return null;
}

export async function createMember(_prev: FormState, formData: FormData): Promise<FormState> {
  const me = await requireRole(["owner", "manager"]);
  const parsed = memberSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);
  const denied = roleNotAllowed(me, parsed.data.role);
  if (denied) return denied;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("members")
    .insert({ ...parsed.data, business_id: me.business_id })
    .select("id")
    .single();
  if (error) return { error: `Could not add this person: ${error.message}` };
  redirect(`/settings/staff/${data.id}?created=1`);
}

export async function updateMember(memberId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const me = await requireRole(["owner", "manager"]);
  const parsed = memberSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);
  const v = parsed.data;

  const supabase = await createClient();
  const { data: target } = await supabase.from("members").select("*").eq("id", memberId).maybeSingle();
  if (!target) return { error: "Team member not found." };

  const denied = roleNotAllowed(me, target.role) ?? roleNotAllowed(me, v.role);
  if (denied) return denied;

  // Don't let anyone lock themselves (or the business) out.
  if (target.id === me.id && (v.role !== me.role || !v.active)) {
    return { error: "You can't change your own role or switch yourself off. Ask another owner." };
  }
  if (target.role === "owner" && (v.role !== "owner" || !v.active)) {
    const { count } = await supabase
      .from("members")
      .select("id", { count: "exact", head: true })
      .eq("role", "owner")
      .eq("active", true)
      .neq("id", target.id);
    if (!count) return { error: "The business needs at least one active owner." };
  }

  const { error } = await supabase.from("members").update(v).eq("id", memberId).eq("business_id", me.business_id);
  if (error) return { error: `Could not save: ${error.message}` };
  redirect("/settings/staff?saved=1");
}

/**
 * Give a team member a login: Supabase emails them an invite, they pick a
 * password, and their account is linked to this staff record.
 */
export async function inviteMember(memberId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const me = await requireRole(["owner", "manager"]);
  const parsed = inviteSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);

  // Check permission with the user's own client (RLS) BEFORE using the secret key.
  const supabase = await createClient();
  const { data: target } = await supabase.from("members").select("*").eq("id", memberId).maybeSingle();
  if (!target) return { error: "Team member not found." };
  if (target.user_id) return { error: "This person can already sign in." };
  const denied = roleNotAllowed(me, target.role);
  if (denied) return denied;

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.inviteUserByEmail(parsed.data.email, {
    redirectTo: `${siteUrl}/auth/confirm?next=/auth/set-password`,
    data: { display_name: target.display_name },
  });
  if (error) {
    if (error.code === "email_exists" || /already been registered/i.test(error.message)) {
      return {
        error:
          "This email already has a Studio Manager account. Linking an existing account isn't built yet; use another email for now.",
      };
    }
    return { error: `Could not send the invite: ${error.message}` };
  }

  // Link through RLS again, so the database re-checks the permission.
  const { error: linkError } = await supabase
    .from("members")
    .update({ user_id: data.user.id })
    .eq("id", memberId)
    .eq("business_id", me.business_id);
  if (linkError) return { error: `Invite sent, but linking failed: ${linkError.message}` };

  return { message: `Invite sent to ${parsed.data.email}. They'll get an email to choose a password.` };
}

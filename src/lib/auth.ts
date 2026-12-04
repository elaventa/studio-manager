import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Business, Member, Role } from "@/lib/database.types";

// Data access layer: every page and action gets the user and business from
// here, never from a form field or the URL. RLS checks again in the database.

export type CurrentUser = { id: string; email: string | null };
export type CurrentMember = Member & { business: Business };

/** The signed-in user, or a redirect to /login. */
export const getUser = cache(async (): Promise<CurrentUser> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) redirect("/login");
  return { id: claims.sub, email: (claims.email as string | undefined) ?? null };
});

/** The user's active membership, or null if they haven't set up a business yet. */
export const findMember = cache(async (): Promise<CurrentMember | null> => {
  const user = await getUser();
  const supabase = await createClient();
  // A user can belong to more than one business. For the pilot we take the
  // oldest; a business switcher can come later.
  const { data, error } = await supabase
    .from("members")
    .select("*, business:businesses!inner(*)")
    .eq("user_id", user.id)
    .eq("active", true)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Could not load your membership: ${error.message}`);
  return (data as CurrentMember | null) ?? null;
});

/** The user's membership, or a redirect to onboarding. */
export async function getMember(): Promise<CurrentMember> {
  const member = await findMember();
  if (!member) redirect("/onboarding");
  return member;
}

/** Like getMember, but only for the given roles. Others go to the dashboard. */
export async function requireRole(roles: Role[]): Promise<CurrentMember> {
  const member = await getMember();
  if (!roles.includes(member.role)) redirect("/dashboard?denied=1");
  return member;
}

export function canManageSetup(role: Role) {
  return role === "owner" || role === "manager";
}

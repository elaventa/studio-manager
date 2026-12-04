"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getMember, getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "@/lib/validation";

const startSchema = z.object({
  branch_id: z.uuid("Choose a branch"),
  template_id: z.uuid("Choose a form"),
  mode: z.enum(["kiosk", "single_use"]),
});

// Kiosk links stay open on the studio tablet for the working day.
// QR links work once, for one client, within a day.
const KIOSK_HOURS = 14;
const QR_HOURS = 24;

export async function startIntake(_prev: FormState, formData: FormData): Promise<FormState> {
  const member = await getMember();
  const user = await getUser();
  const parsed = startSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;

  const supabase = await createClient();
  const { data: tpl } = await supabase
    .from("form_templates")
    .select("id, current_version_id, archived")
    .eq("id", v.template_id)
    .maybeSingle();
  if (!tpl || tpl.archived || !tpl.current_version_id) return { error: "That form isn't published yet." };

  const hours = v.mode === "kiosk" ? KIOSK_HOURS : QR_HOURS;
  const { data: link, error } = await supabase
    .from("intake_links")
    .insert({
      business_id: member.business_id,
      branch_id: v.branch_id,
      template_id: v.template_id,
      mode: v.mode,
      expires_at: new Date(Date.now() + hours * 3600_000).toISOString(),
      created_by: user.id,
    })
    .select("id, token")
    .single();
  if (error) return { error: `Could not start the form: ${error.message}` };

  redirect(v.mode === "kiosk" ? `/f/${link.token}` : `/check-in/links/${link.id}`);
}

export async function revokeLink(linkId: string): Promise<void> {
  const member = await getMember();
  const supabase = await createClient();
  const { error } = await supabase
    .from("intake_links")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", linkId)
    .eq("business_id", member.business_id);
  if (error) throw new Error(`Could not switch off the link: ${error.message}`);
  redirect("/check-in?revoked=1");
}

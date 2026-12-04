import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { readPassToken } from "@/lib/pass";

// Everything the client Pass shows. Runs with the secret key, so it starts
// from the verified token and only ever reads that one client's rows.
// Deliberately left out: health answers, ID documents, signatures, notes,
// amounts. The Pass is for the client's own history, aftercare and photos.

export const PASS_PHOTO_KINDS = ["area_photo", "work_photo", "healed_photo"] as const;

export async function loadPass(token: string) {
  const verified = readPassToken(token);
  if (!verified) return null;
  const db = createAdminClient();

  const { data: client } = await db
    .from("clients")
    .select("id, business_id, full_name, whatsapp_opt_in")
    .eq("id", verified.clientId)
    .maybeSingle();
  if (!client) return null; // erased, or never existed

  const [business, visits, files, rules, branches, members] = await Promise.all([
    db
      .from("businesses")
      .select("name, timezone, plan, privacy_contact_name, privacy_contact_email, privacy_contact_phone")
      .eq("id", client.business_id)
      .single(),
    db
      .from("visits")
      .select("id, branch_id, artist_id, service_type, description, status, visit_at")
      .eq("client_id", client.id)
      .neq("status", "cancelled")
      .order("visit_at", { ascending: false })
      .limit(50),
    db
      .from("files")
      .select("id, kind, created_at")
      .eq("client_id", client.id)
      .in("kind", [...PASS_PHOTO_KINDS])
      .order("created_at", { ascending: false })
      .limit(30),
    db
      .from("follow_up_rules")
      .select("id, name, offset_days, message_template, purpose")
      .eq("business_id", client.business_id)
      .eq("purpose", "aftercare")
      .eq("active", true)
      .order("offset_days"),
    db.from("branches").select("id, name").eq("business_id", client.business_id),
    db.from("members").select("id, display_name").eq("business_id", client.business_id),
  ]);
  if (business.error || !business.data || business.data.plan === "cancelled") return null;

  return {
    client,
    business: business.data,
    visits: visits.data ?? [],
    photos: files.data ?? [],
    aftercare: rules.data ?? [],
    branchName: new Map((branches.data ?? []).map((b) => [b.id, b.name])),
    memberName: new Map((members.data ?? []).map((m) => [m.id, m.display_name])),
    expiresAt: verified.expiresAt,
  };
}

/** DPDP: every look at a client's data is logged, including the client's own. */
export async function logPassView(businessId: string, clientId: string, what: "pass" | "pass_photo", fileId?: string) {
  await createAdminClient()
    .from("access_log")
    .insert({
      business_id: businessId,
      action: "view",
      entity_type: what === "pass" ? "client_pass" : "file",
      entity_id: what === "pass" ? clientId : fileId,
      detail: what === "pass" ? { via: "pass" } : { via: "pass", client_id: clientId },
    });
}

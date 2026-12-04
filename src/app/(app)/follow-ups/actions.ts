"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getMember, getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const ids = z.array(z.uuid()).min(1).max(200);

/** Mark one or more follow-ups as sent or skipped. Only pending ones change. */
export async function markFollowUps(taskIds: string[], status: "sent" | "skipped"): Promise<{ error?: string }> {
  await getMember();
  const user = await getUser();
  const parsed = ids.safeParse(taskIds);
  if (!parsed.success || (status !== "sent" && status !== "skipped")) return { error: "Nothing to update." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("follow_up_tasks")
    .update({ status, acted_by: user.id, acted_at: new Date().toISOString() })
    .in("id", parsed.data)
    .eq("status", "pending");
  if (error) return { error: `Could not update: ${error.message}` };
  refresh();
  return {};
}

/** Undo a mark made by mistake (back to the list). */
export async function reopenFollowUp(taskId: string): Promise<{ error?: string }> {
  await getMember();
  if (!z.uuid().safeParse(taskId).success) return { error: "Nothing to update." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("follow_up_tasks")
    .update({ status: "pending", acted_by: null, acted_at: null })
    .eq("id", taskId)
    .in("status", ["sent", "skipped"]);
  if (error) return { error: `Could not update: ${error.message}` };
  refresh();
  return {};
}

"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

// One-tap steps of a studio day. Each only moves a visit forward from the
// status it is expected to be in, so a double tap can't do anything odd.

const uuid = z.uuid();

async function move(
  visitId: string,
  from: ("checked_in" | "in_progress")[],
  patch: { status: "in_progress" | "completed" | "cancelled" | "checked_in"; artist_id?: string; amount?: number | null },
) {
  const member = await getMember();
  if (!uuid.safeParse(visitId).success) return { error: "Visit not found." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("visits")
    .update(patch)
    .eq("id", visitId)
    .eq("business_id", member.business_id)
    .in("status", from)
    .select("id");
  if (error) return { error: `Could not save: ${error.message}` };
  if (!data?.length) return { error: "Someone else already changed this visit. The list has been refreshed." };
  refresh();
  return {};
}

/** Waiting -> with an artist. */
export async function startWithArtist(visitId: string, artistId: string) {
  if (!uuid.safeParse(artistId).success) return { error: "Choose an artist." };
  return move(visitId, ["checked_in", "in_progress"], { status: "in_progress", artist_id: artistId });
}

/** With an artist -> finished. Completing schedules the aftercare messages. */
export async function finishVisit(visitId: string, amount: number | null) {
  if (amount !== null && !(Number.isFinite(amount) && amount >= 0 && amount < 10_000_000)) {
    return { error: "Enter the amount in rupees, or tap Skip." };
  }
  return move(visitId, ["checked_in", "in_progress"], { status: "completed", ...(amount !== null ? { amount } : {}) });
}

/** The client left without the work being done. */
export async function clientLeft(visitId: string) {
  return move(visitId, ["checked_in", "in_progress"], { status: "cancelled" });
}

/** Started by mistake: back to waiting. */
export async function backToWaiting(visitId: string) {
  return move(visitId, ["in_progress"], { status: "checked_in" });
}

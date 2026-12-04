import "server-only";
import { createClient } from "@/lib/supabase/server";

/** Branch and artist choices for the visit form. */
export async function visitChoices(currentBranchId?: string, currentArtistId?: string | null) {
  const supabase = await createClient();
  const [{ data: branches }, { data: artists }] = await Promise.all([
    supabase.from("branches").select("id, name, active").order("name"),
    supabase.from("members").select("id, display_name, active, is_artist").order("display_name"),
  ]);
  return {
    branches: (branches ?? [])
      .filter((b) => b.active || b.id === currentBranchId)
      .map((b) => ({ value: b.id, label: b.name })),
    artists: (artists ?? [])
      .filter((m) => (m.active && m.is_artist) || m.id === currentArtistId)
      .map((m) => ({ value: m.id, label: m.display_name })),
  };
}

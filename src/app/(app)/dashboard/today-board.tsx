import Link from "next/link";
import { getMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { zonedLocalToIso } from "@/lib/dates";
import { todayIn } from "@/lib/forms/validate";
import { TodayBoardView, type BoardVisit } from "./today-board-view";
import { LiveRefresh } from "./live-refresh";

// The studio's day in three columns: Waiting (form filled), With artist,
// Finished. Staff move each client along with one tap.
export async function TodayBoard({ branchParam }: { branchParam?: string }) {
  const member = await getMember();
  const supabase = await createClient();
  const tz = member.business.timezone;
  const today = todayIn(tz);
  const startOfToday = zonedLocalToIso(`${today}T00:00`, tz)!;
  // Clients still waiting or with an artist from the last few days stay on
  // the board until someone finishes them, so nobody is forgotten.
  const openSince = new Date(Date.parse(startOfToday) - 3 * 86_400_000).toISOString();

  const { data: branches } = await supabase.from("branches").select("id, name").eq("active", true).order("name");
  if (!branches?.length) return null;
  const branch =
    branches.find((b) => b.id === branchParam) ?? branches.find((b) => b.id === member.default_branch_id) ?? branches[0];

  const [open, done, members] = await Promise.all([
    supabase
      .from("visits")
      .select("id, client_id, artist_id, status, service_type, description, visit_at, amount")
      .eq("branch_id", branch.id)
      .in("status", ["checked_in", "in_progress"])
      .gte("visit_at", openSince)
      .order("visit_at"),
    supabase
      .from("visits")
      .select("id, client_id, artist_id, status, service_type, description, visit_at, amount, completed_at")
      .eq("branch_id", branch.id)
      .eq("status", "completed")
      .gte("completed_at", startOfToday)
      .order("completed_at", { ascending: false }),
    supabase.from("members").select("id, display_name, is_artist, active, default_branch_id").order("display_name"),
  ]);

  const visits = [...(open.data ?? []), ...(done.data ?? [])];
  const clientIds = [...new Set(visits.map((v) => v.client_id).filter((x): x is string => !!x))];
  const visitIds = visits.map((v) => v.id);
  const [clients, forms] = await Promise.all([
    clientIds.length ? supabase.from("clients").select("id, full_name").in("id", clientIds) : null,
    visitIds.length ? supabase.from("form_submissions").select("id, visit_id").in("visit_id", visitIds) : null,
  ]);
  const clientName = new Map((clients?.data ?? []).map((c) => [c.id, c.full_name]));
  const formFor = new Map((forms?.data ?? []).map((f) => [f.visit_id, f.id]));
  const memberName = new Map((members.data ?? []).map((m) => [m.id, m.display_name]));

  const time = (iso: string) =>
    new Date(iso).toLocaleTimeString("en-IN", { timeZone: tz, hour: "numeric", minute: "2-digit" });
  const dayOf = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(iso));

  const toBoard = (v: (typeof visits)[number]): BoardVisit => ({
    id: v.id,
    status: v.status as BoardVisit["status"],
    clientId: v.client_id,
    clientName: (v.client_id && clientName.get(v.client_id)) || "Client",
    artistName: v.artist_id ? memberName.get(v.artist_id) ?? null : null,
    what: [v.service_type?.replace(/_/g, " "), v.description].filter(Boolean).join(" · ") || null,
    since: `${dayOf(v.visit_at) === today ? "" : "From " + new Date(v.visit_at).toLocaleDateString("en-IN", { timeZone: tz, day: "numeric", month: "short" }) + ", "}${time(v.visit_at)}`,
    finishedAt: "completed_at" in v && v.completed_at ? time(v.completed_at as string) : null,
    amount: v.amount,
    formId: formFor.get(v.id) ?? null,
  });

  // Artists of this studio first, then the others.
  const artists = (members.data ?? [])
    .filter((m) => m.active && m.is_artist)
    .sort((a, b) => Number(b.default_branch_id === branch.id) - Number(a.default_branch_id === branch.id))
    .map((m) => ({ id: m.id, name: m.display_name, here: m.default_branch_id === branch.id }));

  return (
    <section aria-labelledby="today-title" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="today-title" className="text-xl font-bold text-brand-950">
            Today at {branch.name}
          </h2>
          <LiveRefresh branchId={branch.id} />
        </div>
        {branches.length > 1 && (
          <nav className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0" aria-label="Studio">
            {branches.map((b) => (
              <Link
                key={b.id}
                href={`/dashboard?branch=${b.id}`}
                aria-current={b.id === branch.id ? "true" : undefined}
                className={`shrink-0 rounded-full border-2 px-4 py-1.5 text-base font-medium ${
                  b.id === branch.id ? "border-brand-700 bg-brand-700 text-white" : "border-zinc-200 bg-white"
                }`}
              >
                {b.name}
              </Link>
            ))}
          </nav>
        )}
      </div>
      <TodayBoardView
        waiting={(open.data ?? []).filter((v) => v.status === "checked_in").map(toBoard)}
        working={(open.data ?? []).filter((v) => v.status === "in_progress").map(toBoard)}
        finished={(done.data ?? []).map(toBoard)}
        artists={artists}
      />
    </section>
  );
}

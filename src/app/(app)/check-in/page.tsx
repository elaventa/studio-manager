import Link from "next/link";
import { Suspense } from "react";
import { canManageSetup, getMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { zonedLocalToIso } from "@/lib/dates";
import { todayIn } from "@/lib/forms/validate";
import { Alert, Card } from "@/components/ui";
import { Icon } from "@/components/icons";
import { StartForm } from "./start-form";
import { revokeLink } from "./actions";
import { ChoicesSkeleton } from "@/components/skeletons";

export const metadata = { title: "New client · Studio Manager" };

export default function CheckInPage({ searchParams }: PageProps<"/check-in">) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-brand-950 sm:text-3xl">New client</h1>
        <p className="mt-1 text-base text-zinc-600">The client fills in the consent form themselves. It takes about 3 minutes.</p>
      </div>
      <Suspense fallback={<ChoicesSkeleton />}>
        <CheckIn searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const VIA = { kiosk: "Tablet", qr: "Phone", staff: "Staff" } as const;
const initials = (n: string) =>
  n
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

async function CheckIn({ searchParams }: { searchParams: PageProps<"/check-in">["searchParams"] }) {
  const member = await getMember();
  const { revoked } = await searchParams;
  const supabase = await createClient();
  const tz = member.business.timezone;
  const today = todayIn(tz);
  const startOfToday = zonedLocalToIso(`${today}T00:00`, tz)!;
  const nowIso = new Date().toISOString();

  const [branches, templates, links, subs] = await Promise.all([
    supabase.from("branches").select("id, name").eq("active", true).order("name"),
    supabase.from("form_templates").select("id, name, current_version_id").eq("archived", false).order("created_at"),
    supabase
      .from("intake_links")
      .select("id, mode, branch_id, expires_at, created_at")
      .is("revoked_at", null)
      .is("used_at", null)
      .gt("expires_at", nowIso)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("form_submissions")
      .select("id, client_id, branch_id, submitted_via, submitted_at")
      .gte("submitted_at", startOfToday)
      .order("submitted_at", { ascending: false })
      .limit(30),
  ]);
  if (branches.error || templates.error) {
    return <Alert>Could not load: {(branches.error ?? templates.error)?.message}</Alert>;
  }

  const published = templates.data.filter((t) => t.current_version_id);
  const branchName = new Map(branches.data.map((b) => [b.id, b.name]));
  const clientIds = [...new Set((subs.data ?? []).map((s) => s.client_id))];
  const { data: clients } = clientIds.length
    ? await supabase.from("clients").select("id, full_name").in("id", clientIds)
    : { data: [] as { id: string; full_name: string }[] };
  const clientName = new Map((clients ?? []).map((c) => [c.id, c.full_name]));
  const time = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { timeZone: tz, hour: "numeric", minute: "2-digit" });

  if (branches.data.length === 0 || published.length === 0) {
    return (
      <Card className="flex flex-col items-center gap-3 py-10 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
          <Icon name="form" className="h-8 w-8" />
        </span>
        <p className="text-lg font-semibold">{branches.data.length === 0 ? "Add a studio first" : "No consent form yet"}</p>
        {canManageSetup(member.role) ? (
          <Link
            href={branches.data.length === 0 ? "/settings/branches/new" : "/settings/forms"}
            className="rounded-xl bg-brand-700 px-5 py-3 text-base font-semibold text-white"
          >
            {branches.data.length === 0 ? "Add a studio" : "Add the tattoo consent form"}
          </Link>
        ) : (
          <p className="text-base text-zinc-600">Ask the owner to set this up.</p>
        )}
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {revoked && <Alert kind="success">Link switched off.</Alert>}

      <StartForm
        branches={branches.data.map((b) => ({ value: b.id, label: b.name }))}
        templates={published.map((t) => ({ value: t.id, label: t.name }))}
        defaultBranchId={member.default_branch_id ?? undefined}
      />

      {/* What happens next, so staff know where the client goes. */}
      <ol className="grid gap-3 sm:grid-cols-3">
        {[
          ["Client fills in the form", "Name, health questions, ID photo and signature."],
          ["They appear on Home", "Under Waiting, at this studio."],
          ["Tap Start, then Finished", "Pick the artist, then enter the amount."],
        ].map(([title, text], i) => (
          <li key={title} className="flex gap-3 rounded-2xl bg-white/70 p-4 ring-1 ring-zinc-200/80">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-700 text-base font-bold text-white">{i + 1}</span>
            <span>
              <span className="block text-base font-semibold">{title}</span>
              <span className="block text-sm text-zinc-600">{text}</span>
            </span>
          </li>
        ))}
      </ol>

      {(links.data ?? []).length > 0 && (
        <section>
          <h2 className="mb-2 text-lg font-bold text-brand-950">Forms still open</h2>
          <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white">
            {links.data!.map((l) => (
              <div key={l.id} className="flex flex-wrap items-center gap-3 border-b border-zinc-100 px-4 py-3 last:border-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <Icon name={l.mode === "kiosk" ? "tablet" : "qr"} className="h-6 w-6" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-semibold">{l.mode === "kiosk" ? "Open on a tablet" : "Waiting for a phone"}</span>
                  <span className="block text-sm text-zinc-500">
                    {branchName.get(l.branch_id) ?? "Studio"} · started {time(l.created_at)}
                  </span>
                </span>
                <span className="flex items-center gap-3">
                  {l.mode === "single_use" && (
                    <Link href={`/check-in/links/${l.id}`} className="min-h-10 rounded-lg bg-brand-50 px-3 py-2 text-base font-medium text-brand-800">
                      Show QR
                    </Link>
                  )}
                  <form action={revokeLink.bind(null, l.id)}>
                    <button className="min-h-10 text-base text-zinc-600 underline">Switch off</button>
                  </form>
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-brand-950">Filled in today</h2>
          {(subs.data ?? []).length > 0 && (
            <Link href="/dashboard" className="text-base font-medium text-brand-700 underline">
              See them on Home
            </Link>
          )}
        </div>
        {(subs.data ?? []).length === 0 ? (
          <p className="rounded-2xl border-2 border-dashed border-zinc-200 px-4 py-6 text-center text-base text-zinc-500">No forms yet today.</p>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white">
            {subs.data!.map((s) => {
              const name = clientName.get(s.client_id) ?? "Client";
              return (
                <Link
                  key={s.id}
                  href={`/clients/${s.client_id}`}
                  className="flex items-center gap-3 border-b border-zinc-100 px-4 py-3 last:border-0 hover:bg-brand-50/50"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-base font-bold text-brand-800">
                    {initials(name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-semibold">{name}</span>
                    <span className="block text-sm text-zinc-500">
                      {time(s.submitted_at)}
                      {s.branch_id && branches.data.length > 1 ? ` · ${branchName.get(s.branch_id)}` : ""}
                    </span>
                  </span>
                  <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-sm font-medium text-zinc-700">{VIA[s.submitted_via]}</span>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

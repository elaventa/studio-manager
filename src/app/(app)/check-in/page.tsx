import Link from "next/link";
import { Suspense } from "react";
import { canManageSetup, getMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Alert, Badge, Card, PageHeader } from "@/components/ui";
import { StartForm } from "./start-form";
import { revokeLink } from "./actions";
import { ChoicesSkeleton } from "@/components/skeletons";

export const metadata = { title: "New client · Studio Manager" };

export default function CheckInPage({ searchParams }: PageProps<"/check-in">) {
  return (
    <>
      <PageHeader title="New client" description="Start the consent form. The client fills it in themselves." />
      <Suspense fallback={<ChoicesSkeleton />}>
        <CheckIn searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function CheckIn({ searchParams }: { searchParams: PageProps<"/check-in">["searchParams"] }) {
  const member = await getMember();
  const { revoked } = await searchParams;
  const supabase = await createClient();
  const tz = member.business.timezone;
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
      .order("submitted_at", { ascending: false })
      .limit(15),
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

  const when = (iso: string) =>
    new Date(iso).toLocaleString("en-IN", { timeZone: tz, dateStyle: "medium", timeStyle: "short" });

  return (
    <div className="space-y-6">
      {revoked && <Alert kind="success">Link switched off.</Alert>}

      <Card>
        {branches.data.length === 0 ? (
          <p className="text-base text-zinc-600">
            Add a branch first. <Link href="/settings/branches/new" className="underline">Add branch</Link>
          </p>
        ) : published.length === 0 ? (
          <p className="text-base text-zinc-600">
            No consent form yet.{" "}
            {canManageSetup(member.role) ? (
              <Link href="/settings/forms" className="underline">Add the tattoo consent form</Link>
            ) : (
              "Ask the owner to add one."
            )}
          </p>
        ) : (
          <StartForm
            branches={branches.data.map((b) => ({ value: b.id, label: b.name }))}
            templates={published.map((t) => ({ value: t.id, label: t.name }))}
            defaultBranchId={member.default_branch_id ?? undefined}
          />
        )}
      </Card>

      {(links.data ?? []).length > 0 && (
        <Card>
          <h2 className="mb-3 text-lg font-semibold">Forms still open</h2>
          <ul className="divide-y divide-zinc-100 text-base">
            {links.data!.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  {l.mode === "kiosk" ? "Tablet" : "QR code"} · {branchName.get(l.branch_id) ?? "Branch"} · until{" "}
                  {when(l.expires_at)}
                </span>
                <span className="flex gap-4">
                  {l.mode === "single_use" && (
                    <Link href={`/check-in/links/${l.id}`} className="underline">Show QR</Link>
                  )}
                  <form action={revokeLink.bind(null, l.id)}>
                    <button className="text-red-700 underline">Switch off</button>
                  </form>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card>
        <h2 className="mb-3 text-lg font-semibold">Forms filled in recently</h2>
        {(subs.data ?? []).length === 0 ? (
          <p className="text-base text-zinc-600">No forms yet.</p>
        ) : (
          <ul className="divide-y divide-zinc-100 text-base">
            {subs.data!.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <Link href={`/clients/${s.client_id}`} className="font-medium underline">{clientName.get(s.client_id) ?? "Client"}</Link>
                <span className="text-zinc-600">
                  {s.branch_id ? branchName.get(s.branch_id) : ""} · <Badge>{s.submitted_via === "qr" ? "QR" : s.submitted_via === "kiosk" ? "Tablet" : "Staff"}</Badge>{" "}
                  · {when(s.submitted_at)}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-sm text-zinc-500">Open a client to see their signed form, photos and visit, and to set the artist.</p>
      </Card>
    </div>
  );
}

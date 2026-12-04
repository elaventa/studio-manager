import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { canManageSetup, getMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatDateTime } from "@/lib/dates";
import { Alert, Badge, Card, LinkButton, PageHeader } from "@/components/ui";
import { VISIT_STATUSES } from "@/lib/validation";
import { passUrl } from "@/lib/pass";
import { firstName, whatsappLink } from "@/lib/follow-ups/messages";
import { DetailSkeleton } from "@/components/skeletons";

export const metadata = { title: "Client · Studio Manager" };

const PHOTO_KINDS = ["area_photo", "work_photo", "healed_photo", "other"] as const;
const STATUS_TONE = { checked_in: "amber", in_progress: "amber", completed: "green", cancelled: "zinc" } as const;

export default function ClientPage({ params, searchParams }: PageProps<"/clients/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Profile params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Profile({
  params,
  searchParams,
}: {
  params: PageProps<"/clients/[id]">["params"];
  searchParams: PageProps<"/clients/[id]">["searchParams"];
}) {
  const member = await getMember();
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const tz = member.business.timezone;

  const { data: client } = await supabase.from("clients").select("*").eq("id", id).maybeSingle();
  if (!client) notFound();

  // DPDP: every look at a client's record is logged.
  await supabase.rpc("log_access", {
    p_business_id: client.business_id,
    p_action: "view",
    p_entity_type: "client",
    p_entity_id: client.id,
  });

  const [visits, subs, files, branches, members, versions, templates] = await Promise.all([
    supabase.from("visits").select("*").eq("client_id", id).order("visit_at", { ascending: false }),
    supabase
      .from("form_submissions")
      .select("id, visit_id, template_version_id, submitted_via, submitted_at")
      .eq("client_id", id)
      .order("submitted_at", { ascending: false }),
    supabase
      .from("files")
      .select("id, kind, visit_id, created_at")
      .eq("client_id", id)
      .in("kind", [...PHOTO_KINDS])
      .order("created_at", { ascending: false }),
    supabase.from("branches").select("id, name"),
    supabase.from("members").select("id, display_name"),
    supabase.from("form_template_versions").select("id, template_id, version"),
    supabase.from("form_templates").select("id, name"),
  ]);
  if (visits.error || subs.error) return <Alert>Could not load: {(visits.error ?? subs.error)?.message}</Alert>;

  const branchName = new Map((branches.data ?? []).map((b) => [b.id, b.name]));
  const memberName = new Map((members.data ?? []).map((m) => [m.id, m.display_name]));
  const templateName = new Map((templates.data ?? []).map((t) => [t.id, t.name]));
  const formName = new Map(
    (versions.data ?? []).map((v) => [v.id, `${templateName.get(v.template_id) ?? "Form"} v${v.version}`]),
  );
  const formByVisit = new Map((subs.data ?? []).filter((s) => s.visit_id).map((s) => [s.visit_id!, s.id]));
  const custom = Object.entries((client.custom ?? {}) as Record<string, unknown>).filter(([, v]) => v !== null && v !== "");
  const isOwner = member.role === "owner";

  return (
    <>
      <PageHeader
        title={client.full_name}
        description={[client.phone, client.email].filter(Boolean).join(" · ") || "No contact details"}
        action={
          <div className="flex flex-wrap gap-2">
            <LinkButton href={`/clients/${id}/visits/new`}>Add visit</LinkButton>
            <LinkButton href={`/clients/${id}/edit`} variant="secondary">Edit</LinkButton>
          </div>
        }
      />
      <div className="space-y-6">
        {sp.saved && <Alert kind="success">Client saved.</Alert>}
        {sp.visit === "saved" && <Alert kind="success">Visit saved.</Alert>}
        {sp.visit === "completed" && (
          <Alert kind="success">Visit finished. Its aftercare and review messages will appear under Messages on the right days.</Alert>
        )}

        <Card>
          <dl className="grid gap-x-6 gap-y-3 text-base sm:grid-cols-3">
            <Item label="Date of birth" value={client.date_of_birth ? formatDate(client.date_of_birth, tz) : "—"} />
            <Item label="Gender" value={client.gender ?? "—"} />
            <Item label="First seen" value={`${formatDate(client.created_at, tz)}${client.first_branch_id ? ` at ${branchName.get(client.first_branch_id) ?? ""}` : ""}`} />
            <Item
              label="WhatsApp reviews and reminders"
              value={client.whatsapp_opt_in ? `Agreed ${client.whatsapp_opt_in_at ? formatDate(client.whatsapp_opt_in_at, tz) : ""}` : "Not agreed"}
            />
            {custom.map(([k, v]) => (
              <Item key={k} label={k.replace(/_/g, " ")} value={String(v)} />
            ))}
          </dl>
          {client.notes && <p className="mt-4 whitespace-pre-line border-t border-zinc-100 pt-3 text-base text-zinc-700">{client.notes}</p>}
        </Card>

        <Card className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">Client Pass</h2>
            <p className="text-base text-zinc-600">
              A private link to their visits, aftercare and photos. It goes out with each aftercare message; you can also send it now.
            </p>
          </div>
          {client.phone ? (
            <a
              href={whatsappLink(client.phone, `Hi ${firstName(client.full_name)}, here is your private ${member.business.name} pass with your visits, aftercare and photos: ${passUrl(client.id)}`)}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg bg-green-600 px-4 py-2 text-base font-medium text-white hover:bg-green-700"
            >
              Send Pass on WhatsApp
            </a>
          ) : (
            <span className="text-base text-zinc-500">Add a phone number to send it.</span>
          )}
        </Card>

        <Card>
          <h2 className="mb-3 font-semibold">Visits</h2>
          {visits.data.length === 0 ? (
            <p className="text-base text-zinc-600">No visits yet.</p>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {visits.data.map((v) => (
                <li key={v.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                  <div className="text-base">
                    <p className="font-medium">
                      {formatDateTime(v.visit_at, tz)} · {branchName.get(v.branch_id) ?? "Branch"}{" "}
                      <Badge tone={STATUS_TONE[v.status]}>{VISIT_STATUSES.find((s) => s.value === v.status)?.label}</Badge>
                    </p>
                    <p className="text-zinc-600">
                      {[v.service_type?.replace(/_/g, " "), v.artist_id ? `with ${memberName.get(v.artist_id) ?? "artist"}` : "no artist yet", v.amount !== null ? `₹${v.amount}` : null]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    {v.description && <p className="text-zinc-600">{v.description}</p>}
                  </div>
                  <div className="flex gap-4 text-base">
                    {formByVisit.get(v.id) && (
                      <Link href={`/clients/${id}/forms/${formByVisit.get(v.id)}`} className="underline">Consent form</Link>
                    )}
                    <Link href={`/clients/${id}/visits/${v.id}`} className="underline">Edit</Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <h2 className="mb-1 font-semibold">Signed forms</h2>
          <p className="mb-3 text-sm text-zinc-500">Opening a form is recorded in the access log.</p>
          {subs.data.length === 0 ? (
            <p className="text-base text-zinc-600">No forms yet.</p>
          ) : (
            <ul className="divide-y divide-zinc-100 text-base">
              {subs.data.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span>
                    {formName.get(s.template_version_id) ?? "Form"} · {formatDateTime(s.submitted_at, tz)} ·{" "}
                    {s.submitted_via === "qr" ? "QR" : s.submitted_via === "kiosk" ? "Tablet" : "Staff"}
                  </span>
                  <Link href={`/clients/${id}/forms/${s.id}`} className="underline">Open</Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <h2 className="mb-3 font-semibold">Photos</h2>
          {(files.data ?? []).length === 0 ? (
            <p className="text-base text-zinc-600">No photos yet. Photos of the area come from the consent form.</p>
          ) : (
            <div className="flex flex-wrap gap-3">
              {files.data!.map((f) => (
                <a key={f.id} href={`/api/files/${f.id}`} target="_blank" rel="noreferrer" className="block">
                  {/* eslint-disable-next-line @next/next/no-img-element -- private, signed, short-lived URL */}
                  <img src={`/api/files/${f.id}`} alt={f.kind.replace(/_/g, " ")} loading="lazy" className="h-28 w-28 rounded-lg border border-zinc-200 object-cover" />
                  <span className="mt-1 block text-sm text-zinc-500">
                    {f.kind.replace(/_photo$/, "").replace(/_/g, " ")} · {formatDate(f.created_at, tz)}
                  </span>
                </a>
              ))}
            </div>
          )}
        </Card>

        {isOwner && <AccessLog clientId={id} entityIds={[id, ...subs.data.map((s) => s.id), ...(files.data ?? []).map((f) => f.id)]} tz={tz} />}

        {canManageSetup(member.role) && (
          <Card>
            <h2 className="mb-1 font-semibold">Delete this client&apos;s data</h2>
            <p className="mb-3 text-base text-zinc-600">
              If the client asks you to delete their data (their right under the DPDP Act), this removes their details,
              signed forms, photos and follow-ups. Visit counts and totals stay, without their name.
            </p>
            <Link href={`/clients/${id}/erase`} className="text-base font-medium text-red-700 underline">Erase client data…</Link>
          </Card>
        )}
      </div>
    </>
  );
}

async function AccessLog({ clientId, entityIds, tz }: { clientId: string; entityIds: string[]; tz: string }) {
  const supabase = await createClient();
  const [{ data: log }, { data: members }] = await Promise.all([
    supabase
      .from("access_log")
      .select("id, actor_member_id, action, entity_type, at")
      .in("entity_id", entityIds.slice(0, 200))
      .order("at", { ascending: false })
      .limit(25),
    supabase.from("members").select("id, display_name"),
  ]);
  const name = new Map((members ?? []).map((m) => [m.id, m.display_name]));
  return (
    <Card>
      <h2 className="mb-1 font-semibold">Who looked at this record</h2>
      <p className="mb-3 text-sm text-zinc-500">Only owners see this. The newest 25 entries.</p>
      <ul className="space-y-1 text-base" data-client={clientId}>
        {(log ?? []).map((l) => (
          <li key={l.id} className="text-zinc-700">
            {formatDateTime(l.at, tz)} · {l.actor_member_id ? name.get(l.actor_member_id) ?? "Team member" : "Client (form)"} · {l.action}{" "}
            {l.entity_type.replace(/_/g, " ")}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-zinc-500 first-letter:uppercase">{label}</dt>
      <dd className="text-zinc-900">{value}</dd>
    </div>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { canManageSetup, getMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatDateTime } from "@/lib/dates";
import { ageOn, todayIn } from "@/lib/forms/validate";
import { Alert, Card } from "@/components/ui";
import { Icon } from "@/components/icons";
import { passUrl } from "@/lib/pass";
import { firstName, whatsappLink } from "@/lib/follow-ups/messages";
import { DetailSkeleton } from "@/components/skeletons";

export const metadata = { title: "Client · Studio Manager" };

const PHOTO_KINDS = ["area_photo", "work_photo", "healed_photo", "other"] as const;

const STATUS = {
  checked_in: { label: "Waiting", cls: "bg-amber-100 text-amber-800", dot: "bg-amber-500" },
  in_progress: { label: "With artist", cls: "bg-brand-100 text-brand-800", dot: "bg-brand-600" },
  completed: { label: "Finished", cls: "bg-emerald-100 text-emerald-800", dot: "bg-emerald-600" },
  cancelled: { label: "Left", cls: "bg-zinc-100 text-zinc-600", dot: "bg-zinc-400" },
} as const;

const HEARD_FROM: Record<string, string> = { google: "Google", instagram: "Instagram", friend: "A friend", walk_in: "Walking past" };

const rupees = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
const prettyPhone = (p: string) => {
  const m = /^\+91(\d{5})(\d{5})$/.exec(p);
  return m ? `+91 ${m[1]} ${m[2]}` : p;
};
const initials = (n: string) =>
  n
    .replace(/[^\p{L}\s]/gu, "")
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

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
  const today = todayIn(tz);

  const { data: client } = await supabase.from("clients").select("*").eq("id", id).maybeSingle();
  if (!client) notFound();

  // DPDP: every look at a client's record is logged.
  await supabase.rpc("log_access", {
    p_business_id: client.business_id,
    p_action: "view",
    p_entity_type: "client",
    p_entity_id: client.id,
  });

  const [visits, subs, files, branches, members] = await Promise.all([
    supabase.from("visits").select("*").eq("client_id", id).order("visit_at", { ascending: false }),
    supabase
      .from("form_submissions")
      .select("id, visit_id, submitted_via, submitted_at")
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
  ]);
  if (visits.error || subs.error) return <Alert>Could not load: {(visits.error ?? subs.error)?.message}</Alert>;

  const branchName = new Map((branches.data ?? []).map((b) => [b.id, b.name]));
  const memberName = new Map((members.data ?? []).map((m) => [m.id, m.display_name]));
  const formByVisit = new Map((subs.data ?? []).filter((s) => s.visit_id).map((s) => [s.visit_id!, s]));
  const looseForms = (subs.data ?? []).filter((s) => !s.visit_id);
  const custom = (client.custom ?? {}) as Record<string, unknown>;
  const isOwner = member.role === "owner";

  const real = visits.data.filter((v) => v.status !== "cancelled");
  const spent = real.reduce((a, v) => a + (v.status === "completed" ? Number(v.amount ?? 0) : 0), 0);
  const last = real[0];
  const dayOf = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(iso));
  const daysAgo = last ? Math.round((Date.parse(today) - Date.parse(dayOf(last.visit_at))) / 86_400_000) : null;
  const lastText = daysAgo === null ? "Never" : daysAgo === 0 ? "Today" : daysAgo === 1 ? "Yesterday" : daysAgo < 30 ? `${daysAgo} days ago` : formatDate(last!.visit_at, tz);
  const age = client.date_of_birth ? ageOn(client.date_of_birth, today) : null;
  const regular = real.length >= 3;
  const isNew = Math.round((Date.parse(today) - Date.parse(dayOf(client.created_at))) / 86_400_000) <= 7;

  const actionBtn =
    "flex min-h-14 flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2 text-sm font-semibold sm:flex-row sm:gap-2 sm:text-base";

  return (
    <div className="space-y-5">
      <Link href="/clients" className="inline-flex min-h-10 items-center gap-1 text-base font-medium text-brand-700 hover:underline">
        <Icon name="back" className="h-5 w-5" />
        All clients
      </Link>

      {sp.saved && <Alert kind="success">Client saved.</Alert>}
      {sp.visit === "saved" && <Alert kind="success">Visit saved.</Alert>}
      {sp.visit === "completed" && (
        <Alert kind="success">Visit finished. Its aftercare and review messages will appear under Messages on the right days.</Alert>
      )}

      {/* Who they are, and the things you do most: call, WhatsApp, send their Pass. */}
      <section className="overflow-hidden rounded-3xl bg-white shadow-[0_1px_2px_rgba(30,20,60,0.04),0_8px_24px_rgba(30,20,60,0.06)] ring-1 ring-zinc-200/80">
        <div className="bg-gradient-to-br from-brand-600 to-brand-800 px-5 pb-14 pt-5 text-white">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {regular && <span className="rounded-full bg-white/20 px-3 py-0.5 text-sm font-semibold">Regular</span>}
              {isNew && <span className="rounded-full bg-white/20 px-3 py-0.5 text-sm font-semibold">New</span>}
              {client.whatsapp_opt_in && <span className="rounded-full bg-white/20 px-3 py-0.5 text-sm font-semibold">WhatsApp OK</span>}
            </div>
            <Link href={`/clients/${id}/edit`} className="shrink-0 rounded-xl bg-white/15 px-3 py-1.5 text-base font-semibold hover:bg-white/25">
              Edit
            </Link>
          </div>
        </div>
        <div className="-mt-12 px-5 pb-5">
          <span className="flex h-24 w-24 items-center justify-center rounded-full bg-white text-3xl font-bold text-brand-800 shadow-md ring-4 ring-white">
            {initials(client.full_name)}
          </span>
          <h1 className="mt-3 text-2xl font-bold text-brand-950 sm:text-3xl">{client.full_name}</h1>
          <p className="text-base text-zinc-600">
            {[client.phone ? prettyPhone(client.phone) : "No phone", age !== null ? `${age} years` : null, client.gender].filter(Boolean).join(" · ")}
          </p>

          {client.phone && (
            <div className="mt-4 flex gap-2">
              <a href={`tel:${client.phone}`} className={`${actionBtn} bg-brand-50 text-brand-800 hover:bg-brand-100`}>
                <span aria-hidden className="text-xl">📞</span>
                Call
              </a>
              <a
                href={`https://wa.me/${client.phone.replace(/[^\d]/g, "")}`}
                target="_blank"
                rel="noopener noreferrer"
                className={`${actionBtn} bg-emerald-50 text-emerald-800 hover:bg-emerald-100`}
              >
                <Icon name="whatsapp" className="h-6 w-6" />
                WhatsApp
              </a>
              <a
                href={whatsappLink(
                  client.phone,
                  `Hi ${firstName(client.full_name)}, here is your private ${member.business.name} pass with your visits, aftercare and photos: ${passUrl(client.id)}`,
                )}
                target="_blank"
                rel="noopener noreferrer"
                className={`${actionBtn} bg-sky-50 text-sky-800 hover:bg-sky-100`}
              >
                <span aria-hidden className="text-xl">🎫</span>
                Send Pass
              </a>
            </div>
          )}

          <dl className="mt-5 grid grid-cols-3 divide-x divide-zinc-100 rounded-2xl bg-zinc-50 py-3 text-center">
            <div>
              <dt className="text-sm text-zinc-500">Visits</dt>
              <dd className="text-xl font-bold">{real.length}</dd>
            </div>
            <div>
              <dt className="text-sm text-zinc-500">Spent</dt>
              <dd className="text-xl font-bold">{rupees(spent)}</dd>
            </div>
            <div>
              <dt className="text-sm text-zinc-500">Last visit</dt>
              <dd className="text-xl font-bold">{lastText}</dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Visits, newest first, as a timeline. */}
      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-brand-950">Visits</h2>
          <Link
            href={`/clients/${id}/visits/new`}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border-2 border-brand-200 bg-white px-3 text-base font-semibold text-brand-800 hover:bg-brand-50"
          >
            <Icon name="plus" className="h-5 w-5" />
            Add a visit
          </Link>
        </div>
        {visits.data.length === 0 ? (
          <Card>
            <p className="text-base text-zinc-600">No visits yet.</p>
          </Card>
        ) : (
          <ol className="relative space-y-4 border-l-2 border-brand-100 pl-6">
            {visits.data.map((v) => {
              const s = STATUS[v.status];
              const form = formByVisit.get(v.id);
              return (
                <li key={v.id} className="relative">
                  <span className={`absolute -left-[33px] top-5 h-4 w-4 rounded-full ring-4 ring-[#f6f5fb] ${s.dot}`} aria-hidden />
                  <Card className="p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-lg font-semibold">{formatDate(v.visit_at, tz)}</p>
                        <p className="text-sm text-zinc-500">
                          {branchName.get(v.branch_id) ?? "Studio"} · {new Date(v.visit_at).toLocaleTimeString("en-IN", { timeZone: tz, hour: "numeric", minute: "2-digit" })}
                        </p>
                      </div>
                      <span className={`rounded-full px-3 py-1 text-sm font-semibold ${s.cls}`}>{s.label}</span>
                    </div>
                    {(v.description || v.service_type) && (
                      <p className="mt-2 text-base text-zinc-800">
                        {v.description ?? v.service_type?.replace(/_/g, " ")}
                        {v.description && v.service_type && v.service_type !== "tattoo" && (
                          <span className="text-zinc-500"> · {v.service_type.replace(/_/g, " ")}</span>
                        )}
                      </p>
                    )}
                    <p className="mt-1 text-base text-zinc-600">
                      {v.artist_id ? `Artist: ${memberName.get(v.artist_id) ?? "—"}` : "No artist yet"}
                      {v.amount !== null && v.status !== "cancelled" ? ` · ${rupees(Number(v.amount))}` : ""}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {form && (
                        <Link
                          href={`/clients/${id}/forms/${form.id}`}
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-brand-50 px-3 text-base font-medium text-brand-800 hover:bg-brand-100"
                        >
                          <Icon name="form" className="h-5 w-5" />
                          Signed form
                        </Link>
                      )}
                      <Link
                        href={`/clients/${id}/visits/${v.id}`}
                        className="inline-flex min-h-10 items-center rounded-lg px-3 text-base font-medium text-zinc-600 underline hover:bg-zinc-50"
                      >
                        Edit visit
                      </Link>
                    </div>
                  </Card>
                </li>
              );
            })}
          </ol>
        )}
        {looseForms.length > 0 && (
          <p className="mt-3 text-base text-zinc-600">
            Other signed forms:{" "}
            {looseForms.map((f, i) => (
              <span key={f.id}>
                {i > 0 && ", "}
                <Link href={`/clients/${id}/forms/${f.id}`} className="underline">
                  {formatDate(f.submitted_at, tz)}
                </Link>
              </span>
            ))}
          </p>
        )}
      </section>

      {(files.data ?? []).length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-bold text-brand-950">Photos</h2>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {files.data!.map((f) => (
              <a key={f.id} href={`/api/files/${f.id}`} target="_blank" rel="noreferrer" className="group block">
                {/* eslint-disable-next-line @next/next/no-img-element -- private, signed, short-lived URL */}
                <img
                  src={`/api/files/${f.id}`}
                  alt={f.kind.replace(/_/g, " ")}
                  loading="lazy"
                  className="aspect-square w-full rounded-xl border border-zinc-200 object-cover group-hover:opacity-90"
                />
                <span className="mt-1 block text-sm text-zinc-500">
                  {f.kind.replace(/_photo$/, "").replace(/_/g, " ")} · {formatDate(f.created_at, tz)}
                </span>
              </a>
            ))}
          </div>
        </section>
      )}

      <Card>
        <h2 className="mb-3 text-lg font-semibold">About</h2>
        <dl className="grid gap-x-6 gap-y-3 text-base sm:grid-cols-2">
          <Item label="Date of birth" value={client.date_of_birth ? `${formatDate(client.date_of_birth, tz)}${age !== null ? ` (${age})` : ""}` : "—"} />
          <Item label="Email" value={client.email ?? "—"} />
          <Item
            label="Client since"
            value={`${formatDate(client.created_at, tz)}${client.first_branch_id ? `, ${branchName.get(client.first_branch_id) ?? ""}` : ""}`}
          />
          <Item label="Found us through" value={typeof custom.heard_from === "string" ? HEARD_FROM[custom.heard_from] ?? custom.heard_from : "—"} />
          {typeof custom.instagram === "string" && custom.instagram && <Item label="Instagram" value={custom.instagram} />}
          <Item
            label="WhatsApp reviews and reminders"
            value={client.whatsapp_opt_in ? `Agreed${client.whatsapp_opt_in_at ? ` on ${formatDate(client.whatsapp_opt_in_at, tz)}` : ""}` : "Not agreed"}
          />
        </dl>
        {client.notes && (
          <div className="mt-4 rounded-xl bg-amber-50 px-4 py-3">
            <p className="text-sm font-semibold text-amber-900">Notes</p>
            <p className="whitespace-pre-line text-base text-amber-950">{client.notes}</p>
          </div>
        )}
      </Card>

      {(isOwner || canManageSetup(member.role)) && (
        <details className="group rounded-2xl border border-zinc-200 bg-white">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between px-5 text-base font-semibold text-zinc-700">
            Privacy and data
            <Icon name="back" className="h-5 w-5 -rotate-90 transition group-open:rotate-90" />
          </summary>
          <div className="space-y-5 border-t border-zinc-100 px-5 py-4">
            {isOwner && <AccessLog entityIds={[id, ...subs.data.map((s) => s.id), ...(files.data ?? []).map((f) => f.id)]} tz={tz} />}
            {canManageSetup(member.role) && (
              <div>
                <p className="font-semibold">Delete this client&apos;s data</p>
                <p className="mb-2 text-base text-zinc-600">
                  If the client asks you to delete their data (their right under the DPDP Act), this removes their details, signed forms,
                  photos and follow-ups. Visit counts and totals stay, without their name.
                </p>
                <Link href={`/clients/${id}/erase`} className="text-base font-medium text-red-700 underline">
                  Erase client data…
                </Link>
              </div>
            )}
          </div>
        </details>
      )}
    </div>
  );
}

async function AccessLog({ entityIds, tz }: { entityIds: string[]; tz: string }) {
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
    <div>
      <p className="font-semibold">Who looked at this record</p>
      <p className="mb-2 text-sm text-zinc-500">Only owners see this. The newest 25 entries.</p>
      <ul className="space-y-1 text-base">
        {(log ?? []).map((l) => (
          <li key={l.id} className="text-zinc-700">
            {formatDateTime(l.at, tz)} · {l.actor_member_id ? name.get(l.actor_member_id) ?? "Team member" : "Client (form or Pass)"} · {l.action}{" "}
            {l.entity_type.replace(/_/g, " ")}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-zinc-500">{label}</dt>
      <dd className="text-zinc-900">{value}</dd>
    </div>
  );
}

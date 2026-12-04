import Link from "next/link";
import { Suspense } from "react";
import { getMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/dates";
import { Alert, Badge, Card, LinkButton, PageHeader } from "@/components/ui";
import { ListSkeleton } from "@/components/skeletons";

export const metadata = { title: "Clients · Studio Manager" };

export default function ClientsPage({ searchParams }: PageProps<"/clients">) {
  return (
    <>
      <PageHeader
        title="Clients"
        description="Find a client by name or phone number."
        action={<LinkButton href="/clients/new" variant="secondary">Add client</LinkButton>}
      />
      <Suspense fallback={<ListSkeleton search rows={8} />}>
        <ClientList searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ClientList({ searchParams }: { searchParams: PageProps<"/clients">["searchParams"] }) {
  const member = await getMember();
  const params = await searchParams;
  const q = (typeof params.q === "string" ? params.q : "").trim().slice(0, 60);
  const supabase = await createClient();

  let query = supabase
    .from("clients")
    .select("id, full_name, phone, whatsapp_opt_in, created_at")
    .order("created_at", { ascending: false })
    .limit(50);
  const digits = q.replace(/[^\d]/g, "");
  if (q && digits.length >= 3 && /^[\d\s+()-]+$/.test(q)) {
    // Phone search: match the digits anywhere, so "98765" and "+91 98765" both work.
    query = query.like("phone", `%${digits.slice(-10)}%`);
  } else if (q) {
    // Name search (a trigram index keeps this fast). Escape LIKE wildcards.
    query = query.ilike("full_name", `%${q.replace(/[\\%_]/g, (c) => "\\" + c)}%`);
  }
  const { data: clients, error } = await query;
  if (error) return <Alert>Could not load clients: {error.message}</Alert>;

  // Last visit per client, in one query.
  const ids = clients.map((c) => c.id);
  const { data: visits } = ids.length
    ? await supabase
        .from("visits")
        .select("client_id, visit_at")
        .in("client_id", ids)
        .neq("status", "cancelled")
        .order("visit_at", { ascending: false })
    : { data: [] as { client_id: string | null; visit_at: string }[] };
  const lastVisit = new Map<string, { at: string; count: number }>();
  for (const v of visits ?? []) {
    if (!v.client_id) continue;
    const cur = lastVisit.get(v.client_id);
    lastVisit.set(v.client_id, { at: cur?.at ?? v.visit_at, count: (cur?.count ?? 0) + 1 });
  }
  const tz = member.business.timezone;

  return (
    <div className="space-y-4">
      {params.erased && (
        <Alert kind="success">
          The client&apos;s data was erased.{" "}
          {params.left ? `${params.left} file(s) could not be removed from storage; try again later or tell support.` : ""}
        </Alert>
      )}
      <form className="flex gap-2" role="search">
        <input
          name="q"
          defaultValue={q}
          placeholder="Name or phone"
          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-base shadow-sm"
          aria-label="Search clients"
        />
        <button className="rounded-lg bg-brand-700 px-4 py-2 text-base font-medium text-white">Search</button>
      </form>

      {clients.length === 0 ? (
        <Card>
          <p className="text-base text-zinc-600">{q ? `No client matches “${q}”.` : "No clients yet. They appear here after their first consent form."}</p>
        </Card>
      ) : (
        <Card className="p-0">
          <ul className="divide-y divide-zinc-100">
            {clients.map((c) => {
              const lv = lastVisit.get(c.id);
              return (
                <li key={c.id}>
                  <Link href={`/clients/${c.id}`} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 hover:bg-zinc-50">
                    <span>
                      <span className="font-medium">{c.full_name}</span>
                      <span className="ml-2 text-base text-zinc-500">{c.phone ?? "no phone"}</span>
                    </span>
                    <span className="flex items-center gap-2 text-base text-zinc-500">
                      {lv ? `${lv.count} visit${lv.count > 1 ? "s" : ""}, last ${formatDate(lv.at, tz)}` : "No visits"}
                      {c.whatsapp_opt_in && <Badge tone="green">WhatsApp OK</Badge>}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      {clients.length === 50 && <p className="text-sm text-zinc-500">Showing the 50 newest. Search to find others.</p>}
    </div>
  );
}

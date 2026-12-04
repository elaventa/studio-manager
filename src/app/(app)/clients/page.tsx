import Link from "next/link";
import { Suspense } from "react";
import { getMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/dates";
import { todayIn } from "@/lib/forms/validate";
import { Alert, Card, LinkButton, PageHeader } from "@/components/ui";
import { Icon } from "@/components/icons";
import { ListSkeleton } from "@/components/skeletons";

export const metadata = { title: "Clients · Studio Manager" };

export default function ClientsPage({ searchParams }: PageProps<"/clients">) {
  return (
    <>
      <PageHeader
        title="Clients"
        description="Find a client by name or phone number."
        action={
          <LinkButton href="/clients/new" variant="secondary">
            <Icon name="plus" className="h-5 w-5" />
            Add client
          </LinkButton>
        }
      />
      <Suspense fallback={<ListSkeleton search rows={8} />}>
        <ClientList searchParams={searchParams} />
      </Suspense>
    </>
  );
}

// Quick filters, in plain words.
const FILTERS = [
  { key: "all", label: "All" },
  { key: "week", label: "Seen this week" },
  { key: "regulars", label: "Regulars" },
  { key: "new", label: "New (last 30 days)" },
] as const;
type FilterKey = (typeof FILTERS)[number]["key"];

// Pilot size: a studio has hundreds of clients, so the newest 300 are
// loaded and sorted here. Search reaches everyone. Paging comes later.
const LIMIT = 300;

const AVATAR_COLOURS = [
  "bg-brand-100 text-brand-800",
  "bg-sky-100 text-sky-800",
  "bg-emerald-100 text-emerald-800",
  "bg-amber-100 text-amber-800",
  "bg-rose-100 text-rose-800",
  "bg-teal-100 text-teal-800",
];

function initials(name: string) {
  const parts = name
    .replace(/[^\p{L}\s]/gu, "")
    .trim()
    .split(/\s+/);
  return (
    (
      (parts[0]?.[0] ?? "") +
      (parts.length > 1 ? parts[parts.length - 1][0] : "")
    ).toUpperCase() || "?"
  );
}

function colourFor(id: string) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLOURS[h % AVATAR_COLOURS.length];
}

/** +919876543210 -> +91 98765 43210 (other countries left as they are). */
function prettyPhone(p: string | null) {
  if (!p) return null;
  const m = /^\+91(\d{5})(\d{5})$/.exec(p);
  return m ? `+91 ${m[1]} ${m[2]}` : p;
}

const DAY = 86_400_000;
function daysBetween(fromDate: string, toDate: string) {
  return Math.round((Date.parse(toDate) - Date.parse(fromDate)) / DAY);
}

async function ClientList({
  searchParams,
}: {
  searchParams: PageProps<"/clients">["searchParams"];
}) {
  const member = await getMember();
  const params = await searchParams;
  const q = (typeof params.q === "string" ? params.q : "").trim().slice(0, 60);
  const filter: FilterKey = FILTERS.some((f) => f.key === params.f)
    ? (params.f as FilterKey)
    : "all";
  const supabase = await createClient();
  const tz = member.business.timezone;
  const today = todayIn(tz);
  const localDate = (iso: string) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(iso));

  let query = supabase
    .from("clients")
    .select("id, full_name, phone, whatsapp_opt_in, created_at")
    .order("created_at", { ascending: false })
    .limit(LIMIT);
  const digits = q.replace(/[^\d]/g, "");
  if (q && digits.length >= 3 && /^[\d\s+()-]+$/.test(q)) {
    // Phone search: match the digits anywhere, so "98765" and "+91 98765" both work.
    query = query.like("phone", `%${digits.slice(-10)}%`);
  } else if (q) {
    // Name search (a trigram index keeps this fast). Escape LIKE wildcards.
    query = query.ilike(
      "full_name",
      `%${q.replace(/[\\%_]/g, (c) => "\\" + c)}%`,
    );
  }
  const { data: clients, error } = await query;
  if (error) return <Alert>Could not load clients: {error.message}</Alert>;

  // Visits for these clients, in one query: count, last visit, last design.
  const ids = clients.map((c) => c.id);
  const { data: visits } = ids.length
    ? await supabase
        .from("visits")
        .select("client_id, visit_at, description")
        .in("client_id", ids)
        .neq("status", "cancelled")
        .order("visit_at", { ascending: false })
    : {
        data: [] as {
          client_id: string | null;
          visit_at: string;
          description: string | null;
        }[],
      };
  const info = new Map<
    string,
    { last: string; count: number; what: string | null }
  >();
  for (const v of visits ?? []) {
    if (!v.client_id) continue;
    const cur = info.get(v.client_id);
    if (cur) cur.count++;
    else
      info.set(v.client_id, {
        last: v.visit_at,
        count: 1,
        what: v.description,
      });
  }

  const rows = clients
    .map((c) => {
      const i = info.get(c.id);
      const lastDay = i ? localDate(i.last) : null;
      return {
        ...c,
        count: i?.count ?? 0,
        what: i?.what ?? null,
        lastDay,
        ago: lastDay ? daysBetween(lastDay, today) : null,
        isNew: daysBetween(localDate(c.created_at), today) <= 7,
        newLately: daysBetween(localDate(c.created_at), today) <= 30,
      };
    })
    .filter((r) =>
      filter === "week"
        ? r.ago !== null && r.ago <= 7
        : filter === "regulars"
          ? r.count >= 3
          : filter === "new"
            ? r.newLately
            : true,
    )
    // Most recently seen first; clients with no visits at the end.
    .sort(
      (a, b) =>
        (b.lastDay ?? "").localeCompare(a.lastDay ?? "") ||
        a.full_name.localeCompare(b.full_name),
    );

  const when = (ago: number | null, lastDay: string | null) =>
    ago === null || !lastDay
      ? "No visits yet"
      : ago === 0
        ? "Today"
        : ago === 1
          ? "Yesterday"
          : ago < 7
            ? `${ago} days ago`
            : formatDate(lastDay, tz);
  const href = (f: FilterKey) =>
    `/clients?${new URLSearchParams({ ...(q ? { q } : {}), ...(f !== "all" ? { f } : {}) })}`;

  return (
    <div className="space-y-4">
      {params.erased && (
        <Alert kind="success">
          The client&apos;s data was erased.{" "}
          {params.left
            ? `${params.left} file(s) could not be removed from storage; try again later or tell support.`
            : ""}
        </Alert>
      )}

      <form className="relative" role="search">
        {filter !== "all" && <input type="hidden" name="f" value={filter} />}
        <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400">
          <Icon name="search" className="h-6 w-6" />
        </span>
        <input
          name="q"
          type="search"
          defaultValue={q}
          placeholder="Name or phone"
          autoComplete="off"
          enterKeyHint="search"
          className="min-h-14 w-full rounded-2xl border-2 border-zinc-200 bg-white pl-12 pr-28 text-lg shadow-sm focus:border-brand-500 focus:outline-none"
          aria-label="Search clients"
        />
        <button className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xl bg-brand-700 px-4 py-2.5 text-base font-semibold text-white hover:bg-brand-800">
          Search
        </button>
      </form>

      <div
        className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0"
        aria-label="Show"
      >
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={href(f.key)}
            aria-current={f.key === filter ? "true" : undefined}
            className={`shrink-0 rounded-full border-2 px-4 py-2 text-base font-medium ${
              f.key === filter
                ? "border-brand-700 bg-brand-700 text-white"
                : "border-zinc-200 bg-white text-zinc-700 hover:border-brand-300"
            }`}
          >
            {f.label}
          </Link>
        ))}
      </div>

      <p className="text-base text-zinc-600">
        {q ? (
          <>
            {rows.length} result{rows.length === 1 ? "" : "s"} for “{q}” ·{" "}
            <Link
              href={filter !== "all" ? `/clients?f=${filter}` : "/clients"}
              className="font-medium text-brand-700 underline"
            >
              clear search
            </Link>
          </>
        ) : (
          <>
            {rows.length} client{rows.length === 1 ? "" : "s"}
          </>
        )}
      </p>

      {rows.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 py-10 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
            <Icon name="people" className="h-8 w-8" />
          </span>
          <p className="text-lg font-semibold">
            {q ? "No one found" : "No clients here yet"}
          </p>
          <p className="max-w-sm text-base text-zinc-600">
            {q
              ? "Check the spelling, or try the last few digits of their phone number."
              : "Clients appear here after their first consent form."}
          </p>
        </Card>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-[0_1px_2px_rgba(30,20,60,0.04),0_4px_16px_rgba(30,20,60,0.05)]">
          <ul className="divide-y divide-zinc-100">
            {rows.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/clients/${c.id}`}
                  className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-brand-50/60 sm:gap-4 sm:px-5"
                >
                  <span
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-lg font-bold ${colourFor(c.id)}`}
                    aria-hidden
                  >
                    {initials(c.full_name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-lg font-semibold text-zinc-900">
                      {c.full_name}
                    </span>
                    <span className="block truncate text-base text-zinc-600">
                      {prettyPhone(c.phone) ?? "No phone"}
                      {c.whatsapp_opt_in && (
                        <span
                          className="ml-2 inline-flex translate-y-0.5 text-emerald-600"
                          title="Agreed to WhatsApp messages"
                        >
                          <Icon name="whatsapp" className="h-4 w-4" />
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 flex min-w-0 items-center gap-2 text-sm text-zinc-500">
                      {c.isNew && <Tag tone="sky">New</Tag>}
                      {c.count >= 3 && <Tag tone="amber">Regular</Tag>}
                      <span className="truncate">
                        {when(c.ago, c.lastDay)}
                        {c.count > 0 &&
                          ` · ${c.count} visit${c.count === 1 ? "" : "s"}`}
                        {c.what && (
                          <span className="hidden sm:inline"> · {c.what}</span>
                        )}
                      </span>
                    </span>
                  </span>
                  <span className="shrink-0 text-zinc-400" aria-hidden>
                    <Icon name="back" className="h-5 w-5 rotate-180" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      {clients.length === LIMIT && !q && (
        <p className="text-sm text-zinc-500">
          Showing the {LIMIT} newest clients. Search to find anyone else.
        </p>
      )}
    </div>
  );
}

function Tag({
  tone,
  children,
}: {
  tone: "sky" | "amber";
  children: React.ReactNode;
}) {
  const cls =
    tone === "sky" ? "bg-sky-100 text-sky-800" : "bg-amber-100 text-amber-800";
  return (
    <span
      className={`shrink-0 rounded-full px-2 py-0.5 text-sm font-semibold ${cls}`}
    >
      {children}
    </span>
  );
}

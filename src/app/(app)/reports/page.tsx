import Link from "next/link";
import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate, zonedLocalToIso } from "@/lib/dates";
import { todayIn } from "@/lib/forms/validate";
import { PERIODS, daysBetween, nextDay, periodRange, rupees, type PeriodKey } from "@/lib/periods";
import { Alert, Card, PageHeader } from "@/components/ui";
import { ReportsSkeleton } from "@/components/skeletons";

export const metadata = { title: "Reports · Studio Manager" };

// Owner view: how the studios are doing, by day, studio and artist.
// Numbers come from visit_stats_daily (a view that respects RLS) plus a few
// counts. Cancelled visits are left out; takings count finished visits only.
export default function ReportsPage({ searchParams }: PageProps<"/reports">) {
  return (
    <>
      <PageHeader title="Reports" description="Visits and takings by day, studio and artist." />
      <Suspense fallback={<ReportsSkeleton />}>
        <Reports searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Reports({ searchParams }: { searchParams: PageProps<"/reports">["searchParams"] }) {
  const member = await requireRole(["owner", "manager"]);
  const sp = await searchParams;
  const tz = member.business.timezone;
  const today = todayIn(tz);
  const period: PeriodKey = PERIODS.some((p) => p.key === sp.period) ? (sp.period as PeriodKey) : "month";
  const { from, to } = periodRange(period, today);
  const fromTs = zonedLocalToIso(`${from}T00:00`, tz)!;
  const toTs = zonedLocalToIso(`${nextDay(to)}T00:00`, tz)!;

  const supabase = await createClient();
  const { data: branches } = await supabase.from("branches").select("id, name").order("name");
  const branchId = typeof sp.branch === "string" && branches?.some((b) => b.id === sp.branch) ? sp.branch : null;
  const withBranch = <T extends { eq: (c: string, v: string) => T }>(q: T) => (branchId ? q.eq("branch_id", branchId) : q);

  const [stats, members, newClients, forms, sent, rules] = await Promise.all([
    withBranch(supabase.from("visit_stats_daily").select("branch_id, artist_id, day, visits, completed, amount").gte("day", from).lte("day", to)),
    supabase.from("members").select("id, display_name"),
    (branchId
      ? supabase.from("clients").select("id", { count: "exact", head: true }).eq("first_branch_id", branchId)
      : supabase.from("clients").select("id", { count: "exact", head: true })
    ).gte("created_at", fromTs).lt("created_at", toTs),
    withBranch(supabase.from("form_submissions").select("id", { count: "exact", head: true }).gte("submitted_at", fromTs).lt("submitted_at", toTs)),
    withBranch(supabase.from("follow_up_tasks").select("rule_id").eq("status", "sent").gte("acted_at", fromTs).lt("acted_at", toTs)),
    supabase.from("follow_up_rules").select("id, purpose"),
  ]);
  if (stats.error) return <Alert>Could not load the report: {stats.error.message}</Alert>;

  const rows = stats.data.map((r) => ({ ...r, visits: Number(r.visits), completed: Number(r.completed), amount: Number(r.amount) }));
  const sum = (list: typeof rows) =>
    list.reduce((a, r) => ({ visits: a.visits + r.visits, completed: a.completed + r.completed, amount: a.amount + r.amount }), { visits: 0, completed: 0, amount: 0 });
  const total = sum(rows);
  const purpose = new Map((rules.data ?? []).map((r) => [r.id, r.purpose]));
  const sentRows = sent.data ?? [];
  const reviewsAsked = sentRows.filter((s) => purpose.get(s.rule_id) === "review").length;

  const group = (key: (r: (typeof rows)[number]) => string) => {
    const m = new Map<string, typeof rows>();
    for (const r of rows) m.set(key(r), [...(m.get(key(r)) ?? []), r]);
    return [...m.entries()].map(([k, list]) => ({ key: k, ...sum(list) })).sort((a, b) => b.amount - a.amount || b.visits - a.visits);
  };
  const branchName = new Map((branches ?? []).map((b) => [b.id, b.name]));
  const memberName = new Map((members.data ?? []).map((m) => [m.id, m.display_name]));
  const byBranch = group((r) => r.branch_id);
  const byArtist = group((r) => r.artist_id ?? "none");
  const byDay = new Map(group((r) => r.day).map((d) => [d.key, d]));
  const days = daysBetween(from, to);
  const maxVisits = Math.max(1, ...days.map((d) => byDay.get(d)?.visits ?? 0));

  const link = (p: PeriodKey, b: string | null) => `/reports?period=${p}${b ? `&branch=${b}` : ""}`;
  const chip = (on: boolean) =>
    `rounded-full border-2 px-4 py-2 text-base font-medium ${on ? "border-brand-700 bg-brand-700 text-white" : "border-zinc-300 bg-white"}`;

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <nav className="flex flex-wrap gap-2" aria-label="Period">
          {PERIODS.map((p) => (
            <Link key={p.key} href={link(p.key, branchId)} className={chip(p.key === period)} aria-current={p.key === period ? "true" : undefined}>
              {p.label}
            </Link>
          ))}
        </nav>
        {(branches?.length ?? 0) > 1 && (
          <nav className="flex flex-wrap gap-2" aria-label="Studio">
            <Link href={link(period, null)} className={chip(!branchId)}>All studios</Link>
            {branches!.map((b) => (
              <Link key={b.id} href={link(period, b.id)} className={chip(b.id === branchId)}>
                {b.name}
              </Link>
            ))}
          </nav>
        )}
        <p className="text-base text-zinc-600">
          {from === to ? formatDate(from, tz) : `${formatDate(from, tz)} to ${formatDate(to, tz)}`}
          {branchId ? ` · ${branchName.get(branchId)}` : ""}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Big label="Takings" value={rupees(total.amount)} note="finished visits" wide />
        <Big label="Visits" value={total.visits} note={`${total.completed} finished`} />
        <Big label="New clients" value={newClients.count ?? 0} />
        <Big label="Consent forms" value={forms.count ?? 0} />
        <Big label="Messages sent" value={sentRows.length} />
        <Big label="Review requests" value={reviewsAsked} note="sent on WhatsApp" />
      </div>

      {period !== "today" && (
        <Card>
          <h2 className="mb-3 text-lg font-semibold">Visits each day</h2>
          <div className="flex h-40 items-end gap-px overflow-hidden sm:gap-1" role="img" aria-label="Visits per day">
            {days.map((d) => {
              const v = byDay.get(d)?.visits ?? 0;
              return (
                <div key={d} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end" title={`${formatDate(d, tz)}: ${v} visits, ${rupees(byDay.get(d)?.amount ?? 0)}`}>
                  {v > 0 && days.length <= 14 && <span className="mb-0.5 text-sm text-zinc-600">{v}</span>}
                  {v > 0 && days.length > 14 && <span className="mb-0.5 hidden text-sm text-zinc-600 md:block">{v}</span>}
                  <div className="w-full rounded-t bg-brand-600" style={{ height: `${(v / maxVisits) * 100}%`, minHeight: v ? 4 : 1 }} />
                </div>
              );
            })}
          </div>
          <div className="mt-1 flex justify-between text-sm text-zinc-500">
            <span>{formatDate(days[0], tz)}</span>
            <span>{formatDate(days[days.length - 1], tz)}</span>
          </div>
        </Card>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        {!branchId && <Table title="By studio" rows={byBranch.map((r) => ({ ...r, name: branchName.get(r.key) ?? "Studio" }))} />}
        <Table title="By artist" rows={byArtist.map((r) => ({ ...r, name: r.key === "none" ? "No artist set" : memberName.get(r.key) ?? "Artist" }))} />
      </div>
    </div>
  );
}

function Big({ label, value, note, wide }: { label: string; value: string | number; note?: string; wide?: boolean }) {
  return (
    <Card className={`min-w-0 p-4 ${wide ? "col-span-2 sm:col-span-1" : ""}`}>
      <p className="text-base text-zinc-600">{label}</p>
      <p className="text-2xl font-bold tabular-nums [overflow-wrap:anywhere] sm:text-3xl">{value}</p>
      {note && <p className="text-sm text-zinc-500">{note}</p>}
    </Card>
  );
}

function Table({ title, rows }: { title: string; rows: { key: string; name: string; visits: number; completed: number; amount: number }[] }) {
  return (
    <Card>
      <h2 className="mb-3 text-lg font-semibold">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-base text-zinc-600">No visits in this period.</p>
      ) : (
        <table className="w-full text-base">
          <thead>
            <tr className="text-left text-zinc-600">
              <th className="py-1 font-medium">Name</th>
              <th className="py-1 text-right font-medium">Visits</th>
              <th className="py-1 text-right font-medium">Takings</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {rows.map((r) => (
              <tr key={r.key}>
                <td className="py-2">{r.name}</td>
                <td className="py-2 text-right">{r.visits}</td>
                <td className="py-2 text-right font-semibold">{rupees(r.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}

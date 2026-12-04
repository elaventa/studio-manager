import Link from "next/link";
import { Suspense } from "react";
import { canManageSetup, getMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { zonedLocalToIso } from "@/lib/dates";
import { todayIn } from "@/lib/forms/validate";
import { Icon, type IconName } from "@/components/icons";
import { Alert, Card } from "@/components/ui";

export const metadata = { title: "Home · Studio Manager" };

// Home: the three daily jobs as big buttons, with today's numbers on them.
export default function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  return (
    <Suspense fallback={<p className="text-zinc-500">Loading…</p>}>
      <Dashboard searchParams={searchParams} />
    </Suspense>
  );
}

async function Dashboard({ searchParams }: { searchParams: PageProps<"/dashboard">["searchParams"] }) {
  const member = await getMember();
  const params = await searchParams;
  const supabase = await createClient();
  const tz = member.business.timezone;
  const today = todayIn(tz);
  const startOfToday = zonedLocalToIso(`${today}T00:00`, tz)!;

  const [branches, staff, artists, forms, messages, formsToday] = await Promise.all([
    supabase.from("branches").select("id", { count: "exact", head: true }).eq("active", true),
    supabase.from("members").select("id", { count: "exact", head: true }).eq("active", true),
    supabase.from("members").select("id", { count: "exact", head: true }).eq("active", true).eq("is_artist", true),
    supabase.from("form_templates").select("id", { count: "exact", head: true }).eq("archived", false).not("current_version_id", "is", null),
    supabase.from("follow_up_tasks").select("id", { count: "exact", head: true }).eq("status", "pending").lte("due_date", today),
    supabase.from("form_submissions").select("id", { count: "exact", head: true }).gte("submitted_at", startOfToday),
  ]);

  const steps = [
    { done: (branches.count ?? 0) > 0, label: "Add your branches", href: "/settings/branches" },
    { done: (artists.count ?? 0) > 0, label: "Add your artists", href: "/settings/staff" },
    { done: (forms.count ?? 0) > 0, label: "Add your consent form", href: "/settings/forms" },
    { done: (staff.count ?? 0) > 1, label: "Invite staff who need to sign in", href: "/settings/staff" },
  ];
  const setupLeft = steps.filter((s) => !s.done).length;
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "numeric", hourCycle: "h23" }).format(new Date()));
  const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const msgCount = messages.count ?? 0;

  return (
    <div className="space-y-6">
      {params.welcome && <Alert kind="success">Your business is set up. Next, check your branches and add your team.</Alert>}
      {params.denied && <Alert>Only the owner or a manager can open that page.</Alert>}

      <h1 className="text-2xl font-bold sm:text-3xl">
        {hello}, {member.display_name.split(" ")[0]}
      </h1>

      <div className="grid gap-4 sm:grid-cols-3">
        <Tile href="/check-in" icon="form" title="New client" text="Fill in the consent form" tone="dark" />
        <Tile href="/clients" icon="search" title="Find a client" text="By name or phone number" />
        <Tile
          href="/follow-ups"
          icon="message"
          title="Messages"
          text={msgCount === 0 ? "Nothing to send today" : `${msgCount} to send today`}
          badge={msgCount > 0 ? msgCount : undefined}
        />
      </div>

      {canManageSetup(member.role) && (
        <Tile href="/reports" icon="chart" title="Reports" text="Visits and takings by studio and artist" />
      )}

      <p className="text-base text-zinc-600">
        Forms filled in today: <strong className="text-zinc-900">{formsToday.count ?? 0}</strong>
      </p>

      {canManageSetup(member.role) && setupLeft > 0 && (
        <Card>
          <h2 className="mb-3 text-lg font-semibold">Finish setting up ({steps.length - setupLeft} of {steps.length} done)</h2>
          <ul className="space-y-1">
            {steps.map((s) => (
              <li key={s.label}>
                <Link href={s.href} className="flex min-h-12 items-center gap-3 rounded-lg px-2 text-base hover:bg-zinc-50">
                  <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 ${s.done ? "border-green-600 bg-green-600 text-white" : "border-zinc-300"}`}>
                    {s.done && <Icon name="check" className="h-5 w-5" />}
                  </span>
                  <span className={s.done ? "text-zinc-500 line-through" : "font-medium underline"}>{s.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

function Tile({
  href,
  icon,
  title,
  text,
  tone,
  badge,
}: {
  href: string;
  icon: IconName;
  title: string;
  text: string;
  tone?: "dark";
  badge?: number;
}) {
  const dark = tone === "dark";
  return (
    <Link
      href={href}
      className={`relative flex items-center gap-4 rounded-2xl border-2 p-5 sm:flex-col sm:items-start ${
        dark ? "border-zinc-900 bg-zinc-900 text-white hover:bg-zinc-800" : "border-zinc-200 bg-white hover:border-zinc-400"
      }`}
    >
      <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl ${dark ? "bg-white/15" : "bg-zinc-100"}`}>
        <Icon name={icon} className="h-8 w-8" />
      </span>
      <span>
        <span className="block text-xl font-bold">{title}</span>
        <span className={`block text-base ${dark ? "text-zinc-200" : "text-zinc-600"}`}>{text}</span>
      </span>
      {badge !== undefined && (
        <span className="absolute right-4 top-4 flex h-8 min-w-8 items-center justify-center rounded-full bg-green-600 px-2 text-base font-bold text-white">
          {badge}
        </span>
      )}
    </Link>
  );
}

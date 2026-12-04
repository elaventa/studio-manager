import Link from "next/link";
import { Suspense } from "react";
import { canManageSetup, getMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Alert, Card, PageHeader } from "@/components/ui";

export const metadata = { title: "Dashboard · Studio Manager" };

export default function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  return (
    <>
      <PageHeader title="Dashboard" />
      <Suspense fallback={<p className="text-sm text-zinc-500">Loading…</p>}>
        <Dashboard searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Dashboard({ searchParams }: { searchParams: PageProps<"/dashboard">["searchParams"] }) {
  const member = await getMember();
  const params = await searchParams;
  const supabase = await createClient();

  const [branches, staff, artists, forms] = await Promise.all([
    supabase.from("branches").select("id", { count: "exact", head: true }).eq("active", true),
    supabase.from("members").select("id", { count: "exact", head: true }).eq("active", true),
    supabase.from("members").select("id", { count: "exact", head: true }).eq("active", true).eq("is_artist", true),
    supabase.from("form_templates").select("id", { count: "exact", head: true }).eq("archived", false).not("current_version_id", "is", null),
  ]);

  const b = member.business;
  const steps = [
    { done: (branches.count ?? 0) > 0, label: "Add your branches", href: "/settings/branches" },
    { done: (artists.count ?? 0) > 0, label: "Add your artists", href: "/settings/staff" },
    { done: (staff.count ?? 0) > 1, label: "Invite staff who need to sign in", href: "/settings/staff" },
    { done: (forms.count ?? 0) > 0, label: "Add your consent form", href: "/settings/forms" },
  ];

  return (
    <div className="space-y-6">
      {params.welcome && <Alert kind="success">Your business is set up. Next, check your branches and add your team.</Alert>}
      {params.denied && <Alert>Only the owner or a manager can open that page.</Alert>}

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Active branches" value={branches.count ?? 0} />
        <Stat label="Team members" value={staff.count ?? 0} />
        <Stat label="Plan" value={b.plan === "pilot" ? "Pilot (free)" : b.plan} />
      </div>

      {canManageSetup(member.role) && (
        <Card>
          <h2 className="mb-3 font-semibold">Getting set up</h2>
          <ul className="space-y-2 text-sm">
            {steps.map((s) => (
              <li key={s.label} className="flex items-center gap-2">
                <span aria-hidden>{s.done ? "✅" : "⬜"}</span>
                <Link href={s.href} className={s.done ? "text-zinc-500 line-through" : "underline"}>
                  {s.label}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card>
        <h2 className="mb-2 font-semibold">Coming next</h2>
        <p className="mb-2 text-sm text-zinc-600">
          Consent forms are ready: open <Link href="/check-in" className="underline">Check-in</Link> to start one on a tablet or by QR code, <Link href="/clients" className="underline">Clients</Link> for records and visits, and <Link href="/follow-ups" className="underline">Follow-ups</Link> for today&apos;s WhatsApp messages.
        </p>
        <p className="text-sm text-zinc-600">
          The owner view by branch and artist, privacy tools and going online.
        </p>
      </Card>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <Card>
      <p className="text-sm text-zinc-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold capitalize">{value}</p>
    </Card>
  );
}

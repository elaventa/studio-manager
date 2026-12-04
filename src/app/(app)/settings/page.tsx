import Link from "next/link";
import { Suspense } from "react";
import { canManageSetup, getMember } from "@/lib/auth";
import { Icon, type IconName } from "@/components/icons";
import { PageHeader } from "@/components/ui";
import { ListSkeleton } from "@/components/skeletons";

export const metadata = { title: "Settings · Studio Manager" };

const ITEMS: { href: string; label: string; help: string; icon: IconName }[] = [
  { href: "/reports", label: "Reports", help: "Visits and takings by day, studio and artist", icon: "chart" },
  { href: "/settings/branches", label: "Branches", help: "Your studios, opening hours and Google review links", icon: "store" },
  { href: "/settings/staff", label: "Staff and artists", help: "Who works here, and who can sign in", icon: "people" },
  { href: "/settings/forms", label: "Consent form", help: "The questions clients answer", icon: "form" },
];

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" />
      <Suspense fallback={<ListSkeleton rows={4} />}>
        <SettingsList />
      </Suspense>
    </>
  );
}

async function SettingsList() {
  const member = await getMember();
  const canEdit = canManageSetup(member.role);
  return (
    <div className="space-y-3">
      {/* Everyone can change how the app looks on their own device. */}
      <Link
        href="/settings/display"
        className="flex items-center gap-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm hover:border-brand-300 hover:shadow-md"
      >
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-2xl font-bold text-brand-700" aria-hidden>
          Aa
        </span>
        <span>
          <span className="block text-lg font-semibold">Text size and display</span>
          <span className="block text-base text-zinc-600">Bigger or smaller text, stronger contrast, less movement</span>
        </span>
      </Link>
      {canEdit &&
        ITEMS.map((i) => (
          <Link
            key={i.href}
            href={i.href}
            className="flex items-center gap-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm hover:border-brand-300 hover:shadow-md"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
              <Icon name={i.icon} className="h-7 w-7" />
            </span>
            <span>
              <span className="block text-lg font-semibold">{i.label}</span>
              <span className="block text-base text-zinc-600">{i.help}</span>
            </span>
          </Link>
        ))}
      {!canEdit && <p className="text-base text-zinc-600">Only the owner or a manager can change the studio settings.</p>}
      <form action="/auth/signout" method="post" className="pt-4">
        <button className="flex w-full items-center gap-4 rounded-2xl border border-zinc-200 bg-white p-4 text-left shadow-sm hover:border-brand-300 hover:shadow-md">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
            <Icon name="logout" className="h-7 w-7" />
          </span>
          <span>
            <span className="block text-lg font-semibold">Sign out</span>
            <span className="block text-base text-zinc-600">Signed in as {member.display_name}</span>
          </span>
        </button>
      </form>
    </div>
  );
}

import Link from "next/link";
import { Suspense } from "react";
import { getMember } from "@/lib/auth";

const NAV = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/check-in", label: "Check-in" },
  { href: "/clients", label: "Clients" },
  { href: "/follow-ups", label: "Follow-ups" },
  { href: "/settings/forms", label: "Forms" },
  { href: "/settings/branches", label: "Branches" },
  { href: "/settings/staff", label: "Staff" },
];

// The header is static and loads instantly; the business name streams in.
// Each page checks the membership itself (see src/lib/auth.ts).
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-screen">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Suspense fallback={<span className="font-semibold">Studio Manager</span>}>
            <BusinessName />
          </Suspense>
          <nav className="flex gap-4 text-sm">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="text-zinc-600 hover:text-zinc-900">
                {n.label}
              </Link>
            ))}
          </nav>
          <form action="/auth/signout" method="post" className="ml-auto">
            <button className="text-sm text-zinc-600 hover:text-zinc-900">Sign out</button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
    </div>
  );
}

async function BusinessName() {
  const member = await getMember();
  return (
    <span className="font-semibold">
      {member.business.name}
      <span className="ml-2 text-xs font-normal text-zinc-500">{member.display_name}</span>
    </span>
  );
}

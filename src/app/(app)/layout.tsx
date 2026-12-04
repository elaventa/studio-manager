import Link from "next/link";
import { Suspense } from "react";
import { getMember } from "@/lib/auth";
import { Icon } from "@/components/icons";
import { BottomNav, BottomNavLinks, TopNav, TopNavLinks } from "./nav";

// The header is static and loads instantly; the business name streams in.
// Each page checks the membership itself (see src/lib/auth.ts).
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center gap-4 px-4 py-2.5">
          <Suspense fallback={<span className="text-lg font-bold">Studio Manager</span>}>
            <BusinessName />
          </Suspense>
          <Suspense fallback={<TopNavLinks path="" />}>
            <TopNav />
          </Suspense>
          <Link
            href="/settings"
            className="ml-auto flex items-center gap-1.5 rounded-lg px-3 py-2 text-base font-medium text-zinc-700 hover:bg-zinc-100"
          >
            <Icon name="settings" className="h-6 w-6" />
            <span>Settings</span>
          </Link>
        </div>
      </header>
      {/* Bottom padding leaves room for the phone navigation bar. */}
      <main className="mx-auto max-w-5xl px-4 pb-28 pt-6 sm:pt-8 lg:pb-10">{children}</main>
      <Suspense fallback={<BottomNavLinks path="" />}>
        <BottomNav />
      </Suspense>
    </div>
  );
}

async function BusinessName() {
  const member = await getMember();
  return (
    <Link href="/dashboard" className="min-w-0 leading-tight">
      <span className="block truncate text-lg font-bold">{member.business.name}</span>
      <span className="block truncate text-base text-zinc-500">{member.display_name}</span>
    </Link>
  );
}

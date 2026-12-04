import Link from "next/link";
import { Suspense } from "react";
import { getMember } from "@/lib/auth";
import { Icon } from "@/components/icons";
import { Logo } from "@/components/logo";
import { BottomNav, BottomNavLinks, TopNav, TopNavLinks } from "./nav";

// The header is static and loads instantly; the business name streams in.
// Each page checks the membership itself (see src/lib/auth.ts).
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-zinc-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-4 px-4 py-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <Suspense
              fallback={
                <span className="flex items-center gap-2.5" aria-hidden>
                  <Logo />
                  <span
                    className="flex flex-col justify-center gap-1.5"
                    style={{ minHeight: "2.6rem" }}
                  >
                    <span className="skeleton block h-5 w-36 rounded-md" />
                    <span className="skeleton block h-4 w-24 rounded-md" />
                  </span>
                </span>
              }
            >
              <BusinessName />
            </Suspense>
            <Suspense fallback={<TopNavLinks path="" />}>
              <TopNav />
            </Suspense>
          </div>
          <Link
            href="/settings"
            className="ml-auto flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-base font-semibold text-zinc-700 hover:bg-brand-50 hover:text-brand-800"
          >
            <Icon name="settings" className="h-6 w-6" />
            <span>Settings</span>
          </Link>
        </div>
      </header>
      {/* Bottom padding leaves room for the phone navigation bar. */}
      <main className="mx-auto max-w-5xl px-4 pb-28 pt-6 sm:pt-8 lg:pb-10">
        {children}
      </main>
      <Suspense fallback={<BottomNavLinks path="" />}>
        <BottomNav />
      </Suspense>
    </div>
  );
}

async function BusinessName() {
  const member = await getMember();
  return (
    <Link
      href="/dashboard"
      className="flex min-w-0 items-center gap-2.5 leading-tight"
    >
      <Logo />
      <span
        className="flex min-w-0 flex-col justify-center"
        style={{ minHeight: "2.6rem" }}
      >
        <span className="block truncate text-lg font-bold">
          {member.business.name}
        </span>
        <span className="block truncate text-base text-zinc-500">
          {member.display_name}
        </span>
      </span>
    </Link>
  );
}

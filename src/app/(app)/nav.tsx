"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/icons";

// The four daily jobs, in plain words. On phones they sit in a bar at the
// bottom of the screen (where thumbs reach), always visible.
export const MAIN_NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/dashboard", label: "Home", icon: "home" },
  { href: "/check-in", label: "New client", icon: "form" },
  { href: "/clients", label: "Clients", icon: "people" },
  { href: "/follow-ups", label: "Messages", icon: "message" },
];

function isActive(path: string, href: string) {
  return path === href || path.startsWith(href + "/");
}

/** Highlights the current page. Reads the URL, so it sits behind Suspense. */
export function TopNav() {
  return <TopNavLinks path={usePathname()} />;
}

/** The same links without reading the URL: the instant fallback. */
export function TopNavLinks({ path }: { path: string }) {
  return (
    <nav className="hidden gap-1 lg:flex" aria-label="Main">
      {MAIN_NAV.map((n) => {
        const on = isActive(path, n.href);
        return (
          <Link
            key={n.href}
            href={n.href}
            aria-current={on ? "page" : undefined}
            className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-base font-medium ${on ? "bg-zinc-900 text-white" : "text-zinc-700 hover:bg-zinc-100"}`}
          >
            <Icon name={n.icon} className="h-5 w-5" />
            {n.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function BottomNav() {
  return <BottomNavLinks path={usePathname()} />;
}

export function BottomNavLinks({ path }: { path: string }) {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-zinc-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
      aria-label="Main"
    >
      {MAIN_NAV.map((n) => {
        const on = isActive(path, n.href);
        return (
          <Link
            key={n.href}
            href={n.href}
            aria-current={on ? "page" : undefined}
            className={`flex flex-col items-center gap-0.5 py-2 text-base font-semibold ${on ? "text-zinc-900" : "text-zinc-500"}`}
          >
            <span className={`flex h-8 w-14 items-center justify-center rounded-full ${on ? "bg-zinc-900 text-white" : ""}`}>
              <Icon name={n.icon} className="h-6 w-6" />
            </span>
            {n.label}
          </Link>
        );
      })}
    </nav>
  );
}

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
            className={`flex items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2 text-base font-semibold ${on ? "bg-brand-100 text-brand-800" : "text-zinc-700 hover:bg-brand-50 hover:text-brand-800"}`}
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
      className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-zinc-200 bg-white/95 shadow-[0_-4px_16px_rgba(30,20,60,0.06)] backdrop-blur/95 shadow-[0_-4px_16px_rgba(30,20,60,0.06)] backdrop-blur pb-[env(safe-area-inset-bottom)] lg:hidden"
      aria-label="Main"
    >
      {MAIN_NAV.map((n) => {
        const on = isActive(path, n.href);
        return (
          <Link
            key={n.href}
            href={n.href}
            aria-current={on ? "page" : undefined}
            className={`flex min-w-0 flex-col items-center gap-0.5 whitespace-nowrap py-2 text-[15px] font-semibold ${on ? "text-brand-800" : "text-zinc-500"}`}
          >
            <span className={`flex h-8 w-14 items-center justify-center rounded-full ${on ? "bg-brand-100 text-brand-700" : ""}`}>
              <Icon name={n.icon} className="h-6 w-6" />
            </span>
            {n.label}
          </Link>
        );
      })}
    </nav>
  );
}

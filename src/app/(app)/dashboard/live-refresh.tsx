"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const POLL_MS = 15_000;

/**
 * Keeps the Today board the same on every phone, tablet and laptop.
 *
 * 1. Live: Supabase Realtime tells us the moment a visit of this studio
 *    changes (needs migration 004), and the board reloads.
 * 2. Fallback: a quiet re-check every 15 seconds while the screen is on,
 *    and straight away when someone comes back to the app.
 */
export function LiveRefresh({ branchId }: { branchId: string }) {
  const router = useRouter();
  const [live, setLive] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    // Several changes in a burst (e.g. a form save) cause one reload.
    const refreshSoon = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => router.refresh(), 300);
    };

    const supabase = createClient();
    const channel = supabase
      .channel(`visits:${branchId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "visits", filter: `branch_id=eq.${branchId}` }, refreshSoon)
      .subscribe((status) => setLive(status === "SUBSCRIBED"));

    const poll = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") refreshSoon();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", refreshSoon);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(poll);
      if (timer.current) clearTimeout(timer.current);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", refreshSoon);
    };
  }, [branchId, router]);

  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-zinc-500" aria-live="polite">
      <span className={`h-2.5 w-2.5 rounded-full ${live ? "animate-pulse bg-emerald-500" : "bg-zinc-300"}`} aria-hidden />
      {live ? "Updates by itself" : "Updates every 15 seconds"}
    </span>
  );
}

"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Re-checks the link every few seconds, so staff see when the client has submitted. */
export function WaitForSubmit() {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => router.refresh(), 4000);
    return () => clearInterval(timer);
  }, [router]);
  return (
    <p className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-4 py-2 text-base font-medium text-amber-900" aria-live="polite">
      <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-amber-500" aria-hidden />
      Waiting for the client to finish…
    </p>
  );
}

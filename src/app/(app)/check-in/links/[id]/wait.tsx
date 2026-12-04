"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Re-checks the link every few seconds, so staff see when the client has submitted. */
export function WaitForSubmit() {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => router.refresh(), 5000);
    return () => clearInterval(timer);
  }, [router]);
  return <p className="text-base text-zinc-500">Waiting for the client… this page updates by itself.</p>;
}

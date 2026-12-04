import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import type { Database } from "@/lib/database.types";

// Server client for Server Components, Server Actions and Route Handlers.
// Acts as the signed-in user, so every query goes through RLS.
export async function createClient() {
  // Signed-in data is always read at request time. Without this, Next may
  // try to prerender with the cookies, and supabase-js reads the clock
  // (Date.now) while checking the session, which Cache Components rejects.
  await connection();
  const cookieStore = await cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Called from a Server Component, which can't set cookies.
            // Safe to ignore: src/proxy.ts refreshes the session.
          }
        },
      },
    },
  );
}

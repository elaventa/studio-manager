import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Shows one stored photo or signature. The bucket is private, so:
// 1. read the files row as the signed-in user (RLS: same business only),
// 2. write the access log,
// 3. redirect to a signed URL that works for 60 seconds.
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/files/[id]">) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) return new Response("Sign in", { status: 401 });

  const { data: file } = await supabase
    .from("files")
    .select("id, business_id, bucket, path, kind")
    .eq("id", id)
    .maybeSingle();
  if (!file) return new Response("Not found", { status: 404 });

  const { error: logError } = await supabase.rpc("log_access", {
    p_business_id: file.business_id,
    p_action: "view",
    p_entity_type: "file",
    p_entity_id: file.id,
    p_detail: { kind: file.kind },
  });
  if (logError) return new Response("Could not log access", { status: 500 });

  const { data, error } = await createAdminClient().storage.from(file.bucket).createSignedUrl(file.path, 60);
  if (error || !data) return new Response("File missing", { status: 404 });

  return new Response(null, {
    status: 302,
    headers: { Location: data.signedUrl, "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });
}

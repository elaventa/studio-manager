import type { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { readPassToken } from "@/lib/pass";
import { PASS_PHOTO_KINDS, logPassView } from "@/lib/pass-data";

// One photo on the client Pass: check the token, check the photo is this
// client's (and a photo, not an ID or signature), log it, then hand out a
// signed URL that works for 60 seconds.
export async function GET(_req: NextRequest, ctx: RouteContext<"/p/[token]/photo/[fileId]">) {
  const { token, fileId } = await ctx.params;
  const pass = readPassToken(token);
  if (!pass || !/^[0-9a-f-]{36}$/i.test(fileId)) return new Response("Not found", { status: 404 });

  const db = createAdminClient();
  const { data: file } = await db
    .from("files")
    .select("id, business_id, client_id, kind, bucket, path")
    .eq("id", fileId)
    .eq("client_id", pass.clientId)
    .in("kind", [...PASS_PHOTO_KINDS])
    .maybeSingle();
  if (!file) return new Response("Not found", { status: 404 });

  await logPassView(file.business_id, pass.clientId, "pass_photo", file.id);
  const { data, error } = await db.storage.from(file.bucket).createSignedUrl(file.path, 60);
  if (error || !data) return new Response("Not found", { status: 404 });
  return new Response(null, {
    status: 302,
    headers: { Location: data.signedUrl, "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });
}

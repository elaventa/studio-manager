import type { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  FILE_BUCKET,
  IMAGE_TYPES,
  MAX_FILE_BYTES,
  fileKindFor,
  loadIntakeForm,
  newUploadPath,
} from "@/lib/forms/intake";

// Step 1 of a photo or signature: the form asks for a one-time upload URL.
// The browser then sends the file straight to Supabase Storage, so photos
// never pass through this server. Files land in this link's own folder.
export async function POST(request: NextRequest, ctx: RouteContext<"/api/intake/[token]/upload">) {
  const { token } = await ctx.params;
  const form = await loadIntakeForm(token);
  if (!form) return Response.json({ error: "This form link has expired." }, { status: 410 });

  const body = (await request.json().catch(() => null)) as
    | { field_id?: unknown; mime_type?: unknown; size?: unknown }
    | null;
  const fieldId = typeof body?.field_id === "string" ? body.field_id : "";
  const mime = typeof body?.mime_type === "string" ? body.mime_type : "";
  const size = typeof body?.size === "number" ? body.size : NaN;

  const field = form.schema.sections.flatMap((s) => s.fields).find((f) => f.id === fieldId);
  if (!field || field.staff_only || !fileKindFor(field)) {
    return Response.json({ error: "This question doesn't take files." }, { status: 400 });
  }
  if (!IMAGE_TYPES[mime]) {
    return Response.json({ error: "Use a JPEG, PNG, WebP or HEIC photo." }, { status: 400 });
  }
  if (!(size > 0 && size <= MAX_FILE_BYTES)) {
    return Response.json({ error: "The photo is too large (10 MB at most)." }, { status: 400 });
  }

  const path = newUploadPath(form, mime);
  const { data, error } = await createAdminClient().storage.from(FILE_BUCKET).createSignedUploadUrl(path);
  if (error || !data) {
    return Response.json({ error: "Could not start the upload. Try again." }, { status: 500 });
  }
  return Response.json({ path: data.path, token: data.token }, { headers: { "Cache-Control": "no-store" } });
}

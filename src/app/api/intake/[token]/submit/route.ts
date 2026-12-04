import type { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { attachFiles, loadIntakeForm, mapAnswers } from "@/lib/forms/intake";
import { formLanguages } from "@/lib/forms/text";
import { todayIn, validateAnswers } from "@/lib/forms/validate";
import type { Json } from "@/lib/database.types";

// Step 2: the finished form. Everything is checked again here against the
// published template (the browser's checks are only for quick feedback),
// then saved in one transaction by submit_intake().
export async function POST(request: NextRequest, ctx: RouteContext<"/api/intake/[token]/submit">) {
  const { token } = await ctx.params;
  const form = await loadIntakeForm(token);
  if (!form) return fail(410, "This form link has expired or was already used. Ask the studio for a new one.");

  const body = (await request.json().catch(() => null)) as
    | { template_version_id?: unknown; language?: unknown; answers?: unknown }
    | null;
  if (!body || typeof body.answers !== "object" || body.answers === null || Array.isArray(body.answers)) {
    return fail(400, "The form was empty.");
  }
  if (body.template_version_id !== form.template_version_id) {
    return fail(409, "The studio has just updated this form. Please reload the page and fill it in again.");
  }
  const language = formLanguages(form.schema).includes(String(body.language)) ? String(body.language) : "en";

  const today = todayIn(form.business.timezone);
  const { errors, answers, visibility } = validateAnswers(
    form.schema,
    body.answers as Record<string, unknown>,
    { today, audience: "client" },
  );
  if (Object.keys(errors).length) {
    return Response.json({ error: "Some answers need fixing.", fieldErrors: errors }, { status: 422 });
  }

  const mapped = mapAnswers(form, answers, visibility, {
    language,
    userAgent: request.headers.get("user-agent"),
    ip: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip"),
  });
  const withFiles = await attachFiles(form, mapped.answers, visibility);
  if ("error" in withFiles) return fail(400, withFiles.error);

  const { data, error } = await createAdminClient().rpc("submit_intake", {
    p_token: token,
    p_template_version_id: form.template_version_id,
    p_client: mapped.client as Json,
    p_visit: mapped.visit as Json,
    p_answers: withFiles.answers as Json,
    p_consent: mapped.consent as unknown as Json,
    p_files: withFiles.files as unknown as Json,
  });
  if (error) {
    if (error.code === "P0002") return fail(410, "This form link has expired or was already used.");
    if (error.code === "P0001") return fail(409, "The studio has just updated this form. Please reload the page.");
    console.error("submit_intake failed", error.code, error.message);
    return fail(500, "Something went wrong saving your form. Please tell the studio staff.");
  }
  void data;
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}

function fail(status: number, error: string) {
  return Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/dates";
import { fieldTitle, readableAnswers } from "@/lib/forms/answers";
import { Alert, Card, PageHeader } from "@/components/ui";
import type { ConsentRecord, FormTemplateV1 } from "@/lib/form-template.types";
import { DetailSkeleton } from "@/components/skeletons";

export const metadata = { title: "Signed form · Studio Manager" };

export default function SubmissionPage({ params }: PageProps<"/clients/[id]/forms/[submissionId]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Submission params={params} />
    </Suspense>
  );
}

async function Submission({ params }: { params: PageProps<"/clients/[id]/forms/[submissionId]">["params"] }) {
  const member = await getMember();
  const { id, submissionId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(submissionId)) notFound();
  const supabase = await createClient();
  const tz = member.business.timezone;

  // The only way to read answers: open_submission() logs the access first.
  const { data: sub, error } = await supabase.rpc("open_submission", { p_submission_id: submissionId });
  if (error || !sub || sub.client_id !== id) notFound();

  const [{ data: version }, { data: client }] = await Promise.all([
    supabase.from("form_template_versions").select("schema, version").eq("id", sub.template_version_id).maybeSingle(),
    supabase.from("clients").select("full_name").eq("id", id).maybeSingle(),
  ]);
  if (!version) return <Alert>The form version for this record is missing.</Alert>;

  const schema = version.schema as unknown as FormTemplateV1;
  const sections = readableAnswers(schema, sub.answers as Record<string, unknown>);
  const flags = sections.flatMap((s) => s.items).filter((i) => i.kind === "text" && i.flagged);
  const consent = sub.consent as unknown as Partial<ConsentRecord>;

  return (
    <>
      <PageHeader
        title={`${client?.full_name ?? "Client"}: signed form`}
        description={`Version ${version.version}, signed ${formatDateTime(sub.submitted_at, tz)} on ${sub.submitted_via === "qr" ? "their phone (QR)" : sub.submitted_via === "kiosk" ? "the studio tablet" : "a staff login"}.`}
        action={<Link href={`/clients/${id}`} className="text-base underline">Back to client</Link>}
      />
      <div className="space-y-6">
        {flags.length > 0 && (
          <div role="alert" className="rounded-xl border-2 border-red-300 bg-red-50 p-4">
            <p className="font-semibold text-red-900">Check before starting</p>
            <ul className="mt-1 list-disc pl-5 text-base text-red-900">
              {flags.map((f) => (
                <li key={f.field.id}>
                  {fieldTitle(f.field)}: <strong>{f.kind === "text" ? f.text : ""}</strong>
                </li>
              ))}
            </ul>
          </div>
        )}

        {sections.map((s) => (
          <Card key={s.title}>
            <h2 className="mb-3 font-semibold">{s.title}</h2>
            <dl className="space-y-3 text-base">
              {s.items.map((i) => (
                <div key={i.field.id}>
                  <dt className="text-zinc-500">{fieldTitle(i.field)}</dt>
                  <dd className={i.kind === "text" && i.flagged ? "font-semibold text-red-700" : "text-zinc-900"}>
                    {i.text}
                    {i.kind === "files" && (
                      <span className="mt-1 flex flex-wrap gap-2">
                        {i.fileIds.map((fid) => (
                          <a key={fid} href={`/api/files/${fid}`} target="_blank" rel="noreferrer">
                            {/* eslint-disable-next-line @next/next/no-img-element -- private, signed, short-lived URL */}
                            <img
                              src={`/api/files/${fid}`}
                              alt={fieldTitle(i.field)}
                              loading="lazy"
                              className={`rounded-lg border border-zinc-200 bg-white ${i.field.type === "signature" ? "h-24 w-auto" : "h-32 w-32 object-cover"}`}
                            />
                          </a>
                        ))}
                      </span>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </Card>
        ))}

        <Card>
          <h2 className="mb-2 font-semibold">Consent record</h2>
          <dl className="grid gap-2 text-base sm:grid-cols-2">
            <div><dt className="text-zinc-500">Privacy notice version</dt><dd>{consent.notice_version ?? "—"}</dd></div>
            <div><dt className="text-zinc-500">Language</dt><dd>{consent.language ?? "en"}</dd></div>
            <div><dt className="text-zinc-500">Agreed at</dt><dd>{consent.agreed_at ? formatDateTime(consent.agreed_at, tz) : "—"}</dd></div>
            <div><dt className="text-zinc-500">Optional consents declined</dt><dd>{consent.declined?.length ? consent.declined.join(", ") : "none"}</dd></div>
            {consent.guardian && (
              <div><dt className="text-zinc-500">Consent given by</dt><dd>{consent.guardian.name} ({consent.guardian.relation.replace(/_/g, " ")})</dd></div>
            )}
          </dl>
        </Card>
      </div>
    </>
  );
}

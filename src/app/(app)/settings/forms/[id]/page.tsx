import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Alert, Badge, Card, PageHeader, buttonClass } from "@/components/ui";
import { todayIn } from "@/lib/forms/validate";
import type { FormTemplateV1 } from "@/lib/form-template.types";
import { setArchived } from "../actions";
import { FormEditor } from "./editor";
import { DetailSkeleton } from "@/components/skeletons";

export const metadata = { title: "Form · Studio Manager" };

export default function FormPage({ params, searchParams }: PageProps<"/settings/forms/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <FormDetail params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function FormDetail({
  params,
  searchParams,
}: {
  params: PageProps<"/settings/forms/[id]">["params"];
  searchParams: PageProps<"/settings/forms/[id]">["searchParams"];
}) {
  const member = await requireRole(["owner", "manager"]);
  const { id } = await params;
  const { added, published } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const [{ data: tpl }, { data: versions, error }] = await Promise.all([
    supabase.from("form_templates").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("form_template_versions")
      .select("id, version, schema, published_at")
      .eq("template_id", id)
      .order("version", { ascending: false }),
  ]);
  if (!tpl) notFound();
  if (error) return <Alert>Could not load the form: {error.message}</Alert>;

  const current = versions.find((v) => v.id === tpl.current_version_id) ?? versions[0];
  const schema = (current?.schema ?? null) as FormTemplateV1 | null;
  const b = member.business;

  return (
    <>
      <PageHeader
        title={tpl.name}
        description={current ? `Version ${current.version} is what clients see now.` : "Not published yet."}
        action={
          <Link href="/settings/forms" className="text-base underline">
            All forms
          </Link>
        }
      />
      <div className="space-y-6">
        {added && <Alert kind="success">Form added and published. Open Check-in to try it on a tablet or by QR code.</Alert>}
        {published && <Alert kind="success">Version {published} published. New clients get it from now on; signed forms keep their old wording.</Alert>}
        {tpl.archived && <Alert kind="info">This form is archived, so staff can&apos;t start it from Check-in.</Alert>}
        {!b.privacy_contact_email && !b.privacy_contact_phone && (
          <Alert>
            The privacy notice needs a contact email or phone for data requests, and your business has none yet.
          </Alert>
        )}

        <FormEditor
          templateId={tpl.id}
          name={tpl.name}
          json={schema ? JSON.stringify(schema, null, 2) : ""}
          nextVersion={(versions[0]?.version ?? 0) + 1}
          today={todayIn(b.timezone)}
          business={{
            business_name: b.name,
            privacy_contact_name: b.privacy_contact_name,
            privacy_contact_email: b.privacy_contact_email,
            privacy_contact_phone: b.privacy_contact_phone,
          }}
        />

        <Card>
          <h2 className="mb-2 font-semibold">Versions</h2>
          <ul className="space-y-1 text-base">
            {versions.map((v) => (
              <li key={v.id} className="flex items-center gap-2">
                <span>Version {v.version}</span>
                <span className="text-zinc-500">
                  {v.published_at ? `published ${new Date(v.published_at).toLocaleString("en-IN", { timeZone: b.timezone, dateStyle: "medium", timeStyle: "short" })}` : "draft"}
                </span>
                {v.id === tpl.current_version_id && <Badge tone="green">In use</Badge>}
              </li>
            ))}
          </ul>
        </Card>

        <form action={setArchived.bind(null, tpl.id, !tpl.archived)}>
          <button className={buttonClass("secondary")}>{tpl.archived ? "Bring this form back" : "Archive this form"}</button>
        </form>
      </div>
    </>
  );
}

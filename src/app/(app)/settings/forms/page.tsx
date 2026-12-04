import Link from "next/link";
import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Alert, Badge, Card, PageHeader, buttonClass } from "@/components/ui";
import { addStarterForm } from "./actions";
import { ListSkeleton } from "@/components/skeletons";

export const metadata = { title: "Forms · Studio Manager" };

export default function FormsPage() {
  return (
    <>
      <PageHeader
        title="Consent forms"
        description="The forms clients fill in on the tablet or by QR code. Every change is saved as a new version, so signed forms keep their exact wording."
      />
      <Suspense fallback={<ListSkeleton rows={2} />}>
        <FormList />
      </Suspense>
    </>
  );
}

async function FormList() {
  await requireRole(["owner", "manager"]);
  const supabase = await createClient();
  const [{ data: templates, error }, { data: versions }] = await Promise.all([
    supabase.from("form_templates").select("*").order("archived").order("created_at"),
    supabase.from("form_template_versions").select("id, version"),
  ]);
  if (error) return <Alert>Could not load forms: {error.message}</Alert>;
  const versionNo = new Map((versions ?? []).map((v) => [v.id, v.version]));

  return (
    <div className="space-y-4">
      {templates.length === 0 && (
        <Card>
          <h2 className="font-semibold">Start with the tattoo consent form</h2>
          <p className="mt-1 text-base text-zinc-600">
            Name and contact, date of birth (with a parent or guardian section for under-18s), photo ID, health
            questions, the tattoo details, consent statements, the privacy notice and a signature. You can change
            the wording afterwards.
          </p>
        </Card>
      )}
      {templates.map((t) => (
        <Card key={t.id} className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-medium">
              {t.name} {t.archived && <Badge tone="amber">Archived</Badge>}
            </p>
            <p className="text-base text-zinc-600">
              {t.current_version_id ? `Version ${versionNo.get(t.current_version_id) ?? "?"} in use` : "Not published yet"}
            </p>
          </div>
          <Link href={`/settings/forms/${t.id}`} className="text-base underline">
            Open
          </Link>
        </Card>
      ))}
      <form action={addStarterForm}>
        <button className={buttonClass(templates.length ? "secondary" : "primary")}>
          {templates.length ? "Add another copy of the tattoo consent form" : "Add the tattoo consent form"}
        </button>
      </form>
    </div>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isoToZonedLocal } from "@/lib/dates";
import { PageHeader } from "@/components/ui";
import { saveVisit } from "../../../actions";
import { VisitForm } from "../visit-form";
import { visitChoices } from "../load";
import { FormSkeleton } from "@/components/skeletons";

export const metadata = { title: "Add visit · Studio Manager" };

export default function NewVisitPage({ params }: PageProps<"/clients/[id]/visits/new">) {
  return (
    <Suspense fallback={<FormSkeleton fields={8} />}>
      <NewVisit params={params} />
    </Suspense>
  );
}

async function NewVisit({ params }: { params: PageProps<"/clients/[id]/visits/new">["params"] }) {
  const member = await getMember();
  const { id } = await params;
  const supabase = await createClient();
  const { data: client } = await supabase.from("clients").select("full_name").eq("id", id).maybeSingle();
  if (!client) notFound();
  const choices = await visitChoices();

  return (
    <>
      <PageHeader
        title={`New visit: ${client.full_name}`}
        description="For a returning client who doesn't need a new consent form. For a new tattoo, use Check-in so they sign one."
        action={<Link href={`/clients/${id}`} className="text-base underline">Back to client</Link>}
      />
      <VisitForm
        action={saveVisit.bind(null, id, null)}
        isNew
        {...choices}
        defaults={{
          branch_id: member.default_branch_id ?? choices.branches[0]?.value ?? "",
          artist_id: member.is_artist ? member.id : "",
          service_type: "",
          description: "",
          visit_at: isoToZonedLocal(new Date().toISOString(), member.business.timezone),
          amount: "",
          status: "checked_in",
          notes: "",
        }}
      />
    </>
  );
}

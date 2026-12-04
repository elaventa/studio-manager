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

export const metadata = { title: "Visit · Studio Manager" };

export default function VisitPage({ params }: PageProps<"/clients/[id]/visits/[visitId]">) {
  return (
    <Suspense fallback={<FormSkeleton fields={8} />}>
      <Visit params={params} />
    </Suspense>
  );
}

async function Visit({ params }: { params: PageProps<"/clients/[id]/visits/[visitId]">["params"] }) {
  const member = await getMember();
  const { id, visitId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(visitId)) notFound();
  const supabase = await createClient();
  const [{ data: v }, { data: client }] = await Promise.all([
    supabase.from("visits").select("*").eq("id", visitId).eq("client_id", id).maybeSingle(),
    supabase.from("clients").select("full_name").eq("id", id).maybeSingle(),
  ]);
  if (!v || !client) notFound();
  const choices = await visitChoices(v.branch_id, v.artist_id);

  return (
    <>
      <PageHeader
        title={`Visit: ${client.full_name}`}
        action={<Link href={`/clients/${id}`} className="text-base underline">Back to client</Link>}
      />
      <VisitForm
        action={saveVisit.bind(null, id, visitId)}
        isNew={false}
        {...choices}
        defaults={{
          branch_id: v.branch_id,
          artist_id: v.artist_id ?? "",
          service_type: v.service_type ?? "",
          description: v.description ?? "",
          visit_at: isoToZonedLocal(v.visit_at, member.business.timezone),
          amount: v.amount === null ? "" : String(v.amount),
          status: v.status,
          notes: v.notes ?? "",
        }}
      />
    </>
  );
}

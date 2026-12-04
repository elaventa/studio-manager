import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui";
import { ClientForm } from "../../client-form";
import { updateClientDetails } from "../../actions";
import { FormSkeleton } from "@/components/skeletons";

export const metadata = { title: "Edit client · Studio Manager" };

export default function EditClientPage({ params }: PageProps<"/clients/[id]/edit">) {
  return (
    <>
      <PageHeader title="Edit client" />
      <Suspense fallback={<FormSkeleton />}>
        <Edit params={params} />
      </Suspense>
    </>
  );
}

async function Edit({ params }: { params: PageProps<"/clients/[id]/edit">["params"] }) {
  await getMember();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data: client } = await supabase.from("clients").select("*").eq("id", id).maybeSingle();
  if (!client) notFound();
  return <ClientForm action={updateClientDetails.bind(null, id)} client={client} />;
}

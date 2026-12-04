import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Alert, PageHeader } from "@/components/ui";
import { eraseClientData } from "../../actions";
import { EraseForm } from "./erase-form";
import { FormSkeleton } from "@/components/skeletons";

export const metadata = { title: "Erase client data · Studio Manager" };

export default function ErasePage({ params }: PageProps<"/clients/[id]/erase">) {
  return (
    <Suspense fallback={<FormSkeleton fields={2} />}>
      <Erase params={params} />
    </Suspense>
  );
}

async function Erase({ params }: { params: PageProps<"/clients/[id]/erase">["params"] }) {
  await requireRole(["owner", "manager"]);
  const { id } = await params;
  const supabase = await createClient();
  const { data: client } = await supabase.from("clients").select("id, full_name").eq("id", id).maybeSingle();
  if (!client) notFound();

  return (
    <>
      <PageHeader
        title={`Erase ${client.full_name}'s data`}
        action={<Link href={`/clients/${id}`} className="text-base underline">Cancel</Link>}
      />
      <div className="space-y-6">
        <Alert>
          This can&apos;t be undone. It deletes the client&apos;s details, every signed consent form, all photos, ID
          scans and signatures, and their follow-ups. Visits stay in your totals without the client&apos;s name. The
          erasure itself is recorded in the access log.
        </Alert>
        <EraseForm action={eraseClientData.bind(null, id)} name={client.full_name} />
      </div>
    </>
  );
}

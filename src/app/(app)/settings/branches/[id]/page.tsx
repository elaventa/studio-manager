import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui";
import { BranchForm } from "../branch-form";
import { updateBranch } from "../actions";
import { FormSkeleton } from "@/components/skeletons";

export const metadata = { title: "Edit branch · Studio Manager" };

export default function EditBranchPage({ params }: PageProps<"/settings/branches/[id]">) {
  return (
    <>
      <PageHeader title="Edit branch" />
      <Suspense fallback={<FormSkeleton />}>
        <EditBranch params={params} />
      </Suspense>
    </>
  );
}

async function EditBranch({ params }: { params: PageProps<"/settings/branches/[id]">["params"] }) {
  await requireRole(["owner", "manager"]);
  const { id } = await params;
  const supabase = await createClient();
  // RLS only returns branches of the user's own business.
  const { data: branch } = await supabase.from("branches").select("*").eq("id", id).maybeSingle();
  if (!branch) notFound();
  return <BranchForm action={updateBranch.bind(null, branch.id)} branch={branch} />;
}

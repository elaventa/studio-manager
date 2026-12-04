import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { Alert, PageHeader } from "@/components/ui";
import { BranchForm } from "../branch-form";
import { createBranch } from "../actions";
import { FormSkeleton } from "@/components/skeletons";

export const metadata = { title: "Add branch · Studio Manager" };

export default function NewBranchPage({ searchParams }: PageProps<"/settings/branches/new">) {
  return (
    <>
      <PageHeader title="Add a branch" />
      <Suspense fallback={<FormSkeleton />}>
        <NewBranch searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function NewBranch({ searchParams }: { searchParams: PageProps<"/settings/branches/new">["searchParams"] }) {
  await requireRole(["owner", "manager"]);
  const { first } = await searchParams;
  return (
    <div className="space-y-4">
      {first && <Alert kind="info">Your business is ready. Add your first branch to finish setting up.</Alert>}
      <BranchForm action={createBranch} />
    </div>
  );
}

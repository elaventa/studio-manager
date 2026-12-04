import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui";
import { MemberForm } from "../member-form";
import { createMember } from "../actions";
import { FormSkeleton } from "@/components/skeletons";

export const metadata = { title: "Add person · Studio Manager" };

export default function NewMemberPage() {
  return (
    <>
      <PageHeader title="Add a team member" description="You can give them a login on the next screen." />
      <Suspense fallback={<FormSkeleton />}>
        <NewMember />
      </Suspense>
    </>
  );
}

async function NewMember() {
  const me = await requireRole(["owner", "manager"]);
  const supabase = await createClient();
  const { data: branches } = await supabase.from("branches").select("id, name").eq("active", true).order("name");
  return <MemberForm action={createMember} branches={branches ?? []} myRole={me.role} />;
}

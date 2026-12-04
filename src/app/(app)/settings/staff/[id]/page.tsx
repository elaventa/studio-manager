import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Alert, PageHeader } from "@/components/ui";
import { MemberForm } from "../member-form";
import { InviteForm } from "../invite-form";
import { inviteMember, updateMember } from "../actions";
import { FormSkeleton } from "@/components/skeletons";

export const metadata = { title: "Edit person · Studio Manager" };

export default function EditMemberPage({ params, searchParams }: PageProps<"/settings/staff/[id]">) {
  return (
    <>
      <PageHeader title="Edit team member" />
      <Suspense fallback={<FormSkeleton />}>
        <EditMember params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function EditMember({
  params,
  searchParams,
}: Pick<PageProps<"/settings/staff/[id]">, "params" | "searchParams">) {
  const me = await requireRole(["owner", "manager"]);
  const [{ id }, { created }] = await Promise.all([params, searchParams]);
  const supabase = await createClient();
  const [{ data: member }, { data: branches }] = await Promise.all([
    supabase.from("members").select("*").eq("id", id).maybeSingle(),
    supabase.from("branches").select("id, name").eq("active", true).order("name"),
  ]);
  if (!member) notFound();
  if (me.role === "manager" && member.role !== "staff") redirect("/settings/staff");

  return (
    <div className="space-y-6">
      {created && <Alert kind="success">{member.display_name} has been added.</Alert>}
      <MemberForm
        action={updateMember.bind(null, member.id)}
        member={member}
        branches={branches ?? []}
        myRole={me.role}
        isSelf={member.id === me.id}
      />
      {!member.user_id && <InviteForm action={inviteMember.bind(null, member.id)} />}
    </div>
  );
}

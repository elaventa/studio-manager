import Link from "next/link";
import { Suspense } from "react";
import { canManageSetup, getMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Alert, Badge, Card, LinkButton, PageHeader } from "@/components/ui";
import { ListSkeleton } from "@/components/skeletons";

export const metadata = { title: "Staff · Studio Manager" };

export default function StaffPage({ searchParams }: PageProps<"/settings/staff">) {
  return (
    <>
      <PageHeader
        title="Staff and artists"
        description="Everyone who works at your studios. Only people who use the app need a login."
        action={<LinkButton href="/settings/staff/new">Add person</LinkButton>}
      />
      <Suspense fallback={<ListSkeleton rows={5} />}>
        <StaffList searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function StaffList({ searchParams }: { searchParams: PageProps<"/settings/staff">["searchParams"] }) {
  const me = await getMember();
  const { saved } = await searchParams;
  const supabase = await createClient();
  const [{ data: members, error }, { data: branches }] = await Promise.all([
    supabase.from("members").select("*").order("active", { ascending: false }).order("display_name"),
    supabase.from("branches").select("id, name"),
  ]);
  if (error) return <Alert>Could not load your team: {error.message}</Alert>;
  const branchName = new Map((branches ?? []).map((b) => [b.id, b.name]));
  const canEdit = (role: string) => canManageSetup(me.role) && (me.role === "owner" || role === "staff");

  return (
    <div className="space-y-3">
      {saved && <Alert kind="success">Saved.</Alert>}
      {members.map((m) => (
        <Card key={m.id} className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-medium">
              {m.display_name} {m.id === me.id && <span className="text-base text-zinc-500">(you)</span>}
            </p>
            <div className="mt-1 flex flex-wrap gap-2">
              <Badge>{m.role}</Badge>
              {m.is_artist && <Badge tone="green">Artist</Badge>}
              {m.user_id ? <Badge>Can sign in</Badge> : <Badge tone="amber">No login</Badge>}
              {!m.active && <Badge tone="amber">Inactive</Badge>}
            </div>
            <p className="mt-1 text-base text-zinc-500">
              {m.default_branch_id ? branchName.get(m.default_branch_id) : "Any branch"}
              {m.phone && ` · ${m.phone}`}
            </p>
          </div>
          {canEdit(m.role) && (
            <Link href={`/settings/staff/${m.id}`} className="text-base underline">
              Edit
            </Link>
          )}
        </Card>
      ))}
    </div>
  );
}

import Link from "next/link";
import { Suspense } from "react";
import { canManageSetup, getMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Alert, Badge, Card, LinkButton, PageHeader } from "@/components/ui";
import { summarizeHours } from "@/lib/opening-hours";
import type { OpeningHours } from "@/lib/validation";
import { ListSkeleton } from "@/components/skeletons";

export const metadata = { title: "Branches · Studio Manager" };

export default function BranchesPage({ searchParams }: PageProps<"/settings/branches">) {
  return (
    <>
      <PageHeader
        title="Branches"
        description="Each studio, with its hours and its own Google review link."
        action={<LinkButton href="/settings/branches/new">Add branch</LinkButton>}
      />
      <Suspense fallback={<ListSkeleton rows={3} />}>
        <BranchList searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function BranchList({ searchParams }: { searchParams: PageProps<"/settings/branches">["searchParams"] }) {
  const member = await getMember();
  const { saved } = await searchParams;
  const supabase = await createClient();
  const { data: branches, error } = await supabase
    .from("branches")
    .select("*")
    .order("active", { ascending: false })
    .order("name");
  if (error) return <Alert>Could not load branches: {error.message}</Alert>;
  const canEdit = canManageSetup(member.role);

  return (
    <div className="space-y-4">
      {saved && <Alert kind="success">Branch saved.</Alert>}
      {branches.length === 0 && (
        <Card>
          <p className="text-base text-zinc-600">No branches yet. Add your first one.</p>
        </Card>
      )}
      {branches.map((b) => (
        <Card key={b.id} className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-medium">
              {b.name} {!b.active && <Badge tone="amber">Closed</Badge>}
            </p>
            <p className="text-base text-zinc-600">{b.address ?? "No address"}</p>
            <p className="text-base text-zinc-500">
              {summarizeHours(b.opening_hours as OpeningHours)}
              {" · "}
              {b.google_review_url ? "Review link set" : "No review link"}
            </p>
          </div>
          {canEdit && (
            <Link href={`/settings/branches/${b.id}`} className="text-base underline">
              Edit
            </Link>
          )}
        </Card>
      ))}
    </div>
  );
}

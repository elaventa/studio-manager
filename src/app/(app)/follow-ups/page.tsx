import Link from "next/link";
import { Suspense } from "react";
import { getMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate, zonedLocalToIso } from "@/lib/dates";
import { todayIn } from "@/lib/forms/validate";
import { passUrl } from "@/lib/pass";
import { fillMessage, firstName, templatesFor, whatsappLink, type MessageLanguage } from "@/lib/follow-ups/messages";
import { Alert, Card, PageHeader } from "@/components/ui";
import { FollowUpCard, OptedOutNotice, DoneList, type FollowUpItem } from "./follow-up-card";
import { MessagesSkeleton } from "@/components/skeletons";

export const metadata = { title: "Messages · Studio Manager" };

export default function FollowUpsPage({ searchParams }: PageProps<"/follow-ups">) {
  return (
    <>
      <PageHeader
        title="Messages to send"
        description="1. Tap the green WhatsApp button.  2. Press send in WhatsApp.  3. Come back and tap Done."
      />
      <Suspense fallback={<MessagesSkeleton />}>
        <FollowUps searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const PURPOSE_LABEL: Record<string, string> = {
  aftercare: "Aftercare",
  review: "Review request",
  healed_photo: "Healed photo",
  rebook: "Rebook",
  other: "Message",
};

async function FollowUps({ searchParams }: { searchParams: PageProps<"/follow-ups">["searchParams"] }) {
  const member = await getMember();
  const params = await searchParams;
  const supabase = await createClient();
  const tz = member.business.timezone;
  const today = todayIn(tz);

  const { data: branches } = await supabase
    .from("branches")
    .select("id, name, google_review_url")
    .eq("active", true)
    .order("name");
  if (!branches?.length) return <Alert kind="info">Add a branch first.</Alert>;
  const wanted = typeof params.branch === "string" ? params.branch : member.default_branch_id;
  const branch = branches.find((b) => b.id === wanted) ?? branches[0];

  const startOfToday = zonedLocalToIso(`${today}T00:00`, tz)!;
  const [pending, done] = await Promise.all([
    supabase
      .from("follow_up_tasks")
      .select("id, rule_id, visit_id, client_id, due_date")
      .eq("branch_id", branch.id)
      .eq("status", "pending")
      .lte("due_date", today)
      .order("due_date")
      .limit(200),
    supabase
      .from("follow_up_tasks")
      .select("id, rule_id, client_id, status, acted_at")
      .eq("branch_id", branch.id)
      .in("status", ["sent", "skipped"])
      .gte("acted_at", startOfToday)
      .order("acted_at", { ascending: false })
      .limit(50),
  ]);
  if (pending.error) return <Alert>Could not load follow-ups: {pending.error.message}</Alert>;

  const tasks = pending.data;
  const doneTasks = done.data ?? [];
  const ruleIds = [...new Set([...tasks, ...doneTasks].map((t) => t.rule_id))];
  const clientIds = [...new Set([...tasks, ...doneTasks].map((t) => t.client_id))];
  const visitIds = [...new Set(tasks.map((t) => t.visit_id))];

  const [rules, clients, visits, members] = await Promise.all([
    ruleIds.length ? supabase.from("follow_up_rules").select("id, name, purpose, message_template, requires_opt_in").in("id", ruleIds) : null,
    clientIds.length ? supabase.from("clients").select("id, full_name, phone, whatsapp_opt_in").in("id", clientIds) : null,
    visitIds.length ? supabase.from("visits").select("id, artist_id, visit_at").in("id", visitIds) : null,
    supabase.from("members").select("id, display_name"),
  ]);
  const ruleById = new Map((rules?.data ?? []).map((r) => [r.id, r]));
  const clientById = new Map((clients?.data ?? []).map((c) => [c.id, c]));
  const visitById = new Map((visits?.data ?? []).map((v) => [v.id, v]));
  const memberName = new Map((members.data ?? []).map((m) => [m.id, m.display_name]));

  const items: FollowUpItem[] = [];
  const optedOut: string[] = [];
  for (const t of tasks) {
    const rule = ruleById.get(t.rule_id);
    const client = clientById.get(t.client_id);
    if (!rule || !client) continue;
    // DPDP: review and healed-photo messages need the client's opt-in. If they
    // withdrew it after the visit, don't offer the message at all.
    if (rule.requires_opt_in && !client.whatsapp_opt_in) {
      optedOut.push(t.id);
      continue;
    }
    const visit = visitById.get(t.visit_id);
    const values = {
      first_name: firstName(client.full_name),
      artist_name: visit?.artist_id ? memberName.get(visit.artist_id) ?? null : null,
      branch_name: branch.name,
      business_name: member.business.name,
      review_link: branch.google_review_url,
      pass_link: rule.purpose === "aftercare" ? passUrl(client.id) : null,
    };
    let problem: string | null = null;
    if (!client.phone) problem = "No phone number on this client.";
    else if (rule.message_template.includes("{{review_link}}") && !branch.google_review_url) {
      problem = "This branch has no Google review link yet. Add it under Branches.";
    }
    const templates = templatesFor(rule.message_template);
    const messages = (Object.keys(templates) as MessageLanguage[]).map((lang) => {
      const text = fillMessage(templates[lang]!, lang, rule.purpose, values);
      return { lang, text, link: client.phone && !problem ? whatsappLink(client.phone, text) : null };
    });
    items.push({
      id: t.id,
      clientId: client.id,
      clientName: client.full_name,
      phone: client.phone,
      purpose: PURPOSE_LABEL[rule.purpose] ?? rule.name,
      ruleName: rule.name,
      due: t.due_date < today ? `Overdue since ${formatDate(t.due_date, tz)}` : "Today",
      overdue: t.due_date < today,
      visitDate: visit ? formatDate(visit.visit_at, tz) : null,
      messages,
      problem,
    });
  }

  const doneItems = doneTasks.map((t) => ({
    id: t.id,
    clientName: clientById.get(t.client_id)?.full_name ?? "Client",
    ruleName: ruleById.get(t.rule_id)?.name ?? "Message",
    status: t.status as "sent" | "skipped",
  }));

  return (
    <div className="space-y-4">
      {branches.length > 1 && (
        <nav className="flex flex-wrap gap-2" aria-label="Branch">
          {branches.map((b) => (
            <Link
              key={b.id}
              href={`/follow-ups?branch=${b.id}`}
              aria-current={b.id === branch.id ? "true" : undefined}
              className={`rounded-full border-2 px-4 py-2 text-base font-medium ${b.id === branch.id ? "border-brand-700 bg-brand-700 text-white" : "border-zinc-300 bg-white"}`}
            >
              {b.name}
            </Link>
          ))}
        </nav>
      )}

      <p className="text-base text-zinc-600">
        {branch.name} · {formatDate(today, tz)} · {items.length === 0 ? "nothing to send" : `${items.length} to send`}
      </p>

      {optedOut.length > 0 && <OptedOutNotice taskIds={optedOut} />}

      {items.length === 0 ? (
        <Card>
          <p className="text-base text-zinc-600">
            All done for today. New follow-ups are created when a visit is marked <strong>Completed</strong> on the client&apos;s page.
          </p>
        </Card>
      ) : (
        items.map((item) => <FollowUpCard key={item.id} item={item} />)
      )}

      {doneItems.length > 0 && <DoneList items={doneItems} />}
    </div>
  );
}

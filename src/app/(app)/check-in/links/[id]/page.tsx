import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import QRCode from "qrcode";
import { getMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Alert, Card, PageHeader, buttonClass } from "@/components/ui";
import { revokeLink } from "../../actions";
import { WaitForSubmit } from "./wait";
import { ListSkeleton } from "@/components/skeletons";

export const metadata = { title: "QR code · Studio Manager" };

export default function LinkPage({ params }: PageProps<"/check-in/links/[id]">) {
  return (
    <>
      <PageHeader
        title="Scan to fill in the form"
        action={<Link href="/check-in" className="text-base underline">Back to check-in</Link>}
      />
      <Suspense fallback={<ListSkeleton rows={2} />}>
        <LinkDetail params={params} />
      </Suspense>
    </>
  );
}

async function LinkDetail({ params }: { params: PageProps<"/check-in/links/[id]">["params"] }) {
  const member = await getMember();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const { data: link } = await supabase
    .from("intake_links")
    .select("id, token, mode, expires_at, used_at, revoked_at")
    .eq("id", id)
    .maybeSingle();
  if (!link) notFound();

  if (link.used_at) {
    return <Alert kind="success">The client has submitted the form. Thank you!</Alert>;
  }
  const expired = isPast(link.expires_at);
  if (link.revoked_at || expired) {
    return <Alert>This link is {link.revoked_at ? "switched off" : "expired"}. Start a new one from Check-in.</Alert>;
  }

  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const url = `${site}/f/${link.token}`;
  const svg = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(`Please fill in your consent form for ${member.business.name}: ${url}`)}`;

  return (
    <div className="space-y-6">
      <Card className="flex flex-col items-center gap-4 text-center">
        <div className="w-72 max-w-full" dangerouslySetInnerHTML={{ __html: svg }} />
        <p className="text-base text-zinc-600">
          Works once, until{" "}
          {new Date(link.expires_at).toLocaleString("en-IN", { timeZone: member.business.timezone, timeStyle: "short", dateStyle: "medium" })}.
        </p>
        <WaitForSubmit />
      </Card>
      <Card className="space-y-3">
        <p className="text-base text-zinc-600">Client can&apos;t scan? Send the link instead:</p>
        <p className="break-all rounded bg-zinc-100 px-3 py-2 font-mono text-sm">{url}</p>
        <div className="flex flex-wrap gap-3">
          <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary")}>
            Send on WhatsApp
          </a>
          <form action={revokeLink.bind(null, link.id)}>
            <button className={buttonClass("secondary")}>Switch off this link</button>
          </form>
        </div>
      </Card>
    </div>
  );
}

function isPast(iso: string) {
  return new Date(iso).getTime() < new Date().getTime();
}

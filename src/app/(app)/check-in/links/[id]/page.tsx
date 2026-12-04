import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import QRCode from "qrcode";
import { getMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui";
import { Icon } from "@/components/icons";
import { revokeLink } from "../../actions";
import { WaitForSubmit } from "./wait";
import { SendLink } from "./send-link";
import { ListSkeleton } from "@/components/skeletons";

export const metadata = { title: "QR code · Studio Manager" };

export default function LinkPage({ params }: PageProps<"/check-in/links/[id]">) {
  return (
    <div className="space-y-5">
      <Link href="/check-in" className="inline-flex min-h-10 items-center gap-1 text-base font-medium text-brand-700 hover:underline">
        <Icon name="back" className="h-5 w-5" />
        New client
      </Link>
      <Suspense fallback={<ListSkeleton rows={2} />}>
        <LinkDetail params={params} />
      </Suspense>
    </div>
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
    return (
      <Card className="flex flex-col items-center gap-3 py-10 text-center">
        <span className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <Icon name="check" className="h-12 w-12" />
        </span>
        <h1 className="text-2xl font-bold text-brand-950">Form received</h1>
        <p className="max-w-sm text-base text-zinc-600">The client is now under Waiting on Home. Tap Start there when the artist begins.</p>
        <div className="mt-2 flex flex-wrap justify-center gap-3">
          <Link href="/dashboard" className="rounded-xl bg-brand-700 px-5 py-3 text-base font-semibold text-white">
            Go to Home
          </Link>
          <Link href="/check-in" className="rounded-xl border-2 border-brand-200 px-5 py-3 text-base font-semibold text-brand-800">
            Next client
          </Link>
        </div>
      </Card>
    );
  }
  if (link.revoked_at || isPast(link.expires_at)) {
    return (
      <Card className="flex flex-col items-center gap-3 py-10 text-center">
        <h1 className="text-2xl font-bold text-brand-950">This link {link.revoked_at ? "is switched off" : "has expired"}</h1>
        <Link href="/check-in" className="rounded-xl bg-brand-700 px-5 py-3 text-base font-semibold text-white">
          Start a new one
        </Link>
      </Card>
    );
  }

  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const url = `${site}/f/${link.token}`;
  const svg = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#230f52", light: "#ffffff" } });
  const until = new Date(link.expires_at).toLocaleString("en-IN", { timeZone: member.business.timezone, timeStyle: "short", dateStyle: "medium" });

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
      <section className="flex flex-col items-center rounded-3xl bg-white p-6 text-center shadow-[0_1px_2px_rgba(30,20,60,0.04),0_8px_24px_rgba(30,20,60,0.06)] ring-1 ring-zinc-200/80">
        <p className="text-base font-medium text-brand-700">{member.business.name}</p>
        <h1 className="mt-1 text-2xl font-bold text-brand-950">Scan to fill in your form</h1>
        <p className="mt-1 text-base text-zinc-600">Open the phone camera and point it at the code.</p>
        <div className="my-5 w-64 max-w-full rounded-2xl bg-white p-3 ring-4 ring-brand-100 sm:w-72" dangerouslySetInnerHTML={{ __html: svg }} />
        <WaitForSubmit />
        <p className="mt-2 text-sm text-zinc-500">Works once, until {until}.</p>
      </section>

      <div className="space-y-5">
        <Card>
          <SendLink url={url} business={member.business.name} />
        </Card>
        <form action={revokeLink.bind(null, link.id)} className="text-center lg:text-left">
          <button className="min-h-12 px-3 text-base text-zinc-600 underline">Switch off this link</button>
        </form>
      </div>
    </div>
  );
}

function isPast(iso: string) {
  return new Date(iso).getTime() < new Date().getTime();
}

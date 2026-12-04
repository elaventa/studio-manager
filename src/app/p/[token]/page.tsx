import { Suspense } from "react";
import { connection } from "next/server";
import { formatDate } from "@/lib/dates";
import {
  fillMessage,
  firstName,
  templatesFor,
  MESSAGE_LANGUAGES,
  type MessageLanguage,
} from "@/lib/follow-ups/messages";
import { loadPass, logPassView } from "@/lib/pass-data";
import { PublicPageSkeleton } from "@/components/skeletons";

// The client Pass: the client's own record, opened from the link in their
// aftercare WhatsApp message. No login; the signed token is the key.

export const metadata = {
  title: "Your studio pass",
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
};

export default function PassPage({
  params,
  searchParams,
}: PageProps<"/p/[token]">) {
  return (
    <main className="min-h-screen bg-gradient-to-b from-brand-100 via-[#f6f5fb] to-[#f6f5fb]">
      <div className="mx-auto max-w-xl px-4 py-6 sm:py-10">
        <Suspense fallback={<PublicPageSkeleton />}>
          <Pass params={params} searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function Pass({
  params,
  searchParams,
}: {
  params: PageProps<"/p/[token]">["params"];
  searchParams: PageProps<"/p/[token]">["searchParams"];
}) {
  const { token } = await params;
  const sp = await searchParams;
  await connection(); // checks the expiry against the clock: request time only
  const lang: MessageLanguage =
    sp.lang === "hi" || sp.lang === "ml" ? sp.lang : "en";
  const pass = await loadPass(token);

  if (!pass) {
    return (
      <div className="rounded-xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
        <h1 className="text-xl font-semibold">This link has expired</h1>
        <p className="mt-2 text-zinc-600">
          Pass links work for 90 days. Message the studio and they&apos;ll send
          you a new one.
        </p>
      </div>
    );
  }
  await logPassView(pass.client.business_id, pass.client.id, "pass");

  const {
    client,
    business,
    visits,
    photos,
    aftercare,
    branchName,
    memberName,
  } = pass;
  const tz = business.timezone;
  const name = firstName(client.full_name);
  const contact = [
    business.privacy_contact_email,
    business.privacy_contact_phone,
  ]
    .filter(Boolean)
    .join(" or ");
  const lastVisit = visits[0];

  return (
    <div className="space-y-5">
      <header>
        <p className="text-base text-zinc-500">{business.name}</p>
        <h1 className="text-2xl font-semibold">Hi {name}</h1>
        <p className="mt-1 text-zinc-600">
          Your visits, aftercare and photos, in one place.
        </p>
      </header>

      {aftercare.length > 0 && (
        <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Aftercare</h2>
            <nav className="flex gap-1 text-sm" aria-label="Language">
              {MESSAGE_LANGUAGES.map((l) => (
                <a
                  key={l.code}
                  href={`?lang=${l.code}`}
                  className={`rounded-full border px-2.5 py-0.5 ${l.code === lang ? "border-brand-700 bg-brand-700 text-white" : "border-zinc-300"}`}
                >
                  {l.label}
                </a>
              ))}
            </nav>
          </div>
          <ol className="space-y-3">
            {aftercare.map((r) => {
              const templates = templatesFor(r.message_template);
              const text = fillMessage(
                templates[lang] ?? templates.en!,
                templates[lang] ? lang : "en",
                "other",
                {
                  first_name: name,
                  artist_name: lastVisit?.artist_id
                    ? (memberName.get(lastVisit.artist_id) ?? null)
                    : null,
                  branch_name: lastVisit
                    ? (branchName.get(lastVisit.branch_id) ?? "")
                    : "",
                  business_name: business.name,
                  review_link: null,
                  pass_link: null,
                },
              );
              return (
                <li
                  key={r.id}
                  className="text-base leading-relaxed text-zinc-800"
                >
                  <span className="mb-0.5 block font-medium text-zinc-900">
                    Day {r.offset_days}
                  </span>
                  {text}
                </li>
              );
            })}
          </ol>
        </section>
      )}

      <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-lg font-semibold">Your visits</h2>
        {visits.length === 0 ? (
          <p className="text-base text-zinc-600">No visits yet.</p>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {visits.map((v) => (
              <li key={v.id} className="py-2 text-base">
                <p className="font-medium">
                  {formatDate(v.visit_at, tz)} ·{" "}
                  {branchName.get(v.branch_id) ?? business.name}
                </p>
                <p className="text-zinc-600">
                  {[
                    v.service_type?.replace(/_/g, " "),
                    v.artist_id
                      ? `with ${memberName.get(v.artist_id) ?? "your artist"}`
                      : null,
                    v.description,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "Visit"}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {photos.length > 0 && (
        <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-lg font-semibold">Photos</h2>
          <div className="grid grid-cols-3 gap-2">
            {photos.map((p) => (
              <a
                key={p.id}
                href={`/p/${token}/photo/${p.id}`}
                target="_blank"
                rel="noreferrer"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- private, short-lived URL */}
                <img
                  src={`/p/${token}/photo/${p.id}`}
                  alt={p.kind.replace(/_/g, " ")}
                  loading="lazy"
                  className="aspect-square w-full rounded-lg object-cover"
                />
              </a>
            ))}
          </div>
        </section>
      )}

      <footer className="space-y-1 text-sm text-zinc-500">
        <p>
          This is your private link. Please don&apos;t share it. It works until{" "}
          {formatDate(pass.expiresAt.toISOString(), tz)}.
        </p>
        <p>
          To see, correct or delete your data, or to stop WhatsApp messages,
          contact {business.name}
          {contact ? ` at ${contact}` : ""}.
        </p>
      </footer>
    </div>
  );
}

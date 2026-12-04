import { Suspense } from "react";
import { IntakeForm } from "@/components/intake/intake-form";
import { loadIntakeForm } from "@/lib/forms/intake";
import { todayIn } from "@/lib/forms/validate";
import { PublicPageSkeleton } from "@/components/skeletons";

// The public consent form, opened on the studio tablet (kiosk link) or on
// the client's phone (QR link). No login: the link token is the key, and
// the page only ever talks to our own server routes.

export const metadata = {
  title: "Consent form",
  referrer: "no-referrer" as const,
};

export default function IntakePage({ params }: PageProps<"/f/[token]">) {
  return (
    <main className="min-h-screen bg-gradient-to-b from-brand-100 via-[#f6f5fb] to-[#f6f5fb]">
      <div className="mx-auto max-w-2xl px-4 py-6 sm:py-10">
        <Suspense fallback={<PublicPageSkeleton />}>
          <IntakeLoader params={params} />
        </Suspense>
      </div>
    </main>
  );
}

async function IntakeLoader({
  params,
}: {
  params: PageProps<"/f/[token]">["params"];
}) {
  const { token } = await params;
  const form = await loadIntakeForm(token);

  if (!form) {
    return (
      <div className="rounded-xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
        <h1 className="text-xl font-semibold">This form link has expired</h1>
        <p className="mt-2 text-zinc-600">
          It may have been used already, or it is more than a day old. Please
          ask the studio for a new QR code.
        </p>
      </div>
    );
  }

  return (
    <IntakeForm
      schema={form.schema}
      business={{
        business_name: form.business.name,
        privacy_contact_name: form.business.privacy_contact_name,
        privacy_contact_email: form.business.privacy_contact_email,
        privacy_contact_phone: form.business.privacy_contact_phone,
      }}
      branchName={form.branch.name}
      mode={form.mode === "kiosk" ? "kiosk" : "qr"}
      today={todayIn(form.business.timezone)}
      token={token}
      templateVersionId={form.template_version_id}
    />
  );
}

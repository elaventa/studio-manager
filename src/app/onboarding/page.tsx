import { Suspense } from "react";
import { redirect } from "next/navigation";
import { findMember, getUser } from "@/lib/auth";
import { OnboardingForm } from "./form";
import { FormSkeleton } from "@/components/skeletons";

export const metadata = { title: "Set up your business · Studio Manager" };

export default function OnboardingPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-semibold">Set up your business</h1>
      <p className="mb-6 mt-1 text-sm text-zinc-600">Takes about a minute. You can change all of this later.</p>
      <Suspense fallback={<FormSkeleton fields={6} />}>
        <Onboarding />
      </Suspense>
    </main>
  );
}

async function Onboarding() {
  const user = await getUser();
  if (await findMember()) redirect("/dashboard");
  return <OnboardingForm email={user.email ?? ""} />;
}

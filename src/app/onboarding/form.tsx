"use client";

import { useActionState } from "react";
import { Alert, Card, Checkbox, Field, Select } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { VERTICALS, type FormState } from "@/lib/validation";
import { createBusiness } from "./actions";

export function OnboardingForm({ email }: { email: string }) {
  const [state, action] = useActionState<FormState, FormData>(createBusiness, {});
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-6">
      {state.error && <Alert>{state.error}</Alert>}

      <Card>
        <h2 className="mb-4 font-semibold">Your business</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Business name" name="business_name" required placeholder="Prav Ink Tattoos" errors={e.business_name} />
          <Select label="Type of business" name="vertical" options={VERTICALS} defaultValue="tattoo" errors={e.vertical} />
          <Field label="Your name" name="owner_name" required autoComplete="name" errors={e.owner_name} />
          <Field
            label="Privacy contact email"
            name="privacy_email"
            type="email"
            required
            defaultValue={email}
            help="Shown on consent forms for clients' data questions (DPDP Act)"
            errors={e.privacy_email}
          />
          <div className="sm:col-span-2">
            <Checkbox name="owner_is_artist" label="I also work as an artist" help="You'll appear in the artist list on forms" />
          </div>
        </div>
      </Card>

      <Card>
        <h2 className="mb-1 font-semibold">Your first branch</h2>
        <p className="mb-4 text-sm text-zinc-600">You can add more branches and set opening hours next.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Branch name" name="branch_name" required placeholder="Palolem" errors={e.branch_name} />
          <Field label="Branch phone" name="branch_phone" type="tel" placeholder="98765 43210" errors={e.branch_phone} />
          <Field label="Address" name="branch_address" className="sm:col-span-2" errors={e.branch_address} />
        </div>
      </Card>

      <SubmitButton pendingText="Setting up…">Create my business</SubmitButton>
    </form>
  );
}

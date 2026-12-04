"use client";

import { useActionState } from "react";
import { Alert, Card, Checkbox, Field } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import type { Client } from "@/lib/types";
import type { FormState } from "@/lib/validation";

export function ClientForm({
  action,
  client,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  client?: Client;
}) {
  const [state, formAction] = useActionState<FormState, FormData>(action, {});
  const e = state.fieldErrors ?? {};
  return (
    <form action={formAction} className="space-y-6">
      {state.error && <Alert>{state.error}</Alert>}
      <Card>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" name="full_name" required defaultValue={client?.full_name} errors={e.full_name} />
          <Field label="Mobile (WhatsApp)" name="phone" type="tel" defaultValue={client?.phone ?? ""} errors={e.phone} />
          <Field label="Email" name="email" type="email" defaultValue={client?.email ?? ""} errors={e.email} />
          <Field label="Date of birth" name="date_of_birth" type="date" defaultValue={client?.date_of_birth ?? ""} errors={e.date_of_birth} />
          <Field label="Gender" name="gender" defaultValue={client?.gender ?? ""} errors={e.gender} />
          <div className="sm:col-span-2">
            <label htmlFor="notes" className="mb-1 block text-base font-medium text-zinc-800">Notes</label>
            <textarea id="notes" name="notes" rows={3} defaultValue={client?.notes ?? ""} className="w-full rounded-lg border border-zinc-300 px-3 py-2" />
          </div>
        </div>
      </Card>
      {client?.whatsapp_opt_in && (
        <Card>
          <Checkbox
            name="stop_whatsapp"
            label="Stop review and healed-photo messages"
            help="Tick this if the client asks you to stop. Only the client can opt in again, on their next consent form."
          />
        </Card>
      )}
      <SubmitButton>{client ? "Save changes" : "Add client"}</SubmitButton>
    </form>
  );
}

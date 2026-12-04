"use client";

import { useActionState } from "react";
import { Alert, Card, Field } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import type { FormState } from "@/lib/validation";

export function InviteForm({ action }: { action: (prev: FormState, formData: FormData) => Promise<FormState> }) {
  const [state, formAction] = useActionState<FormState, FormData>(action, {});
  return (
    <Card>
      <h2 className="mb-1 font-semibold">Give them a login</h2>
      <p className="mb-4 text-base text-zinc-600">
        Only for people who use the app themselves. Artists who never sign in don&apos;t need one.
      </p>
      {state.message ? (
        <Alert kind="success">{state.message}</Alert>
      ) : (
        <form action={formAction} className="flex flex-wrap items-end gap-3">
          <Field label="Their email" name="email" type="email" required className="min-w-64 flex-1" errors={state.fieldErrors?.email} />
          <SubmitButton pendingText="Sending…" variant="secondary">
            Send invite
          </SubmitButton>
          {state.error && (
            <div className="w-full">
              <Alert>{state.error}</Alert>
            </div>
          )}
        </form>
      )}
    </Card>
  );
}

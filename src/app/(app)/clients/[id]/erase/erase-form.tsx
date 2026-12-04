"use client";

import { useActionState } from "react";
import { Alert, Card, Field } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import type { FormState } from "@/lib/validation";

export function EraseForm({ action, name }: { action: (p: FormState, f: FormData) => Promise<FormState>; name: string }) {
  const [state, formAction] = useActionState<FormState, FormData>(action, {});
  const e = state.fieldErrors ?? {};
  return (
    <form action={formAction} className="space-y-6">
      {state.error && <Alert>{state.error}</Alert>}
      <Card className="space-y-4">
        <Field label={`Type the client's name to confirm: ${name}`} name="confirm_name" autoComplete="off" errors={e.confirm_name} />
        <Field label="Reason (kept in the access log)" name="reason" placeholder="Client asked by WhatsApp on 4 Dec" errors={e.reason} />
      </Card>
      <SubmitButton variant="danger" pendingText="Erasing…">Erase permanently</SubmitButton>
    </form>
  );
}

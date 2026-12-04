"use client";

import { useActionState } from "react";
import { Alert, Card, Field } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import type { FormState } from "@/lib/validation";
import { setPassword } from "./actions";

export function SetPasswordForm() {
  const [state, action] = useActionState<FormState, FormData>(setPassword, {});
  return (
    <Card>
      <h1 className="mb-1 text-xl font-semibold">Choose a password</h1>
      <p className="mb-4 text-sm text-zinc-600">You&apos;ll use it with your email to sign in.</p>
      <form action={action} className="space-y-4">
        {state.error && <Alert>{state.error}</Alert>}
        <Field
          label="New password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          errors={state.fieldErrors?.password}
        />
        <Field
          label="Type it again"
          name="confirm"
          type="password"
          autoComplete="new-password"
          required
          errors={state.fieldErrors?.confirm}
        />
        <SubmitButton>Save password</SubmitButton>
      </form>
    </Card>
  );
}

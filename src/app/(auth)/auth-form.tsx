"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { Alert, Card, Field } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import type { FormState } from "@/lib/validation";
import { login, requestPasswordReset, signup } from "./actions";

const ERRORS: Record<string, string> = {
  link: "That link has expired or was already used. Please try again.",
};

export function LoginForm() {
  const params = useSearchParams();
  const [state, action] = useActionState<FormState, FormData>(login, {});
  const linkError = ERRORS[params.get("error") ?? ""];
  return (
    <Card>
      <h1 className="mb-4 text-xl font-semibold">Sign in</h1>
      <form action={action} className="space-y-4">
        <input type="hidden" name="next" value={params.get("next") ?? "/dashboard"} />
        {linkError && <Alert>{linkError}</Alert>}
        {state.error && <Alert>{state.error}</Alert>}
        <Field label="Email" name="email" type="email" autoComplete="email" required errors={state.fieldErrors?.email} />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          errors={state.fieldErrors?.password}
        />
        <SubmitButton wide pendingText="Signing in…">Sign in</SubmitButton>
      </form>
      <div className="mt-4 flex justify-between text-sm text-zinc-600">
        <Link href="/forgot-password" className="underline">Forgot password?</Link>
        <Link href="/signup" className="underline">Create an account</Link>
      </div>
    </Card>
  );
}

export function SignupForm() {
  const [state, action] = useActionState<FormState, FormData>(signup, {});
  return (
    <Card>
      <h1 className="mb-1 text-xl font-semibold">Create your account</h1>
      <p className="mb-4 text-sm text-zinc-600">For the studio owner. You&apos;ll add your team after this.</p>
      {state.message ? (
        <Alert kind="success">{state.message}</Alert>
      ) : (
        <form action={action} className="space-y-4">
          {state.error && <Alert>{state.error}</Alert>}
          <Field label="Email" name="email" type="email" autoComplete="email" required errors={state.fieldErrors?.email} />
          <Field
            label="Password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            help="At least 8 characters"
            errors={state.fieldErrors?.password}
          />
          <SubmitButton wide pendingText="Creating…">Create account</SubmitButton>
        </form>
      )}
      <p className="mt-4 text-sm text-zinc-600">
        Already have an account? <Link href="/login" className="underline">Sign in</Link>
      </p>
    </Card>
  );
}

export function ForgotPasswordForm() {
  const [state, action] = useActionState<FormState, FormData>(requestPasswordReset, {});
  return (
    <Card>
      <h1 className="mb-4 text-xl font-semibold">Reset your password</h1>
      {state.message ? (
        <Alert kind="success">{state.message}</Alert>
      ) : (
        <form action={action} className="space-y-4">
          {state.error && <Alert>{state.error}</Alert>}
          <Field label="Email" name="email" type="email" autoComplete="email" required errors={state.fieldErrors?.email} />
          <SubmitButton wide pendingText="Sending…">Send reset link</SubmitButton>
        </form>
      )}
      <p className="mt-4 text-sm text-zinc-600">
        <Link href="/login" className="underline">Back to sign in</Link>
      </p>
    </Card>
  );
}

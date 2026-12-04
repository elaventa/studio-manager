"use client";

import { useActionState } from "react";
import { Alert, Select } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import type { FormState } from "@/lib/validation";
import { startIntake } from "./actions";

export function StartForm({
  branches,
  templates,
  defaultBranchId,
}: {
  branches: { value: string; label: string }[];
  templates: { value: string; label: string }[];
  defaultBranchId?: string;
}) {
  const [state, action] = useActionState<FormState, FormData>(startIntake, {});
  return (
    <form action={action} className="space-y-4">
      {state.error && <Alert>{state.error}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="Branch" name="branch_id" options={branches} defaultValue={defaultBranchId} />
        <Select label="Form" name="template_id" options={templates} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <ModeButton mode="kiosk" title="Open on this tablet" help="Hand the tablet to the client. It clears itself after each form." />
        <ModeButton mode="single_use" title="Show a QR code" help="The client fills it in on their own phone. Works once, for 24 hours." />
      </div>
    </form>
  );
}

function ModeButton({ mode, title, help }: { mode: string; title: string; help: string }) {
  return (
    <div className="rounded-lg border border-zinc-200 p-4">
      <p className="mb-3 text-sm text-zinc-600">{help}</p>
      <SubmitButton name="mode" value={mode} pendingText="Opening…">
        {title}
      </SubmitButton>
    </div>
  );
}

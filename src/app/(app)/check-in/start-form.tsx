"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Alert, Select } from "@/components/ui";
import { Icon, type IconName } from "@/components/icons";
import type { FormState } from "@/lib/validation";
import { startIntake } from "./actions";

// Two big choices. Branch and form are only asked when there is more than
// one, so a one-studio shop sees just the two buttons.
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
  const branchDefault = branches.some((b) => b.value === defaultBranchId) ? defaultBranchId : branches[0]?.value;
  return (
    <form action={action} className="space-y-5">
      {state.error && <Alert>{state.error}</Alert>}
      {(branches.length > 1 || templates.length > 1) && (
        <div className="grid gap-4 sm:grid-cols-2">
          {branches.length > 1 ? (
            <Select label="Which studio?" name="branch_id" options={branches} defaultValue={branchDefault} />
          ) : (
            <input type="hidden" name="branch_id" value={branchDefault} />
          )}
          {templates.length > 1 ? (
            <Select label="Which form?" name="template_id" options={templates} />
          ) : (
            <input type="hidden" name="template_id" value={templates[0]?.value} />
          )}
        </div>
      )}
      {branches.length <= 1 && templates.length <= 1 && (
        <>
          <input type="hidden" name="branch_id" value={branchDefault} />
          <input type="hidden" name="template_id" value={templates[0]?.value} />
        </>
      )}
      <p className="text-lg font-semibold">Where will the client fill it in?</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <ModeButton mode="kiosk" icon="tablet" title="On this tablet" help="Give the tablet to the client. It clears itself after each form." />
        <ModeButton mode="single_use" icon="qr" title="On the client's phone" help="Shows a QR code for the client to scan. Works once." />
      </div>
    </form>
  );
}

function ModeButton({ mode, icon, title, help }: { mode: string; icon: IconName; title: string; help: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      name="mode"
      value={mode}
      disabled={pending}
      className="flex items-center gap-4 rounded-2xl border-2 border-brand-700 bg-white p-5 text-left hover:bg-zinc-50 disabled:opacity-60"
    >
      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-brand-700 text-white">
        <Icon name={icon} className="h-8 w-8" />
      </span>
      <span>
        <span className="block text-xl font-bold">{pending ? "Opening…" : title}</span>
        <span className="block text-base text-zinc-600">{help}</span>
      </span>
    </button>
  );
}

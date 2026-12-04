"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Alert } from "@/components/ui";
import { Icon, type IconName } from "@/components/icons";
import type { FormState } from "@/lib/validation";
import { startIntake } from "./actions";

// Two big choices. The studio and the form are only asked about when there
// is more than one, as chips rather than drop-downs.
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
  const [branch, setBranch] = useState(
    branches.some((b) => b.value === defaultBranchId) ? defaultBranchId! : branches[0]?.value,
  );
  const [template, setTemplate] = useState(templates[0]?.value);

  return (
    <form action={action} className="space-y-5">
      {state.error && <Alert>{state.error}</Alert>}
      <input type="hidden" name="branch_id" value={branch} />
      <input type="hidden" name="template_id" value={template} />

      {branches.length > 1 && (
        <Chips label="Which studio?" options={branches} value={branch} onChange={setBranch} />
      )}
      {templates.length > 1 && (
        <Chips label="Which form?" options={templates} value={template} onChange={setTemplate} />
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <ModeButton
          mode="kiosk"
          icon="tablet"
          title="On this tablet"
          help="Hand the tablet to the client. It clears itself after each form."
          primary
        />
        <ModeButton
          mode="single_use"
          icon="qr"
          title="On their own phone"
          help="Show a QR code to scan, or send the link on WhatsApp."
        />
      </div>
    </form>
  );
}

function Chips({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: string; label: string }[];
  value?: string;
  onChange: (v: string) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-base font-semibold">{label}</legend>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={o.value === value}
            onClick={() => onChange(o.value)}
            className={`shrink-0 rounded-full border-2 px-4 py-2 text-base font-medium ${
              o.value === value ? "border-brand-700 bg-brand-700 text-white" : "border-zinc-200 bg-white text-zinc-800"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function ModeButton({
  mode,
  icon,
  title,
  help,
  primary,
}: {
  mode: string;
  icon: IconName;
  title: string;
  help: string;
  primary?: boolean;
}) {
  const { pending, data } = useFormStatus();
  const mine = pending && data?.get("mode") === mode;
  return (
    <button
      type="submit"
      name="mode"
      value={mode}
      disabled={pending}
      className={`group flex items-center gap-4 rounded-3xl p-5 text-left transition disabled:opacity-60 sm:flex-col sm:items-start sm:p-6 ${
        primary
          ? "bg-gradient-to-br from-brand-600 to-brand-800 text-white shadow-lg shadow-brand-900/20 hover:from-brand-700 hover:to-brand-900"
          : "bg-white ring-2 ring-brand-200 hover:ring-brand-400"
      }`}
    >
      <span
        className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl ${
          primary ? "bg-white/15 text-white" : "bg-brand-50 text-brand-700"
        }`}
      >
        <Icon name={icon} className="h-9 w-9" />
      </span>
      <span className="flex-1">
        <span className="block text-xl font-bold">{mine ? "Opening…" : title}</span>
        <span className={`block text-base ${primary ? "text-brand-100" : "text-zinc-600"}`}>{help}</span>
      </span>
      <Icon name="back" className={`hidden h-6 w-6 rotate-180 sm:block sm:self-end ${primary ? "text-white/70" : "text-brand-400"}`} />
    </button>
  );
}

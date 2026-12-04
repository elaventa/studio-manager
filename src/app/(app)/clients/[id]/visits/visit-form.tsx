"use client";

import { useActionState } from "react";
import { Alert, Card, Field, Select } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { VISIT_STATUSES, type FormState } from "@/lib/validation";

export type VisitDefaults = {
  branch_id: string;
  artist_id: string;
  service_type: string;
  description: string;
  visit_at: string; // datetime-local in the business's time zone
  amount: string;
  status: string;
  notes: string;
};

const SERVICES = ["tattoo", "touch_up", "cover_up", "piercing", "consultation"];

export function VisitForm({
  action,
  defaults,
  branches,
  artists,
  isNew,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  defaults: VisitDefaults;
  branches: { value: string; label: string }[];
  artists: { value: string; label: string }[];
  isNew: boolean;
}) {
  const [state, formAction] = useActionState<FormState, FormData>(action, {});
  const e = state.fieldErrors ?? {};
  return (
    <form action={formAction} className="space-y-6">
      {state.error && <Alert>{state.error}</Alert>}
      <Card>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Branch" name="branch_id" options={branches} defaultValue={defaults.branch_id} errors={e.branch_id} />
          <Select
            label="Artist"
            name="artist_id"
            options={[{ value: "", label: "Not chosen yet" }, ...artists]}
            defaultValue={defaults.artist_id}
            errors={e.artist_id}
            help={artists.length ? undefined : "Mark team members as artists under Staff."}
          />
          <Field label="Service" name="service_type" list="services" defaultValue={defaults.service_type} errors={e.service_type} help="For example tattoo, touch_up, piercing" />
          <datalist id="services">
            {SERVICES.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
          <Field label="Session date and time" name="visit_at" type="datetime-local" required defaultValue={defaults.visit_at} errors={e.visit_at} />
          <Field label="Description" name="description" className="sm:col-span-2" placeholder="Fine-line rose, left forearm" defaultValue={defaults.description} errors={e.description} />
          <Field label="Amount (₹)" name="amount" type="number" inputMode="decimal" min={0} step="1" defaultValue={defaults.amount} errors={e.amount} />
          <Select label="Status" name="status" options={VISIT_STATUSES} defaultValue={defaults.status} errors={e.status} help="Choose Completed when the work is finished. That schedules the aftercare messages." />
          <div className="sm:col-span-2">
            <label htmlFor="notes" className="mb-1 block text-base font-medium text-zinc-800">Notes</label>
            <textarea id="notes" name="notes" rows={3} defaultValue={defaults.notes} className="w-full rounded-lg border border-zinc-300 px-3 py-2" />
          </div>
        </div>
      </Card>
      <SubmitButton>{isNew ? "Add visit" : "Save visit"}</SubmitButton>
    </form>
  );
}

import { PageHeader } from "@/components/ui";
import { ClientForm } from "../client-form";
import { addClient } from "../actions";

export const metadata = { title: "Add client · Studio Manager" };

export default function NewClientPage() {
  return (
    <>
      <PageHeader
        title="Add client"
        description="Most clients are added by their consent form. Use this for someone who hasn't filled one in yet."
      />
      <ClientForm action={addClient} />
    </>
  );
}

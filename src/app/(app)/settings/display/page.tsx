import { PageHeader } from "@/components/ui";
import { DisplaySettings } from "./display-settings";

export const metadata = { title: "Text size and display · Studio Manager" };

export default function DisplayPage() {
  return (
    <>
      <PageHeader
        title="Text size and display"
        description="Make the app easier to read on this phone or tablet. Each device keeps its own choice."
      />
      <DisplaySettings />
    </>
  );
}

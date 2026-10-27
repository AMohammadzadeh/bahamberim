import type { Metadata } from "next";
import { PageHeader, Screen } from "@/components/ui";
import { JoinPasteForm } from "./join-paste-form";

export const metadata: Metadata = { title: "لینک دعوت" };

export default function JoinPastePage() {
  return (
    <Screen>
      <PageHeader title="لینک دعوت" backHref="/lists" />
      <JoinPasteForm />
    </Screen>
  );
}

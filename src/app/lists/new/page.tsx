import type { Metadata } from "next";
import { PageHeader, Screen } from "@/components/ui";
import { DEFAULT_TYPES } from "@/lib/core/lists";
import { requireUser } from "@/lib/session";
import { ListForm } from "./list-form";

export const metadata: Metadata = { title: "لیست جدید" };

export default async function NewListPage() {
  await requireUser();
  return (
    <Screen>
      <PageHeader title="لیست جدید" backHref="/lists" />
      <ListForm defaultTypes={DEFAULT_TYPES.map((t) => ({ name: t.name, icon: t.icon }))} />
    </Screen>
  );
}

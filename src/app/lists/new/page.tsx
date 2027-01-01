import { readEdition } from "@/lib/design-trial";
import styles from "@/components/trial/trial.module.css";
import { getDb } from "@/lib/db";
import { RouteSheet } from "@/components/trial/route-sheet";
import type { Metadata } from "next";
import { PageHeader, Screen } from "@/components/ui";
import { DEFAULT_TYPES } from "@/lib/core/lists";
import { requireUser } from "@/lib/session";
import { ListForm } from "./list-form";

export const metadata: Metadata = { title: "لیست جدید" };

export default async function NewListPage() {
  const user = await requireUser();
  if ((await readEdition(await getDb(), user.id)) === "v1") {
    return <Screen className={styles.paper}>
      <h1 className={styles.pageTitle}>لیست‌های من</h1>
      <RouteSheet title="لیست جدید" dismiss="/lists" focusName>
        <ListForm trial defaultTypes={DEFAULT_TYPES.map(({ name, icon }) => ({ name, icon }))} />
      </RouteSheet>
    </Screen>;
  }
  return (
    <Screen>
      <PageHeader title="لیست جدید" backHref="/lists" />
      <ListForm defaultTypes={DEFAULT_TYPES.map((t) => ({ name: t.name, icon: t.icon }))} />
    </Screen>
  );
}

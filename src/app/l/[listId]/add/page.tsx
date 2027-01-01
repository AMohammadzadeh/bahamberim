import { readEdition } from "@/lib/design-trial";
import styles from "@/components/trial/trial.module.css";
import { RouteSheet } from "@/components/trial/route-sheet";
import { Ribbon } from "@/components/trial/ribbon";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader, Screen } from "@/components/ui";
import { can } from "@/lib/core/lists";
import { pilotConfigured } from "@/lib/core/inbox";
import { importsEnabled } from "@/lib/instagram-import";
import { loadList } from "@/lib/list-page";
import { AddHub } from "./add-hub";

export const metadata: Metadata = { title: "افزودن جا" };

export default async function AddPage({ params }: PageProps<"/l/[listId]/add">) {
  const { listId } = await params;
  const { access, db, user } = await loadList(listId);
  if (!can(access, "add")) redirect(`/l/${listId}`);
  const instagram = importsEnabled() && !(await pilotConfigured(db));
  if ((await readEdition(db, user.id)) === "v1") {
    return <Screen className={styles.paper}>
      <h1 className={`${styles.title} flex items-center gap-3 py-4`}>
        <Ribbon id={listId} />{access.personalName ?? access.list.name}
      </h1>
      <RouteSheet title="افزودن جا" dismiss={`/l/${listId}`}>
        <AddHub trial listId={listId} instagram={instagram} />
      </RouteSheet>
    </Screen>;
  }
  return (
    <Screen>
      <PageHeader title="افزودن جا" backHref={`/l/${listId}`} />
      <AddHub listId={listId} instagram={instagram} />
    </Screen>
  );
}

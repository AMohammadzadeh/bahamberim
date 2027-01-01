import { readEdition } from "@/lib/design-trial";
import styles from "@/components/trial/trial.module.css";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PlaceForm } from "@/components/place-form";
import { PageHeader, Screen } from "@/components/ui";
import { can } from "@/lib/core/lists";
import { listTypesFor } from "@/lib/core/types";
import { loadList } from "@/lib/list-page";
import { z } from "zod";
import { PLACE_METHODS } from "@/lib/product-event";

export const metadata: Metadata = { title: "مشخصات جا" };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const KIND_ICON = { restaurant: "fork", cafe: "cup", sight: "camera" } as const;

export default async function NewPlacePage({ params, searchParams }: PageProps<"/l/[listId]/add/form">) {
  const { listId } = await params;
  const sp = await searchParams;
  const method = z.enum(PLACE_METHODS).catch("manual").parse(first(sp.method));
  const { user, db, access } = await loadList(listId);
  if (!can(access, "add")) redirect(`/l/${listId}`);
  const trial = (await readEdition(db, user.id)) === "v1";
  const types = await listTypesFor(db, user.id, listId);

  const lat = Number(first(sp.lat));
  const lng = Number(first(sp.lng));
  const located = first(sp.lat) !== "" && first(sp.lng) !== "" && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  const kind = first(sp.kind) as keyof typeof KIND_ICON;
  const suggested = KIND_ICON[kind] ? types.find((t) => t.icon === KIND_ICON[kind]) : undefined;

  return (
    <Screen className={trial ? styles.paper : undefined}>
      <PageHeader title="مشخصات جا" backHref={`/l/${listId}/add`} />
      <PlaceForm
        trial={trial}
        mode="add"
        listId={listId}
        listName={access.personalName ?? access.list.name}
        types={types.map((t) => ({ id: t.id, name: t.name }))}
        chosenFrom={located}
        method={method}
        initial={{
          name: first(sp.name).slice(0, 120),
          city: first(sp.city).slice(0, 80),
          address: first(sp.address).slice(0, 200),
          typeId: suggested?.id ?? null,
          note: "",
          sourceUrl: "",
          lat: located ? lat : null,
          lng: located ? lng : null,
        }}
      />
    </Screen>
  );
}

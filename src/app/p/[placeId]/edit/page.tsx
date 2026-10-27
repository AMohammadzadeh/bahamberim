import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PlaceForm } from "@/components/place-form";
import { PageHeader, Screen } from "@/components/ui";
import { listTypesFor } from "@/lib/core/types";
import { loadPlacePage } from "@/lib/place-page";

export const metadata: Metadata = { title: "ویرایش جا" };

export default async function EditPlacePage({ params }: PageProps<"/p/[placeId]/edit">) {
  const { placeId } = await params;
  const { user, db, details } = await loadPlacePage(placeId);
  if (!details.can.edit) redirect(`/p/${placeId}`);
  const { place } = details;
  const types = await listTypesFor(db, user.id, place.listId);

  return (
    <Screen>
      <PageHeader title="ویرایش جا" backHref={`/p/${placeId}`} />
      <PlaceForm
        mode="edit"
        placeId={placeId}
        listId={place.listId}
        listName={details.listName}
        types={types.map((t) => ({ id: t.id, name: t.name }))}
        chosenFrom={place.lat != null}
        initial={{
          name: place.name,
          city: place.city ?? "",
          address: place.address ?? "",
          typeId: place.typeId,
          priority: place.priority,
          note: place.note ?? "",
          sourceUrl: place.sourceUrl ?? "",
          lat: place.lat,
          lng: place.lng,
        }}
      />
    </Screen>
  );
}

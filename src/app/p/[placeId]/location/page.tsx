import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PinScreen } from "@/components/pin-screen";
import { openedFromEdit } from "@/lib/place-draft";
import { loadPlacePage } from "@/lib/place-page";

export const metadata: Metadata = { title: "موقعیت جا" };

export default async function PlaceLocationPage({ params, searchParams }: PageProps<"/p/[placeId]/location">) {
  const { placeId } = await params;
  const { details } = await loadPlacePage(placeId);
  if (!details.can.edit) redirect(`/p/${placeId}`);
  const { place } = details;
  // opened from «ویرایش جا»: back and save return there, where the unsaved typing waits (#248)
  const from = openedFromEdit((await searchParams).from) ? `/p/${placeId}/edit` : `/p/${placeId}`;
  return (
    <PinScreen
      mode="locate"
      placeId={placeId}
      placeName={place.name}
      backHref={from}
      doneHref={from}
      before={{ lat: place.lat, lng: place.lng, address: place.address, city: place.city }}
      initial={place.lat != null && place.lng != null ? { lat: place.lat, lng: place.lng } : null}
    />
  );
}

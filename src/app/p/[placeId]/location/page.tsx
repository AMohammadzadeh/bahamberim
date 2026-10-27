import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PinScreen } from "@/components/pin-screen";
import { loadPlacePage } from "@/lib/place-page";

export const metadata: Metadata = { title: "موقعیت جا" };

export default async function PlaceLocationPage({ params }: PageProps<"/p/[placeId]/location">) {
  const { placeId } = await params;
  const { details } = await loadPlacePage(placeId);
  if (!details.can.edit) redirect(`/p/${placeId}`);
  const { place } = details;
  return (
    <PinScreen
      mode="locate"
      placeId={placeId}
      placeName={place.name}
      backHref={`/p/${placeId}`}
      initial={place.lat != null && place.lng != null ? { lat: place.lat, lng: place.lng } : null}
    />
  );
}

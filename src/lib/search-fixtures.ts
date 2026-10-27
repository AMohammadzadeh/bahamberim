import type { PlaceResult } from "./core/search";

/**
 * A few real places from OpenStreetMap, used when PLACE_SEARCH_URL=fake (automated tests, and
 * working offline). Coordinates and names are from the public OSM data.
 */
export const FIXTURE_PLACES: Omit<PlaceResult, "distanceKm">[] = [
  { name: "کافه رستوران چیز فکتوری", address: "موحد دانش", city: "تهران", lat: 35.8048687, lng: 51.4766405, suggestedKind: "restaurant" },
  { name: "طهران باربیکیو (بوستان)", address: "بوستان", city: "تهران", lat: 35.8037874, lng: 51.4771572, suggestedKind: "restaurant" },
  { name: "طهران باربیکیو (شریعتی)", address: "شریعتی", city: "تهران", lat: 35.7997369, lng: 51.433544, suggestedKind: "restaurant" },
  { name: "طهران باربیکیو (فخار مقدم)", address: "فخار مقدم", city: "تهران", lat: 35.7661083, lng: 51.3575375, suggestedKind: "restaurant" },
  { name: "گروه رستوران‌های فودینو", address: "کوهستان", city: "تهران", lat: 35.8193856, lng: 51.4507315, suggestedKind: "restaurant" },
  { name: "پارک ملت", address: "ولیعصر", city: "تهران", lat: 35.7596, lng: 51.4046, suggestedKind: "sight" },
  { name: "کافه نادری", address: "جمهوری", city: "تهران", lat: 35.7045, lng: 51.4153, suggestedKind: "cafe" },
];

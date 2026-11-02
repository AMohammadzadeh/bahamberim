/**
 * Where «مسیریابی» goes on this device. Android opens the phone's map app through a `geo:` link.
 * Everything else, including an unknown device, gets Google Maps on the web, which opens anywhere.
 */
export function navigationLink(place: { name: string; lat: number; lng: number }, userAgent: string): string {
  const { name, lat, lng } = place;
  // encodeURIComponent leaves parentheses alone, and they would end the label early in geo:
  const label = encodeURIComponent(name).replace(/\(/g, "%28").replace(/\)/g, "%29");
  if (/android/i.test(userAgent)) return `geo:${lat},${lng}?q=${lat},${lng}(${label})`;
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

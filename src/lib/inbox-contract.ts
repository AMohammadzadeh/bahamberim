import { z } from "zod";

export const maxSelection = 50;
export const pairingMinutes = 5;
export const inboxCode = /^BBI-[\w-]{22}$/;

export const venueInput = z.object({
  name: z.string().trim().min(1).max(120),
  city: z.string().trim().max(80).nullable(),
  address: z.string().trim().max(200).nullable(),
  lat: z.number().min(-90).max(90).nullable(),
  lng: z.number().min(-180).max(180).nullable(),
  kind: z.enum(["restaurant", "cafe", "sight"]).nullable(),
}).refine((p) => (p.lat === null) === (p.lng === null));

export type InboxVenue = z.infer<typeof venueInput>;

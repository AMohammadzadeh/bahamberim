/** Shared by browser rendering and the server CSP; Docker can supply an empty argument. */
export const TILE_URL = process.env.NEXT_PUBLIC_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

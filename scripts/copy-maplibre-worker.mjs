// MapLibre runs its map work in a web worker. Bundlers can't find that file on their own, so
// it is copied to public/ (served as a plain file) and the app tells MapLibre where it is.
import { copyFileSync, mkdirSync } from "node:fs";

const from = "node_modules/maplibre-gl/dist";
const to = "public/maplibre";
mkdirSync(to, { recursive: true });
for (const file of ["maplibre-gl-worker.mjs", "maplibre-gl-shared.mjs"]) {
  copyFileSync(`${from}/${file}`, `${to}/${file}`);
}
console.log("MapLibre worker copied to public/maplibre");

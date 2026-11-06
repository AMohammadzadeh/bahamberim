// Draws the app icon and writes every size the app needs.
// Run: node scripts/build-icons.mjs   (needs `sharp`, which comes with Next.js)
// The mark itself (bookmark and dot, mauve-1 on a full tomato-11 field) is in brand-mark.mjs.
import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { MAUVE, TOMATO as FIELD, markArt } from "./brand-mark.mjs";

const ART = markArt(MAUVE);

/** shape: "round" (rounded square, transparent corners) or "bleed" (full square for OS masks). */
function svg({ shape, zoom = 1 }) {
  const bg = shape === "round" ? `<rect width="512" height="512" rx="115" fill="${FIELD}"/>` : `<rect width="512" height="512" fill="${FIELD}"/>`;
  const g = zoom === 1 ? ART : `<g transform="translate(256 256) scale(${zoom}) translate(-256 -256)">${ART}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${bg}${g}</svg>`;
}

const full = svg({ shape: "round" });
const bleed = svg({ shape: "bleed" });
// Maskable: the picture must stay inside the middle 80% circle, so shrink it a little.
const maskable = svg({ shape: "bleed", zoom: 0.92 });
// Tiny sizes: a larger mark so the notch and the dot still read at 16 px.
const small = svg({ shape: "round", zoom: 1.15 });

mkdirSync("public/icons", { recursive: true });
writeFileSync("public/icons/icon.svg", full);

const png = (source, size) => sharp(Buffer.from(source)).resize(size, size).png().toBuffer();
const files = {
  "public/icons/icon-192.png": await png(full, 192),
  "public/icons/icon-512.png": await png(full, 512),
  "public/icons/icon-maskable-512.png": await png(maskable, 512),
  "public/icons/apple-touch-icon.png": await png(bleed, 180),
  "src/app/icon.png": await png(small, 64),
};
for (const [path, data] of Object.entries(files)) writeFileSync(path, data);

// favicon.ico: PNG images inside an ICO container (16, 32 and 48 px).
const sizes = [16, 32, 48];
const images = await Promise.all(sizes.map((s) => png(small, s)));
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
sizes.forEach((s, i) => {
  const at = 6 + i * 16;
  header.writeUInt8(s, at);
  header.writeUInt8(s, at + 1);
  header.writeUInt16LE(1, at + 4);
  header.writeUInt16LE(32, at + 6);
  header.writeUInt32LE(images[i].length, at + 8);
  header.writeUInt32LE(offset, at + 12);
  offset += images[i].length;
});
writeFileSync("public/favicon.ico", Buffer.concat([header, ...images]));
console.log("icons written");

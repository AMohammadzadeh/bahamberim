// Draws the app icon (two tea glasses on a tray) and writes every size the app needs.
// Run: node scripts/build-icons.mjs   (needs `sharp`, which comes with Next.js)
//
// Colours: coral and cream are the app's own (see globals.css); the tea is a deeper
// amber because real Persian tea is darker than the glass around it.
import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const CORAL = "#e8553d";
const CREAM = "#fff4e8";
const TEA = "#a8341a";

// The glass (estekan) is drawn 100 wide and 196 tall with its base at y=196.
const GLASS =
  "M-50 0 H50 C50 40 27 68 27 106 C27 136 40 152 40 196 H-40 C-40 152 -27 136 -27 106 C-27 68 -50 40 -50 0 Z";
let uid = 0;
function glass(x, base, scale) {
  const id = `g${uid++}`;
  return `<g transform="translate(${x} ${base}) scale(${scale}) translate(0 -196)">
<defs><clipPath id="${id}"><path d="${GLASS}"/></clipPath></defs>
<path d="${GLASS}" fill="${CREAM}"/>
<rect x="-60" y="50" width="120" height="170" fill="${TEA}" clip-path="url(#${id})"/></g>`;
}

/** The two glasses and the tray, centred on the canvas. */
function artwork({ withTray = true, scale = 1.2, gap = 66 } = {}) {
  const base = 388 - 24; // lifted so the whole group sits in the middle
  const parts = [glass(256 - gap, base, scale), glass(256 + gap, base, scale)];
  if (withTray) {
    const half = gap + 70;
    parts.push(`<rect x="${256 - half}" y="${base + 4}" width="${half * 2}" height="18" rx="9" fill="${CREAM}"/>`);
  }
  return parts.join("");
}

/** shape: "round" (rounded square, transparent corners) or "bleed" (full square for OS masks). */
function svg({ shape, art, zoom = 1 }) {
  const bg = shape === "round" ? `<rect width="512" height="512" rx="115" fill="${CORAL}"/>` : `<rect width="512" height="512" fill="${CORAL}"/>`;
  const g = zoom === 1 ? art : `<g transform="translate(256 256) scale(${zoom}) translate(-256 -256)">${art}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${bg}${g}</svg>`;
}

const full = svg({ shape: "round", art: artwork() });
const bleed = svg({ shape: "bleed", art: artwork() });
// Maskable: the picture must stay inside the middle 80% circle, so shrink it a little.
const maskable = svg({ shape: "bleed", art: artwork(), zoom: 0.92 });
// Tiny sizes: no tray, bigger glasses, so two glasses still read at 16 px.
const small = svg({ shape: "round", art: artwork({ withTray: false, scale: 1.4, gap: 72 }) });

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

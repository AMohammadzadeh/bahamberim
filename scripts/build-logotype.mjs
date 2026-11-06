// Draws the logotype «با هم بریم» as outlines and writes the lockup files to public/brand/.
// Run: node scripts/build-logotype.mjs
//
// Owner's pick (2026-11-06, issue #166): the name set in Lalezar (scripts/fonts/, SIL OFL), with a narrower
// space between «با» and «هم» than between «هم» and «بریم», so «با هم» reads as one phrase. HarfBuzz shapes
// the Persian (joining forms, dots), and the glyphs are written as paths, so no font is needed to show it.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import * as hb from "harfbuzzjs";
import sharp from "sharp";
import { MAUVE, TOMATO, markTile } from "./brand-mark.mjs";

const face = new hb.Face(new hb.Blob(readFileSync(new URL("./fonts/Lalezar-Regular.ttf", import.meta.url))));
const font = new hb.Font(face);
const em = face.upem;

/** Shapes one word; returns its glyph paths (y up, origin at the word's left end) and its width. */
function word(text) {
  const buffer = new hb.Buffer();
  buffer.addText(text);
  buffer.guessSegmentProperties();
  hb.shape(font, buffer);
  let x = 0;
  let top = -Infinity;
  let bottom = Infinity;
  const parts = [];
  // HarfBuzz returns right-to-left text in visual order (left to right), so x only grows.
  buffer.getGlyphInfos().forEach((info, i) => {
    const pos = buffer.getGlyphPositions()[i];
    const ext = font.glyphExtents(info.codepoint);
    if (ext && ext.height) {
      top = Math.max(top, ext.yBearing + pos.yOffset);
      bottom = Math.min(bottom, ext.yBearing + ext.height + pos.yOffset);
    }
    parts.push({ d: font.glyphToPath(info.codepoint), x: x + pos.xOffset, y: pos.yOffset });
    x += pos.xAdvance;
  });
  return { parts, width: x, top, bottom };
}

// Right to left: «با», a narrow gap, «هم», a normal word space, «بریم».
const space = word(" ").width;
const words = [word("با"), word("هم"), word("بریم")];
const gaps = [0.13 * em, space];
const [ba, ham, berim] = words;
const width = berim.width + gaps[1] + ham.width + gaps[0] + ba.width;
const top = Math.max(...words.map((w) => w.top));
const bottom = Math.min(...words.map((w) => w.bottom));
const height = top - bottom;
const at = [width - ba.width, width - ba.width - gaps[0] - ham.width, 0];

/** The name's paths, drawn from (0,0) at its top-left, `height` units tall. */
const nameArt = (fill) =>
  `<g fill="${fill}" transform="translate(0 ${top}) scale(1 -1)">` +
  words.flatMap((w, i) => w.parts.map((p) => `<path transform="translate(${at[i] + p.x} ${p.y})" d="${p.d}"/>`)).join("") +
  `</g>`;

const svg = (w, h, body, bg) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${round(w)} ${round(h)}">` +
  (bg ? `<rect width="${round(w)}" height="${round(h)}" fill="${bg}"/>` : "") +
  body +
  `</svg>`;
const round = (n) => Math.round(n * 100) / 100;

// Lockup: the mark's tile on the right (start of a right-to-left line), the name to its left. The tile is a
// little taller than the name, and both share a vertical centre.
const tile = height * 1.12;
const gap = tile * 0.22;
const lockupW = width + gap + tile;
const lockup = (field, fill, nameFill) =>
  `<g transform="translate(0 ${round((tile - height) / 2)})">${nameArt(nameFill)}</g>` +
  `<g transform="translate(${round(width + gap)} 0) scale(${round(tile / 512)})">${markTile(field, fill)}</g>`;
const pad = tile * 0.4;
const padded = (body) => `<g transform="translate(${round(pad)} ${round(pad)})">${body}</g>`;

const files = {
  // On light backgrounds: tomato name, tomato tile with a mauve bookmark.
  "public/brand/logotype.svg": svg(width, height, nameArt(TOMATO)),
  "public/brand/lockup.svg": svg(lockupW, tile, lockup(TOMATO, MAUVE, TOMATO)),
  // On the tomato field: mauve name, mauve tile with a tomato bookmark.
  "public/brand/logotype-on-tomato.svg": svg(width + 2 * pad, height + 2 * pad, padded(nameArt(MAUVE)), TOMATO),
  "public/brand/lockup-on-tomato.svg": svg(lockupW + 2 * pad, tile + 2 * pad, padded(lockup(MAUVE, TOMATO, MAUVE)), TOMATO),
};
mkdirSync("public/brand", { recursive: true });
for (const [path, data] of Object.entries(files)) {
  writeFileSync(path, data);
  // A PNG beside each SVG, 1200 px wide, for places that cannot show SVG (email, chat apps).
  await sharp(Buffer.from(data), { density: 300 }).resize({ width: 1200 }).png().toFile(path.replace(/\.svg$/, ".png"));
}
console.log("logotype written");

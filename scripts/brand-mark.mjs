// The logo's shared pieces, used by build-icons.mjs and build-logotype.mjs.
//
// The mark (owner's pick, 2026-11-06, issue #37): a bookmark whose notch points at one dot, the spot a
// map pin would mark. Saving a place is bookmarking it. Colours come from the Radix tokens the app uses:
// tomato-11 (--color-accent) and mauve-1 (--color-on-accent).
import { readFileSync } from "node:fs";

const lightScale = readFileSync(new URL("../src/app/radix-colors.css", import.meta.url), "utf8").split("}")[0];
const token = (name) => lightScale.match(new RegExp(`--${name}: (#[0-9a-f]+)`))[1];
export const TOMATO = token("tomato-11");
export const MAUVE = token("mauve-1");

/** The bookmark and the dot on a 512 canvas, centred. */
export const markArt = (fill) =>
  `<polygon points="181,75 331,75 331,380 256,325 181,380" fill="${fill}"/>` +
  `<circle cx="256" cy="405" r="32" fill="${fill}"/>`;

/** The mark's rounded square, 512 units wide. */
export const markTile = (field, fill) => `<rect width="512" height="512" rx="115" fill="${field}"/>${markArt(fill)}`;

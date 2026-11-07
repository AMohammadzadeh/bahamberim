// Draws the image messengers show for a shared link and writes public/og.png.
// Run: node scripts/build-og-image.mjs   (needs Playwright's Chromium: npx playwright install chromium)
// It reads the lockup from public/brand/, so rerun it after `node scripts/build-logotype.mjs`.
//
// A real browser draws it because next/og (Satori) puts Persian words in the wrong order and breaks
// half-spaces. The image is the same for every link, so its address never carries an invite token.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { MAUVE, TOMATO } from "./brand-mark.mjs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url));
const dataUrl = (path, type) => `data:${type};base64,${read(path).toString("base64")}`;

// The lockup on its tomato-11 field, like the app icon (DESIGN.md's brand exception, ADR 0003).
const html = `<!doctype html><html lang="fa" dir="rtl"><style>
@font-face { font-family: Vazirmatn; src: url(${dataUrl("src/fonts/Vazirmatn-Variable.woff2", "font/woff2")}); font-weight: 100 900; }
* { margin: 0; }
body { width: 1200px; height: 630px; display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 8px; background: ${TOMATO}; font-family: Vazirmatn; }
img { width: 880px; }
p { font-size: 40px; font-weight: 500; line-height: 1.6; white-space: nowrap; color: ${MAUVE}; }
</style><body><img src="${dataUrl("public/brand/lockup-on-tomato.svg", "image/svg+xml")}" alt="">
<p>جاهایی که می‌خوایم با هم بریم، دیگه یادمون نمی‌ره</p></body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
// fileURLToPath, not URL.pathname: pathname keeps a space in the folder name as "%20" and writes elsewhere.
const png = await page.screenshot({ path: fileURLToPath(new URL("../public/og.png", import.meta.url)) });
await browser.close();

// Messengers cache a preview image by its address, so the address carries the image's hash: a redrawn
// image gets a new address and Telegram fetches it again instead of showing the old one.
const version = createHash("sha256").update(png).digest("hex").slice(0, 8);
writeFileSync(
  new URL("../src/lib/og-image-version.ts", import.meta.url),
  `// Written by scripts/build-og-image.mjs: the first 8 hex digits of sha256(public/og.png). Do not edit.\nexport const OG_IMAGE_VERSION = "${version}";\n`,
);

// Draws the image messengers show for a shared link and writes public/og.png.
// Run: node scripts/build-og-image.mjs   (needs Playwright's Chromium: npx playwright install chromium)
//
// A real browser draws it because next/og (Satori) puts Persian words in the wrong order and breaks
// half-spaces. The image is the same for every link, so its address never carries an invite token.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url));
const lightScale = read("src/app/radix-colors.css").toString().split("}")[0];
const token = (name) => lightScale.match(new RegExp(`--${name}: (#[0-9a-f]+)`))[1];
const dataUrl = (path, type) => `data:${type};base64,${read(path).toString("base64")}`;

const html = `<!doctype html><html lang="fa" dir="rtl"><style>
@font-face { font-family: Vazirmatn; src: url(${dataUrl("src/fonts/Vazirmatn-Variable.woff2", "font/woff2")}); font-weight: 100 900; }
* { margin: 0; }
body { width: 1200px; height: 630px; box-sizing: border-box; padding: 0 80px; display: flex; align-items: center; gap: 56px;
  background: ${token("mauve-1")}; font-family: Vazirmatn; }
img { width: 200px; height: 200px; }
h1 { font-size: 112px; font-weight: 600; line-height: 1.3; color: ${token("mauve-12")}; }
p { font-size: 36px; font-weight: 400; line-height: 1.6; white-space: nowrap; color: ${token("mauve-11")}; }
</style><body><img src="${dataUrl("public/icons/icon-512.png", "image/png")}" alt=""><div>
<h1>با هم بریم</h1><p>جاهایی که می‌خوایم با هم بریم، دیگه یادمون نمی‌ره</p></div></body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
// fileURLToPath, not URL.pathname: pathname keeps a space in the folder name as "%20" and writes elsewhere.
await page.screenshot({ path: fileURLToPath(new URL("../public/og.png", import.meta.url)) });
await browser.close();

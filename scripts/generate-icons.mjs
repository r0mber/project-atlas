// Regenerates the Atlas app icons from the logo mark (src/components/atlas-logo.tsx paths).
// Usage: NODE_PATH="$(npm root -g)" node scripts/generate-icons.mjs <version>   e.g. v3  → public/icons/icon-*-v3.png
// Needs Playwright/Chromium (available in Claude Code cloud sessions). After a new version:
// update src/app/manifest.ts + public/sw.js (PRECACHE, VERSION) to the new file names.
import { createRequire } from "node:module";
// Playwright is not a project dependency: run with NODE_PATH="$(npm root -g)".
const { chromium } = createRequire(import.meta.url)("playwright");
import { writeFileSync } from "node:fs";

const version = process.argv[2];
if (!version) throw new Error("Pass the icon version, e.g. v3");

const glyph = `
  <defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="8" y1="92" x2="92" y2="8">
    <stop offset="0" stop-color="#4F8FEA"/><stop offset="0.5" stop-color="#A78BFA"/><stop offset="1" stop-color="#D65FD6"/>
  </linearGradient></defs>
  <path d="M24 86 L50 16 L76 86" fill="none" stroke="url(#g)" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M4 60 L96 60" stroke="url(#g)" stroke-width="5" stroke-linecap="round"/>
  <rect x="15" y="45" width="8" height="30" rx="2" fill="url(#g)"/>
  <rect x="9" y="50" width="5" height="20" rx="1.5" fill="url(#g)"/>
  <rect x="77" y="45" width="8" height="30" rx="2" fill="url(#g)"/>
  <rect x="86" y="50" width="5" height="20" rx="1.5" fill="url(#g)"/>`;

/** Square icon: dark tile, glyph scaled to `scale` of the side, rounded corners if `radius`. */
function svg(scale, radius) {
  const inset = (100 - 100 * scale) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <rect width="100" height="100" rx="${radius}" fill="#0E0F11"/>
  <g transform="translate(${inset} ${inset}) scale(${scale})">${glyph}</g>
</svg>`;
}

const targets = [
  // "any" icons: rounded dark tile on transparent corners (desktop install, Android fallback), glyph 70 %.
  { file: `public/icons/icon-192-${version}.png`, size: 192, svg: svg(0.7, 22) },
  { file: `public/icons/icon-512-${version}.png`, size: 512, svg: svg(0.7, 22) },
  // Maskable: full-bleed square, everything important inside the 80 % safe circle → glyph 56 %.
  { file: `public/icons/icon-maskable-512-${version}.png`, size: 512, svg: svg(0.56, 0) },
  // iOS rounds the corners itself, so a full square.
  { file: "src/app/apple-icon.png", size: 180, svg: svg(0.68, 0) },
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const t of targets) {
  await page.setViewportSize({ width: t.size, height: t.size });
  await page.setContent(
    `<html><body style="margin:0;background:transparent">${t.svg.replace("<svg ", `<svg width="${t.size}" height="${t.size}" `)}</body></html>`,
  );
  writeFileSync(t.file, await page.screenshot({ omitBackground: true }));
  console.log("wrote", t.file);
}
// Favicon (vector, rounded tile; glyph a bit larger so it reads at 16 px).
writeFileSync("src/app/icon.svg", svg(0.8, 22) + "\n");
console.log("wrote src/app/icon.svg");
await browser.close();

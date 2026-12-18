/**
 * build-og-image.cjs
 * Generates the 1200x630 raster Open Graph preview card (public/og-default.jpg)
 * styled after the V2 tactile analog-editorial zine aesthetic.
 *
 * Run from project root: node scripts/build-og-image.cjs
 */
const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..');
const HOME_IMG = path.join(ROOT, 'public', 'images', 'home');
const OUT_FILE = path.join(ROOT, 'public', 'og-default.jpg');

const W = 1200;
const H = 630;

async function main() {
  // 1. Base warm paper texture tiled to 1200x630
  const paperTex = await sharp(path.join(HOME_IMG, 'paper-texture.jpg'))
    .resize(W, H, { fit: 'cover' })
    .modulate({ brightness: 1.03, saturation: 0.85 })
    .toBuffer();

  // 2. Main SVG layout (frame, shadow, registration marks, typography)
  const layoutSvg = Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <!-- Soft warm paper wash over texture -->
  <rect width="${W}" height="${H}" fill="#F3EBDA" fill-opacity="0.72"/>

  <!-- Subtle corner crop marks -->
  <g stroke="#1F1D1A" stroke-opacity="0.28" stroke-width="1.5">
    <line x1="14" y1="32" x2="26" y2="32"/><line x1="32" y1="14" x2="32" y2="26"/>
    <line x1="1174" y1="32" x2="1186" y2="32"/><line x1="1168" y1="14" x2="1168" y2="26"/>
    <line x1="14" y1="598" x2="26" y2="598"/><line x1="32" y1="604" x2="32" y2="616"/>
    <line x1="1174" y1="598" x2="1186" y2="598"/><line x1="1168" y1="604" x2="1168" y2="616"/>
  </g>

  <!-- Hard brutalist print offset shadow -->
  <rect x="44" y="42" width="1124" height="554" rx="2" fill="#1F1D1A"/>

  <!-- Main zine card -->
  <rect x="36" y="34" width="1124" height="554" rx="2" fill="#FAF4E6" stroke="#1F1D1A" stroke-width="3"/>

  <!-- Top vermilion risograph accent bar -->
  <rect x="37.5" y="35.5" width="1121" height="14" fill="#D94426"/>

  <!-- Right-side subtle kraft backdrop panel for portrait -->
  <rect x="744" y="50" width="414.5" height="536.5" fill="#EDE2CA"/>
  <line x1="744" y1="50" x2="744" y2="586.5" stroke="#1F1D1A" stroke-width="2.5"/>

  <!-- Subtle editorial grid lines inside portrait panel -->
  <g stroke="#2B4C8C" stroke-opacity="0.14" stroke-width="1">
    <line x1="744" y1="130" x2="1158" y2="130"/>
    <line x1="744" y1="210" x2="1158" y2="210"/>
    <line x1="744" y1="290" x2="1158" y2="290"/>
    <line x1="744" y1="370" x2="1158" y2="370"/>
    <line x1="744" y1="450" x2="1158" y2="450"/>
    <line x1="824" y1="50" x2="824" y2="586"/>
    <line x1="904" y1="50" x2="904" y2="586"/>
    <line x1="984" y1="50" x2="984" y2="586"/>
    <line x1="1064" y1="50" x2="1064" y2="586"/>
  </g>

  <!-- Risograph vermilion sun/disc + cobalt registration target behind portrait -->
  <circle cx="1045" cy="175" r="78" fill="#D94426" fill-opacity="0.88"/>
  <g stroke="#2B4C8C" stroke-width="2" fill="none" stroke-opacity="0.75">
    <circle cx="1045" cy="175" r="42"/>
    <circle cx="1045" cy="175" r="20"/>
    <line x1="1045" y1="82" x2="1045" y2="268"/>
    <line x1="952" y1="175" x2="1138" y2="175"/>
  </g>

  <!-- Stamp pill badge (offset next to RG logo) -->
  <rect x="148" y="96" width="268" height="36" rx="2" fill="#F6D5C8" stroke="#D94426" stroke-width="2"/>
  <text x="282" y="120" text-anchor="middle" font-family="Consolas, 'Courier New', monospace" font-size="16" font-weight="700" letter-spacing="1.8" fill="#1F1D1A">FOUNDER&#39;S ASSOCIATE</text>

  <!-- Hero Headline -->
  <text x="86" y="236" font-family="Georgia, 'Times New Roman', serif" font-size="68" font-weight="700" letter-spacing="-1.5" fill="#1F1D1A">Work on ideas</text>
  <text x="86" y="314" font-family="Georgia, 'Times New Roman', serif" font-size="68" font-weight="700" letter-spacing="-1.5" fill="#1F1D1A">worth pursuing.</text>

  <!-- Vermilion accent rule under headline -->
  <rect x="86" y="342" width="124" height="6" fill="#D94426"/>

  <!-- Identity / Subcopy -->
  <text x="86" y="408" font-family="'Segoe UI', Arial, sans-serif" font-size="30" font-weight="700" fill="#1F1D1A">Raven Garcia</text>
  <text x="86" y="446" font-family="'Segoe UI', Arial, sans-serif" font-size="22" font-weight="400" fill="#4A453E">Hands-on, high-agency generalist for</text>
  <text x="86" y="476" font-family="'Segoe UI', Arial, sans-serif" font-size="22" font-weight="400" fill="#4A453E">early-stage &amp; zero-to-one teams.</text>

  <!-- Bottom divider & URL -->
  <line x1="86" y1="516" x2="696" y2="516" stroke="#1F1D1A" stroke-width="1.5" stroke-opacity="0.22"/>
  <text x="86" y="554" font-family="Consolas, 'Courier New', monospace" font-size="22" font-weight="700" fill="#D94426">ravengarcia.me</text>
  <text x="696" y="554" text-anchor="end" font-family="Consolas, 'Courier New', monospace" font-size="16" font-weight="700" letter-spacing="1" fill="#5A544B">ZERO-TO-ONE OPS</text>
</svg>
`);

  // 3. RG Vermilion logo mark (44x44)
  const logoBuf = await sharp(path.join(HOME_IMG, 'rg-logo-vermilion.png'))
    .resize(44, 44, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();

  // 4. Halftone portrait cutout (head-c.webp) anchored at bottom of right panel
  const portraitSize = 412;
  const portraitBuf = await sharp(path.join(HOME_IMG, 'head-c.webp'))
    .resize(portraitSize, portraitSize, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();

  // 5. Re-draw crisp frame & panel divider on top so portrait sits cleanly inside frame
  const topBorderSvg = Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <line x1="744" y1="50" x2="744" y2="586.5" stroke="#1F1D1A" stroke-width="2.5"/>
  <rect x="36" y="34" width="1124" height="554" rx="2" fill="none" stroke="#1F1D1A" stroke-width="3"/>
</svg>
`);

  await sharp(paperTex)
    .composite([
      { input: layoutSvg, top: 0, left: 0 },
      { input: logoBuf, top: 92, left: 86 },
      { input: portraitBuf, top: 586 - portraitSize, left: 746 },
      { input: topBorderSvg, top: 0, left: 0 },
    ])
    .jpeg({ quality: 86, mozjpeg: true, chromaSubsampling: '4:4:4' })
    .toFile(OUT_FILE);

  const stat = fs.statSync(OUT_FILE);
  console.log(`Generated ${OUT_FILE} (${(stat.size / 1024).toFixed(1)} KB)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

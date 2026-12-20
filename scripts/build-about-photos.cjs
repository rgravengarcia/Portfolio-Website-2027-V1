/**
 * build-about-photos.cjs
 * Applies the exact Matte Zine Print Filter from build-zine-assets.cjs
 * (minus the hand-drawn SVG doodles/stickers) to the personal photos
 * used on the About page.
 *
 * Output: public/images/about/*.webp
 * Run from project root: node scripts/build-about-photos.cjs
 */
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PHOTOS = path.resolve(ROOT, '..', 'Photos');
const GEN = path.join(ROOT, 'design-assets', 'generated');
const OUT = path.join(ROOT, 'public', 'images', 'about');
fs.mkdirSync(OUT, { recursive: true });

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

function hash(x, y, s = 1) {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

async function applyMatteZineFilter(srcPath, W, H, outName, position = 'centre', extractRect = null) {
  let pipeline = sharp(srcPath).rotate();
  if (extractRect) {
    pipeline = pipeline.extract(extractRect);
  }
  const { data } = await pipeline
    .resize(W, H, { fit: 'cover', position })
    .modulate({ saturation: 0.78, brightness: 1.03 })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { data: paper } = await sharp(path.join(GEN, 'paper-texture.jpg'))
    .resize(W, H, { fit: 'cover' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { data: dist } = await sharp(path.join(GEN, 'distress-overlay.jpg'))
    .resize(W, H, { fit: 'cover' })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const finalBuf = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const o = i * 4;

      // Step 1: Matte analog tone curve (lifted navy-charcoal blacks + warm cream highlights)
      let r = (0.165 + (data[o] / 255) * 0.775) * 255;
      let g = (0.158 + (data[o + 1] / 255) * 0.755) * 255;
      let b = (0.178 + (data[o + 2] / 255) * 0.680) * 255;

      // Step 2: Blend paper fibers, creased paper overlay, and fine 35mm film grain
      const pr = paper[o] / 255;
      const pg = paper[o + 1] / 255;
      const pb = paper[o + 2] / 255;
      r = r * (0.62 + 0.38 * pr);
      g = g * (0.62 + 0.38 * pg);
      b = b * (0.62 + 0.38 * pb);

      const crease = (dist[i] - 128) * 0.36;
      const gMono = (hash(x, y, 37) - 0.5) * 32;
      const gR = (hash(x, y, 41) - 0.5) * 10;
      const gG = (hash(x, y, 43) - 0.5) * 8;
      const gB = (hash(x, y, 47) - 0.5) * 10;
      const speck = hash(x, y, 89) > 0.9975 ? 48 : 0;

      finalBuf[o] = clamp(r + crease + gMono + gR + speck, 0, 255);
      finalBuf[o + 1] = clamp(g + crease + gMono + gG + speck, 0, 255);
      finalBuf[o + 2] = clamp(b + crease + gMono + gB + speck, 0, 255);
      finalBuf[o + 3] = 255;
    }
  }

  await sharp(finalBuf, { raw: { width: W, height: H, channels: 4 } })
    .webp({ quality: 68, effort: 6, smartSubsample: true })
    .toFile(path.join(OUT, outName));

  console.log('built ->', outName, `(${W}x${H})`);
}

const assets = [
  // Intro portraits (2-col square pair)
  { src: 'raven selfie side view.webp', out: 'raven-cafe.webp', w: 600, h: 600, pos: 'centre' },
  { src: 'raven selfie.jpeg', out: 'raven-selfie.webp', w: 600, h: 600, pos: 'centre' },

  // My Story: childhood, teenage years & college (3-col square trio)
  { src: 'raven baby picture.jpeg', out: 'raven-baby.webp', w: 440, h: 440, pos: 'centre' },
  { src: 'raven teenage years.jpeg', out: 'raven-teen.webp', w: 440, h: 440, pos: 'top' },
  { src: 'raven student.jpeg', out: 'raven-student.webp', w: 440, h: 440, pos: 'top' },

  // Things I Enjoy: cooking trio (3-col 3:4 portrait)
  { src: 'maja kalabasa by raven.jpeg', out: 'food-maja-kalabasa.webp', w: 440, h: 586, pos: 'centre' },
  { src: 'buttery empanada by raven.jpeg', out: 'food-empanada.webp', w: 440, h: 586, pos: 'centre' },
  { src: 'jajangmyeon by raven.jpeg', out: 'food-jajangmyeon.webp', w: 440, h: 586, pos: 'centre' },

  // Things I Enjoy: outdoors & cycling (2-col square pair)
  { src: 'mount masaraga.jpeg', out: 'cycling-masaraga.webp', w: 600, h: 600, pos: 'centre', extract: { left: 180, top: 0, width: 1200, height: 1200 } },
  { src: 'raven strava 79km.jpeg', out: 'cycling-79km.webp', w: 600, h: 600, pos: 'bottom', extract: { left: 0, top: 700, width: 899, height: 899 } },

  // Things I Enjoy: fictional worlds posters (3-col 2:3)
  { src: 'the legend of zelda poster.jpg', out: 'poster-zelda.webp', w: 400, h: 600, pos: 'centre' },
  { src: 'vinland saga poster.jpg', out: 'poster-vinland-saga.webp', w: 400, h: 600, pos: 'centre' },
  { src: 'frieren poster.jpg', out: 'poster-frieren.webp', w: 400, h: 600, pos: 'centre' },

  // Things I Enjoy: green spaces & quiet (2-col 6:5)
  { src: 'raven photo mayon volcano.jpeg', out: 'raven-mayon.webp', w: 600, h: 500, pos: 'centre' },
  { src: 'raven green space.jpeg', out: 'raven-green-space.webp', w: 600, h: 500, pos: 'centre' },

  // How I See the World: calm afternoon by the water + sunshine cycling selfie (2-col 6:5)
  { src: 'raven fishing.jpeg', out: 'raven-fishing.webp', w: 600, h: 500, pos: 'centre' },
  { src: 'ghae.jpeg', out: 'raven-ghae.webp', w: 600, h: 500, pos: 'centre', extract: { left: 0, top: 150, width: 1200, height: 1000 } },
];

(async () => {
  for (const item of assets) {
    await applyMatteZineFilter(
      path.join(PHOTOS, item.src),
      item.w,
      item.h,
      item.out,
      item.pos,
      item.extract || null
    );
  }
  console.log('All About photos processed successfully.');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});

/**
 * build-zine-assets.cjs
 * Turns the raw photos / generated art in design-assets/ into print-styled
 * web assets for the V2 homepage (riso halftone, photocopy threshold,
 * duotone, sticker cut-outs). Output: public/images/home/
 *
 * Run from the project root:  node scripts/build-zine-assets.cjs [--only=name]
 */
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const ORIG = path.join(ROOT, 'design-assets', 'originals');
const GEN = path.join(ROOT, 'design-assets', 'generated');
const OUT = path.join(ROOT, 'public', 'images', 'home');
fs.mkdirSync(OUT, { recursive: true });

const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7);

// ---- Palette (keep in sync with src/styles/zine.css) ----
const C = {
  paper: [243, 235, 218],
  paperDeep: [234, 222, 196],
  ink: [31, 29, 26],
  vermilion: [226, 70, 44],
  cobalt: [45, 79, 160],
  forest: [46, 90, 67],
  mustard: [227, 178, 60],
  navy: [31, 43, 74],
  orange: [214, 102, 52],
};

// ---- Helpers ----
async function loadRGBA(file, resize) {
  let img = sharp(file).rotate();
  if (resize) img = img.resize(resize);
  const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
}

function save(buf, w, h, name, opts = {}) {
  const img = sharp(buf, { raw: { width: w, height: h, channels: 4 } });
  const file = path.join(OUT, name);
  if (name.endsWith('.webp')) return img.webp({ quality: opts.quality ?? 82, alphaQuality: 90, effort: 5 }).toFile(file);
  if (name.endsWith('.jpg')) return img.flatten({ background: '#f3ebda' }).jpeg({ quality: opts.quality ?? 82, mozjpeg: true }).toFile(file);
  return img.png({ compressionLevel: 9 }).toFile(file);
}

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const smooth = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
const lum = (r, g, b) => (0.299 * r + 0.587 * g + 0.114 * b) / 255;

// deterministic hash noise
function hash(x, y, s = 1) {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

// low-frequency mottling field (value noise) for uneven riso ink
function makeMottle(w, h, scale, seed) {
  const gw = Math.ceil(w / scale) + 2;
  const gh = Math.ceil(h / scale) + 2;
  const grid = new Float32Array(gw * gh);
  for (let i = 0; i < grid.length; i++) grid[i] = hash(i % gw, Math.floor(i / gw), seed);
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const gx = x / scale, gy = y / scale;
      const x0 = Math.floor(gx), y0 = Math.floor(gy);
      const fx = gx - x0, fy = gy - y0;
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const a = grid[y0 * gw + x0], b = grid[y0 * gw + x0 + 1];
      const c = grid[(y0 + 1) * gw + x0], d = grid[(y0 + 1) * gw + x0 + 1];
      out[y * w + x] = a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
    }
  }
  return out;
}

// AM halftone dot coverage (0..1) for darkness D at pixel
function dot(x, y, D, cell, angleDeg) {
  if (D <= 0.002) return 0;
  const a = (angleDeg * Math.PI) / 180;
  const ca = Math.cos(a), sa = Math.sin(a);
  const u = (x * ca + y * sa) / cell;
  const v = (-x * sa + y * ca) / cell;
  const fu = u - Math.round(u), fv = v - Math.round(v);
  const d = Math.sqrt(fu * fu + fv * fv);
  const r = Math.sqrt(D / Math.PI) * 1.02;
  return clamp((r - d) * cell + 0.5);
}

// flood-fill background key from borders (pixels "close to bg")
function floodKey(data, w, h, isBg) {
  const alpha = new Uint8Array(w * h).fill(255);
  const seen = new Uint8Array(w * h);
  const stack = [];
  const push = (x, y) => {
    const i = y * w + x;
    if (seen[i]) return;
    seen[i] = 1;
    const o = i * 4;
    if (isBg(data[o], data[o + 1], data[o + 2])) {
      alpha[i] = 0;
      stack.push(i);
    }
  };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (stack.length) {
    const i = stack.pop();
    const x = i % w, y = (i / w) | 0;
    if (x > 0) push(x - 1, y);
    if (x < w - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y < h - 1) push(x, y + 1);
  }
  return alpha;
}

// blur a single-channel mask with sharp; returns Float32 0..1
async function blurMask(mask, w, h, sigma) {
  const buf = await sharp(Buffer.from(mask), { raw: { width: w, height: h, channels: 1 } })
    .blur(sigma)
    .extractChannel(0)
    .raw()
    .toBuffer();
  const out = new Float32Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = buf[i] / 255;
  return out;
}

// erode/soften a hard alpha slightly so cut edges aren't jaggy
async function softenAlpha(alpha, w, h) {
  const b = await blurMask(alpha, w, h, 1.2);
  const out = new Uint8Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = Math.round(smooth(0.45, 0.75, b[i]) * 255);
  return out;
}

// sticker border: dilate mask by ~radius px with a rough, hand-cut edge
async function stickerMask(alpha, w, h, radius, seed) {
  const b = await blurMask(alpha, w, h, radius / 2);
  const mott = makeMottle(w, h, 26, seed);
  const out = new Uint8Array(w * h);
  for (let i = 0; i < out.length; i++) {
    const t = 0.06 + (mott[i] - 0.5) * 0.05; // wobbly scissor line
    out[i] = b[i] > t ? 255 : 0;
  }
  return out;
}

// multiply an ink onto a pixel colour with coverage
function inkOn(px, ink, cov) {
  px[0] *= 1 - cov * (1 - ink[0] / 255);
  px[1] *= 1 - cov * (1 - ink[1] / 255);
  px[2] *= 1 - cov * (1 - ink[2] / 255);
}

// ============================================================
// 1) HERO HEAD FRAMES — two-ink riso cutout on a paper sticker
// ============================================================
async function headFrame(srcFile, outName, { mirror = false } = {}) {
  const SIZE = 860;
  let pipe = sharp(srcFile).resize(SIZE, SIZE);
  if (mirror) pipe = pipe.flop();
  const { data, info } = await pipe.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height;

  // key the white studio background
  const hard = floodKey(data, w, h, (r, g, b) => Math.min(r, g, b) > 236 && Math.max(r, g, b) - Math.min(r, g, b) < 14);
  const subj = await softenAlpha(hard, w, h);
  const sticker = await stickerMask(subj, w, h, 30, 7);

  // local-contrast luminance
  const L = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) L[i] = lum(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);

  const mott = makeMottle(w, h, 60, 3);
  const out = Buffer.alloc(w * h * 4);
  const OFF = [5, 3]; // riso misregistration for ink 1
  const ink1 = C.vermilion;
  const ink2 = C.ink;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const o = i * 4;
      if (!sticker[i]) { out[o + 3] = 0; continue; }
      const px = [...C.paper];
      // paper speckle
      const sp = hash(x, y, 11);
      if (sp > 0.996) inkOn(px, ink2, 0.35);

      // ink 1 (vermilion halftone of mid tones) — sampled from offset position
      const sx = clamp(x - OFF[0], 0, w - 1), sy = clamp(y - OFF[1], 0, h - 1);
      const si = sy * w + sx;
      const a1 = subj[si] / 255;
      if (a1 > 0) {
        const D1 = clamp(Math.pow(1 - L[si], 1.15) * 1.08 - 0.12) * (0.82 + mott[i] * 0.3) * (1 - smooth(0.7, 0.95, 1 - L[si]) * 0.6);
        let cov1 = dot(x, y, D1, 6.5, 15) * a1;
        if (hash(x, y, 5) > 0.93) cov1 *= 0.4; // starved ink speckle
        inkOn(px, ink1, cov1 * 0.92);
      }

      // ink 2 (soft-black threshold/halftone for the darks)
      const a2 = subj[i] / 255;
      if (a2 > 0) {
        const dk = 1 - L[i];
        const D2 = smooth(0.42, 0.86, dk);
        let cov2;
        if (D2 > 0.72) cov2 = 1; // solid for hair / sweater
        else cov2 = dot(x, y, D2, 5, 45);
        // grain / dry-ink texture
        const g = hash(x, y, 9);
        if (g > 0.95) cov2 *= 0.25;
        cov2 *= a2 * (0.9 + mott[i] * 0.1);
        inkOn(px, ink2, cov2 * 0.96);
      }
      out[o] = px[0]; out[o + 1] = px[1]; out[o + 2] = px[2]; out[o + 3] = 255;
    }
  }
  await save(out, w, h, outName, { quality: 80 });
  console.log('head ->', outName);
}

// ============================================================
// 2) SELFIE — full-color warm retro magazine paper print (clear face, no heavy filter)
// ============================================================
async function selfie() {
  const W = 720, H = 900;
  const { data, info } = await sharp(path.join(ORIG, 'selfie.jpg'))
    .rotate()
    .resize(W, H, { fit: 'cover', position: 'centre' })
    .modulate({ saturation: 0.9, brightness: 1.03 })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height;
  const mott = makeMottle(w, h, 110, 21);
  const out = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x, o = i * 4;
      let r = data[o], g = data[o + 1], b = data[o + 2];
      // Subtle matte uncoated paper curve: lift deep blacks slightly toward warm charcoal,
      // gently warm highlights toward cream paper stock — keeps skin tones & face crisp and clear.
      r = clamp(r * 0.94 + 14, 0, 255);
      g = clamp(g * 0.93 + 12, 0, 255);
      b = clamp(b * 0.89 + 10, 0, 255);
      // Very fine tactile paper grain (non-grungy)
      const grain = (hash(x, y, 13) - 0.5) * 11 + (mott[i] - 0.5) * 7;
      out[o] = clamp(r + grain, 0, 255);
      out[o + 1] = clamp(g + grain, 0, 255);
      out[o + 2] = clamp(b + grain, 0, 255);
      out[o + 3] = 255;
    }
  }
  await save(out, w, h, 'selfie-retro.webp', { quality: 86 });
  console.log('selfie-retro done');
}

// ============================================================
// 2b) SECOND RAVEN — Pinterest antique engraved raven on books (cutout)
// ============================================================
async function ravenBooks() {
  const { data, w, h } = await loadRGBA(path.join(ORIG, 'raven-books.jpg'));
  // Flood-key the white + light-grey checkerboard background from borders
  const hard = floodKey(data, w, h, (r, g, b) => {
    const l = lum(r, g, b);
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    return l > 0.72 && sat < 18;
  });
  const subj = await softenAlpha(hard, w, h);
  const sticker = await stickerMask(subj, w, h, 16, 19);
  const out = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x, o = i * 4;
      if (!sticker[i]) { out[o + 3] = 0; continue; }
      const px = [...C.paper];
      const a = subj[i] / 255;
      if (a > 0) {
        const l = lum(data[o], data[o + 1], data[o + 2]);
        // Crisp ink engraving on warm cream book paper
        const inkCov = smooth(0.18, 0.82, 1 - l) * a;
        inkOn(px, C.ink, inkCov * 0.96);
      }
      // Subtle aged paper speckle
      if (hash(x, y, 27) > 0.994) inkOn(px, C.ink, 0.25);
      out[o] = px[0]; out[o + 1] = px[1]; out[o + 2] = px[2]; out[o + 3] = 255;
    }
  }
  await sharp(out, { raw: { width: w, height: h, channels: 4 } })
    .trim({ threshold: 10 })
    .resize(620)
    .webp({ quality: 86, alphaQuality: 92 })
    .toFile(path.join(OUT, 'raven-books.webp'));
  console.log('raven-books done');
}

// ============================================================
// 3) DESK — city-pop tritone with halftone grain
// ============================================================
async function desk() {
  const W = 1200;
  const { data, info } = await sharp(path.join(ORIG, 'desk.png'))
    .resize(W)
    .clahe({ width: 80, height: 80, maxSlope: 2 })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height;
  const mott = makeMottle(w, h, 120, 31);
  const out = Buffer.alloc(w * h * 4);
  const dark = C.navy, mid = C.orange, light = [246, 226, 188];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x, o = i * 4;
      let l = lum(data[o], data[o + 1], data[o + 2]);
      l = clamp(Math.pow(l, 0.85) * 1.12);
      const px = [0, 0, 0];
      // tritone gradient
      for (let c = 0; c < 3; c++) {
        px[c] = l < 0.5 ? dark[c] + (mid[c] - dark[c]) * (l / 0.5) : mid[c] + (light[c] - mid[c]) * ((l - 0.5) / 0.5);
      }
      // halftone texture: lighten paper through dots in shadows
      const ht = dot(x, y, clamp(1 - l), 4.5, 30);
      const k = 0.18 * (1 - ht);
      px[0] += (light[0] - px[0]) * k; px[1] += (light[1] - px[1]) * k; px[2] += (light[2] - px[2]) * k;
      // grain
      const g = (hash(x, y, 2) - 0.5) * 22 + (mott[i] - 0.5) * 16;
      out[o] = clamp(px[0] + g, 0, 255); out[o + 1] = clamp(px[1] + g, 0, 255); out[o + 2] = clamp(px[2] + g, 0, 255); out[o + 3] = 255;
    }
  }
  await save(out, w, h, 'desk-citypop.webp', { quality: 80 });
  console.log('desk done');
}

// ============================================================
// 4) PIXEL AVATAR — key the flat backdrop, keep the pixels crisp
// ============================================================
async function pixel() {
  const { data, w, h } = await loadRGBA(path.join(ORIG, 'pixel-avatar.jpg'));
  const bg = [data[0], data[1], data[2]];
  const alpha = floodKey(data, w, h, (r, g, b) => Math.abs(r - bg[0]) + Math.abs(g - bg[1]) + Math.abs(b - bg[2]) < 46);
  const out = Buffer.from(data);
  for (let i = 0; i < w * h; i++) out[i * 4 + 3] = alpha[i];
  await sharp(out, { raw: { width: w, height: h, channels: 4 } })
    .resize(432, 432, { kernel: 'nearest' })
    .png({ compressionLevel: 9 })
    .toFile(path.join(OUT, 'pixel-avatar.png'));
  console.log('pixel done');
}

// ============================================================
// 5) LOGO — luminance → alpha, ink variants
// ============================================================
async function logo() {
  const { data, w, h } = await loadRGBA(path.join(ORIG, 'rg-logo.png'), { width: 512 });
  const variants = { ink: C.ink, paper: C.paper, vermilion: C.vermilion };
  for (const [name, col] of Object.entries(variants)) {
    const out = Buffer.alloc(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      const o = i * 4;
      const a = data[o + 3] / 255;
      const l = lum(data[o], data[o + 1], data[o + 2]);
      out[o] = col[0]; out[o + 1] = col[1]; out[o + 2] = col[2];
      out[o + 3] = Math.round(smooth(0.15, 0.85, 1 - l) * a * 255);
    }
    await sharp(out, { raw: { width: w, height: h, channels: 4 } }).trim().png().toFile(path.join(OUT, `rg-logo-${name}.png`));
  }
  console.log('logo done');
}

// ============================================================
// 6) RAVEN PRINT — key magenta
// ============================================================
async function raven() {
  const { data, w, h } = await loadRGBA(path.join(GEN, 'raven-print.jpg'));
  const out = Buffer.from(data);
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    const r = data[o], g = data[o + 1], b = data[o + 2];
    const mag = Math.min(r, b) - g;
    const a = 1 - smooth(70, 170, mag);
    out[o + 3] = Math.round(a * 255);
    if (a < 1 && a > 0) {
      // despill magenta toward paper tone
      out[o] = Math.min(r, 236); out[o + 1] = Math.max(g, 214); out[o + 2] = Math.min(b, 190);
    }
  }
  await sharp(out, { raw: { width: w, height: h, channels: 4 } })
    .trim({ threshold: 10 })
    .resize(760)
    .webp({ quality: 84, alphaQuality: 90 })
    .toFile(path.join(OUT, 'raven-print.webp'));
  console.log('raven done');
}

// ============================================================
// 7) TEXTURES
// ============================================================
async function textures() {
  await sharp(path.join(GEN, 'paper-texture.jpg')).resize(640).jpeg({ quality: 78, mozjpeg: true }).toFile(path.join(OUT, 'paper-texture.jpg'));
  await sharp(path.join(GEN, 'distress-overlay.jpg')).resize(1600).greyscale().jpeg({ quality: 72, mozjpeg: true }).toFile(path.join(OUT, 'distress-overlay.jpg'));
  // client photo — subtle duotone print so it sits in the zine palette
  const { data, info } = await sharp(path.join(ROOT, 'public', 'images', 'testimonials', 'garett-thackeray.jpg'))
    .resize(420, 420).greyscale().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height, ch = info.channels;
  const out = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, o = i * 4;
    const l = clamp(data[i * ch] / 255 * 1.08);
    const px = [...C.paper];
    inkOn(px, C.cobalt, dot(x, y, clamp(1 - l + 0.05), 4, 20) * 0.9);
    inkOn(px, C.ink, smooth(0.55, 0.9, 1 - l) * 0.9);
    out[o] = px[0]; out[o + 1] = px[1]; out[o + 2] = px[2]; out[o + 3] = 255;
  }
  await save(out, w, h, 'garett-print.webp', { quality: 80 });
  console.log('textures done');
}

(async () => {
  const jobs = {
    heads: async () => {
      const map = { c: 'head_c', l: 'head_l', r: 'head_r', u: 'head_u', d: 'head_d', ul: 'head_ul' };
      for (const [k, f] of Object.entries(map)) {
        const src = path.join(GEN, `${f}.jpg`);
        if (fs.existsSync(src)) await headFrame(src, `head-${k}.webp`);
      }
      // up-right: use the real frame if generated later, else mirror up-left
      const ur = path.join(GEN, 'head_ur.jpg');
      if (fs.existsSync(ur)) await headFrame(ur, 'head-ur.webp');
      else await headFrame(path.join(GEN, 'head_ul.jpg'), 'head-ur.webp', { mirror: true });
      for (const k of ['dl', 'dr']) {
        const src = path.join(GEN, `head_${k}.jpg`);
        if (fs.existsSync(src)) await headFrame(src, `head-${k}.webp`);
      }
    },
    selfie, ravenBooks, desk, pixel, logo, raven, textures,
  };
  for (const [name, fn] of Object.entries(jobs)) {
    if (only && only !== name) continue;
    await fn();
  }
})().catch((e) => { console.error(e); process.exit(1); });

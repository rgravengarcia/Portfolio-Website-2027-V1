const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const SCRATCH_DIR = 'C:/Users/Raven/.gemini/antigravity/brain/ab0abc71-e32e-4403-affe-76838e53055b/scratch';
const SRC_AVATAR = path.resolve(__dirname, '../public/images/home/pixel-avatar.png');
const OUT_DIR = path.resolve(__dirname, '../public/images/about');

fs.mkdirSync(SCRATCH_DIR, { recursive: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

// Exact pixel grid in 432x432 avatar (90x90 logical pixels -> 4.8px per logical pixel)
const CELL = 4.8;

class PixelCanvas {
  constructor(buf, w, h) {
    this.data = Buffer.from(buf);
    this.w = w;
    this.h = h;
  }

  setPx(x, y, r, g, b, a = 255) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) return;
    const i = (y * this.w + x) * 4;
    this.data[i] = r;
    this.data[i + 1] = g;
    this.data[i + 2] = b;
    this.data[i + 3] = a;
  }

  getPx(x, y) {
    const i = (Math.round(y) * this.w + Math.round(x)) * 4;
    return [this.data[i], this.data[i + 1], this.data[i + 2], this.data[i + 3]];
  }

  block(gx, gy, hex) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const x0 = Math.round(gx * CELL);
    const y0 = Math.round(gy * CELL);
    const x1 = Math.round((gx + 1) * CELL);
    const y1 = Math.round((gy + 1) * CELL);
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        this.setPx(x, y, r, g, b, 255);
      }
    }
  }

  drawSprite(gx0, gy0, rows, palette) {
    for (let ry = 0; ry < rows.length; ry++) {
      const row = rows[ry];
      for (let rx = 0; rx < row.length; rx++) {
        const ch = row[rx];
        if (ch === '.' || ch === ' ') continue;
        const hex = palette[ch];
        if (!hex) continue;
        this.block(gx0 + rx, gy0 + ry, hex);
      }
    }
  }
}

async function main() {
  const { data: baseRaw, info } = await sharp(SRC_AVATAR)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height; // 432 x 432

  // Sample exact skin & mouth colors from the portrait
  const base = new PixelCanvas(baseRaw, W, H);
  const toHex = ([r, g, b]) => '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
  const skinBase = toHex(base.getPx(230, 295));
  const skinLight = toHex(base.getPx(220, 278));
  const lipLine = toHex(base.getPx(220, 272));
  const chinShade = toHex(base.getPx(240, 286));

  console.log('Sampled palette:', { skinBase, skinLight, lipLine, chinShade });

  // Logical coordinates around mouth:
  // x: 206..270 -> gx: 43..56
  // y: 266..298 -> gy: 55..62
  // Mustache ends at gy=55, mouth line is at gy=56, lower lip shadow at gy=59..60
  const PAL = {
    S: skinBase,      // warm peach skin
    L: skinLight,     // light peach skin
    M: lipLine,       // soft lip/outline brown
    D: '#522826',     // dark warm mouth interior
    K: '#381b1c',     // deeper mouth interior
    T: '#f4e6d8',     // subtle upper teeth highlight
    P: '#c87e68',     // gentle lower lip tone
    C: chinShade,     // lower-lip chin shadow
  };

  // Frame 0: Exact original steady portrait
  const frame0 = new PixelCanvas(baseRaw, W, H);

  // Frame 1: Gentle half-open ("s-") — subtle 1-pixel parting under mustache
  const frame1 = new PixelCanvas(baseRaw, W, H);
  frame1.drawSprite(43, 56, [
    'SSSSSSSSSSSSSS', // cleanly clear original closed mouth line
    '..MMDDDDDDMM..', // gentle narrow open slit
    '....PPPPPP....', // soft lower lip
    'SSSSSSCCSSSSSS', // lower-lip shadow shifted 1px down
    'SSSSSSCCSSSSSS',
  ], PAL);

  // Frame 2: Gentle open ("-u-") — friendly casual rounded open mouth
  const frame2 = new PixelCanvas(baseRaw, W, H);
  frame2.drawSprite(43, 56, [
    'SSSSSSSSSSSSSS',
    '..MMTTTTTTMM..', // subtle upper lip/teeth edge
    '..MDKKKKKKDM..', // warm dark open mouth
    '...MDDDDDDM...', // rounded bottom of open mouth
    '....PPPPPP....', // lower lip
    'SSSSSSCCSSSSSS', // chin shadow tucked neatly below
  ], PAL);

  // Frame 3: Gentle lip press ("-p") — neat closed slight puckered smile before returning to steady
  const frame3 = new PixelCanvas(baseRaw, W, H);
  frame3.drawSprite(43, 56, [
    'SSSSSSSSSSSSSS',
    '...MMMMMMMM...', // neat tucked closed lips ("p")
    'SSSSSSPPSSSSSS',
    'SSSSSSCCSSSSSS',
    'SSSSSSSSSSSSSS',
  ], PAL);

  // Save zoomed 2x2 contact sheet for visual QA
  const frames = [frame0, frame1, frame2, frame3];
  const pngs = [];
  for (let i = 0; i < frames.length; i++) {
    const buf = await sharp(frames[i].data, { raw: { width: W, height: H, channels: 4 } })
      .png()
      .toBuffer();
    pngs.push(buf);
  }

  const sheetBg = Buffer.from(
    `<svg width="${W * 2}" height="${H * 2}" xmlns="http://www.w3.org/2000/svg">` +
    `<rect width="100%" height="100%" fill="#f5f2eb"/>` +
    `<line x1="${W}" y1="0" x2="${W}" y2="${H * 2}" stroke="#ccc" stroke-width="1"/>` +
    `<line x1="0" y1="${H}" x2="${W * 2}" y2="${H}" stroke="#ccc" stroke-width="1"/>` +
    `<text x="10" y="20" font-size="14" font-family="monospace" fill="#333">0: Steady Original</text>` +
    `<text x="${W + 10}" y="20" font-size="14" font-family="monospace" fill="#333">1: Half-open (s-)</text>` +
    `<text x="10" y="${H + 20}" font-size="14" font-family="monospace" fill="#333">2: Open (-u-)</text>` +
    `<text x="${W + 10}" y="${H + 20}" font-size="14" font-family="monospace" fill="#333">3: Close (-p)</text>` +
    `</svg>`
  );
  await sharp(sheetBg)
    .composite([
      { input: pngs[0], left: 0, top: 0 },
      { input: pngs[1], left: W, top: 0 },
      { input: pngs[2], left: 0, top: H },
      { input: pngs[3], left: W, top: H },
    ])
    .png()
    .toFile(path.join(SCRATCH_DIR, 'avatar_contact_sheet.png'));

  // Build true lossless animated WebP (432x432, infinite loop)
  // Rhythm: casual "'sup" (s - u - p) -> steady original photo -> repeat!
  const sequence = [
    { frame: 0, delay: 900 },  // steady original
    { frame: 1, delay: 110 },  // "s-"
    { frame: 2, delay: 200 },  // "-u-"
    { frame: 1, delay: 90 },   // transitioning to close
    { frame: 3, delay: 140 },  // "-p"
    { frame: 0, delay: 2400 }, // steady original photo
  ];

  const stacked = Buffer.concat(sequence.map((s) => frames[s.frame].data));
  const delays = sequence.map((s) => s.delay);
  const outAnim = path.join(OUT_DIR, 'pixel-avatar-sup.webp');

  await sharp(stacked, {
    raw: {
      width: W,
      height: H * sequence.length,
      channels: 4,
      pageHeight: H,
    },
  })
    .webp({
      lossless: true,
      effort: 6,
      loop: 0,
      delay: delays,
    })
    .toFile(outAnim);

  const meta = await sharp(outAnim, { animated: true }).metadata();
  console.log(`Saved animated avatar: ${outAnim} (${meta.width}x${meta.pageHeight || meta.height}, ${meta.pages} frames, loop=${meta.loop}, size=${fs.statSync(outAnim).size} bytes)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

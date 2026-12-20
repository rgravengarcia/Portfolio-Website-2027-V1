const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const BRAIN_OLD = 'C:/Users/Raven/.gemini/antigravity/brain/5b543e0d-095e-45e6-88c1-e7ff178c3041';
const BRAIN_CUR = 'C:/Users/Raven/.gemini/antigravity/brain/ab0abc71-e32e-4403-affe-76838e53055b';
const SCRATCH_DIR = path.join(BRAIN_CUR, 'scratch');
const OUT_DIR = path.resolve(__dirname, '../public/images/how-i-work');
const BASE_WEBP = path.join(OUT_DIR, 'workspace-pixel.webp');

fs.mkdirSync(SCRATCH_DIR, { recursive: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

// Exact logical pixel size in the 520x362 sprite (~4.33px)
const CELL = 4.3333;

function isGreenBg(r, g, b) {
  return g > 170 && r < 140 && b < 140 && (g - Math.max(r, b)) > 65;
}
function isGreenFringe(r, g, b) {
  return g > 110 && (g - Math.max(r, b)) > 30;
}

// Compute the exact crop box used for workspace-pixel.webp from the original jpg
async function getOriginalCropBox(origJpgPath) {
  const { data, info } = await sharp(origJpgPath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  const visited = new Uint8Array(width * height);
  const removed = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0, tail = 0;

  function enqueueIfBg(x, y) {
    const idx = y * width + x;
    if (visited[idx]) return;
    const off = idx * channels;
    if (isGreenBg(data[off], data[off + 1], data[off + 2])) {
      visited[idx] = 1;
      removed[idx] = 1;
      queue[tail++] = idx;
    }
  }
  for (let x = 0; x < width; x++) { enqueueIfBg(x, 0); enqueueIfBg(x, height - 1); }
  for (let y = 0; y < height; y++) { enqueueIfBg(0, y); enqueueIfBg(width - 1, y); }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (visited[idx]) continue;
      const off = idx * channels;
      if (data[off + 1] > 210 && data[off] < 95 && data[off + 2] < 95) {
        visited[idx] = 1;
        removed[idx] = 1;
        queue[tail++] = idx;
      }
    }
  }
  while (head < tail) {
    const idx = queue[head++];
    const x = idx % width;
    const y = (idx - x) / width;
    if (x > 0) enqueueIfBg(x - 1, y);
    if (x < width - 1) enqueueIfBg(x + 1, y);
    if (y > 0) enqueueIfBg(x, y - 1);
    if (y < height - 1) enqueueIfBg(x, y + 1);
  }
  for (let pass = 0; pass < 2; pass++) {
    const toClear = [];
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = y * width + x;
        if (removed[idx]) continue;
        if (!(removed[idx - 1] || removed[idx + 1] || removed[idx - width] || removed[idx + width])) continue;
        const off = idx * channels;
        if (isGreenFringe(data[off], data[off + 1], data[off + 2])) toClear.push(idx);
      }
    }
    for (const idx of toClear) removed[idx] = 1;
  }
  let minX = width, minY = height, maxX = 0, maxY = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!removed[y * width + x]) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  const pad = 8;
  const left = Math.max(0, minX - pad);
  const top = Math.max(0, minY - pad);
  const cropW = Math.min(width - left, maxX - minX + 1 + pad * 2);
  const cropH = Math.min(height - top, maxY - minY + 1 + pad * 2);
  return { left, top, width: cropW, height: cropH };
}

async function chromaKeyWithBox(jpgPath, box, targetW, targetH) {
  const { data, info } = await sharp(jpgPath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  const visited = new Uint8Array(width * height);
  const removed = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0, tail = 0;

  function enqueueIfBg(x, y) {
    const idx = y * width + x;
    if (visited[idx]) return;
    const off = idx * channels;
    if (isGreenBg(data[off], data[off + 1], data[off + 2])) {
      visited[idx] = 1;
      removed[idx] = 1;
      queue[tail++] = idx;
    }
  }
  for (let x = 0; x < width; x++) { enqueueIfBg(x, 0); enqueueIfBg(x, height - 1); }
  for (let y = 0; y < height; y++) { enqueueIfBg(0, y); enqueueIfBg(width - 1, y); }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (visited[idx]) continue;
      const off = idx * channels;
      if (data[off + 1] > 210 && data[off] < 95 && data[off + 2] < 95) {
        visited[idx] = 1;
        removed[idx] = 1;
        queue[tail++] = idx;
      }
    }
  }
  while (head < tail) {
    const idx = queue[head++];
    const x = idx % width;
    const y = (idx - x) / width;
    if (x > 0) enqueueIfBg(x - 1, y);
    if (x < width - 1) enqueueIfBg(x + 1, y);
    if (y > 0) enqueueIfBg(x, y - 1);
    if (y < height - 1) enqueueIfBg(x, y + 1);
  }
  for (let pass = 0; pass < 2; pass++) {
    const toClear = [];
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = y * width + x;
        if (removed[idx]) continue;
        if (!(removed[idx - 1] || removed[idx + 1] || removed[idx - width] || removed[idx + width])) continue;
        const off = idx * channels;
        if (isGreenFringe(data[off], data[off + 1], data[off + 2])) toClear.push(idx);
      }
    }
    for (const idx of toClear) removed[idx] = 1;
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const off = idx * channels;
      if (removed[idx]) {
        data[off] = 0; data[off + 1] = 0; data[off + 2] = 0; data[off + 3] = 0;
      }
    }
  }
  const { data: outData } = await sharp(data, { raw: { width, height, channels } })
    .extract(box)
    .resize({ width: targetW, height: targetH, kernel: sharp.kernel.nearest })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return outData;
}

// Helper class for crisp pixel-block drawing on a 520x362 RGBA buffer
class PixelCanvas {
  constructor(buf, width, height) {
    this.data = Buffer.from(buf);
    this.w = width;
    this.h = height;
  }

  setPx(x, y, r, g, b, a = 255) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) return;
    const i = (y * this.w + x) * 4;
    if (a === 255) {
      this.data[i] = r; this.data[i + 1] = g; this.data[i + 2] = b; this.data[i + 3] = 255;
    } else if (a === 0) {
      this.data[i] = 0; this.data[i + 1] = 0; this.data[i + 2] = 0; this.data[i + 3] = 0;
    } else {
      const alpha = a / 255;
      const inv = 1 - alpha;
      const dstA = this.data[i + 3] / 255;
      const outA = alpha + dstA * inv;
      if (outA > 0) {
        this.data[i] = Math.round((r * alpha + this.data[i] * dstA * inv) / outA);
        this.data[i + 1] = Math.round((g * alpha + this.data[i + 1] * dstA * inv) / outA);
        this.data[i + 2] = Math.round((b * alpha + this.data[i + 2] * dstA * inv) / outA);
        this.data[i + 3] = Math.round(outA * 255);
      }
    }
  }

  getPx(x, y) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) return [0, 0, 0, 0];
    const i = (y * this.w + x) * 4;
    return [this.data[i], this.data[i + 1], this.data[i + 2], this.data[i + 3]];
  }

  // Draw a crisp logical pixel block aligned to the 4px pixel grid
  block(gx, gy, hex, alpha = 255) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const x0 = Math.round(gx * CELL);
    const y0 = Math.round(gy * CELL);
    const x1 = Math.round((gx + 1) * CELL);
    const y1 = Math.round((gy + 1) * CELL);
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        this.setPx(x, y, r, g, b, alpha);
      }
    }
  }

  clearBlock(gx, gy) {
    const x0 = Math.round(gx * CELL);
    const y0 = Math.round(gy * CELL);
    const x1 = Math.round((gx + 1) * CELL);
    const y1 = Math.round((gy + 1) * CELL);
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        this.setPx(x, y, 0, 0, 0, 0);
      }
    }
  }

  // Draw a 2D ASCII pixel-art sprite anchored at logical grid (gx0, gy0)
  drawSprite(gx0, gy0, rows, palette) {
    for (let ry = 0; ry < rows.length; ry++) {
      const row = rows[ry];
      for (let rx = 0; rx < row.length; rx++) {
        const ch = row[rx];
        if (ch === '.' || ch === ' ') continue;
        if (ch === 'X') {
          this.clearBlock(gx0 + rx, gy0 + ry);
          continue;
        }
        const entry = palette[ch];
        if (!entry) continue;
        if (Array.isArray(entry)) {
          this.block(gx0 + rx, gy0 + ry, entry[0], entry[1]);
        } else {
          this.block(gx0 + rx, gy0 + ry, entry, 255);
        }
      }
    }
  }

  // Fill a rectangular raw-pixel area using a function (x, y) => [r,g,b,a] or null
  copyRectFrom(srcCanvas, sx, sy, sw, sh, dx, dy) {
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        const [r, g, b, a] = srcCanvas.getPx(sx + x, sy + y);
        if (a > 0) this.setPx(dx + x, dy + y, r, g, b, a);
      }
    }
  }
}

// Extract the exact coffee mug sprite from the base canvas (192..244, 253..301)
function extractMugSprite(base) {
  const x0 = 191, y0 = 252, w = 55, h = 51;
  const mug = new PixelCanvas(Buffer.alloc(w * h * 4), w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const sx = x0 + x;
      const sy = y0 + y;
      const [r, g, b, a] = base.getPx(sx, sy);
      if (a === 0) continue;
      // Keep pixels that belong to the mug body, rim, coffee, handle, or mug outline
      // Exclude the surrounding desk mat (bluish dark grey) and wood (warm orange-brown) outside the mug silhouette
      const inBody = x >= 2 && x <= 40 && y >= 2 && y <= 48;
      const inHandle = x >= 40 && x <= 53 && y >= 13 && y <= 37;
      if (!inBody && !inHandle) continue;

      // Trim rounded bottom corners of mug and handle corners
      if (x <= 4 && (y <= 4 || y >= 45)) continue;
      if (x >= 38 && x <= 40 && y >= 45) continue;
      if (x >= 49 && (y <= 15 || y >= 34)) continue;
      // Cut out the interior hole of the handle (wood shows through at x:41..47, y:21..29)
      if (x >= 42 && x <= 46 && y >= 22 && y <= 28) continue;

      // Also exclude desk-mat pixels at top corners of mug
      const isDeskMat = (b > r - 6) && r < 85 && g < 85 && b < 95;
      if (isDeskMat && (y <= 6 || x >= 39)) continue;

      // Exclude orange-brown wood pixels around the handle outer edge
      const isWood = r > 140 && g > 70 && g < 140 && b < 95 && (r - b) > 55;
      if (isWood && (x >= 39 || y >= 44 || x <= 3)) continue;

      mug.setPx(x, y, r, g, b, a);
    }
  }
  return { mug, w, h, origX: x0, origY: y0 };
}

// Restore desk, desk mat, keyboard, and transparent exterior where the mug & left arm sat
function clearMugAndLeftArm(canvas) {
  // Palette sampled directly from workspace-pixel.webp
  const P = {
    wood1: '#c67948',
    wood2: '#b86b3d',
    wood3: '#a65d34',
    woodHi: '#d48a58',
    edgeDark: '#884532',
    edgeMid: '#9a5236',
    mat: '#3c3944',
    matEdge: '#262026',
    outline: '#262026',
    kbWhite: '#e6e7ec',
    kbShade: '#c8ccd6',
    kbDark: '#4d4c59',
    shirt1: '#25334e',
    shirt2: '#1c223c',
  };

  const woodColor = (gx, gy) => {
    const hash = (gx * 7 + gy * 13) % 11;
    return hash === 0 ? P.wood3 : hash === 3 ? P.woodHi : hash % 2 === 0 ? P.wood1 : P.wood2;
  };

  // Exact isometric boundaries of the rectangular desk mat measured from workspace-pixel.webp:
  // Bottom-right edge: gx_right(gy) = 76 - (gy - 47) * 1.28  (passes through (76,47), (70,52), (62,58), (58,61))
  // Bottom-left edge:  gy_bottom(gx) = 55 + (gx - 41) * 0.42 (passes through (44,56.3), (50,58.8), (57,61.7))
  // Both edges meet cleanly at the bottom corner (~57, 61)!
  const matRightX = (gy) => 76 - (gy - 47) * 1.28;
  const matBottomY = (gx) => 55 + (gx - 41) * 0.42;

  // 1. Inpaint behind the coffee mug (gx: 44..58, gy: 58..70) using exact straight isometric desk-mat edges
  for (let gy = 58; gy <= 70; gy++) {
    for (let gx = 44; gx <= 58; gx++) {
      const distBottom = matBottomY(gx) - gy;
      const distRight = matRightX(gy) - gx;

      if (distBottom >= 0 && distRight >= 0) {
        // Inside the desk mat; draw crisp 1-pixel dark border along the bottom-left and bottom-right edges
        const onEdge = distBottom < 1.0 || distRight < 1.0;
        canvas.block(gx, gy, onEdge ? P.matEdge : P.mat);
      } else {
        canvas.block(gx, gy, woodColor(gx, gy));
      }
    }
  }

  // 2. Inpaint behind the original left arm & hand (gx: 52..88, gy: 49..64)
  for (let gy = 49; gy <= 64; gy++) {
    for (let gx = 52; gx <= 88; gx++) {
      // Keep the navy shirt & chair on the right
      if (gx >= 87) continue;
      if (gx >= 83 && gy <= 52) continue;

      const sum = gx + gy;

      // Outside the desk (bottom-right transparent area, below the desk edge)
      if (sum >= 132) {
        canvas.clearBlock(gx, gy);
        continue;
      }

      // Desk front-right black outline (sum === 131)
      if (sum === 131) {
        canvas.block(gx, gy, P.outline);
        continue;
      }

      // Desk front-right dark wooden thickness (sum === 129..130)
      if (sum === 130) {
        canvas.block(gx, gy, P.edgeDark);
        continue;
      }
      if (sum === 129) {
        canvas.block(gx, gy, P.edgeMid);
        continue;
      }

      // Keyboard: crisp isometric rectangle bounded by bottom-right (gx + gy <= 113) and bottom-left (gy <= 52.5 + (gx - 48) * 0.42)
      const kbBottomY = 52.5 + (gx - 48) * 0.42;
      if (gx >= 52 && gx <= 63 && sum <= 113 && gy <= kbBottomY) {
        if (sum === 113 || (kbBottomY - gy) < 1.0) {
          canvas.block(gx, gy, P.kbDark);
        } else {
          const isKeyGap = ((gx + gy) % 2 === 0 && (gx % 2 === 1));
          canvas.block(gx, gy, isKeyGap ? P.kbShade : P.kbWhite);
        }
        continue;
      }

      // Dark-grey desk mat using exact straight isometric edges
      const distBottom = matBottomY(gx) - gy;
      const distRight = matRightX(gy) - gx;
      if (distBottom >= 0 && distRight >= 0) {
        const onEdge = distBottom < 1.0 || distRight < 1.0;
        canvas.block(gx, gy, onEdge ? P.matEdge : P.mat);
        continue;
      }

      // Warm brown wooden desk surface
      canvas.block(gx, gy, woodColor(gx, gy));
    }
  }

  // Cleanly close Raven's lower navy torso edge where the arm used to exit (gx: 83..89, gy: 53..62)
  const shirtFill = [
    '.O11111',
    '.O11112',
    '.O21112',
    '..O2122',
    '..O2222',
    '...O222',
    '...O222',
    '....O22',
    '.....OO',
  ];
  canvas.drawSprite(83, 53, shirtFill, {
    O: P.outline,
    '1': P.shirt1,
    '2': P.shirt2,
  });
}

// Draw rising coffee steam wisps
function drawSteam(canvas, gx, gy, variant) {
  const S1 = ['#ffffff', 165];
  const S2 = ['#f6e0bb', 110];
  if (variant === 0) {
    canvas.drawSprite(gx, gy, [
      '.2..',
      '..1.',
      '.1..',
      '..2.',
    ], { '1': S1, '2': S2 });
  } else {
    canvas.drawSprite(gx, gy, [
      '..2.',
      '.1..',
      '..1.',
      '.2..',
    ], { '1': S1, '2': S2 });
  }
}

// Blit extracted mug onto canvas at raw pixel (dx, dy)
function blitMug(canvas, mugObj, dx, dy) {
  canvas.copyRectFrom(mugObj.mug, 0, 0, mugObj.w, mugObj.h, dx, dy);
}

// Palette for arm/hand/face edits
const CHAR_PAL = {
  O: '#261e24', // dark outline
  H: '#f9b288', // skin highlight
  M: '#f09e75', // skin mid
  S: '#d97b5f', // skin shadow
  N: '#25334e', // navy shirt mid
  D: '#1b233b', // navy shirt dark
};

async function main() {
  const origJpg = path.join(BRAIN_OLD, 'raven_desk_chunky_pixel_sprite_v3_1797767617823.jpg');
  const typing2Jpg = path.join(BRAIN_CUR, 'workspace_frame_typing2_1797772978026.jpg');

  const { data: baseRaw, info } = await sharp(BASE_WEBP)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height; // 520 x 362
  const baseCanvas = new PixelCanvas(baseRaw, W, H);

  // Extract the exact coffee mug from Frame 0
  const mugObj = extractMugSprite(baseCanvas);

  // =========================================================================
  // FRAME 0: Typing 1 (exact base sprite + subtle steam A above mug)
  // =========================================================================
  const frame0 = new PixelCanvas(baseRaw, W, H);
  drawSteam(frame0, 48, 54, 0);

  // =========================================================================
  // FRAME 1: Typing 2 (composite typing2 hands/keyboard + steam B onto locked base)
  // =========================================================================
  const frame1 = new PixelCanvas(baseRaw, W, H);
  const cropBox = await getOriginalCropBox(origJpg);
  const typing2Raw = await chromaKeyWithBox(typing2Jpg, cropBox, W, H);
  const typing2Canvas = new PixelCanvas(typing2Raw, W, H);

  // Copy ONLY the hands + keyboard region (x: 222..374, y: 168..272) from typing2 onto frame1
  // so monitors, desk, chair, headphones, and head remain 100% locked with zero wobble!
  for (let y = 168; y <= 272; y++) {
    for (let x = 222; x <= 374; x++) {
      const [r, g, b, a] = typing2Canvas.getPx(x, y);
      // Avoid overwriting the navy shirt sleeve cleanly (x > 352 and y < 224)
      if (x > 352 && y < 222) continue;
      // Avoid overwriting the coffee mug (x < 246 and y > 250)
      if (x < 246 && y > 250) continue;
      frame1.setPx(x, y, r, g, b, a);
    }
  }
  // Subtle monitor code cursor blink on the main monitor (gx: 41, gy: 24)
  frame1.block(41, 24, '#79d4e8');
  frame1.block(42, 24, '#79d4e8');
  // Subtle steam B above mug
  drawSteam(frame1, 48, 53, 1);

  // =========================================================================
  // FRAME 2: Lifting Coffee Mug (mug off desk, chunky left arm bent lifting mug partway)
  // =========================================================================
  const frame2 = new PixelCanvas(baseRaw, W, H);
  clearMugAndLeftArm(frame2);

  // Place mug partway up at chest height (dx=254, dy=152)
  blitMug(frame2, mugObj, 254, 152);

  // Chunky 16-bit bent left arm & hand gripping the mug handle, emerging from navy sleeve
  // Anchored at gx=68, gy=39 -> hand wraps mug handle (gx=69..73, gy=40..45),
  // chunky forearm angles down-right to elbow (gx=82..88, gy=50..58) tucked into navy sleeve
  const armLift = [
    '..OOOO...............',
    '.OHHHMO..............',
    'OHHHMMMO.............',
    'OHHMMMSO.............',
    '.OSMMMHMO............',
    '..OOSHHMMO...........',
    '....OSHHMMO..........',
    '.....OSHHMMO.........',
    '......OSHHMMO........',
    '.......OSHHMMO.......',
    '........OSHHMMO......',
    '.........OSHHMMOO....',
    '..........OSHHMMMO...',
    '...........OSHHMMMO..',
    '............OSSMMMSO.',
    '.............OOSMMMSO',
    '...............OOSSMO',
    '.................OOOO',
  ];
  frame2.drawSprite(68, 39, armLift, CHAR_PAL);
  drawSteam(frame2, 62, 30, 0);

  // =========================================================================
  // FRAME 3: Drinking Coffee (mug right at mouth, chunky raised arm, cozy closed eye)
  // =========================================================================
  const frame3 = new PixelCanvas(baseRaw, W, H);
  clearMugAndLeftArm(frame3);

  // Place mug right up against Raven's lips! (dx=326, dy=94)
  blitMug(frame3, mugObj, 326, 94);

  // Chunky raised left arm from elbow emerging from navy sleeve (gx=83..89, gy=48..57)
  // straight/angled up to hand gripping mug handle (gx=83..88, gy=26..33)
  const armDrink = [
    '..OOOO....',
    '.OHHHMO...',
    'OHHHMMMO..',
    'OHHHMMMO..',
    'OHHMMMSO..',
    '.OSHHMMO..',
    '.OSHHMMO..',
    '..OSHHMMO.',
    '..OSHHMMO.',
    '..OSHHMMO.',
    '..OSHHMMO.',
    '...OSHHMMO',
    '...OSHHMMO',
    '...OSHHMMO',
    '...OSHHMMO',
    '...OSHHMMO',
    '...OSHHMMO',
    '...OSHHMMO',
    '...OSSMMMO',
    '....OSSMMO',
    '....OOSMMO',
    '.....OOSMO',
    '......OOOO',
  ];
  frame3.drawSprite(82, 26, armDrink, CHAR_PAL);

  // Cozy happy closed eye behind glasses while sipping!
  frame3.block(88, 18, '#f9b288');
  frame3.block(89, 18, '#f9b288');
  frame3.block(88, 19, '#261e24');
  frame3.block(89, 19, '#261e24');

  // Steam rising from mug near mouth
  drawSteam(frame3, 79, 17, 1);

  // Save individual frames to scratch for inspection
  const frames = [frame0, frame1, frame2, frame3];
  const pngBuffers = [];
  for (let i = 0; i < frames.length; i++) {
    const buf = await sharp(frames[i].data, { raw: { width: W, height: H, channels: 4 } })
      .png()
      .toBuffer();
    pngBuffers.push(buf);
    await sharp(buf).toFile(path.join(SCRATCH_DIR, `frame${i}.png`));
  }

  // Save 2x2 contact sheet on warm paper background (#f5f2eb) for visual QA
  const sheetBg = Buffer.from(
    `<svg width="${W * 2}" height="${H * 2}" xmlns="http://www.w3.org/2000/svg">` +
    `<rect width="100%" height="100%" fill="#f5f2eb"/>` +
    `<line x1="${W}" y1="0" x2="${W}" y2="${H * 2}" stroke="#ccc" stroke-width="1"/>` +
    `<line x1="0" y1="${H}" x2="${W * 2}" y2="${H}" stroke="#ccc" stroke-width="1"/>` +
    `<text x="10" y="20" font-size="14" font-family="monospace" fill="#333">0: Typing 1</text>` +
    `<text x="${W + 10}" y="20" font-size="14" font-family="monospace" fill="#333">1: Typing 2</text>` +
    `<text x="10" y="${H + 20}" font-size="14" font-family="monospace" fill="#333">2: Lift Mug</text>` +
    `<text x="${W + 10}" y="${H + 20}" font-size="14" font-family="monospace" fill="#333">3: Drink Coffee</text>` +
    `</svg>`
  );
  await sharp(sheetBg)
    .composite([
      { input: pngBuffers[0], left: 0, top: 0 },
      { input: pngBuffers[1], left: W, top: 0 },
      { input: pngBuffers[2], left: 0, top: H },
      { input: pngBuffers[3], left: W, top: H },
    ])
    .png()
    .toFile(path.join(SCRATCH_DIR, 'contact_sheet.png'));

  // Build true lossless animated WebP (520x362, multi-page with per-frame delays)
  // Sequence: 14 alternating typing beats -> brief settle -> lift mug -> sip coffee -> lower mug -> loop
  const sequence = [
    { frame: 0, delay: 250 },
    { frame: 1, delay: 250 },
    { frame: 0, delay: 240 },
    { frame: 1, delay: 240 },
    { frame: 0, delay: 250 },
    { frame: 1, delay: 250 },
    { frame: 0, delay: 240 },
    { frame: 1, delay: 240 },
    { frame: 0, delay: 250 },
    { frame: 1, delay: 250 },
    { frame: 0, delay: 250 },
    { frame: 1, delay: 250 },
    { frame: 0, delay: 350 }, // pause before reaching for mug
    { frame: 2, delay: 320 }, // lift mug
    { frame: 3, delay: 1300 }, // sip coffee
    { frame: 2, delay: 320 }, // set mug back down
  ];

  const stacked = Buffer.concat(sequence.map((s) => frames[s.frame].data));
  const delays = sequence.map((s) => s.delay);

  const outAnim = path.join(OUT_DIR, 'workspace-pixel-anim.webp');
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
      minSize: true,
      loop: 0,
      delay: delays,
    })
    .toFile(outAnim);

  const meta = await sharp(outAnim, { animated: true }).metadata();
  console.log(`Saved animated WebP: ${outAnim} (${meta.width}x${meta.pageHeight || meta.height}, ${meta.pages} frames, loop=${meta.loop}, size=${fs.statSync(outAnim).size} bytes)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

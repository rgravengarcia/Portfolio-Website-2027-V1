const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const BRAIN_DIR = 'C:/Users/Raven/.gemini/antigravity/brain/5b543e0d-095e-45e6-88c1-e7ff178c3041';
const OUT_DIR = path.resolve(__dirname, '../public/images/how-i-work');
fs.mkdirSync(OUT_DIR, { recursive: true });

function isGreenBg(r, g, b) {
  return g > 170 && r < 140 && b < 140 && (g - Math.max(r, b)) > 65;
}

function isGreenFringe(r, g, b) {
  return g > 110 && (g - Math.max(r, b)) > 30;
}

function isMagentaBg(r, g, b) {
  return r > 175 && b > 175 && g < 120 && (Math.min(r, b) - g) > 75;
}

function isMagentaFringe(r, g, b) {
  return r > 100 && b > 100 && (Math.min(r, b) - g) > 35;
}

async function stripChroma(inputPath, outPath, mode, resizeWidth) {
  const { data, info } = await sharp(inputPath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height, channels } = info;
  const isBg = mode === 'green' ? isGreenBg : isMagentaBg;
  const isFringe = mode === 'green' ? isGreenFringe : isMagentaFringe;

  const visited = new Uint8Array(width * height);
  const removed = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;

  function enqueueIfBg(x, y) {
    const idx = y * width + x;
    if (visited[idx]) return;
    const off = idx * channels;
    if (isBg(data[off], data[off + 1], data[off + 2])) {
      visited[idx] = 1;
      removed[idx] = 1;
      queue[tail++] = idx;
    }
  }

  // Seed flood fill from all 4 borders
  for (let x = 0; x < width; x++) {
    enqueueIfBg(x, 0);
    enqueueIfBg(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    enqueueIfBg(0, y);
    enqueueIfBg(width - 1, y);
  }

  // Also seed interior holes for the workspace sprite (e.g. between desk legs, chair legs, monitor arms, headphone stand)
  // Since pure bright chroma #00FF00 / #FF00FF doesn't appear inside the artwork, scan for any strong chroma pixels
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (visited[idx]) continue;
      const off = idx * channels;
      const r = data[off];
      const g = data[off + 1];
      const b = data[off + 2];
      const strong =
        mode === 'green'
          ? g > 210 && r < 95 && b < 95
          : r > 210 && b > 210 && g < 75;
      if (strong) {
        visited[idx] = 1;
        removed[idx] = 1;
        queue[tail++] = idx;
      }
    }
  }

  // 4-connected BFS flood fill
  while (head < tail) {
    const idx = queue[head++];
    const x = idx % width;
    const y = (idx - x) / width;
    if (x > 0) enqueueIfBg(x - 1, y);
    if (x < width - 1) enqueueIfBg(x + 1, y);
    if (y > 0) enqueueIfBg(x, y - 1);
    if (y < height - 1) enqueueIfBg(x, y + 1);
  }

  // Defringe 2px boundary next to removed pixels
  for (let pass = 0; pass < 2; pass++) {
    const toClear = [];
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = y * width + x;
        if (removed[idx]) continue;
        const hasRemovedNeighbor =
          removed[idx - 1] ||
          removed[idx + 1] ||
          removed[idx - width] ||
          removed[idx + width];
        if (!hasRemovedNeighbor) continue;
        const off = idx * channels;
        if (isFringe(data[off], data[off + 1], data[off + 2])) {
          toClear.push(idx);
        }
      }
    }
    for (const idx of toClear) {
      removed[idx] = 1;
    }
  }

  // Apply transparency and find tight bounding box
  let minX = width, minY = height, maxX = 0, maxY = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const off = idx * channels;
      if (removed[idx]) {
        data[off] = 0;
        data[off + 1] = 0;
        data[off + 2] = 0;
        data[off + 3] = 0;
      } else {
        // Subtle color-spill suppression on immediate edge pixels
        const isEdge =
          x > 0 && x < width - 1 && y > 0 && y < height - 1 &&
          (removed[idx - 1] || removed[idx + 1] || removed[idx - width] || removed[idx + width]);
        if (isEdge) {
          if (mode === 'green' && data[off + 1] > Math.max(data[off], data[off + 2])) {
            data[off + 1] = Math.min(data[off + 1], Math.max(data[off], data[off + 2]));
          } else if (mode === 'magenta' && Math.min(data[off], data[off + 2]) > data[off + 1] + 20) {
            const avg = Math.round((data[off] + data[off + 1] + data[off + 2]) / 3);
            data[off] = avg;
            data[off + 2] = avg;
          }
        }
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

  let pipeline = sharp(data, { raw: { width, height, channels } })
    .extract({ left, top, width: cropW, height: cropH });

  if (resizeWidth) {
    pipeline = pipeline.resize({ width: resizeWidth, kernel: sharp.kernel.nearest });
  }

  await pipeline.webp({ lossless: true }).toFile(outPath);
  const meta = await sharp(outPath).metadata();
  console.log(`Saved ${path.basename(outPath)} (${meta.width}x${meta.height})`);
}

(async () => {
  await stripChroma(
    path.join(BRAIN_DIR, 'raven_desk_chunky_pixel_sprite_v3_1797767617823.jpg'),
    path.join(OUT_DIR, 'workspace-pixel.webp'),
    'green',
    520
  );
  await stripChroma(
    path.join(BRAIN_DIR, 'logo_notion_pixel_final_1797767169774.jpg'),
    path.join(OUT_DIR, 'logo-notion.webp'),
    'magenta',
    128
  );
  await stripChroma(
    path.join(BRAIN_DIR, 'logo_google_workspace_pixel_1797767105796.jpg'),
    path.join(OUT_DIR, 'logo-google-workspace.webp'),
    'magenta',
    128
  );
  await stripChroma(
    path.join(BRAIN_DIR, 'antigravity_pixel_icon_1797767144772.jpg'),
    path.join(OUT_DIR, 'logo-antigravity.webp'),
    'magenta',
    128
  );
})();

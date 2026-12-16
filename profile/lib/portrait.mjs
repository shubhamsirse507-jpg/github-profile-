/**
 * Crops the profile photo to the face and quantizes it into a 40x40 grid
 * of 7 foreground shades (1..7) plus 0 for plain background squares.
 */
import sharp from 'sharp';

const GRID_SIZE = 40;

export async function buildPortraitGrid(photoPath, cropConfig = {}) {
  const image = sharp(photoPath);
  const meta = await image.metadata();
  const imgW = meta.width ?? 1000;
  const imgH = meta.height ?? 1000;

  const sizeNorm = cropConfig.size ?? 0.68;
  const cropSide = Math.min(imgW, imgH, Math.round(Math.min(imgW, imgH) * sizeNorm));
  const left = Math.max(0, Math.min(imgW - cropSide, Math.round(imgW * (cropConfig.x ?? 0.16))));
  const top = Math.max(0, Math.min(imgH - cropSide, Math.round(imgH * (cropConfig.y ?? 0.08))));

  const { data } = await image
    .extract({ left, top, width: cropSide, height: cropSide })
    .sharpen({ sigma: 0.9 })
    .resize(GRID_SIZE, GRID_SIZE, { kernel: 'lanczos3' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const pixels = new Array(GRID_SIZE * GRID_SIZE);
  for (let i = 0; i < GRID_SIZE * GRID_SIZE; i++) {
    const r = data[i * 3];
    const g = data[i * 3 + 1];
    const b = data[i * 3 + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    pixels[i] = { r, g, b, lum };
  }

  // Sample left & right upper corner background references
  const samplePatch = (x0, y0) => {
    let sr = 0;
    let sg = 0;
    let sb = 0;
    let count = 0;
    for (let dy = 0; dy < 3; dy++) {
      for (let dx = 0; dx < 3; dx++) {
        const p = pixels[(y0 + dy) * GRID_SIZE + (x0 + dx)];
        sr += p.r;
        sg += p.g;
        sb += p.b;
        count++;
      }
    }
    return { r: sr / count, g: sg / count, b: sb / count };
  };

  const bgRefs = [
    samplePatch(0, 0),
    samplePatch(Math.floor(GRID_SIZE / 2) - 1, 0),
    samplePatch(GRID_SIZE - 3, 0),
    samplePatch(0, 10),
    samplePatch(GRID_SIZE - 3, 10)
  ];

  const colorDist = (a, b) => Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);

  const inProtectedCore = (x, y) => {
    const faceEllipse = Math.pow((x - 19.5) / 9.8, 2) + Math.pow((y - 19.0) / 11.2, 2);
    if (faceEllipse <= 1.0) return true;
    if (y >= 30 && x >= 10 && x <= 29) return true;
    return false;
  };

  const isBg = new Uint8Array(GRID_SIZE * GRID_SIZE);
  const queue = [];

  const trySeed = (x, y) => {
    const idx = y * GRID_SIZE + x;
    if (isBg[idx] || inProtectedCore(x, y)) return;
    const p = pixels[idx];
    const minRefDist = Math.min(...bgRefs.map((ref) => colorDist(p, ref)));
    if (minRefDist < 115) {
      isBg[idx] = 1;
      queue.push(idx);
    }
  };

  for (let x = 0; x < GRID_SIZE; x++) trySeed(x, 0);
  for (let y = 0; y < 34; y++) {
    trySeed(0, y);
    trySeed(GRID_SIZE - 1, y);
  }

  let head = 0;
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1]
  ];

  while (head < queue.length) {
    const idx = queue[head++];
    const x = idx % GRID_SIZE;
    const y = Math.floor(idx / GRID_SIZE);
    const curr = pixels[idx];

    for (const [dx, dy] of dirs) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || nx >= GRID_SIZE || ny < 0 || ny >= GRID_SIZE) continue;
      const nIdx = ny * GRID_SIZE + nx;
      if (isBg[nIdx] || inProtectedCore(nx, ny)) continue;

      const next = pixels[nIdx];
      const stepDist = colorDist(curr, next);
      const refDist = Math.min(...bgRefs.map((ref) => colorDist(next, ref)));
      if (stepDist < 36 && refDist < 120) {
        isBg[nIdx] = 1;
        queue.push(nIdx);
      }
    }
  }

  // Remove isolated single-pixel noise speckles surrounded by background
  for (let y = 1; y < GRID_SIZE - 1; y++) {
    for (let x = 1; x < GRID_SIZE - 1; x++) {
      const idx = y * GRID_SIZE + x;
      if (isBg[idx]) continue;
      const bgNeighbors =
        isBg[idx - 1] + isBg[idx + 1] + isBg[idx - GRID_SIZE] + isBg[idx + GRID_SIZE];
      if (bgNeighbors >= 3) isBg[idx] = 1;
    }
  }

  const fgLums = [];
  for (let i = 0; i < pixels.length; i++) {
    if (!isBg[i]) fgLums.push(pixels[i].lum);
  }
  fgLums.sort((a, b) => a - b);

  const low = fgLums[Math.floor(fgLums.length * 0.04)] ?? 20;
  const high = fgLums[Math.floor(fgLums.length * 0.96)] ?? 235;
  const span = Math.max(1, high - low);

  const grid = Array.from({ length: GRID_SIZE }, () => new Array(GRID_SIZE).fill(0));
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const idx = y * GRID_SIZE + x;
      if (isBg[idx]) {
        grid[y][x] = 0;
        continue;
      }
      const norm = Math.max(0, Math.min(1, (pixels[idx].lum - low) / span));
      const curved = Math.pow(norm, 0.92);
      // 1 = brightest highlight, 7 = darkest shadow
      const shade = 1 + Math.min(6, Math.floor((1 - curved) * 7));
      grid[y][x] = shade;
    }
  }

  return grid;
}

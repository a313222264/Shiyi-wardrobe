import { Jimp } from 'jimp';

function colorDistance(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * 免费本地纯色/浅色背景透明化（四边 BFS 泛洪 + 边缘羽化）
 * 仅清除与图片四条外边界相连的背景像素，保护衣物内部白色/浅色图案不被误抠。
 */
export async function removeSolidBackground(inputBuf: Buffer): Promise<Buffer> {
  const img = await Jimp.read(inputBuf);
  const { width, height, data } = img.bitmap;
  if (width < 2 || height < 2) {
    return img.getBuffer('image/png');
  }

  // 采样四角均值作为背景主色
  const corners: [number, number][] = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1]
  ];
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  for (const [cx, cy] of corners) {
    const idx = (cy * width + cx) * 4;
    sumR += data[idx] ?? 255;
    sumG += data[idx + 1] ?? 255;
    sumB += data[idx + 2] ?? 255;
  }
  const bgR = sumR / 4;
  const bgG = sumG / 4;
  const bgB = sumB / 4;

  const hardThreshold = 42;
  const softThreshold = 74;
  const total = width * height;
  const visited = new Uint8Array(total);
  const bgMask = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const enqueueIfBg = (x: number, y: number): void => {
    const pos = y * width + x;
    if (visited[pos]) return;
    visited[pos] = 1;
    const idx = pos * 4;
    const dist = colorDistance(data[idx] ?? 0, data[idx + 1] ?? 0, data[idx + 2] ?? 0, bgR, bgG, bgB);
    if (dist <= hardThreshold) {
      bgMask[pos] = 1;
      queue[tail] = pos;
      tail += 1;
    }
  };

  for (let x = 0; x < width; x += 1) {
    enqueueIfBg(x, 0);
    enqueueIfBg(x, height - 1);
  }
  for (let y = 0; y < height; y += 1) {
    enqueueIfBg(0, y);
    enqueueIfBg(width - 1, y);
  }

  while (head < tail) {
    const pos = queue[head] ?? 0;
    head += 1;
    const x = pos % width;
    const y = (pos - x) / width;
    if (x > 0) enqueueIfBg(x - 1, y);
    if (x + 1 < width) enqueueIfBg(x + 1, y);
    if (y > 0) enqueueIfBg(x, y - 1);
    if (y + 1 < height) enqueueIfBg(x, y + 1);
  }

  // 清除背景透明通道 + 1px 邻域羽化抗锯齿
  for (let pos = 0; pos < total; pos += 1) {
    const idx = pos * 4;
    if (bgMask[pos]) {
      data[idx + 3] = 0;
      continue;
    }
    const x = pos % width;
    const y = (pos - x) / width;
    const touchesBg =
      (x > 0 && bgMask[pos - 1] === 1) ||
      (x + 1 < width && bgMask[pos + 1] === 1) ||
      (y > 0 && bgMask[pos - width] === 1) ||
      (y + 1 < height && bgMask[pos + width] === 1);
    if (touchesBg) {
      const dist = colorDistance(data[idx] ?? 0, data[idx + 1] ?? 0, data[idx + 2] ?? 0, bgR, bgG, bgB);
      if (dist < softThreshold) {
        const ratio = Math.max(0, (dist - hardThreshold) / (softThreshold - hardThreshold));
        data[idx + 3] = Math.round((data[idx + 3] ?? 255) * ratio);
      }
    }
  }

  return img.getBuffer('image/png');
}

import { uploadBase64Image } from '../api/client';
import { isOfflineMode } from '../api/storage-adapter';
import { refineAlphaMask } from './cutout-refine';
import { resolveImageUrl } from './media';

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('抠图结果编码失败'));
      }
    };
    reader.onerror = () => reject(new Error('读取抠图结果失败'));
    reader.readAsDataURL(blob);
  });
}

/**
 * 纯前端离线兜底：Canvas 四边泛洪去除纯白/纯色背景（0 网络依赖、0.1 秒完成）。
 */
export async function runFastCanvasCutout(imageUrl: string): Promise<string> {
  const resolved = resolveImageUrl(imageUrl);
  const absUrl =
    resolved.startsWith('http') || resolved.startsWith('data:') || resolved.startsWith('blob:')
      ? resolved
      : new URL(resolved, window.location.origin).toString();
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('读取图片失败'));
    el.src = absUrl;
  });
  const maxDim = isOfflineMode() ? 640 : 1200;
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return imageUrl;
  ctx.drawImage(img, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const corners: [number, number][] = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]];
  let bgR = 0; let bgG = 0; let bgB = 0;
  for (const [cx, cy] of corners) {
    const idx = (cy * w + cx) * 4;
    bgR += (d[idx] ?? 255) / 4; bgG += (d[idx + 1] ?? 255) / 4; bgB += (d[idx + 2] ?? 255) / 4;
  }
  const visited = new Uint8Array(w * h);
  const q = new Int32Array(w * h);
  let head = 0; let tail = 0;
  const tryPush = (x: number, y: number): void => {
    const p = y * w + x;
    if (visited[p]) return;
    visited[p] = 1;
    const i = p * 4;
    const dist = Math.hypot((d[i] ?? 0) - bgR, (d[i + 1] ?? 0) - bgG, (d[i + 2] ?? 0) - bgB);
    if (dist <= 44) { d[i + 3] = 0; q[tail] = p; tail += 1; }
  };
  for (let x = 0; x < w; x += 1) { tryPush(x, 0); tryPush(x, h - 1); }
  for (let y = 0; y < h; y += 1) { tryPush(0, y); tryPush(w - 1, y); }
  while (head < tail) {
    const p = q[head] ?? 0; head += 1;
    const x = p % w; const y = (p - x) / w;
    if (x > 0) tryPush(x - 1, y); if (x + 1 < w) tryPush(x + 1, y);
    if (y > 0) tryPush(x, y - 1); if (y + 1 < h) tryPush(x, y + 1);
  }
  ctx.putImageData(imgData, 0, 0);
  const out = c.toDataURL('image/png');
  return isOfflineMode() ? out : uploadBase64Image(out, 'fast-cutout.png');
}

/**
 * 本地开源语义分割 AI 抠图（@imgly/background-removal，ONNX WebAssembly）。
 * 首次使用会自动拉取量化分割模型（isnet_quint8）并缓存到浏览器，
 * 后续可离线秒级抠除复杂室内/生活照背景。
 */
export async function runLocalOpenSourceCutout(
  imageUrl: string,
  onProgress?: (text: string) => void
): Promise<string> {
  if (typeof window === 'undefined' || typeof FileReader === 'undefined') {
    throw new Error('当前运行环境不支持本地 AI 语义抠图');
  }

  onProgress?.('正在加载本地开源 AI 抠图模型（首次需数秒缓存）…');
  const { removeBackground } = await import('@imgly/background-removal');
  const resolved = resolveImageUrl(imageUrl);
  const absUrl = resolved.startsWith('http') || resolved.startsWith('data:') || resolved.startsWith('blob:')
    ? resolved
    : new URL(resolved, window.location.origin).toString();
  const imgResp = await fetch(absUrl);
  if (!imgResp.ok) {
    throw new Error(`读取原图失败 (${imgResp.status})`);
  }
  const inputBlob = await imgResp.blob();

  const resultBlob = await removeBackground(inputBlob, {
    model: 'isnet_quint8',
    output: { format: 'image/png', quality: 0.9 },
    progress: (key: string, current: number, total: number) => {
      if (total > 0) {
        const pct = Math.min(100, Math.round((current / total) * 100));
        if (key.includes('fetch')) {
          onProgress?.(`正在缓存本地开源 AI 抠图模型 ${pct}%…`);
        } else {
          onProgress?.(`AI 语义抠图推理中 ${pct}%…`);
        }
      }
    }
  });

function refineAndResizePng(dataUrl: string, maxDim: number): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * scale));
      c.height = Math.max(1, Math.round(img.height * scale));
      const ctx = c.getContext('2d');
      if (!ctx) { resolve(dataUrl); return; }
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const imgData = ctx.getImageData(0, 0, c.width, c.height);
      refineAlphaMask(imgData.data, c.width, c.height);
      ctx.putImageData(imgData, 0, 0);
      resolve(c.toDataURL('image/png'));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

  const rawDataUrl = await blobToDataUrl(resultBlob);
  onProgress?.('正在精修边缘去毛边…');
  const refinedUrl = await refineAndResizePng(rawDataUrl, isOfflineMode() ? 640 : 1200);
  if (isOfflineMode()) {
    return refinedUrl;
  }
  onProgress?.('正在保存透明底抠图…');
  return uploadBase64Image(refinedUrl, 'ai-cutout.png');
}

import { uploadBase64Image } from '../api/client';
import { isOfflineMode } from '../api/storage-adapter';
import { refineAlphaMask } from './cutout-refine';
import { resolveImageUrl } from './media';

const CLOTHING_LABELS = new Set([
  'Upper-clothes',
  'Skirt',
  'Pants',
  'Dress',
  'Belt',
  'Left-shoe',
  'Right-shoe',
  'Bag',
  'Scarf',
  'Hat',
  'Sunglasses'
]);

export function isClothingLabel(label: string): boolean {
  return CLOTHING_LABELS.has(label);
}

export interface RawSegmentMask {
  label: string;
  data: Uint8Array | Uint8ClampedArray;
}

export function mergeClothingMasks(segments: RawSegmentMask[], pixelCount: number): Uint8Array {
  const combined = new Uint8Array(pixelCount);
  for (const seg of segments) {
    if (!isClothingLabel(seg.label)) continue;
    const len = Math.min(pixelCount, seg.data.length);
    for (let i = 0; i < len; i += 1) {
      const val = seg.data[i] ?? 0;
      if (val > (combined[i] ?? 0)) {
        combined[i] = val;
      }
    }
  }
  return combined;
}

type SegmenterFn = (
  input: string
) => Promise<{ label: string; mask: { width: number; height: number; data: Uint8Array | Uint8ClampedArray } }[]>;

let cachedSegmenter: Promise<SegmenterFn> | null = null;

async function getClothingSegmenter(onProgress?: (text: string) => void): Promise<SegmenterFn> {
  if (!cachedSegmenter) {
    cachedSegmenter = (async () => {
      const { pipeline, env } = await import('@huggingface/transformers');
      env.allowLocalModels = true;
      env.allowRemoteModels = false;
      env.localModelPath = '/static/models/';
      if (env.backends?.onnx?.wasm) {
        env.backends.onnx.wasm.wasmPaths = '/static/ort/';
      }
      const seg = await pipeline('image-segmentation', 'Xenova/segformer_b2_clothes', {
        dtype: 'q8',
        progress_callback: (info: { status?: string; progress?: number }) => {
          if (info.status === 'progress' && typeof info.progress === 'number') {
            onProgress?.(`正在加载内置衣物分割模型 ${Math.round(info.progress)}%…`);
          }
        }
      });
      return seg as unknown as SegmenterFn;
    })();
  }
  try {
    return await cachedSegmenter;
  } catch (err) {
    cachedSegmenter = null;
    throw err;
  }
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('加载原图失败'));
    img.src = src;
  });
}

/**
 * 开源 AI「去人只留衣」：运行 SegFormer B2 服饰 18 类像素级分割，
 * 自动剔除背景、头发、人脸与四肢皮肤，仅保留衣物并居中裁剪导出透明 PNG。
 */
export async function extractClothingOnly(
  imageUrl: string,
  onProgress?: (text: string) => void
): Promise<string> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    throw new Error('当前环境不支持浏览器端衣物语义分割');
  }
  onProgress?.('正在加载开源衣物分割模型（首次需数秒缓存）…');
  const segmenter = await getClothingSegmenter(onProgress);

  const resolved = resolveImageUrl(imageUrl);
  const absUrl =
    resolved.startsWith('http') || resolved.startsWith('data:') || resolved.startsWith('blob:')
      ? resolved
      : new URL(resolved, window.location.origin).toString();

  onProgress?.('AI 正在分离人物与衣物…');
  const rawResults = await segmenter(absUrl);
  const firstMask = rawResults[0]?.mask;
  if (!firstMask) throw new Error('未能识别出画面主体');

  const mw = firstMask.width;
  const mh = firstMask.height;
  const combined = mergeClothingMasks(
    rawResults.map((r) => ({ label: r.label, data: r.mask.data })),
    mw * mh
  );

  const img = await loadHtmlImage(absUrl);
  const canvas = document.createElement('canvas');
  canvas.width = mw;
  canvas.height = mh;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法创建画布上下文');

  ctx.drawImage(img, 0, 0, mw, mh);
  const imgData = ctx.getImageData(0, 0, mw, mh);
  const px = imgData.data;

  let minX = mw;
  let minY = mh;
  let maxX = 0;
  let maxY = 0;
  let kept = 0;
  for (let i = 0; i < mw * mh; i += 1) {
    const alpha = combined[i] ?? 0;
    px[i * 4 + 3] = alpha > 127 ? 255 : 0;
    if (alpha > 127) {
      kept += 1;
      const x = i % mw;
      const y = (i - x) / mw;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  if (kept === 0) throw new Error('未检测到衣物区域，建议使用手动橡皮擦微调');
  refineAlphaMask(px, mw, mh);
  ctx.putImageData(imgData, 0, 0);

  // 紧凑居中裁剪衣物区域（保留 4% 呼吸留白）
  const pad = Math.round(Math.max(maxX - minX, maxY - minY) * 0.04);
  const sx = Math.max(0, minX - pad);
  const sy = Math.max(0, minY - pad);
  const sw = Math.min(mw - sx, maxX - minX + 1 + pad * 2);
  const sh = Math.min(mh - sy, maxY - minY + 1 + pad * 2);

  const maxOut = isOfflineMode() ? 640 : 1200;
  const outScale = Math.min(1, maxOut / Math.max(sw, sh));
  const out = document.createElement('canvas');
  out.width = Math.max(1, Math.round(sw * outScale));
  out.height = Math.max(1, Math.round(sh * outScale));
  const outCtx = out.getContext('2d');
  if (!outCtx) throw new Error('无法导出裁剪画布');
  outCtx.drawImage(canvas, sx, sy, sw, sh, 0, 0, out.width, out.height);

  const dataUrl = out.toDataURL('image/png');
  if (isOfflineMode()) return dataUrl;
  onProgress?.('正在保存去人后的衣物透明图…');
  return uploadBase64Image(dataUrl, 'clothes-only.png');
}

import { OCCASION_LABELS, type OotdLog, type WardrobeItem } from '../types/models';
import type { CanvasItemState } from '../stores/canvas';
import { resolveItemImage } from './media';

export interface MonthlyPosterCell {
  date: string;
  dayLabel: string;
  occasionLabel: string;
  imageUrl: string;
  mood: string;
}

export function buildMonthlyPosterCells(
  logs: OotdLog[],
  wardrobe: WardrobeItem[]
): MonthlyPosterCell[] {
  const byId = new Map(wardrobe.map((w) => [w.id, w]));
  const sorted = [...logs].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return sorted.slice(0, 9).map((log) => {
    const firstItem = log.itemIds.map((id) => byId.get(id)).find((w): w is WardrobeItem => Boolean(w));
    return {
      date: log.date,
      dayLabel: log.date.slice(5),
      occasionLabel: OCCASION_LABELS[log.occasion] ?? '日常',
      imageUrl: firstItem ? resolveItemImage(firstItem) : '',
      mood: log.mood ?? ''
    };
  });
}

function loadImg(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function renderOutfitPoster(params: {
  title: string;
  subtitle: string;
  backgroundColor: string;
  canvasItems: CanvasItemState[];
  wardrobe: WardrobeItem[];
}): Promise<string> {
  const W = 1080;
  const H = 1440;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('画布初始化失败');

  ctx.fillStyle = '#FBF8F3';
  ctx.fillRect(0, 0, W, H);

  // 顶部杂志头
  ctx.fillStyle = '#332C28';
  ctx.font = '600 44px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText(params.title || '今日灵感穿搭', 72, 118);
  ctx.fillStyle = '#7D736B';
  ctx.font = '400 26px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText(params.subtitle, 72, 164);

  // 搭配画布主卡片
  const stageX = 64;
  const stageY = 210;
  const stageW = W - 128;
  const stageH = 960;
  ctx.save();
  drawRoundedRect(ctx, stageX, stageY, stageW, stageH, 36);
  ctx.fillStyle = params.backgroundColor || '#FFFFFF';
  ctx.fill();
  ctx.clip();

  const byId = new Map(params.wardrobe.map((w) => [w.id, w]));
  const sorted = [...params.canvasItems].sort((a, b) => a.zIndex - b.zIndex);
  let totalValue = 0;
  for (const layer of sorted) {
    const item = byId.get(layer.itemId);
    if (!item) continue;
    totalValue += item.price;
    const img = await loadImg(resolveItemImage(item));
    if (!img) continue;
    const cx = stageX + (layer.x / 100) * stageW;
    const cy = stageY + (layer.y / 100) * stageH;
    const baseSize = 320 * layer.scale;
    const aspect = img.width / Math.max(1, img.height);
    const drawW = aspect >= 1 ? baseSize : baseSize * aspect;
    const drawH = aspect >= 1 ? baseSize / aspect : baseSize;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((layer.rotation * Math.PI) / 180);
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  }
  ctx.restore();

  // 底部信息与杂志角标
  ctx.fillStyle = '#332C28';
  ctx.font = '600 30px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText(`共 ${sorted.length} 件单品 · 穿搭总价 ¥${Math.round(totalValue)}`, 72, 1255);
  ctx.fillStyle = '#B0A69D';
  ctx.font = '400 24px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText('SHIYI LOOKBOOK · 拾衣电子衣橱', 72, 1345);
  return canvas.toDataURL('image/png');
}

export async function renderMonthlyPoster(params: {
  monthLabel: string;
  totalCount: number;
  cells: MonthlyPosterCell[];
}): Promise<string> {
  const W = 1080;
  const H = 1440;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('画布初始化失败');

  ctx.fillStyle = '#FBF8F3';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#332C28';
  ctx.font = '600 46px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText(`${params.monthLabel} 穿搭复盘`, 72, 118);
  ctx.fillStyle = '#7D736B';
  ctx.font = '400 26px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText(`本月共记录 ${params.totalCount} 套 OOTD · 精选九宫格`, 72, 164);

  const gap = 24;
  const padX = 64;
  const startY = 216;
  const cellW = Math.floor((W - padX * 2 - gap * 2) / 3);
  const cellH = 330;

  for (let i = 0; i < 9; i += 1) {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = padX + col * (cellW + gap);
    const y = startY + row * (cellH + gap);
    const cell = params.cells[i];

    ctx.save();
    drawRoundedRect(ctx, x, y, cellW, cellH, 24);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.clip();

    if (cell) {
      const img = await loadImg(cell.imageUrl);
      if (img) {
        const boxH = cellH - 72;
        const scale = Math.min((cellW - 24) / img.width, (boxH - 16) / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, x + (cellW - dw) / 2, y + 12 + (boxH - dh) / 2, dw, dh);
      }
      ctx.fillStyle = '#332C28';
      ctx.font = '600 22px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.fillText(`${cell.dayLabel} · ${cell.occasionLabel}`, x + 18, y + cellH - 22);
    } else {
      ctx.fillStyle = '#EDE4D8';
      ctx.fillRect(x, y, cellW, cellH);
    }
    ctx.restore();
  }

  ctx.fillStyle = '#B0A69D';
  ctx.font = '400 24px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText('SHIYI OOTD JOURNAL · 拾衣电子衣橱', 72, 1365);
  return canvas.toDataURL('image/png');
}

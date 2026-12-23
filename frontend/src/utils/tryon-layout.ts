import type { Category } from '../types/models';

export type TryonBodyType =
  | 'slim'
  | 'hourglass'
  | 'pear'
  | 'apple'
  | 'rectangle'
  | 'inverted_triangle'
  | 'curvy';

export interface TryonBodyOption {
  value: TryonBodyType;
  label: string;
  topWidthScale: number;
  bottomWidthScale: number;
  heightScale: number;
}

export interface TryonOverlayAdjust {
  scale?: number;
  offsetY?: number;
  widthScale?: number;
}

export interface TryonOverlayBox {
  topPct: number;
  leftPct: number;
  widthPct: number;
  heightPct: number;
  zIndex: number;
}

export const TRYON_BODY_TYPES: TryonBodyOption[] = [
  { value: 'slim', label: '纤细骨感', topWidthScale: 0.88, bottomWidthScale: 0.86, heightScale: 1.02 },
  { value: 'hourglass', label: '沙漏匀称', topWidthScale: 0.98, bottomWidthScale: 1.0, heightScale: 1.0 },
  { value: 'pear', label: '梨形身材', topWidthScale: 0.92, bottomWidthScale: 1.14, heightScale: 1.0 },
  { value: 'apple', label: '苹果身材', topWidthScale: 1.12, bottomWidthScale: 0.96, heightScale: 0.98 },
  { value: 'rectangle', label: 'H型直筒', topWidthScale: 0.96, bottomWidthScale: 0.96, heightScale: 1.0 },
  { value: 'inverted_triangle', label: '倒三角宽肩', topWidthScale: 1.14, bottomWidthScale: 0.92, heightScale: 1.0 },
  { value: 'curvy', label: '丰满微胖', topWidthScale: 1.16, bottomWidthScale: 1.16, heightScale: 0.98 }
];

const BASE_BOX: Record<Category, TryonOverlayBox> = {
  top: { topPct: 24, leftPct: 50, widthPct: 42, heightPct: 27, zIndex: 3 },
  outerwear: { topPct: 23, leftPct: 50, widthPct: 48, heightPct: 33, zIndex: 4 },
  bottom: { topPct: 49, leftPct: 50, widthPct: 38, heightPct: 36, zIndex: 2 },
  dress: { topPct: 24, leftPct: 50, widthPct: 44, heightPct: 52, zIndex: 3 },
  shoes: { topPct: 83, leftPct: 50, widthPct: 26, heightPct: 12, zIndex: 2 },
  bag: { topPct: 46, leftPct: 76, widthPct: 22, heightPct: 18, zIndex: 5 },
  accessory: { topPct: 18, leftPct: 50, widthPct: 20, heightPct: 12, zIndex: 6 }
};

export function getTryonBodyOption(bodyType: string | null | undefined): TryonBodyOption {
  return TRYON_BODY_TYPES.find((b) => b.value === bodyType) ?? TRYON_BODY_TYPES[1]!;
}

/**
 * 根据衣物品类、所选体型及用户微调参数，计算试穿叠加图在全身照上的精准百分比位置与宽高。
 */
export function computeTryonOverlayBox(
  category: Category,
  bodyType: TryonBodyType | string = 'hourglass',
  adjust: TryonOverlayAdjust = {}
): TryonOverlayBox {
  const base = BASE_BOX[category] ?? BASE_BOX.top;
  const body = getTryonBodyOption(bodyType);
  const scale = Math.min(1.5, Math.max(0.6, adjust.scale ?? 1));
  const widthAdj = Math.min(1.4, Math.max(0.7, adjust.widthScale ?? 1));
  const offsetY = Math.min(20, Math.max(-20, adjust.offsetY ?? 0));

  const bodyW =
    category === 'bottom'
      ? body.bottomWidthScale
      : category === 'top' || category === 'outerwear'
        ? body.topWidthScale
        : category === 'dress'
          ? (body.topWidthScale + body.bottomWidthScale) / 2
          : 1;

  const widthPct = Math.round(Math.min(88, Math.max(12, base.widthPct * bodyW * scale * widthAdj)) * 10) / 10;
  const heightPct = Math.round(Math.min(78, Math.max(8, base.heightPct * body.heightScale * scale)) * 10) / 10;
  const topPct = Math.round(Math.min(90, Math.max(4, base.topPct + offsetY)) * 10) / 10;

  return {
    topPct,
    leftPct: base.leftPct,
    widthPct,
    heightPct,
    zIndex: base.zIndex
  };
}

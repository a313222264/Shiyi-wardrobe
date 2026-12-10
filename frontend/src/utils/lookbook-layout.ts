import type { CanvasItemState } from '../stores/canvas';
import type { Category } from '../types/models';

export interface LookbookInputItem {
  itemId: string;
  category: Category;
}

const SLOT_MAP: Record<Category, { x: number; y: number; scale: number; rotation: number; z: number }> = {
  outerwear: { x: 24, y: 38, scale: 1.05, rotation: -4, z: 2 },
  top: { x: 52, y: 27, scale: 1.05, rotation: 0, z: 3 },
  dress: { x: 46, y: 46, scale: 1.25, rotation: 0, z: 3 },
  bottom: { x: 52, y: 61, scale: 1.05, rotation: 0, z: 2 },
  shoes: { x: 52, y: 84, scale: 0.85, rotation: -3, z: 4 },
  bag: { x: 78, y: 54, scale: 0.85, rotation: 5, z: 5 },
  accessory: { x: 78, y: 24, scale: 0.72, rotation: 6, z: 6 }
};

/**
 * 一键杂志风平铺排版：按 7 大女性穿搭品类自动分配不重叠的视觉焦点坐标与层级。
 */
export function computeLookbookLayout(items: LookbookInputItem[]): CanvasItemState[] {
  const counts: Record<string, number> = {};
  return items.map((item) => {
    const slot = SLOT_MAP[item.category] ?? { x: 50, y: 50, scale: 1, rotation: 0, z: 2 };
    const nth = counts[item.category] ?? 0;
    counts[item.category] = nth + 1;
    const dx = nth === 0 ? 0 : (nth % 2 === 1 ? 10 : -10);
    const dy = nth * 6;
    return {
      itemId: item.itemId,
      x: Math.min(88, Math.max(12, slot.x + dx)),
      y: Math.min(88, Math.max(12, slot.y + dy)),
      scale: slot.scale,
      rotation: slot.rotation,
      zIndex: slot.z + nth
    };
  });
}

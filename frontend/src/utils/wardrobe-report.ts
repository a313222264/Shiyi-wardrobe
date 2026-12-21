import { CATEGORY_LABELS, type Category, type WardrobeItem } from '../types/models';
import { matchColorHex } from './format';

export interface ColorStat {
  color: string;
  hex: string;
  count: number;
  percentage: number;
}

export interface CategorySpendStat {
  category: Category;
  label: string;
  count: number;
  totalValue: number;
  percentage: number;
}

export interface WardrobeReport {
  totalCount: number;
  totalValue: number;
  averageCpw: number;
  idleCount: number;
  paybackRate: number;
  colorStats: ColorStat[];
  categoryStats: CategorySpendStat[];
  bestValueTop: WardrobeItem[];
  priciestIdleTop: WardrobeItem[];
}

export function buildWardrobeReport(items: WardrobeItem[]): WardrobeReport {
  const totalCount = items.length;
  const totalValue = Math.round(items.reduce((sum, i) => sum + i.price, 0) * 100) / 100;
  const averageCpw =
    totalCount === 0
      ? 0
      : Math.round((items.reduce((sum, i) => sum + i.cpw, 0) / totalCount) * 100) / 100;
  const idleCount = items.filter((i) => i.isIdle).length;
  const paybackCount = items.filter((i) => i.wearCount >= 3).length;
  const paybackRate = totalCount === 0 ? 0 : Math.round((paybackCount / totalCount) * 100);

  // 色系聚合（最多前 6 组 + 其他）
  const colorMap = new Map<string, { count: number; hex: string }>();
  for (const item of items) {
    const key = (item.color || '其他').trim();
    const prev = colorMap.get(key);
    if (prev) {
      prev.count += 1;
    } else {
      colorMap.set(key, { count: 1, hex: item.colorHex || matchColorHex(key) });
    }
  }
  const sortedColors = Array.from(colorMap.entries())
    .map(([color, info]) => ({
      color,
      hex: info.hex,
      count: info.count,
      percentage: totalCount === 0 ? 0 : Math.round((info.count / totalCount) * 100)
    }))
    .sort((a, b) => b.count - a.count);

  let colorStats = sortedColors;
  if (sortedColors.length > 6) {
    const head = sortedColors.slice(0, 6);
    const restCount = sortedColors.slice(6).reduce((s, c) => s + c.count, 0);
    head.push({
      color: '其他色系',
      hex: '#D4CEC6',
      count: restCount,
      percentage: Math.round((restCount / totalCount) * 100)
    });
    colorStats = head;
  }

  // 品类花费聚合
  const catMap = new Map<Category, { count: number; totalValue: number }>();
  for (const item of items) {
    const prev = catMap.get(item.category);
    if (prev) {
      prev.count += 1;
      prev.totalValue = Math.round((prev.totalValue + item.price) * 100) / 100;
    } else {
      catMap.set(item.category, { count: 1, totalValue: item.price });
    }
  }
  const categoryStats: CategorySpendStat[] = Array.from(catMap.entries())
    .map(([category, info]) => ({
      category,
      label: CATEGORY_LABELS[category],
      count: info.count,
      totalValue: info.totalValue,
      percentage: totalValue <= 0 ? 0 : Math.round((info.totalValue / totalValue) * 100)
    }))
    .sort((a, b) => b.totalValue - a.totalValue || b.count - a.count);

  const bestValueTop = [...items]
    .filter((i) => i.price > 0 && i.wearCount > 0)
    .sort((a, b) => a.cpw - b.cpw)
    .slice(0, 3);

  const priciestIdleTop = [...items]
    .filter((i) => i.isIdle && i.price > 0)
    .sort((a, b) => b.price - a.price)
    .slice(0, 3);

  return {
    totalCount,
    totalValue,
    averageCpw,
    idleCount,
    paybackRate,
    colorStats,
    categoryStats,
    bestValueTop,
    priciestIdleTop
  };
}

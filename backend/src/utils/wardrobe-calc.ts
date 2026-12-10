import type { Category, Occasion, Season, WardrobeItem } from '../types.js';

export interface WardrobeRow {
  id: string;
  name: string;
  category: string;
  sub_category: string | null;
  color: string;
  color_hex: string | null;
  seasons: string;
  occasions: string;
  brand: string | null;
  price: number;
  purchased_at: string | null;
  original_image_url: string;
  cutout_image_url: string | null;
  wear_count: number;
  last_worn_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export function computeCpw(price: number, wearCount: number): number {
  if (price <= 0) return 0;
  const divisor = Math.max(wearCount, 1);
  return Math.round((price / divisor) * 100) / 100;
}

export function computeIsIdle(wearCount: number, lastWornAt: string | null, now: Date): boolean {
  if (wearCount === 0 || !lastWornAt) return true;
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const parts = lastWornAt.split('-').map(Number);
  const y = parts[0] ?? 1970;
  const m = (parts[1] ?? 1) - 1;
  const d = parts[2] ?? 1;
  const lastUtc = Date.UTC(y, m, d);
  const diffDays = Math.floor((todayUtc - lastUtc) / (24 * 60 * 60 * 1000));
  return diffDays > 90;
}

export function hydrateWardrobeItem(row: WardrobeRow, now: Date): WardrobeItem {
  const seasons = JSON.parse(row.seasons) as Season[];
  const occasions = JSON.parse(row.occasions) as Occasion[];
  return {
    id: row.id,
    name: row.name,
    category: row.category as Category,
    subCategory: row.sub_category,
    color: row.color,
    colorHex: row.color_hex,
    seasons,
    occasions,
    brand: row.brand,
    price: row.price,
    purchasedAt: row.purchased_at,
    originalImageUrl: row.original_image_url,
    cutoutImageUrl: row.cutout_image_url,
    wearCount: row.wear_count,
    lastWornAt: row.last_worn_at,
    notes: row.notes,
    cpw: computeCpw(row.price, row.wear_count),
    isIdle: computeIsIdle(row.wear_count, row.last_worn_at, now),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

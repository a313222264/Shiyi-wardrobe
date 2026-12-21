import type { Category, Outfit, WardrobeItem } from '../types/models';
import { localId } from './format';

export interface TripPackingList {
  id: string;
  title: string;
  days: number;
  outfitIds: string[];
  packedItemIds: string[];
  createdAt: string;
}

const STORAGE_KEY = 'shiyi.packing.v1';

const CATEGORY_ORDER: Category[] = [
  'top',
  'bottom',
  'dress',
  'outerwear',
  'shoes',
  'bag',
  'accessory'
];

function readRaw(): string {
  try {
    if (typeof uni !== 'undefined' && typeof uni.getStorageSync === 'function') {
      return (uni.getStorageSync(STORAGE_KEY) as string) || '';
    }
  } catch {
    // ignore
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(STORAGE_KEY) ?? '';
    }
  } catch {
    // ignore
  }
  return '';
}

function writeRaw(json: string): void {
  try {
    if (typeof uni !== 'undefined' && typeof uni.setStorageSync === 'function') {
      uni.setStorageSync(STORAGE_KEY, json);
    }
  } catch {
    // ignore
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, json);
    }
  } catch {
    // ignore
  }
}

export function loadPackingTrips(): TripPackingList[] {
  const raw = readRaw();
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as TripPackingList[]) : [];
  } catch {
    return [];
  }
}

function savePackingTrips(trips: TripPackingList[]): void {
  writeRaw(JSON.stringify(trips));
}

export function createPackingTrip(
  title: string,
  days: number,
  outfitIds: string[]
): TripPackingList {
  const trip: TripPackingList = {
    id: localId('trip'),
    title: title.trim() || '出行打包清单',
    days: Math.max(1, Math.min(30, Math.floor(days) || 1)),
    outfitIds: Array.from(new Set(outfitIds)),
    packedItemIds: [],
    createdAt: new Date().toISOString()
  };
  const all = loadPackingTrips();
  all.unshift(trip);
  savePackingTrips(all);
  return trip;
}

export function deletePackingTrip(tripId: string): void {
  savePackingTrips(loadPackingTrips().filter((t) => t.id !== tripId));
}

export function togglePackedItem(tripId: string, itemId: string): TripPackingList | null {
  const all = loadPackingTrips();
  const target = all.find((t) => t.id === tripId);
  if (!target) return null;
  if (target.packedItemIds.includes(itemId)) {
    target.packedItemIds = target.packedItemIds.filter((id) => id !== itemId);
  } else {
    target.packedItemIds = [...target.packedItemIds, itemId];
  }
  savePackingTrips(all);
  return target;
}

/**
 * 汇总所选多套搭配方案中的所有单品，自动按 ID 去重并按品类顺序排列。
 */
export function buildPackingItems(
  outfits: Outfit[],
  selectedOutfitIds: string[],
  wardrobe: WardrobeItem[]
): WardrobeItem[] {
  const outfitSet = new Set(selectedOutfitIds);
  const itemIds = new Set<string>();
  for (const outfit of outfits) {
    if (!outfitSet.has(outfit.id)) continue;
    for (const c of outfit.canvasItems) {
      itemIds.add(c.itemId);
    }
  }
  const byId = new Map(wardrobe.map((w) => [w.id, w]));
  const result: WardrobeItem[] = [];
  for (const id of itemIds) {
    const found = byId.get(id);
    if (found) result.push(found);
  }
  return result.sort(
    (a, b) => CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category)
  );
}

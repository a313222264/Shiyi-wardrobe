import type { Category, WardrobeCreateInput } from '../types/models';
import { localId, matchColorHex } from './format';

export interface WishlistItem {
  id: string;
  name: string;
  category: Category;
  color: string;
  price: number;
  imageUrl: string;
  cutoutImageUrl: string | null;
  createdAt: string;
}

export interface WishlistCreateInput {
  name: string;
  category: Category;
  color: string;
  price: number;
  imageUrl: string;
  cutoutImageUrl: string | null;
}

const STORAGE_KEY = 'shiyi.wishlist.v1';
const PENDING_WISHLIST_TRY_KEY = 'shiyi.wishlist.try.v1';

function readKey(key: string): string {
  try {
    if (typeof uni !== 'undefined' && typeof uni.getStorageSync === 'function') {
      return (uni.getStorageSync(key) as string) || '';
    }
  } catch {
    // ignore
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(key) ?? '';
    }
  } catch {
    // ignore
  }
  return '';
}

function writeKey(key: string, value: string): void {
  try {
    if (typeof uni !== 'undefined' && typeof uni.setStorageSync === 'function') {
      uni.setStorageSync(key, value);
    }
  } catch {
    // ignore
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // ignore
  }
}

export function loadWishlist(): WishlistItem[] {
  const raw = readKey(STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as WishlistItem[]) : [];
  } catch {
    return [];
  }
}

export function addWishlistItem(input: WishlistCreateInput): WishlistItem {
  const item: WishlistItem = {
    id: localId('wish'),
    name: input.name.trim() || '心仪单品',
    category: input.category,
    color: input.color.trim() || '奶油白',
    price: Math.max(0, Number(input.price) || 0),
    imageUrl: input.imageUrl,
    cutoutImageUrl: input.cutoutImageUrl,
    createdAt: new Date().toISOString()
  };
  const all = loadWishlist();
  all.unshift(item);
  writeKey(STORAGE_KEY, JSON.stringify(all));
  return item;
}

export function removeWishlistItem(id: string): void {
  writeKey(STORAGE_KEY, JSON.stringify(loadWishlist().filter((w) => w.id !== id)));
}

export function toWardrobePayload(item: WishlistItem): WardrobeCreateInput {
  return {
    name: item.name,
    category: item.category,
    color: item.color,
    colorHex: matchColorHex(item.color),
    seasons: ['spring', 'autumn'],
    occasions: ['commute', 'casual'],
    price: item.price,
    originalImageUrl: item.imageUrl,
    cutoutImageUrl: item.cutoutImageUrl
  };
}

export function queueWishlistTry(item: WishlistItem): void {
  writeKey(PENDING_WISHLIST_TRY_KEY, JSON.stringify(item));
}

export function takePendingWishlistTry(): WishlistItem | null {
  const raw = readKey(PENDING_WISHLIST_TRY_KEY);
  if (!raw) return null;
  writeKey(PENDING_WISHLIST_TRY_KEY, '');
  try {
    return JSON.parse(raw) as WishlistItem;
  } catch {
    return null;
  }
}

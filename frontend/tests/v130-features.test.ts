import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildPackingItems,
  createPackingTrip,
  loadPackingTrips,
  togglePackedItem
} from '../src/utils/packing-list';
import {
  addWishlistItem,
  loadWishlist,
  removeWishlistItem,
  toWardrobePayload
} from '../src/utils/wishlist-store';
import type { Outfit, WardrobeItem } from '../src/types/models';

const memoryStore = new Map<string, string>();

beforeEach(() => {
  memoryStore.clear();
  (globalThis as unknown as { uni?: unknown }).uni = {
    getStorageSync: (k: string) => memoryStore.get(k) ?? '',
    setStorageSync: (k: string, v: string) => {
      memoryStore.set(k, v);
    }
  };
});

function makeItem(id: string, name: string, category: WardrobeItem['category']): WardrobeItem {
  return {
    id,
    name,
    category,
    subCategory: null,
    color: '奶油白',
    colorHex: '#F7F3EC',
    seasons: ['spring', 'autumn'],
    occasions: ['commute'],
    brand: null,
    price: 200,
    purchasedAt: null,
    originalImageUrl: 'data:image/png;base64,AAA',
    cutoutImageUrl: null,
    wearCount: 0,
    lastWornAt: null,
    notes: null,
    cpw: 200,
    isIdle: true,
    createdAt: '2026-12-21T00:00:00.000Z',
    updatedAt: '2026-12-21T00:00:00.000Z'
  };
}

describe('v1.3.0 features (AC-38 Packing List & AC-39 Wishlist)', () => {
  it('AC-38: deduplicates garments across multiple outfits and tracks packed state', () => {
    const wardrobe = [
      makeItem('top1', '白衬衫', 'top'),
      makeItem('bot1', '直筒裤', 'bottom'),
      makeItem('shoe1', '乐福鞋', 'shoes')
    ];
    const outfits: Outfit[] = [
      {
        id: 'o1',
        name: 'Day 1 通勤',
        occasion: 'commute',
        seasons: ['autumn'],
        backgroundColor: '#FAF8F5',
        showGrid: false,
        canvasItems: [
          { itemId: 'top1', x: 50, y: 30, scale: 1, rotation: 0, zIndex: 1 },
          { itemId: 'bot1', x: 50, y: 70, scale: 1, rotation: 0, zIndex: 2 }
        ],
        missingItemIds: [],
        previewImageUrl: null,
        notes: null,
        createdAt: '2026-12-21T00:00:00.000Z',
        updatedAt: '2026-12-21T00:00:00.000Z'
      },
      {
        id: 'o2',
        name: 'Day 2 逛街',
        occasion: 'casual',
        seasons: ['autumn'],
        backgroundColor: '#FAF8F5',
        showGrid: false,
        canvasItems: [
          { itemId: 'top1', x: 50, y: 30, scale: 1, rotation: 0, zIndex: 1 },
          { itemId: 'shoe1', x: 50, y: 80, scale: 1, rotation: 0, zIndex: 2 }
        ],
        missingItemIds: [],
        previewImageUrl: null,
        notes: null,
        createdAt: '2026-12-21T00:00:00.000Z',
        updatedAt: '2026-12-21T00:00:00.000Z'
      }
    ];

    const list = buildPackingItems(outfits, ['o1', 'o2'], wardrobe);
    // top1 appears in both outfits -> must be deduplicated!
    expect(list.map((i) => i.id)).toEqual(['top1', 'bot1', 'shoe1']);

    const trip = createPackingTrip('杭州出差 3天', 3, ['o1', 'o2']);
    expect(loadPackingTrips()).toHaveLength(1);
    const updated = togglePackedItem(trip.id, 'top1');
    expect(updated?.packedItemIds).toEqual(['top1']);
    const toggledOff = togglePackedItem(trip.id, 'top1');
    expect(toggledOff?.packedItemIds).toEqual([]);
  });

  it('AC-39: manages wishlist CRUD and converts wishlist item to wardrobe create payload', () => {
    const added = addWishlistItem({
      name: '法式羊毛大衣',
      category: 'outerwear',
      color: '燕麦杏',
      price: 899,
      imageUrl: 'data:image/png;base64,WISH',
      cutoutImageUrl: null
    });
    expect(loadWishlist()).toHaveLength(1);
    expect(loadWishlist()[0]?.id).toBe(added.id);

    const payload = toWardrobePayload(added);
    expect(payload.name).toBe('法式羊毛大衣');
    expect(payload.category).toBe('outerwear');
    expect(payload.price).toBe(899);
    expect(payload.originalImageUrl).toBe('data:image/png;base64,WISH');

    removeWishlistItem(added.id);
    expect(loadWishlist()).toHaveLength(0);
  });
});

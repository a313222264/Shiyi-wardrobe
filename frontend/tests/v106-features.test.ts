import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { requestData } from '../src/api/storage-adapter';
import { parsePriceValue } from '../src/utils/format';
import type { WardrobeItem } from '../src/types/models';

const store = new Map<string, string>();
const g = globalThis as Record<string, unknown>;
let origUni: unknown;
let origPlus: unknown;

beforeEach(() => {
  store.clear();
  origUni = g.uni;
  origPlus = g.plus;
  g.plus = {};
  g.uni = {
    getStorageSync: (key: string) => store.get(key) ?? '',
    setStorageSync: (key: string, val: string) => { store.set(key, val); },
    removeStorageSync: (key: string) => { store.delete(key); }
  };
});

afterEach(() => {
  if (origUni === undefined) delete g.uni;
  else g.uni = origUni;
  if (origPlus === undefined) delete g.plus;
  else g.plus = origPlus;
});

describe('AC-23 & AC-24 (Frontend Offline): wearCount editing & Taobao price parser', () => {
  it('AC-23: offline PATCH /api/wardrobe/:id updates wearCount, CPW, isIdle and rejects negative values', async () => {
    const created = await requestData<WardrobeItem>('/api/wardrobe', {
      method: 'POST',
      body: {
        name: '短款蓝衬衫',
        category: 'top',
        color: '雾霾蓝',
        seasons: ['spring', 'summer'],
        occasions: ['commute'],
        price: 200,
        originalImageUrl: 'data:image/png;base64,abc'
      }
    });
    expect(created.wearCount).toBe(0);

    await expect(
      requestData<WardrobeItem>(`/api/wardrobe/${created.id}`, {
        method: 'PATCH',
        body: { wearCount: -2 }
      })
    ).rejects.toThrow('穿着次数');

    const updated = await requestData<WardrobeItem>(`/api/wardrobe/${created.id}`, {
      method: 'PATCH',
      body: { wearCount: 4 }
    });
    expect(updated.wearCount).toBe(4);
    expect(updated.cpw).toBe(50);
    expect(updated.isIdle).toBe(false);
    expect(updated.lastWornAt).toBeTruthy();

    const reset = await requestData<WardrobeItem>(`/api/wardrobe/${created.id}`, {
      method: 'PATCH',
      body: { wearCount: 0 }
    });
    expect(reset.wearCount).toBe(0);
    expect(reset.cpw).toBe(200);
    expect(reset.isIdle).toBe(true);
    expect(reset.lastWornAt).toBeNull();
  });

  it('AC-24: parses Taobao screenshot price strings into clean non-negative numbers', () => {
    expect(parsePriceValue(189)).toBe(189);
    expect(parsePriceValue('¥299.50')).toBe(299.5);
    expect(parsePriceValue('券后￥89.9起')).toBe(89.9);
    expect(parsePriceValue('0')).toBe(0);
    expect(parsePriceValue(-10)).toBeUndefined();
    expect(parsePriceValue('暂无价格')).toBeUndefined();
  });
});

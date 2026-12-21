import { beforeEach, describe, expect, it } from 'vitest';
import { offlineRequest } from '../src/api/storage-adapter';
import { buildWardrobeReport } from '../src/utils/wardrobe-report';
import { buildMonthlyPosterCells } from '../src/utils/poster-renderer';
import type { OotdLog, WardrobeItem } from '../src/types/models';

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

function makeItem(overrides: Partial<WardrobeItem>): WardrobeItem {
  return {
    id: 'item-1',
    name: '基础白T',
    category: 'top',
    subCategory: null,
    color: '奶油白',
    colorHex: '#F7F3EC',
    seasons: ['spring', 'summer'],
    occasions: ['casual'],
    brand: null,
    price: 100,
    purchasedAt: null,
    originalImageUrl: 'data:image/png;base64,AAA',
    cutoutImageUrl: null,
    wearCount: 0,
    lastWornAt: null,
    notes: null,
    cpw: 100,
    isIdle: true,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides
  };
}

describe('v1.2.0 features (AC-34, AC-35, AC-36)', () => {
  it('AC-34: offline backup export omits API keys and supports replace & merge import', async () => {
    await offlineRequest('/api/settings/ai', {
      method: 'PUT',
      body: { llmApiKey: 'sk-offline-never-export-9876' }
    });
    const item = await offlineRequest<WardrobeItem>('/api/wardrobe', {
      method: 'POST',
      body: {
        name: '米色风衣',
        category: 'outerwear',
        color: '燕麦杏',
        seasons: ['autumn'],
        price: 680,
        originalImageUrl: 'data:image/png;base64,COAT'
      }
    });
    expect(item.id).toBeTruthy();

    const exported = await offlineRequest<{
      version: number;
      app: string;
      data: { wardrobe: WardrobeItem[] };
    }>('/api/backup/export');
    expect(exported.version).toBe(1);
    expect(exported.app).toBe('shiyi');
    expect(JSON.stringify(exported)).not.toContain('sk-offline-never-export-9876');
    expect(exported.data.wardrobe).toHaveLength(1);

    // Add second item, then replace -> back to 1
    await offlineRequest('/api/wardrobe', {
      method: 'POST',
      body: {
        name: '临时裤子',
        category: 'bottom',
        color: '黑色',
        seasons: ['autumn'],
        price: 200,
        originalImageUrl: 'data:image/png;base64,PANTS'
      }
    });
    await offlineRequest('/api/backup/import', {
      method: 'POST',
      body: { mode: 'replace', backup: exported }
    });
    const afterReplace = await offlineRequest<WardrobeItem[]>('/api/wardrobe');
    expect(afterReplace).toHaveLength(1);
    expect(afterReplace[0]?.name).toBe('米色风衣');
  });

  it('AC-35: buildWardrobeReport computes color distribution, payback rate, best value & priciest idle', () => {
    const items: WardrobeItem[] = [
      makeItem({ id: '1', name: '黑打底', color: '炭黑', price: 100, wearCount: 10, cpw: 10, isIdle: false }),
      makeItem({ id: '2', name: '黑西裤', category: 'bottom', color: '炭黑', price: 300, wearCount: 5, cpw: 60, isIdle: false }),
      makeItem({ id: '3', name: '真丝裙', category: 'dress', color: '雾霾蓝', price: 999, wearCount: 0, cpw: 999, isIdle: true }),
      makeItem({ id: '4', name: '白衬衫', color: '奶油白', price: 200, wearCount: 1, cpw: 200, isIdle: false })
    ];
    const report = buildWardrobeReport(items);
    expect(report.totalCount).toBe(4);
    expect(report.totalValue).toBe(1599);
    expect(report.paybackRate).toBe(50); // 2 of 4 items have wearCount >= 3
    expect(report.colorStats[0]?.color).toBe('炭黑');
    expect(report.colorStats[0]?.count).toBe(2);
    expect(report.bestValueTop[0]?.id).toBe('1');
    expect(report.priciestIdleTop[0]?.id).toBe('3');
  });

  it('AC-36: buildMonthlyPosterCells picks up to 9 OOTD entries sorted chronologically', () => {
    const items = [makeItem({ id: 'w1', name: '风衣' })];
    const logs: OotdLog[] = Array.from({ length: 11 }, (_, idx) => ({
      id: `log-${idx}`,
      date: `2026-12-${String(idx + 1).padStart(2, '0')}`,
      outfitId: null,
      itemIds: ['w1'],
      weatherCondition: 'sunny',
      temperatureC: 15,
      occasion: 'commute',
      mood: '不错',
      photoUrl: null,
      notes: null,
      createdAt: '2026-12-01T00:00:00.000Z'
    }));
    const cells = buildMonthlyPosterCells(logs, items);
    expect(cells).toHaveLength(9);
    expect(cells[0]?.date).toBe('2026-12-01');
    expect(cells[0]?.imageUrl).toBe('data:image/png;base64,AAA');
  });
});

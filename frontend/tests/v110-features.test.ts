import { beforeEach, describe, expect, it } from 'vitest';
import { clampEraserZoom } from '../src/utils/eraser-stroke';
import {
  MORANDI_THEMES,
  getThemeById,
  loadSavedThemeId,
  saveThemeId
} from '../src/utils/theme';
import { offlineRequest } from '../src/api/storage-adapter';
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

describe('v1.1.0 features (AC-28, AC-30, AC-32, AC-33)', () => {
  it('AC-28: clamps eraser zoom scale cleanly between 1.0 and 4.0', () => {
    expect(clampEraserZoom(0.2)).toBe(1);
    expect(clampEraserZoom(1.756)).toBe(1.76);
    expect(clampEraserZoom(6.5)).toBe(4);
  });

  it('AC-33: provides 5 Morandi pastel themes and persists user selection', () => {
    expect(MORANDI_THEMES).toHaveLength(5);
    expect(MORANDI_THEMES.map((t) => t.id)).toEqual([
      'cream',
      'rose',
      'sage',
      'mist',
      'lavender'
    ]);
    for (const t of MORANDI_THEMES) {
      expect(t.vars['--bg-canvas']).toMatch(/^#/);
      expect(t.vars['--bg-soft']).toMatch(/^#/);
      expect(t.vars['--grad-cream']).toContain('linear-gradient');
    }
    expect(loadSavedThemeId()).toBe('cream');
    saveThemeId('sage');
    expect(loadSavedThemeId()).toBe('sage');
    expect(getThemeById('sage').name).toContain('鼠尾草');
    expect(getThemeById('unknown-id').id).toBe('cream');
  });

  it('AC-30 & AC-32: offline PATCH wardrobe image & PUT ootd syncs wearCount delta', async () => {
    const a = await offlineRequest<WardrobeItem>('/api/wardrobe', {
      method: 'POST',
      body: {
        name: '针织开衫',
        category: 'top',
        color: '奶油白',
        seasons: ['spring'],
        price: 200,
        originalImageUrl: 'data:image/png;base64,AAA'
      }
    });
    const b = await offlineRequest<WardrobeItem>('/api/wardrobe', {
      method: 'POST',
      body: {
        name: '直筒牛仔裤',
        category: 'bottom',
        color: '雾霾蓝',
        seasons: ['spring'],
        price: 300,
        originalImageUrl: 'data:image/png;base64,BBB'
      }
    });

    // AC-30: update detail photo & cutout
    const patched = await offlineRequest<WardrobeItem>(`/api/wardrobe/${a.id}`, {
      method: 'PATCH',
      body: {
        originalImageUrl: 'data:image/png;base64,AAA2',
        cutoutImageUrl: 'data:image/png;base64,CUT2'
      }
    });
    expect(patched.originalImageUrl).toBe('data:image/png;base64,AAA2');
    expect(patched.cutoutImageUrl).toBe('data:image/png;base64,CUT2');

    // AC-32: create OOTD with [a], then PUT to replace with [b]
    const created = await offlineRequest<OotdLog>('/api/ootd', {
      method: 'POST',
      body: { date: '2026-12-13', itemIds: [a.id], occasion: 'commute', mood: '清爽' }
    });
    const updated = await offlineRequest<OotdLog>(`/api/ootd/${created.id}`, {
      method: 'PUT',
      body: { itemIds: [b.id], occasion: 'date', mood: '温柔', notes: '换裤子' }
    });
    expect(updated.itemIds).toEqual([b.id]);
    expect(updated.occasion).toBe('date');
    expect(updated.notes).toBe('换裤子');

    const aAfter = await offlineRequest<WardrobeItem>(`/api/wardrobe/${a.id}`);
    const bAfter = await offlineRequest<WardrobeItem>(`/api/wardrobe/${b.id}`);
    expect(aAfter.wearCount).toBe(0);
    expect(aAfter.lastWornAt).toBeNull();
    expect(bAfter.wearCount).toBe(1);
    expect(bAfter.lastWornAt).toBe('2026-12-13');
  });
});

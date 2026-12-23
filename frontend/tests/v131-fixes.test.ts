import { describe, expect, it } from 'vitest';
import {
  TRYON_BODY_TYPES,
  computeTryonOverlayBox
} from '../src/utils/tryon-layout';
import { filterWardrobeForTemperature } from '../src/utils/temp-filter';
import type { WardrobeItem } from '../src/types/models';

function makeItem(overrides: Partial<WardrobeItem>): WardrobeItem {
  return {
    id: 'w1',
    name: '针织衫',
    category: 'top',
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
    updatedAt: '2026-12-21T00:00:00.000Z',
    ...overrides
  };
}

describe('v1.3.1 fixes (AC-40 Try-On Layout & AC-41 Temperature Filter)', () => {
  it('AC-40: places top above bottom above shoes and adjusts width ratio by body type', () => {
    expect(TRYON_BODY_TYPES.length).toBeGreaterThanOrEqual(5);
    const topBox = computeTryonOverlayBox('top', 'hourglass');
    const bottomBox = computeTryonOverlayBox('bottom', 'hourglass');
    const shoesBox = computeTryonOverlayBox('shoes', 'hourglass');

    expect(topBox.topPct).toBeLessThan(bottomBox.topPct);
    expect(bottomBox.topPct).toBeLessThan(shoesBox.topPct);

    // Pear body type has wider hip/bottom proportion than slim
    const pearBottom = computeTryonOverlayBox('bottom', 'pear');
    const slimBottom = computeTryonOverlayBox('bottom', 'slim');
    expect(pearBottom.widthPct).toBeGreaterThan(slimBottom.widthPct);

    // Inverted triangle has wider shoulder/top proportion than pear
    const invTop = computeTryonOverlayBox('top', 'inverted_triangle');
    const pearTop = computeTryonOverlayBox('top', 'pear');
    expect(invTop.widthPct).toBeGreaterThan(pearTop.widthPct);
  });

  it('AC-41: strictly filters out summer clothes at 4C and winter clothes at 32C', () => {
    const items = [
      makeItem({ id: 'sum-t', name: '白色短袖T恤', category: 'top', seasons: ['summer'] }),
      makeItem({ id: 'win-t', name: '羊绒高领毛衣', category: 'top', seasons: ['winter'] }),
      makeItem({ id: 'win-o', name: '厚羽绒服', category: 'outerwear', seasons: ['winter'] }),
      makeItem({ id: 'all-b', name: '直筒牛仔裤', category: 'bottom', seasons: ['spring', 'autumn', 'winter'] })
    ];

    const cold = filterWardrobeForTemperature(items, 4);
    expect(cold.map((i) => i.id)).not.toContain('sum-t');
    expect(cold.map((i) => i.id)).toContain('win-t');
    expect(cold.map((i) => i.id)).toContain('win-o');

    const hot = filterWardrobeForTemperature(items, 32);
    expect(hot.map((i) => i.id)).toContain('sum-t');
    expect(hot.map((i) => i.id)).not.toContain('win-t');
    expect(hot.map((i) => i.id)).not.toContain('win-o');
  });
});

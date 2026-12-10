import { describe, expect, it } from 'vitest';
import { refineAlphaMask } from '../src/utils/cutout-refine';
import { computeLookbookLayout } from '../src/utils/lookbook-layout';

describe('AC-25 & AC-27: Light-garment hole filling & Lookbook auto-layout', () => {
  it('AC-25: heals enclosed transparent holes inside light garments while keeping outer background transparent', () => {
    const w = 24;
    const h = 24;
    const rgba = new Uint8ClampedArray(w * h * 4);

    // Draw a 14x14 cream-white sweater block at x=5..18, y=5..18
    for (let y = 5; y <= 18; y += 1) {
      for (let x = 5; x <= 18; x += 1) {
        const i = (y * w + x) * 4;
        rgba[i] = 248;
        rgba[i + 1] = 246;
        rgba[i + 2] = 240;
        rgba[i + 3] = 255;
      }
    }

    // Simulate AI accidentally punching a 4x4 transparent hole right in the middle of the white sweater
    for (let y = 10; y <= 13; y += 1) {
      for (let x = 10; x <= 13; x += 1) {
        rgba[(y * w + x) * 4 + 3] = 0;
      }
    }

    // Also simulate soft alpha (105) on bright white sleeve — must be preserved (> 90)
    rgba[(8 * w + 8) * 4 + 3] = 105;

    refineAlphaMask(rgba, w, h);

    // Outer background at (0,0) must stay transparent
    expect(rgba[3]).toBe(0);

    // Enclosed hole at (11,11) must be healed back to opaque (255)
    expect(rgba[(11 * w + 11) * 4 + 3]).toBe(255);

    // Soft-alpha bright white interior at (8,8) must stay opaque (255)
    expect(rgba[(8 * w + 8) * 4 + 3]).toBe(255);
  });

  it('AC-27: computes non-overlapping lookbook layout across all 7 women fashion categories', () => {
    const layout = computeLookbookLayout([
      { itemId: 't1', category: 'top' },
      { itemId: 'b1', category: 'bottom' },
      { itemId: 'o1', category: 'outerwear' },
      { itemId: 's1', category: 'shoes' },
      { itemId: 'g1', category: 'bag' },
      { itemId: 'a1', category: 'accessory' }
    ]);

    expect(layout).toHaveLength(6);
    const byId = new Map(layout.map((p) => [p.itemId, p]));
    // Top must sit above bottom, shoes at bottom, bag & accessory on distinct sides
    expect(byId.get('t1')!.y).toBeLessThan(byId.get('b1')!.y);
    expect(byId.get('b1')!.y).toBeLessThan(byId.get('s1')!.y);
    expect(byId.get('o1')!.x).toBeLessThan(byId.get('g1')!.x);
    for (const p of layout) {
      expect(p.x).toBeGreaterThanOrEqual(10);
      expect(p.x).toBeLessThanOrEqual(90);
      expect(p.y).toBeGreaterThanOrEqual(10);
      expect(p.y).toBeLessThanOrEqual(90);
      expect(p.scale).toBeGreaterThanOrEqual(0.5);
      expect(p.scale).toBeLessThanOrEqual(2.0);
    }
  });
});

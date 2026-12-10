import { describe, expect, it } from 'vitest';
import { refineAlphaMask } from '../src/utils/cutout-refine';

describe('AC-21: Transparent cutout post-processing (despeckle & edge halo cleanup)', () => {
  it('removes tiny isolated stray specks while keeping the main garment opaque', () => {
    const w = 20;
    const h = 20;
    const rgba = new Uint8ClampedArray(w * h * 4);

    const setOpaque = (x: number, y: number) => {
      const i = (y * w + x) * 4;
      rgba[i] = 120;
      rgba[i + 1] = 100;
      rgba[i + 2] = 90;
      rgba[i + 3] = 255;
    };

    // Main garment: 10x10 block at x=5..14, y=5..14 (100 px)
    for (let y = 5; y <= 14; y += 1) {
      for (let x = 5; x <= 14; x += 1) {
        setOpaque(x, y);
      }
    }
    // Stray hair/background crumb: 2 isolated pixels at (1,1) and (1,2)
    setOpaque(1, 1);
    setOpaque(1, 2);

    refineAlphaMask(rgba, w, h);

    // Stray crumb must be completely erased (alpha === 0)
    expect(rgba[(1 * w + 1) * 4 + 3]).toBe(0);
    expect(rgba[(2 * w + 1) * 4 + 3]).toBe(0);

    // Interior of main garment must remain fully opaque (alpha === 255)
    expect(rgba[(10 * w + 10) * 4 + 3]).toBe(255);

    // Outer 1px halo boundary of garment must be softened (< 255) to eliminate harsh fringes
    expect(rgba[(5 * w + 10) * 4 + 3]!).toBeLessThan(255);
  });

  it('handles fully transparent or tiny buffers safely without throwing', () => {
    const empty = new Uint8ClampedArray(4 * 4 * 4);
    expect(() => refineAlphaMask(empty, 4, 4)).not.toThrow();
    expect(empty[3]).toBe(0);
  });
});

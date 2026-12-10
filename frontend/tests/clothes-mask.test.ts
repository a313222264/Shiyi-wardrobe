import { describe, expect, it } from 'vitest';
import { isClothingLabel, mergeClothingMasks } from '../src/utils/clothes-segment';

describe('Clothing-only segmentation mask filtering (segformer_b2_clothes)', () => {
  it('keeps garment labels and excludes person/background labels', () => {
    expect(isClothingLabel('Upper-clothes')).toBe(true);
    expect(isClothingLabel('Skirt')).toBe(true);
    expect(isClothingLabel('Dress')).toBe(true);
    expect(isClothingLabel('Pants')).toBe(true);
    expect(isClothingLabel('Bag')).toBe(true);

    expect(isClothingLabel('Background')).toBe(false);
    expect(isClothingLabel('Hair')).toBe(false);
    expect(isClothingLabel('Face')).toBe(false);
    expect(isClothingLabel('Left-arm')).toBe(false);
    expect(isClothingLabel('Right-leg')).toBe(false);
  });

  it('merges only clothing masks into a combined alpha mask', () => {
    const faceMask = new Uint8Array([255, 255, 0, 0]);
    const sweaterMask = new Uint8Array([0, 0, 255, 255]);
    const combined = mergeClothingMasks([
      { label: 'Face', data: faceMask },
      { label: 'Upper-clothes', data: sweaterMask }
    ], 4);
    expect(Array.from(combined)).toEqual([0, 0, 255, 255]);
  });
});

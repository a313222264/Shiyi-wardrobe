import { describe, expect, it } from 'vitest';
import { Jimp } from 'jimp';
import { removeSolidBackground } from '../src/utils/local-cutout.js';

describe('Local transparent cutout algorithm (4-corner BFS flood-fill)', () => {
  it('makes connected white border pixels transparent while preserving opaque garment center', async () => {
    // Create a 10x10 pure white image with a 4x4 dark brown square in the center (x=3..6, y=3..6)
    const img = new Jimp({ width: 10, height: 10, color: 0xffffffff });
    for (let y = 3; y <= 6; y += 1) {
      for (let x = 3; x <= 6; x += 1) {
        img.setPixelColor(0x3a2a24ff, x, y);
      }
    }
    const inputBuf = await img.getBuffer('image/png');
    const outputBuf = await removeSolidBackground(inputBuf);
    const outImg = await Jimp.read(outputBuf);

    // Corner pixel (0,0) must now have alpha === 0 (transparent)
    const cornerAlpha = outImg.getPixelColor(0, 0) & 0xff;
    expect(cornerAlpha).toBe(0);

    // Center garment pixel (5,5) must remain fully opaque (alpha === 255)
    const centerAlpha = outImg.getPixelColor(5, 5) & 0xff;
    expect(centerAlpha).toBe(255);
  });
});

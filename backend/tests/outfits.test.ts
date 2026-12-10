import { afterEach, describe, expect, it } from 'vitest';
import { createSampleItem, createTestApp, uploadSamplePng, type TestContext } from './helpers.js';

let ctx: TestContext | null = null;

afterEach(async () => {
  if (ctx) {
    await ctx.cleanup();
    ctx = null;
  }
});

describe('AC-09 & AC-10: Free-canvas Outfits CRUD & deleted item resilience', () => {
  it('AC-09: creates, updates, lists, deletes outfits and validates canvas constraints', async () => {
    ctx = await createTestApp();
    const img = await uploadSamplePng(ctx.app);
    const top = await createSampleItem(ctx.app, { name: '白T', category: 'top', originalImageUrl: img });
    const bottom = await createSampleItem(ctx.app, { name: '黑裤', category: 'bottom', originalImageUrl: img });

    // Invalid: non-existent itemId
    const invalidItemRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/outfits',
      payload: {
        name: '无效搭配',
        occasion: 'casual',
        seasons: ['spring'],
        canvasItems: [{ itemId: 'does-not-exist', x: 50, y: 50, scale: 1, rotation: 0, zIndex: 1 }]
      }
    });
    expect(invalidItemRes.statusCode).toBe(400);

    // Invalid: scale out of range
    const invalidScaleRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/outfits',
      payload: {
        name: '缩放越界',
        occasion: 'casual',
        seasons: ['spring'],
        canvasItems: [{ itemId: top.id, x: 50, y: 50, scale: 10, rotation: 0, zIndex: 1 }]
      }
    });
    expect(invalidScaleRes.statusCode).toBe(400);

    const createRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/outfits',
      payload: {
        name: '极简黑白通勤',
        occasion: 'commute',
        seasons: ['spring', 'autumn'],
        backgroundColor: '#FAF8F5',
        showGrid: true,
        canvasItems: [
          { itemId: top.id, x: 50, y: 30, scale: 1.0, rotation: 0, zIndex: 1 },
          { itemId: bottom.id, x: 50, y: 70, scale: 1.1, rotation: -5, zIndex: 2 }
        ]
      }
    });
    expect(createRes.statusCode).toBe(201);
    const outfit = createRes.json().data;
    expect(outfit.canvasItems).toHaveLength(2);
    expect(outfit.showGrid).toBe(true);

    const patchRes = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/outfits/${outfit.id}`,
      payload: { name: '升级版黑白通勤', backgroundColor: '#F3EFEA' }
    });
    expect(patchRes.statusCode).toBe(200);
    expect(patchRes.json().data.name).toBe('升级版黑白通勤');

    const delRes = await ctx.app.inject({ method: 'DELETE', url: `/api/outfits/${outfit.id}` });
    expect(delRes.statusCode).toBe(200);
  });

  it('AC-10: marks missingItemIds gracefully when a referenced wardrobe item is deleted', async () => {
    ctx = await createTestApp();
    const img = await uploadSamplePng(ctx.app);
    const top = await createSampleItem(ctx.app, { name: '条纹衫', category: 'top', originalImageUrl: img });
    const skirt = await createSampleItem(ctx.app, { name: '半身裙', category: 'bottom', originalImageUrl: img });

    const outfitRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/outfits',
      payload: {
        name: '法式条纹套',
        occasion: 'date',
        seasons: ['spring'],
        canvasItems: [
          { itemId: top.id, x: 40, y: 30, scale: 1, rotation: 0, zIndex: 1 },
          { itemId: skirt.id, x: 40, y: 70, scale: 1, rotation: 0, zIndex: 2 }
        ]
      }
    });
    const outfitId = outfitRes.json().data.id as string;

    await ctx.app.inject({ method: 'DELETE', url: `/api/wardrobe/${skirt.id}` });

    const getRes = await ctx.app.inject({ method: 'GET', url: `/api/outfits/${outfitId}` });
    expect(getRes.statusCode).toBe(200);
    const data = getRes.json().data;
    expect(data.missingItemIds).toEqual([skirt.id]);
    expect(data.canvasItems).toHaveLength(1);
    expect(data.canvasItems[0].itemId).toBe(top.id);
  });
});

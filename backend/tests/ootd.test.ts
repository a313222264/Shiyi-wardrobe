import { afterEach, describe, expect, it } from 'vitest';
import { createSampleItem, createTestApp, uploadSamplePng, type TestContext } from './helpers.js';

let ctx: TestContext | null = null;

afterEach(async () => {
  if (ctx) {
    await ctx.cleanup();
    ctx = null;
  }
});

describe('AC-11 & AC-12: OOTD Calendar multi-entry & wearCount/lastWornAt sync', () => {
  it('AC-11: allows multiple OOTD logs per day and deduplicates outfit + itemIds', async () => {
    ctx = await createTestApp();
    const img = await uploadSamplePng(ctx.app);
    const top = await createSampleItem(ctx.app, { name: '衬衣', category: 'top', originalImageUrl: img });
    const pants = await createSampleItem(ctx.app, { name: '西裤', category: 'bottom', originalImageUrl: img });
    const bag = await createSampleItem(ctx.app, { name: '托特包', category: 'bag', originalImageUrl: img });

    const outfitRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/outfits',
      payload: {
        name: '上班套',
        occasion: 'commute',
        seasons: ['autumn'],
        canvasItems: [
          { itemId: top.id, x: 50, y: 30, scale: 1, rotation: 0, zIndex: 1 },
          { itemId: pants.id, x: 50, y: 70, scale: 1, rotation: 0, zIndex: 2 }
        ]
      }
    });
    const outfitId = outfitRes.json().data.id as string;

    // Log 1: outfit + overlapping top + bag (top must be deduplicated!)
    const log1 = await ctx.app.inject({
      method: 'POST',
      url: '/api/ootd',
      payload: {
        date: '2026-12-07',
        outfitId,
        itemIds: [top.id, bag.id],
        occasion: 'commute',
        weatherCondition: 'sunny',
        temperatureC: 18
      }
    });
    expect(log1.statusCode).toBe(201);
    expect(log1.json().data.itemIds).toHaveLength(3);

    // Log 2 on same day: evening date with top
    const log2 = await ctx.app.inject({
      method: 'POST',
      url: '/api/ootd',
      payload: { date: '2026-12-07', itemIds: [top.id], occasion: 'date', mood: '开心' }
    });
    expect(log2.statusCode).toBe(201);

    const listRes = await ctx.app.inject({ method: 'GET', url: '/api/ootd?date=2026-12-07' });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json().data).toHaveLength(2);

    const topAfter = (await ctx.app.inject({ method: 'GET', url: `/api/wardrobe/${top.id}` })).json().data;
    expect(topAfter.wearCount).toBe(2);
    expect(topAfter.lastWornAt).toBe('2026-12-07');
  });

  it('AC-12: decrements wearCount and recalculates lastWornAt on OOTD deletion', async () => {
    ctx = await createTestApp();
    const img = await uploadSamplePng(ctx.app);
    const coat = await createSampleItem(ctx.app, { name: '风衣', category: 'outerwear', originalImageUrl: img });

    const earlier = (
      await ctx.app.inject({
        method: 'POST', url: '/api/ootd',
        payload: { date: '2026-11-01', itemIds: [coat.id], occasion: 'commute' }
      })
    ).json().data;
    const latest = (
      await ctx.app.inject({
        method: 'POST', url: '/api/ootd',
        payload: { date: '2026-12-05', itemIds: [coat.id], occasion: 'casual' }
      })
    ).json().data;

    // Delete latest -> lastWornAt must roll back to 2026-11-01
    await ctx.app.inject({ method: 'DELETE', url: `/api/ootd/${latest.id}` });
    let coatState = (await ctx.app.inject({ method: 'GET', url: `/api/wardrobe/${coat.id}` })).json().data;
    expect(coatState.wearCount).toBe(1);
    expect(coatState.lastWornAt).toBe('2026-11-01');

    // Delete earlier -> wearCount=0, lastWornAt=null
    await ctx.app.inject({ method: 'DELETE', url: `/api/ootd/${earlier.id}` });
    coatState = (await ctx.app.inject({ method: 'GET', url: `/api/wardrobe/${coat.id}` })).json().data;
    expect(coatState.wearCount).toBe(0);
    expect(coatState.lastWornAt).toBeNull();
  });

  it('AC-32: PUT /api/ootd/:id updates items, occasion/mood/notes and syncs wearCount/lastWornAt delta', async () => {
    ctx = await createTestApp();
    const img = await uploadSamplePng(ctx.app);
    const shirt = await createSampleItem(ctx.app, { name: '白衬衫', category: 'top', originalImageUrl: img });
    const skirt = await createSampleItem(ctx.app, { name: '半身裙', category: 'bottom', originalImageUrl: img });
    const coat = await createSampleItem(ctx.app, { name: '毛呢外套', category: 'outerwear', originalImageUrl: img });

    const created = (
      await ctx.app.inject({
        method: 'POST',
        url: '/api/ootd',
        payload: {
          date: '2026-12-10',
          itemIds: [shirt.id, skirt.id],
          occasion: 'commute',
          mood: '利落',
          notes: '初版记录'
        }
      })
    ).json().data;

    // Replace skirt with coat, keep shirt unchanged
    const updatedRes = await ctx.app.inject({
      method: 'PUT',
      url: `/api/ootd/${created.id}`,
      payload: {
        itemIds: [shirt.id, coat.id],
        occasion: 'date',
        mood: '温柔',
        notes: '晚上加了外套'
      }
    });
    expect(updatedRes.statusCode).toBe(200);
    const updated = updatedRes.json().data;
    expect(updated.itemIds).toEqual([shirt.id, coat.id]);
    expect(updated.occasion).toBe('date');
    expect(updated.mood).toBe('温柔');
    expect(updated.notes).toBe('晚上加了外套');

    const shirtAfter = (await ctx.app.inject({ method: 'GET', url: `/api/wardrobe/${shirt.id}` })).json().data;
    const skirtAfter = (await ctx.app.inject({ method: 'GET', url: `/api/wardrobe/${skirt.id}` })).json().data;
    const coatAfter = (await ctx.app.inject({ method: 'GET', url: `/api/wardrobe/${coat.id}` })).json().data;
    expect(shirtAfter.wearCount).toBe(1);
    expect(shirtAfter.lastWornAt).toBe('2026-12-10');
    expect(skirtAfter.wearCount).toBe(0);
    expect(skirtAfter.lastWornAt).toBeNull();
    expect(coatAfter.wearCount).toBe(1);
    expect(coatAfter.lastWornAt).toBe('2026-12-10');

    // Empty itemIds -> 400
    const badRes = await ctx.app.inject({
      method: 'PUT',
      url: `/api/ootd/${created.id}`,
      payload: { itemIds: [], occasion: 'casual' }
    });
    expect(badRes.statusCode).toBe(400);

    // Non-existent id -> 404
    const missingRes = await ctx.app.inject({
      method: 'PUT',
      url: '/api/ootd/non-existent-id',
      payload: { itemIds: [shirt.id], occasion: 'casual' }
    });
    expect(missingRes.statusCode).toBe(404);
  });
});

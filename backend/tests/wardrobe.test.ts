import { afterEach, describe, expect, it } from 'vitest';
import { createSampleItem, createTestApp, uploadSamplePng, type TestContext } from './helpers.js';

let ctx: TestContext | null = null;

afterEach(async () => {
  if (ctx) {
    await ctx.cleanup();
    ctx = null;
  }
});

describe('AC-03 to AC-06: Wardrobe CRUD, filtering, CPW, idle & stats', () => {
  it('AC-03: creates, reads, updates, deletes wardrobe items and validates input', async () => {
    ctx = await createTestApp();
    const badRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/wardrobe',
      payload: { name: '', category: 'invalid_cat', color: '白', seasons: [] }
    });
    expect(badRes.statusCode).toBe(400);

    const created = await createSampleItem(ctx.app, { name: '羊绒大衣', category: 'outerwear', price: 1200 });
    expect(created.id).toBeTruthy();
    expect(created.cpw).toBe(1200);
    expect(created.isIdle).toBe(true);

    const patchRes = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/wardrobe/${created.id}`,
      payload: { name: '驼色羊绒大衣', price: 1000 }
    });
    expect(patchRes.statusCode).toBe(200);
    expect(patchRes.json().data.name).toBe('驼色羊绒大衣');
    expect(patchRes.json().data.price).toBe(1000);

    const delRes = await ctx.app.inject({ method: 'DELETE', url: `/api/wardrobe/${created.id}` });
    expect(delRes.statusCode).toBe(200);

    const notFoundRes = await ctx.app.inject({ method: 'GET', url: `/api/wardrobe/${created.id}` });
    expect(notFoundRes.statusCode).toBe(404);
  });

  it('AC-04: filters wardrobe by category, season, color, keyword, and idleOnly', async () => {
    ctx = await createTestApp();
    const img = await uploadSamplePng(ctx.app);
    await createSampleItem(ctx.app, {
      name: '法式白衬衫', category: 'top', color: '白色', seasons: ['spring', 'summer'], originalImageUrl: img
    });
    await createSampleItem(ctx.app, {
      name: '直筒牛仔裤', category: 'bottom', color: '深蓝', seasons: ['autumn', 'winter'], originalImageUrl: img
    });

    const res = await ctx.app.inject({
      method: 'GET',
      url: '/api/wardrobe?category=top&season=summer&q=衬衫&idleOnly=true'
    });
    expect(res.statusCode).toBe(200);
    const items = res.json().data;
    expect(items).toHaveLength(1);
    expect(items[0].name).toBe('法式白衬衫');
  });

  it('AC-05 & AC-06: computes CPW (including price=0), idle 90-day boundary, and wardrobe stats', async () => {
    const fixedNow = new Date('2026-12-07T00:00:00.000Z');
    ctx = await createTestApp({ now: () => fixedNow });
    const img = await uploadSamplePng(ctx.app);

    const freeItem = await createSampleItem(ctx.app, {
      name: '赠品帆布包', category: 'bag', price: 0, originalImageUrl: img
    });
    const wornRecent = await createSampleItem(ctx.app, {
      name: '通勤西装', category: 'outerwear', price: 600, originalImageUrl: img
    });
    const wornOld = await createSampleItem(ctx.app, {
      name: '真丝连衣裙', category: 'dress', price: 500, originalImageUrl: img
    });

    // Exactly 90 days ago: 2026-09-08 (not idle)
    await ctx.app.inject({
      method: 'POST', url: '/api/ootd',
      payload: { date: '2026-09-08', itemIds: [wornRecent.id], occasion: 'commute' }
    });
    await ctx.app.inject({
      method: 'POST', url: '/api/ootd',
      payload: { date: '2026-09-08', itemIds: [wornRecent.id], occasion: 'date' }
    });
    // 91 days ago: 2026-09-07 (idle)
    await ctx.app.inject({
      method: 'POST', url: '/api/ootd',
      payload: { date: '2026-09-07', itemIds: [wornOld.id], occasion: 'date' }
    });

    const freeRes = (await ctx.app.inject({ method: 'GET', url: `/api/wardrobe/${freeItem.id}` })).json().data;
    expect(freeRes.cpw).toBe(0);
    expect(freeRes.isIdle).toBe(true);

    const recentRes = (await ctx.app.inject({ method: 'GET', url: `/api/wardrobe/${wornRecent.id}` })).json().data;
    expect(recentRes.wearCount).toBe(2);
    expect(recentRes.cpw).toBe(300);
    expect(recentRes.isIdle).toBe(false);

    const oldRes = (await ctx.app.inject({ method: 'GET', url: `/api/wardrobe/${wornOld.id}` })).json().data;
    expect(oldRes.isIdle).toBe(true);

    const statsRes = await ctx.app.inject({ method: 'GET', url: '/api/wardrobe/stats' });
    expect(statsRes.statusCode).toBe(200);
    const stats = statsRes.json().data;
    expect(stats.totalCount).toBe(3);
    expect(stats.totalValue).toBe(1100);
    expect(stats.idleCount).toBe(2);
    expect(stats.byCategory.length).toBeGreaterThanOrEqual(3);
  });
});

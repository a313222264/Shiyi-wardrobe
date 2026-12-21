import { afterEach, describe, expect, it } from 'vitest';
import { createSampleItem, createTestApp, uploadSamplePng, type TestContext } from './helpers.js';

let ctx: TestContext | null = null;

afterEach(async () => {
  if (ctx) {
    await ctx.cleanup();
    ctx = null;
  }
});

describe('AC-34: Backup export & import (merge / replace + zero secret leak)', () => {
  it('exports full wardrobe/outfits/ootd snapshot without leaking API keys', async () => {
    ctx = await createTestApp();
    // Save a secret API key first to verify it NEVER appears in backup
    await ctx.app.inject({
      method: 'PUT',
      url: '/api/settings/ai',
      payload: {
        llmBaseUrl: 'https://open.bigmodel.cn/api/paas/v4',
        llmApiKey: 'sk-super-secret-backup-leak-check-9999',
        llmModel: 'glm-4v-flash'
      }
    });

    const img = await uploadSamplePng(ctx.app);
    const top = await createSampleItem(ctx.app, {
      name: '羊绒毛衣',
      category: 'top',
      color: '奶油白',
      price: 520,
      originalImageUrl: img
    });

    await ctx.app.inject({
      method: 'POST',
      url: '/api/ootd',
      payload: { date: '2026-12-20', itemIds: [top.id], occasion: 'commute', mood: '暖和' }
    });

    const exportRes = await ctx.app.inject({ method: 'GET', url: '/api/backup/export' });
    expect(exportRes.statusCode).toBe(200);
    const raw = exportRes.body;
    expect(raw).not.toContain('sk-super-secret-backup-leak-check-9999');

    const snapshot = exportRes.json().data;
    expect(snapshot.version).toBe(1);
    expect(snapshot.app).toBe('shiyi');
    expect(snapshot.data.wardrobe).toHaveLength(1);
    expect(snapshot.data.ootd).toHaveLength(1);

    // Add another item, then test REPLACE restores exactly the snapshot (1 item)
    await createSampleItem(ctx.app, {
      name: '临时单品',
      category: 'bottom',
      color: '黑色',
      price: 199,
      originalImageUrl: img
    });
    const replaceRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/backup/import',
      payload: { mode: 'replace', backup: snapshot }
    });
    expect(replaceRes.statusCode).toBe(200);
    const listAfterReplace = (await ctx.app.inject({ method: 'GET', url: '/api/wardrobe' })).json().data;
    expect(listAfterReplace).toHaveLength(1);
    expect(listAfterReplace[0].name).toBe('羊绒毛衣');

    // Test MERGE keeps existing + adds new items from backup without duplicating existing IDs
    await createSampleItem(ctx.app, {
      name: '新买半身裙',
      category: 'bottom',
      color: '焦糖棕',
      price: 260,
      originalImageUrl: img
    });
    const mergeRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/backup/import',
      payload: { mode: 'merge', backup: snapshot }
    });
    expect(mergeRes.statusCode).toBe(200);
    const listAfterMerge = (await ctx.app.inject({ method: 'GET', url: '/api/wardrobe' })).json().data;
    expect(listAfterMerge).toHaveLength(2);
  });

  it('rejects malformed backup payload with 400 VALIDATION_ERROR', async () => {
    ctx = await createTestApp();
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/backup/import',
      payload: { mode: 'replace', backup: { version: 999, bad: true } }
    });
    expect(res.statusCode).toBe(400);
  });
});

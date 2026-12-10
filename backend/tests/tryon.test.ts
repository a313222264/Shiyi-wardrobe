import { afterEach, describe, expect, it } from 'vitest';
import { createSampleItem, createTestApp, uploadSamplePng, VALID_PNG_BASE64, type TestContext } from './helpers.js';

let ctx: TestContext | null = null;

afterEach(async () => {
  if (ctx) {
    await ctx.cleanup();
    ctx = null;
  }
});

describe('AC-16: Virtual Try-On (Fallback + BYOK VTON + History)', () => {
  it('returns 400 when neither personImageUrl nor profile default photo is set', async () => {
    ctx = await createTestApp();
    const item = await createSampleItem(ctx.app);
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/tryon',
      payload: { itemIds: [item.id] }
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
  });

  it('falls back to fallback_overlay when no VTON key is set and records history', async () => {
    ctx = await createTestApp();
    const personImg = await uploadSamplePng(ctx.app);
    const item = await createSampleItem(ctx.app);
    await ctx.app.inject({
      method: 'PUT',
      url: '/api/profile',
      payload: { defaultModelPhotoUrl: personImg }
    });

    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/tryon',
      payload: { itemIds: [item.id] }
    });
    expect(res.statusCode).toBe(201);
    const record = res.json().data;
    expect(record.mode).toBe('fallback_overlay');
    expect(record.status).toBe('completed');
    expect(record.personImageUrl).toBe(personImg);

    const historyRes = await ctx.app.inject({ method: 'GET', url: '/api/tryon/history' });
    expect(historyRes.statusCode).toBe(200);
    expect(historyRes.json().data).toHaveLength(1);

    const delRes = await ctx.app.inject({ method: 'DELETE', url: `/api/tryon/${record.id}` });
    expect(delRes.statusCode).toBe(200);
  });

  it('calls configured custom VTON provider and persists returned image', async () => {
    const mockFetch = (async () =>
      new Response(
        JSON.stringify({ resultBase64: VALID_PNG_BASE64 }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )) as typeof fetch;

    ctx = await createTestApp({ fetchImpl: mockFetch });
    const personImg = await uploadSamplePng(ctx.app);
    const item = await createSampleItem(ctx.app);

    await ctx.app.inject({
      method: 'PUT',
      url: '/api/settings/ai',
      payload: {
        vtonProvider: 'custom',
        vtonBaseUrl: 'https://vton.example.com/tryon',
        vtonApiKey: 'vton-secret-8888'
      }
    });

    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/tryon',
      payload: { personImageUrl: personImg, itemIds: [item.id] }
    });
    expect(res.statusCode).toBe(201);
    const record = res.json().data;
    expect(record.mode).toBe('ai_vton');
    expect(record.provider).toBe('custom');
    expect(record.resultImageUrl).toMatch(/^\/uploads\/[a-f0-9-]+\.png$/);
  });
});

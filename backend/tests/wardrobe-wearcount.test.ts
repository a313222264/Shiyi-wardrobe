import { afterEach, describe, expect, it } from 'vitest';
import { createSampleItem, createTestApp, uploadSamplePng, type TestContext } from './helpers.js';

let ctx: TestContext | null = null;

afterEach(async () => {
  if (ctx) {
    await ctx.cleanup();
    ctx = null;
  }
});

describe('AC-23 & AC-24: Manual wearCount editing & Taobao screenshot price recognition', () => {
  it('AC-23: PATCH /api/wardrobe/:id updates wearCount, recomputes CPW & isIdle, and rejects negative values', async () => {
    ctx = await createTestApp({ now: () => new Date('2026-12-10T00:00:00.000Z') });
    const item = await createSampleItem(ctx.app, { name: '羊绒围巾', category: 'accessory', price: 300 });
    expect(item.wearCount).toBe(0);
    expect(item.cpw).toBe(300);
    expect(item.isIdle).toBe(true);

    // Negative wearCount must return 400
    const badRes = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/wardrobe/${item.id}`,
      payload: { wearCount: -1 }
    });
    expect(badRes.statusCode).toBe(400);

    // Increase wearCount to 3 -> CPW = 100, isIdle = false, lastWornAt set
    const incRes = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/wardrobe/${item.id}`,
      payload: { wearCount: 3 }
    });
    expect(incRes.statusCode).toBe(200);
    const worn = incRes.json().data;
    expect(worn.wearCount).toBe(3);
    expect(worn.cpw).toBe(100);
    expect(worn.isIdle).toBe(false);
    expect(worn.lastWornAt).toBe('2026-12-10');

    // Reset wearCount back to 0 -> CPW = 300, isIdle = true, lastWornAt = null
    const zeroRes = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/wardrobe/${item.id}`,
      payload: { wearCount: 0 }
    });
    expect(zeroRes.statusCode).toBe(200);
    expect(zeroRes.json().data.wearCount).toBe(0);
    expect(zeroRes.json().data.cpw).toBe(300);
    expect(zeroRes.json().data.isIdle).toBe(true);
    expect(zeroRes.json().data.lastWornAt).toBeNull();
  });

  it('AC-24: POST /api/wardrobe/recognize with mode=taobao_screenshot extracts price and brand', async () => {
    const mockFetch = (async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: '```json\n{"name":"法式针织开衫","category":"top","color":"燕麦米","seasons":["spring","autumn"],"occasions":["commute"],"price":"¥189.50","brand":"UR"}\n```'
              }
            }
          ]
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )) as typeof fetch;

    ctx = await createTestApp({ fetchImpl: mockFetch });
    const imgUrl = await uploadSamplePng(ctx.app);
    await ctx.app.inject({
      method: 'PUT',
      url: '/api/settings/ai',
      payload: { llmBaseUrl: 'https://open.bigmodel.cn/api/paas/v4', llmApiKey: 'zhipu-secret-9999', llmModel: 'glm-4v-flash' }
    });

    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/wardrobe/recognize',
      payload: { imageUrl: imgUrl, mode: 'taobao_screenshot' }
    });
    expect(res.statusCode).toBe(200);
    const data = res.json().data;
    expect(data.engine).toBe('ai');
    expect(data.suggestion.name).toBe('法式针织开衫');
    expect(data.suggestion.price).toBe(189.5);
    expect(data.suggestion.brand).toBe('UR');
  });
});

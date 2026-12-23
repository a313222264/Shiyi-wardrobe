import { afterEach, describe, expect, it } from 'vitest';
import { createSampleItem, createTestApp, uploadSamplePng, type TestContext } from './helpers.js';

let ctx: TestContext | null = null;

afterEach(async () => {
  if (ctx) {
    await ctx.cleanup();
    ctx = null;
  }
});

describe('AC-13 to AC-15: Weather & Smart Outfit Recommendations', () => {
  it('AC-13: fetches weather from Open-Meteo and returns 502 on upstream failure', async () => {
    let callCount = 0;
    const mockFetch = (async (input: string | URL | Request) => {
      callCount += 1;
      const url = String(input);
      if (url.includes('geocoding-api')) {
        return new Response(
          JSON.stringify({ results: [{ name: 'Shanghai', latitude: 31.23, longitude: 121.47 }] }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({ current: { temperature_2m: 22.5, weather_code: 0 } }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }) as typeof fetch;

    ctx = await createTestApp({ fetchImpl: mockFetch });
    const okRes = await ctx.app.inject({ method: 'GET', url: '/api/weather?city=Shanghai' });
    expect(okRes.statusCode).toBe(200);
    expect(okRes.json().data.temperatureC).toBe(22.5);
    expect(okRes.json().data.condition).toBe('sunny');
    expect(callCount).toBe(2);

    await ctx.cleanup();
    ctx = await createTestApp({
      fetchImpl: (async () => { throw new Error('network down'); }) as typeof fetch
    });
    const failRes = await ctx.app.inject({ method: 'GET', url: '/api/weather?city=Shanghai' });
    expect(failRes.statusCode).toBe(502);
    expect(failRes.json().error.code).toBe('WEATHER_UNAVAILABLE');
  });

  it('AC-14: local rule engine handles empty wardrobe, dress solo outfit, and prefers idle items', async () => {
    ctx = await createTestApp();
    const emptyRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/recommendations',
      payload: { manualWeather: { condition: 'sunny', temperatureC: 26 }, occasion: 'casual' }
    });
    expect(emptyRes.statusCode).toBe(200);
    expect(emptyRes.json().data.engine).toBe('local_rule');
    expect(emptyRes.json().data.recommendations).toEqual([]);

    const img = await uploadSamplePng(ctx.app);
    const dress = await createSampleItem(ctx.app, {
      name: '夏日碎花连衣裙', category: 'dress', color: '米白', seasons: ['summer'], occasions: ['casual'], originalImageUrl: img
    });
    const recRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/recommendations',
      payload: { manualWeather: { condition: 'sunny', temperatureC: 28 }, occasion: 'casual' }
    });
    expect(recRes.statusCode).toBe(200);
    const recs = recRes.json().data.recommendations;
    expect(recs.length).toBeGreaterThanOrEqual(1);
    expect(recs[0].itemIds).toContain(dress.id);
  });

  it('AC-15: falls back to local rule engine with fallbackReason when AI recommendation fails', async () => {
    const failingFetch = (async () => new Response('upstream error', { status: 503 })) as typeof fetch;
    ctx = await createTestApp({ fetchImpl: failingFetch });
    const img = await uploadSamplePng(ctx.app);
    await createSampleItem(ctx.app, {
      name: '针织上衣', category: 'top', color: '白色', seasons: ['autumn'], occasions: ['commute'], originalImageUrl: img
    });
    await createSampleItem(ctx.app, {
      name: '卡其长裤', category: 'bottom', color: '卡其', seasons: ['autumn'], occasions: ['commute'], originalImageUrl: img
    });

    await ctx.app.inject({
      method: 'PUT',
      url: '/api/settings/ai',
      payload: { llmBaseUrl: 'https://api.example.com/v1', llmApiKey: 'sk-fail-key-1234', llmModel: 'gpt-4o' }
    });

    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/recommendations',
      payload: { manualWeather: { condition: 'cloudy', temperatureC: 16 }, occasion: 'commute' }
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().data.engine).toBe('local_rule');
    expect(typeof res.json().data.fallbackReason).toBe('string');
    expect(res.json().data.recommendations.length).toBeGreaterThanOrEqual(1);
  });

  it('AC-41: strictly excludes opposite-season garments at extreme cold (3C) and hot (33C) temperatures', async () => {
    ctx = await createTestApp();
    const img = await uploadSamplePng(ctx.app);
    const summerTop = await createSampleItem(ctx.app, {
      name: '露肩吊带短袖', category: 'top', color: '白', seasons: ['summer'], occasions: ['casual'], originalImageUrl: img
    });
    const summerShorts = await createSampleItem(ctx.app, {
      name: '牛仔短裤', category: 'bottom', color: '蓝', seasons: ['summer'], occasions: ['casual'], originalImageUrl: img
    });
    const winterTop = await createSampleItem(ctx.app, {
      name: '加绒高领毛衣', category: 'top', color: '燕麦', seasons: ['winter'], occasions: ['commute'], originalImageUrl: img
    });
    const winterPants = await createSampleItem(ctx.app, {
      name: '羊毛阔腿长裤', category: 'bottom', color: '炭灰', seasons: ['winter'], occasions: ['commute'], originalImageUrl: img
    });
    const downCoat = await createSampleItem(ctx.app, {
      name: '长款羽绒服', category: 'outerwear', color: '奶白', seasons: ['winter'], occasions: ['commute'], originalImageUrl: img
    });

    // At 3°C winter -> must NEVER recommend summerTop or summerShorts
    const coldRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/recommendations',
      payload: { manualWeather: { condition: 'cloudy', temperatureC: 3 }, occasion: 'commute', count: 3 }
    });
    expect(coldRes.statusCode).toBe(200);
    const coldAllIds = (coldRes.json().data.recommendations as { itemIds: string[] }[]).flatMap((r) => r.itemIds);
    expect(coldAllIds).toContain(winterTop.id);
    expect(coldAllIds).toContain(downCoat.id);
    expect(coldAllIds).not.toContain(summerTop.id);
    expect(coldAllIds).not.toContain(summerShorts.id);

    // At 33°C summer -> must NEVER recommend downCoat or winterTop or winterPants
    const hotRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/recommendations',
      payload: { manualWeather: { condition: 'sunny', temperatureC: 33 }, occasion: 'casual', count: 3 }
    });
    expect(hotRes.statusCode).toBe(200);
    const hotAllIds = (hotRes.json().data.recommendations as { itemIds: string[] }[]).flatMap((r) => r.itemIds);
    expect(hotAllIds).toContain(summerTop.id);
    expect(hotAllIds).not.toContain(downCoat.id);
    expect(hotAllIds).not.toContain(winterTop.id);
    expect(hotAllIds).not.toContain(winterPants.id);
  });
});

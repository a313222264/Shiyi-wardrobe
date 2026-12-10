import { afterEach, describe, expect, it } from 'vitest';
import { createTestApp, uploadSamplePng, VALID_PNG_BASE64, type TestContext } from './helpers.js';

let ctx: TestContext | null = null;

afterEach(async () => {
  if (ctx) {
    await ctx.cleanup();
    ctx = null;
  }
});

describe('AC-07 & AC-08: Cutout & Vision auto-recognition (BYOK + Fallback)', () => {
  it('AC-07: falls back to local cutout when no cutout key is configured, and blocks LFI path traversal', async () => {
    ctx = await createTestApp();
    const imgUrl = await uploadSamplePng(ctx.app);

    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/wardrobe/cutout',
      payload: { imageUrl: imgUrl }
    });
    expect(res.statusCode).toBe(200);
    const data = res.json().data;
    expect(data.engine).toBe('local_fallback');
    expect(data.cutoutImageUrl).toMatch(/^\/uploads\/[a-f0-9-]+\.png$/);

    const lfiRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/wardrobe/cutout',
      payload: { imageUrl: '/uploads/../../etc/passwd' }
    });
    expect(lfiRes.statusCode).toBe(400);
  });

  it('AC-07: uses external cutout provider when API key is configured', async () => {
    const fakePng = Buffer.from(VALID_PNG_BASE64, 'base64');
    let calledUrl = '';
    const mockFetch = (async (input: string | URL | Request) => {
      calledUrl = String(input);
      return new Response(fakePng, { status: 200, headers: { 'content-type': 'image/png' } });
    }) as typeof fetch;

    ctx = await createTestApp({ fetchImpl: mockFetch });
    const imgUrl = await uploadSamplePng(ctx.app);

    await ctx.app.inject({
      method: 'PUT',
      url: '/api/settings/ai',
      payload: { cutoutProvider: 'removebg', cutoutApiKey: 'rbg_secret_123456' }
    });

    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/wardrobe/cutout',
      payload: { imageUrl: imgUrl }
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().data.engine).toBe('ai');
    expect(res.json().data.provider).toBe('removebg');
    expect(calledUrl).toContain('remove.bg');
  });

  it('AC-08: returns manual_required without LLM key, and structured suggestion with LLM key', async () => {
    const mockFetch = (async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  name: '米白亚麻衬衫',
                  category: 'top',
                  subCategory: '衬衫',
                  color: '米白',
                  seasons: ['spring', 'summer'],
                  occasions: ['commute', 'casual']
                })
              }
            }
          ]
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )) as typeof fetch;

    ctx = await createTestApp({ fetchImpl: mockFetch });
    const imgUrl = await uploadSamplePng(ctx.app);

    const noKeyRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/wardrobe/recognize',
      payload: { imageUrl: imgUrl }
    });
    expect(noKeyRes.statusCode).toBe(200);
    expect(noKeyRes.json().data.engine).toBe('manual_required');
    expect(noKeyRes.json().data.suggestion).toBeNull();

    await ctx.app.inject({
      method: 'PUT',
      url: '/api/settings/ai',
      payload: {
        llmBaseUrl: 'https://api.example.com/v1',
        llmApiKey: 'sk-test-vision-9999',
        llmModel: 'gpt-4o-mini'
      }
    });

    const aiRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/wardrobe/recognize',
      payload: { imageUrl: imgUrl }
    });
    expect(aiRes.statusCode).toBe(200);
    expect(aiRes.json().data.engine).toBe('ai');
    expect(aiRes.json().data.suggestion.category).toBe('top');
    expect(aiRes.json().data.suggestion.name).toBe('米白亚麻衬衫');
  });
});

import { afterEach, describe, expect, it } from 'vitest';
import { createTestApp, type TestContext } from './helpers.js';

let ctx: TestContext | null = null;

afterEach(async () => {
  if (ctx) {
    await ctx.cleanup();
    ctx = null;
  }
});

describe('AC-17 & AC-18: User Profile & BYOK AI Settings (Masking + Test)', () => {
  it('AC-17: reads default profile, updates persistently, and rejects invalid height/weight', async () => {
    ctx = await createTestApp();
    const defRes = await ctx.app.inject({ method: 'GET', url: '/api/profile' });
    expect(defRes.statusCode).toBe(200);
    expect(defRes.json().data.city).toBe('Shanghai');

    const badRes = await ctx.app.inject({
      method: 'PUT',
      url: '/api/profile',
      payload: { heightCm: 999, weightKg: -5 }
    });
    expect(badRes.statusCode).toBe(400);

    const updRes = await ctx.app.inject({
      method: 'PUT',
      url: '/api/profile',
      payload: {
        nickname: '小搭',
        heightCm: 165,
        weightKg: 50,
        bodyType: 'hourglass',
        skinTone: 'warm_fair',
        preferredStyles: ['极简通勤', '法式复古'],
        city: 'Beijing'
      }
    });
    expect(updRes.statusCode).toBe(200);
    expect(updRes.json().data.nickname).toBe('小搭');
    expect(updRes.json().data.preferredStyles).toEqual(['极简通勤', '法式复古']);
  });

  it('AC-18: masks API keys on read, preserves key on partial update, clears on empty string, and tests connectivity', async () => {
    const mockFetch = (async () =>
      new Response(JSON.stringify({ data: [{ id: 'gpt-4o-mini' }] }), {
        status: 200,
        headers: { 'content-type': 'application/json' }
      })) as typeof fetch;

    ctx = await createTestApp({ fetchImpl: mockFetch });
    const secret = 'sk-proj-supersecret9876';

    const saveRes = await ctx.app.inject({
      method: 'PUT',
      url: '/api/settings/ai',
      payload: {
        llmBaseUrl: 'https://api.openai.com/v1',
        llmApiKey: secret,
        llmModel: 'gpt-4o-mini'
      }
    });
    expect(saveRes.statusCode).toBe(200);
    expect(saveRes.body).not.toContain(secret);

    const getRes = await ctx.app.inject({ method: 'GET', url: '/api/settings/ai' });
    expect(getRes.statusCode).toBe(200);
    expect(getRes.body).not.toContain(secret);
    const data = getRes.json().data;
    expect(data.hasLlmApiKey).toBe(true);
    expect(data.llmApiKeyMasked).toBe('sk-****9876');

    // Partial update without llmApiKey must keep existing key
    await ctx.app.inject({
      method: 'PUT',
      url: '/api/settings/ai',
      payload: { llmModel: 'gpt-4o' }
    });
    const afterPartial = (await ctx.app.inject({ method: 'GET', url: '/api/settings/ai' })).json().data;
    expect(afterPartial.hasLlmApiKey).toBe(true);
    expect(afterPartial.llmModel).toBe('gpt-4o');

    // Connectivity test
    const testRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/settings/ai/test',
      payload: { target: 'llm' }
    });
    expect(testRes.statusCode).toBe(200);
    expect(testRes.json().data.reachable).toBe(true);

    // Clear key with empty string
    await ctx.app.inject({
      method: 'PUT',
      url: '/api/settings/ai',
      payload: { llmApiKey: '' }
    });
    const afterClear = (await ctx.app.inject({ method: 'GET', url: '/api/settings/ai' })).json().data;
    expect(afterClear.hasLlmApiKey).toBe(false);
    expect(afterClear.llmApiKeyMasked).toBe('');
  });
});

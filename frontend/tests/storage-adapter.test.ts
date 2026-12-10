import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { requestData } from '../src/api/storage-adapter';
import type { AiSettingsPublic, OotdLog, UserProfile, WardrobeItem } from '../src/types/models';

const store = new Map<string, string>();
const g = globalThis as Record<string, unknown>;
let origUni: unknown;
let origPlus: unknown;

beforeEach(() => {
  store.clear();
  origUni = g.uni;
  origPlus = g.plus;
  g.plus = {};
  g.uni = {
    getStorageSync: (key: string) => store.get(key) ?? '',
    setStorageSync: (key: string, val: string) => { store.set(key, val); },
    removeStorageSync: (key: string) => { store.delete(key); }
  };
});

afterEach(() => {
  if (origUni === undefined) delete g.uni;
  else g.uni = origUni;
  if (origPlus === undefined) delete g.plus;
  else g.plus = origPlus;
});

describe('Offline Android storage-adapter core invariants', () => {
  it('preserves heightCm and weightKg when PUT /api/profile performs a partial update', async () => {
    await requestData<UserProfile>('/api/profile', {
      method: 'PUT',
      body: { nickname: '小搭', heightCm: 165, weightKg: 50, city: 'Shanghai' }
    });

    const updated = await requestData<UserProfile>('/api/profile', {
      method: 'PUT',
      body: { defaultModelPhotoUrl: 'file:///local/model.png' }
    });

    expect(updated.defaultModelPhotoUrl).toBe('file:///local/model.png');
    expect(updated.heightCm).toBe(165);
    expect(updated.weightKg).toBe(50);
    expect(updated.nickname).toBe('小搭');
  });

  it('syncs wearCount, CPW, and lastWornAt rollback on OOTD create and delete', async () => {
    const item = await requestData<WardrobeItem>('/api/wardrobe', {
      method: 'POST',
      body: {
        name: '燕麦针织衫',
        category: 'top',
        color: '燕麦色',
        seasons: ['autumn'],
        occasions: ['commute'],
        price: 300,
        originalImageUrl: 'file:///local/knit.png'
      }
    });
    expect(item.wearCount).toBe(0);
    expect(item.cpw).toBe(300);

    const log = await requestData<OotdLog>('/api/ootd', {
      method: 'POST',
      body: { date: '2026-12-09', itemIds: [item.id], occasion: 'commute' }
    });
    const afterWear = await requestData<WardrobeItem>(`/api/wardrobe/${item.id}`);
    expect(afterWear.wearCount).toBe(1);
    expect(afterWear.lastWornAt).toBe('2026-12-09');

    await requestData(`/api/ootd/${log.id}`, { method: 'DELETE' });
    const afterDel = await requestData<WardrobeItem>(`/api/wardrobe/${item.id}`);
    expect(afterDel.wearCount).toBe(0);
    expect(afterDel.lastWornAt).toBeNull();
  });

  it('masks API keys on GET /api/settings/ai without leaking plaintext', async () => {
    const secret = 'sk-offline-secret9876';
    await requestData<AiSettingsPublic>('/api/settings/ai', {
      method: 'PUT',
      body: { llmBaseUrl: 'https://api.example.com/v1', llmApiKey: secret, llmModel: 'gpt-4o-mini' }
    });

    const pub = await requestData<AiSettingsPublic>('/api/settings/ai');
    expect(pub.hasLlmApiKey).toBe(true);
    expect(pub.llmApiKeyMasked).toBe('sk-****9876');
    expect(JSON.stringify(pub)).not.toContain(secret);
  });
});

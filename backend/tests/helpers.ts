import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { buildApp, type AppOptions } from '../src/app.js';

// Valid 1x1 white PNG image in base64
export const VALID_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

export interface TestContext {
  app: FastifyInstance;
  tmpDir: string;
  uploadDir: string;
  dbPath: string;
  cleanup: () => Promise<void>;
}

export async function createTestApp(
  overrides: Partial<AppOptions> = {}
): Promise<TestContext> {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dadastyle-test-'));
  const dbPath = path.join(tmpDir, 'test.sqlite');
  const uploadDir = path.join(tmpDir, 'uploads');
  fs.mkdirSync(uploadDir, { recursive: true });

  const app = await buildApp({
    dbPath,
    uploadDir,
    ...overrides
  });

  return {
    app,
    tmpDir,
    uploadDir,
    dbPath,
    cleanup: async () => {
      await app.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  };
}

export async function uploadSamplePng(app: FastifyInstance): Promise<string> {
  const res = await app.inject({
    method: 'POST',
    url: '/api/uploads',
    payload: {
      base64: VALID_PNG_BASE64,
      filename: 'sample.png',
      mimeType: 'image/png'
    }
  });
  const body = res.json() as { ok: boolean; data?: { url: string } };
  if (!body.ok || !body.data?.url) {
    throw new Error(`Upload failed: ${res.statusCode} ${res.body}`);
  }
  return body.data.url;
}

export async function createSampleItem(
  app: FastifyInstance,
  overrides: Record<string, unknown> = {}
): Promise<Record<string, unknown>> {
  const imageUrl = (overrides.originalImageUrl as string | undefined) ?? (await uploadSamplePng(app));
  const res = await app.inject({
    method: 'POST',
    url: '/api/wardrobe',
    payload: {
      name: '奶油白针织衫',
      category: 'top',
      color: '奶油白',
      colorHex: '#FAF8F5',
      seasons: ['spring', 'autumn'],
      occasions: ['commute', 'casual'],
      brand: 'Uniqlo',
      price: 299,
      originalImageUrl: imageUrl,
      ...overrides
    }
  });
  const body = res.json() as { ok: boolean; data?: Record<string, unknown> };
  if (!body.ok || !body.data) {
    throw new Error(`Create item failed: ${res.statusCode} ${res.body}`);
  }
  return body.data;
}

import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createTestApp, VALID_PNG_BASE64, type TestContext } from './helpers.js';

let ctx: TestContext | null = null;

afterEach(async () => {
  if (ctx) {
    await ctx.cleanup();
    ctx = null;
  }
});

describe('AC-01 & AC-02: Health check and secure media uploads', () => {
  it('AC-01: GET /api/health returns connected db status', async () => {
    ctx = await createTestApp();
    const res = await ctx.app.inject({ method: 'GET', url: '/api/health' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.ok).toBe(true);
    expect(body.data.status).toBe('ok');
    expect(body.data.db).toBe('connected');
    expect(typeof body.data.timestamp).toBe('string');
  });

  it('AC-02: accepts valid PNG upload and prevents path traversal', async () => {
    ctx = await createTestApp();
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/uploads',
      payload: {
        base64: VALID_PNG_BASE64,
        filename: '../../evil.png',
        mimeType: 'image/png'
      }
    });
    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.ok).toBe(true);
    expect(body.data.url).toMatch(/^\/uploads\/[a-f0-9-]+\.png$/);
    const savedName = path.basename(body.data.url);
    expect(fs.existsSync(path.join(ctx.uploadDir, savedName))).toBe(true);
  });

  it('AC-02: rejects non-image MIME or spoofed magic bytes with 415', async () => {
    ctx = await createTestApp();
    const htmlBase64 = Buffer.from('<script>alert(1)</script>').toString('base64');
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/uploads',
      payload: {
        base64: htmlBase64,
        filename: 'fake.png',
        mimeType: 'image/png'
      }
    });
    expect(res.statusCode).toBe(415);
    expect(res.json().ok).toBe(false);
    expect(res.json().error.code).toBe('UNSUPPORTED_MEDIA_TYPE');
  });

  it('AC-02: rejects files larger than 10MB with 413', async () => {
    ctx = await createTestApp();
    const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const bigBuf = Buffer.concat([pngHeader, Buffer.alloc(10 * 1024 * 1024 + 100)]);
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/uploads',
      payload: {
        base64: bigBuf.toString('base64'),
        filename: 'huge.png',
        mimeType: 'image/png'
      }
    });
    expect(res.statusCode).toBe(413);
    expect(res.json().ok).toBe(false);
    expect(res.json().error.code).toBe('PAYLOAD_TOO_LARGE');
  });
});

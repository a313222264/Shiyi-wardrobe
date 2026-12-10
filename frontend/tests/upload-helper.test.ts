import { describe, expect, it } from 'vitest';
import { parseUploadFileResult } from '../src/api/client';

describe('Real image upload helper (uni.uploadFile response parsing)', () => {
  it('parses valid 201 JSON string from uni.uploadFile and returns url', () => {
    const raw = JSON.stringify({
      ok: true,
      data: { url: '/uploads/abc-123.png', mimeType: 'image/png', size: 1024 }
    });
    expect(parseUploadFileResult(raw)).toBe('/uploads/abc-123.png');
  });

  it('throws readable error message when server rejects upload (e.g. 415/413)', () => {
    const raw = JSON.stringify({
      ok: false,
      error: { code: 'UNSUPPORTED_MEDIA_TYPE', message: '仅支持 PNG / JPEG / WebP 图片文件' }
    });
    expect(() => parseUploadFileResult(raw)).toThrow('仅支持 PNG / JPEG / WebP 图片文件');
  });

  it('throws readable error on malformed non-JSON response', () => {
    expect(() => parseUploadFileResult('<html>502 Bad Gateway</html>')).toThrow('上传响应解析失败');
  });
});

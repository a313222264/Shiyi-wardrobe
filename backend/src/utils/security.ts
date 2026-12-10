import path from 'node:path';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export type AllowedImageMime = 'image/png' | 'image/jpeg' | 'image/webp';

export function detectImageType(buf: Buffer): { mime: AllowedImageMime; ext: string } | null {
  if (buf.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: 'png' };
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  // WEBP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }
  return null;
}

export function maskApiKey(key: string): string {
  const trimmed = key.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 8) return '****';
  return `${trimmed.slice(0, 3)}****${trimmed.slice(-4)}`;
}

export function isValidHttpUrl(value: string): boolean {
  if (!value) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function resolveUploadPath(uploadDir: string, imageUrl: string): string | null {
  if (!imageUrl.startsWith('/uploads/')) return null;
  const rel = imageUrl.slice('/uploads/'.length);
  if (!rel || rel.includes('/') || rel.includes('\\') || rel.includes('..')) {
    return null;
  }
  const resolvedBase = path.resolve(uploadDir);
  const resolvedTarget = path.resolve(resolvedBase, rel);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    return null;
  }
  return resolvedTarget;
}

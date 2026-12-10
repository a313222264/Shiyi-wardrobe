import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { detectImageType, MAX_UPLOAD_BYTES } from '../utils/security.js';

const base64UploadSchema = z.object({
  base64: z.string().min(1),
  filename: z.string().optional(),
  mimeType: z.string().optional()
});

export function registerUploadRoutes(app: FastifyInstance, uploadDir: string): void {
  fs.mkdirSync(uploadDir, { recursive: true });

  app.post('/api/uploads', async (req, reply) => {
    let buffer: Buffer;

    if (req.isMultipart()) {
      const part = await req.file();
      if (!part) {
        return reply.status(400).send({
          ok: false,
          error: { code: 'VALIDATION_ERROR', message: '未检测到上传文件' }
        });
      }
      const chunks: Buffer[] = [];
      let total = 0;
      for await (const chunk of part.file) {
        const b = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        total += b.length;
        if (total > MAX_UPLOAD_BYTES) {
          return reply.status(413).send({
            ok: false,
            error: { code: 'PAYLOAD_TOO_LARGE', message: '文件大小不能超过 10MB' }
          });
        }
        chunks.push(b);
      }
      buffer = Buffer.concat(chunks);
    } else {
      const parsed = base64UploadSchema.safeParse(req.body);
      if (!parsed.success) {
        return reply.status(400).send({
          ok: false,
          error: { code: 'VALIDATION_ERROR', message: '上传参数不合法', details: parsed.error.flatten() }
        });
      }
      const raw = parsed.data.base64.includes(',')
        ? (parsed.data.base64.split(',')[1] ?? '')
        : parsed.data.base64;
      buffer = Buffer.from(raw, 'base64');
      if (buffer.length > MAX_UPLOAD_BYTES) {
        return reply.status(413).send({
          ok: false,
          error: { code: 'PAYLOAD_TOO_LARGE', message: '文件大小不能超过 10MB' }
        });
      }
    }

    const detected = detectImageType(buffer);
    if (!detected) {
      return reply.status(415).send({
        ok: false,
        error: { code: 'UNSUPPORTED_MEDIA_TYPE', message: '仅支持 PNG / JPEG / WebP 图片文件' }
      });
    }

    const fileName = `${randomUUID()}.${detected.ext}`;
    const fullPath = path.join(uploadDir, fileName);
    fs.writeFileSync(fullPath, buffer);

    return reply.status(201).send({
      ok: true,
      data: {
        url: `/uploads/${fileName}`,
        mimeType: detected.mime,
        size: buffer.length
      }
    });
  });
}

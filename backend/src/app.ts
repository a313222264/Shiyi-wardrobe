import fs from 'node:fs';
import path from 'node:path';
import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import fastifyStatic from '@fastify/static';
import { initDatabase } from './db.js';
import { registerUploadRoutes } from './routes/uploads.js';
import { registerWardrobeRoutes } from './routes/wardrobe.js';
import { registerAiVisionRoutes } from './routes/ai-vision.js';
import { registerOutfitRoutes } from './routes/outfits.js';
import { registerOotdRoutes } from './routes/ootd.js';
import { registerRecommendationRoutes } from './routes/recommendation.js';
import { registerTryonRoutes } from './routes/tryon.js';
import { registerProfileSettingsRoutes } from './routes/profile-settings.js';
import { registerBackupRoutes } from './routes/backup.js';
import { MAX_UPLOAD_BYTES } from './utils/security.js';

export interface AppOptions {
  dbPath?: string;
  uploadDir?: string;
  fetchImpl?: typeof fetch;
  now?: () => Date;
}

export async function buildApp(options: AppOptions = {}): Promise<FastifyInstance> {
  const dbPath = options.dbPath ?? path.resolve(process.cwd(), 'data', 'dadastyle.sqlite');
  const uploadDir = options.uploadDir ?? path.resolve(process.cwd(), 'uploads');
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const nowFn = options.now ?? (() => new Date());

  fs.mkdirSync(uploadDir, { recursive: true });
  const db = initDatabase(dbPath);

  const app = Fastify({
    logger: false,
    bodyLimit: MAX_UPLOAD_BYTES * 2
  });

  // Allow empty JSON body (e.g. UniApp uni.request sends Content-Type: application/json on DELETE by default)
  app.removeContentTypeParser('application/json');
  app.addContentTypeParser('application/json', { parseAs: 'string' }, (_req, body, done) => {
    const text = typeof body === 'string' ? body.trim() : '';
    if (!text) {
      done(null, {});
      return;
    }
    try {
      done(null, JSON.parse(text));
    } catch (err) {
      done(err as Error, undefined);
    }
  });

  await app.register(cors, { origin: true });
  await app.register(multipart, { limits: { fileSize: MAX_UPLOAD_BYTES } });
  await app.register(fastifyStatic, {
    root: uploadDir,
    prefix: '/uploads/'
  });

  app.get('/api/health', async (_req, reply) => {
    const check = db.prepare('SELECT 1 AS ok').get() as { ok: number };
    return reply.send({
      ok: true,
      data: {
        status: 'ok',
        db: check.ok === 1 ? 'connected' : 'error',
        timestamp: nowFn().toISOString()
      }
    });
  });

  registerUploadRoutes(app, uploadDir);
  registerWardrobeRoutes(app, db, nowFn);
  registerAiVisionRoutes(app, db, uploadDir, fetchImpl);
  registerOutfitRoutes(app, db, nowFn);
  registerOotdRoutes(app, db, nowFn);
  registerRecommendationRoutes(app, db, fetchImpl, nowFn);
  registerTryonRoutes(app, db, uploadDir, fetchImpl, nowFn);
  registerProfileSettingsRoutes(app, db, fetchImpl, nowFn);
  registerBackupRoutes(app, db, nowFn);

  app.addHook('onClose', async () => {
    db.close();
  });

  return app;
}

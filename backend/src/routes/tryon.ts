import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { resolveUploadPath } from '../utils/security.js';
import { getRawAiSettings } from './profile-settings.js';

interface TryonRow {
  id: string;
  person_image_url: string;
  item_ids: string;
  outfit_id: string | null;
  result_image_url: string | null;
  mode: string;
  provider: string;
  status: string;
  error_message: string | null;
  created_at: string;
}

const tryonReqSchema = z.object({
  personImageUrl: z.string().min(1).optional(),
  itemIds: z.array(z.string().min(1)).min(1),
  outfitId: z.string().min(1).nullable().optional()
});

function hydrateTryon(row: TryonRow) {
  return {
    id: row.id,
    personImageUrl: row.person_image_url,
    itemIds: JSON.parse(row.item_ids) as string[],
    outfitId: row.outfit_id,
    resultImageUrl: row.result_image_url,
    mode: row.mode,
    provider: row.provider,
    status: row.status,
    errorMessage: row.error_message,
    createdAt: row.created_at
  };
}

export function registerTryonRoutes(
  app: FastifyInstance,
  db: DatabaseSync,
  uploadDir: string,
  fetchImpl: typeof fetch,
  nowFn: () => Date
): void {
  app.get('/api/tryon/history', async (_req, reply) => {
    const rows = db
      .prepare('SELECT * FROM tryon_records ORDER BY created_at DESC')
      .all() as unknown as TryonRow[];
    return reply.send({ ok: true, data: rows.map(hydrateTryon) });
  });

  app.post('/api/tryon', async (req, reply) => {
    const parsed = tryonReqSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({
        ok: false,
        error: { code: 'VALIDATION_ERROR', message: '虚拟试穿参数校验失败', details: parsed.error.flatten() }
      });
    }
    const d = parsed.data;
    const profile = db
      .prepare('SELECT default_model_photo_url FROM user_profile WHERE id = ?')
      .get('default') as unknown as { default_model_photo_url: string | null };

    const personImageUrl = d.personImageUrl ?? profile.default_model_photo_url;
    if (!personImageUrl) {
      return reply.status(400).send({
        ok: false,
        error: { code: 'VALIDATION_ERROR', message: '请先上传人物全身照，或在个人档案中设置默认全身照' }
      });
    }
    const personPath = resolveUploadPath(uploadDir, personImageUrl);
    if (!personPath || !fs.existsSync(personPath)) {
      return reply.status(400).send({
        ok: false,
        error: { code: 'VALIDATION_ERROR', message: '人物图片路径无效或不存在' }
      });
    }

    const id = randomUUID();
    const ts = nowFn().toISOString();
    const cfg = getRawAiSettings(db);

    if (cfg.vton_provider === 'none' || cfg.vton_api_key.trim().length === 0) {
      db.prepare(
        `INSERT INTO tryon_records (
          id, person_image_url, item_ids, outfit_id, result_image_url, mode, provider, status, error_message, created_at
        ) VALUES (?, ?, ?, ?, ?, 'fallback_overlay', 'local', 'completed', NULL, ?)`
      ).run(id, personImageUrl, JSON.stringify(d.itemIds), d.outfitId ?? null, personImageUrl, ts);
      const row = db.prepare('SELECT * FROM tryon_records WHERE id = ?').get(id) as unknown as TryonRow;
      return reply.status(201).send({ ok: true, data: hydrateTryon(row) });
    }

    const endpoint = cfg.vton_base_url || 'https://api.fashn.ai/v1/run';
    try {
      const personBase64 = fs.readFileSync(personPath).toString('base64');
      const resp = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cfg.vton_api_key}`
        },
        body: JSON.stringify({
          provider: cfg.vton_provider,
          model: cfg.vton_model || undefined,
          personBase64,
          itemIds: d.itemIds
        })
      });
      if (!resp.ok) {
        throw new Error(`VTON upstream status ${resp.status}`);
      }
      const json = (await resp.json()) as { resultBase64?: string; imageUrl?: string };
      let outBuf: Buffer;
      if (json.resultBase64) {
        outBuf = Buffer.from(json.resultBase64, 'base64');
      } else if (json.imageUrl) {
        const imgResp = await fetchImpl(json.imageUrl);
        if (!imgResp.ok) throw new Error('Failed to fetch VTON output image');
        outBuf = Buffer.from(await imgResp.arrayBuffer());
      } else {
        throw new Error('VTON response missing result image');
      }

      const outName = `${randomUUID()}.png`;
      fs.writeFileSync(path.join(uploadDir, outName), outBuf);
      const resultImageUrl = `/uploads/${outName}`;

      db.prepare(
        `INSERT INTO tryon_records (
          id, person_image_url, item_ids, outfit_id, result_image_url, mode, provider, status, error_message, created_at
        ) VALUES (?, ?, ?, ?, ?, 'ai_vton', ?, 'completed', NULL, ?)`
      ).run(id, personImageUrl, JSON.stringify(d.itemIds), d.outfitId ?? null, resultImageUrl, cfg.vton_provider, ts);
      const row = db.prepare('SELECT * FROM tryon_records WHERE id = ?').get(id) as unknown as TryonRow;
      return reply.status(201).send({ ok: true, data: hydrateTryon(row) });
    } catch (err) {
      const msg = (err as Error).message;
      db.prepare(
        `INSERT INTO tryon_records (
          id, person_image_url, item_ids, outfit_id, result_image_url, mode, provider, status, error_message, created_at
        ) VALUES (?, ?, ?, ?, NULL, 'ai_vton', ?, 'failed', ?, ?)`
      ).run(id, personImageUrl, JSON.stringify(d.itemIds), d.outfitId ?? null, cfg.vton_provider, msg, ts);
      return reply.status(502).send({
        ok: false,
        error: { code: 'UPSTREAM_AI_ERROR', message: `虚拟试穿服务调用失败: ${msg}` }
      });
    }
  });

  app.delete('/api/tryon/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const info = db.prepare('DELETE FROM tryon_records WHERE id = ?').run(id);
    if (info.changes === 0) {
      return reply.status(404).send({ ok: false, error: { code: 'NOT_FOUND', message: '试穿记录不存在' } });
    }
    return reply.send({ ok: true, data: { deletedId: id } });
  });
}

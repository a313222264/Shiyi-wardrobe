import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';

const backupPayloadSchema = z.object({
  mode: z.enum(['merge', 'replace']),
  backup: z.object({
    version: z.literal(1),
    app: z.literal('shiyi'),
    exportedAt: z.string().optional(),
    data: z.object({
      profile: z.record(z.unknown()).optional(),
      wardrobe: z.array(z.record(z.unknown())),
      outfits: z.array(z.record(z.unknown())).default([]),
      ootd: z.array(z.record(z.unknown())).default([])
    })
  })
});

function str(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : fallback;
}

function nullableStr(v: unknown): string | null {
  return typeof v === 'string' && v.length > 0 ? v : null;
}

function num(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function jsonField(v: unknown, fallback = '[]'): string {
  if (typeof v === 'string') return v;
  try {
    return JSON.stringify(v ?? JSON.parse(fallback));
  } catch {
    return fallback;
  }
}

export function registerBackupRoutes(
  app: FastifyInstance,
  db: DatabaseSync,
  nowFn: () => Date
): void {
  app.get('/api/backup/export', async (_req, reply) => {
    const profile = db.prepare('SELECT * FROM user_profile WHERE id = ?').get('default') ?? null;
    const wardrobe = db.prepare('SELECT * FROM wardrobe_items ORDER BY created_at DESC').all();
    const outfits = db.prepare('SELECT * FROM outfits ORDER BY created_at DESC').all();
    const ootd = db.prepare('SELECT * FROM ootd_logs ORDER BY date DESC, created_at DESC').all();
    // 严格只导出业务数据，绝不包含 ai_settings 表的任何 API Key
    return reply.send({
      ok: true,
      data: {
        version: 1,
        app: 'shiyi',
        exportedAt: nowFn().toISOString(),
        data: { profile, wardrobe, outfits, ootd }
      }
    });
  });

  app.post('/api/backup/import', async (req, reply) => {
    const parsed = backupPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({
        ok: false,
        error: { code: 'VALIDATION_ERROR', message: '备份文件格式无效或版本不兼容', details: parsed.error.flatten() }
      });
    }
    const { mode, backup } = parsed.data;
    const ts = nowFn().toISOString();
    const insertKeyword = mode === 'replace' ? 'INSERT OR REPLACE' : 'INSERT OR IGNORE';

    db.exec('BEGIN');
    try {
      if (mode === 'replace') {
        db.exec('DELETE FROM ootd_logs; DELETE FROM outfits; DELETE FROM wardrobe_items;');
      }
      const wStmt = db.prepare(
        `${insertKeyword} INTO wardrobe_items (
          id, name, category, sub_category, color, color_hex, seasons, occasions,
          brand, price, purchased_at, original_image_url, cutout_image_url,
          wear_count, last_worn_at, notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const w of backup.data.wardrobe) {
        const id = str(w.id);
        if (!id) continue;
        wStmt.run(
          id, str(w.name, '未命名'), str(w.category, 'top'),
          nullableStr(w.sub_category ?? w.subCategory),
          str(w.color, '白色'), nullableStr(w.color_hex ?? w.colorHex),
          jsonField(w.seasons, '["spring","autumn"]'), jsonField(w.occasions, '[]'),
          nullableStr(w.brand), num(w.price, 0), nullableStr(w.purchased_at ?? w.purchasedAt),
          str(w.original_image_url ?? w.originalImageUrl),
          nullableStr(w.cutout_image_url ?? w.cutoutImageUrl),
          Math.max(0, Math.floor(num(w.wear_count ?? w.wearCount, 0))),
          nullableStr(w.last_worn_at ?? w.lastWornAt), nullableStr(w.notes),
          str(w.created_at ?? w.createdAt, ts), str(w.updated_at ?? w.updatedAt, ts)
        );
      }

      const oStmt = db.prepare(
        `${insertKeyword} INTO outfits (
          id, name, occasion, seasons, background_color, show_grid,
          canvas_items, preview_image_url, notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const o of backup.data.outfits) {
        const id = str(o.id);
        if (!id) continue;
        oStmt.run(
          id, str(o.name, '搭配方案'), str(o.occasion, 'commute'),
          jsonField(o.seasons, '["spring","autumn"]'),
          str(o.background_color ?? o.backgroundColor, '#FAF8F5'),
          o.show_grid || o.showGrid ? 1 : 0,
          jsonField(o.canvas_items ?? o.canvasItems, '[]'),
          nullableStr(o.preview_image_url ?? o.previewImageUrl),
          nullableStr(o.notes), str(o.created_at ?? o.createdAt, ts),
          str(o.updated_at ?? o.updatedAt, ts)
        );
      }

      const lStmt = db.prepare(
        `${insertKeyword} INTO ootd_logs (
          id, date, outfit_id, item_ids, weather_condition, temperature_c,
          occasion, mood, photo_url, notes, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const l of backup.data.ootd) {
        const id = str(l.id);
        if (!id) continue;
        const tempRaw = l.temperature_c ?? l.temperatureC;
        lStmt.run(
          id, str(l.date, ts.slice(0, 10)), nullableStr(l.outfit_id ?? l.outfitId),
          jsonField(l.item_ids ?? l.itemIds, '[]'),
          nullableStr(l.weather_condition ?? l.weatherCondition),
          tempRaw === null || tempRaw === undefined ? null : num(tempRaw, 0),
          str(l.occasion, 'commute'), nullableStr(l.mood),
          nullableStr(l.photo_url ?? l.photoUrl), nullableStr(l.notes),
          str(l.created_at ?? l.createdAt, ts)
        );
      }

      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    return reply.send({
      ok: true,
      data: {
        mode,
        wardrobeCount: backup.data.wardrobe.length,
        outfitCount: backup.data.outfits.length,
        ootdCount: backup.data.ootd.length
      }
    });
  });
}

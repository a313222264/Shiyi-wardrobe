import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { ootdCreateSchema, type CanvasItem } from '../types.js';

interface OotdRow {
  id: string;
  date: string;
  outfit_id: string | null;
  item_ids: string;
  weather_condition: string | null;
  temperature_c: number | null;
  occasion: string;
  mood: string | null;
  photo_url: string | null;
  notes: string | null;
  created_at: string;
}

function hydrateOotd(row: OotdRow) {
  return {
    id: row.id,
    date: row.date,
    outfitId: row.outfit_id,
    itemIds: JSON.parse(row.item_ids) as string[],
    weatherCondition: row.weather_condition,
    temperatureC: row.temperature_c,
    occasion: row.occasion,
    mood: row.mood,
    photoUrl: row.photo_url,
    notes: row.notes,
    createdAt: row.created_at
  };
}

function recalculateLastWornAt(db: DatabaseSync, itemId: string): string | null {
  const logs = db.prepare('SELECT date, item_ids FROM ootd_logs').all() as unknown as {
    date: string;
    item_ids: string;
  }[];
  let maxDate: string | null = null;
  for (const log of logs) {
    const ids = JSON.parse(log.item_ids) as string[];
    if (ids.includes(itemId)) {
      if (!maxDate || log.date > maxDate) {
        maxDate = log.date;
      }
    }
  }
  return maxDate;
}

export function registerOotdRoutes(
  app: FastifyInstance,
  db: DatabaseSync,
  nowFn: () => Date
): void {
  app.get('/api/ootd', async (req, reply) => {
    const query = req.query as Record<string, string | undefined>;
    let rows: OotdRow[];
    if (query.date) {
      rows = db
        .prepare('SELECT * FROM ootd_logs WHERE date = ? ORDER BY created_at DESC')
        .all(query.date) as unknown as OotdRow[];
    } else if (query.month) {
      rows = db
        .prepare('SELECT * FROM ootd_logs WHERE date LIKE ? ORDER BY date DESC, created_at DESC')
        .all(`${query.month}-%`) as unknown as OotdRow[];
    } else {
      rows = db
        .prepare('SELECT * FROM ootd_logs ORDER BY date DESC, created_at DESC')
        .all() as unknown as OotdRow[];
    }
    return reply.send({ ok: true, data: rows.map(hydrateOotd) });
  });

  app.post('/api/ootd', async (req, reply) => {
    const parsed = ootdCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({
        ok: false,
        error: { code: 'VALIDATION_ERROR', message: '穿搭记录参数校验失败', details: parsed.error.flatten() }
      });
    }
    const d = parsed.data;
    const mergedIds = new Set<string>(d.itemIds);
    if (d.outfitId) {
      const outfitRow = db
        .prepare('SELECT canvas_items FROM outfits WHERE id = ?')
        .get(d.outfitId) as unknown as { canvas_items: string } | undefined;
      if (!outfitRow) {
        return reply.status(400).send({
          ok: false,
          error: { code: 'VALIDATION_ERROR', message: '关联的搭配方案不存在' }
        });
      }
      const canvas = JSON.parse(outfitRow.canvas_items) as CanvasItem[];
      for (const c of canvas) mergedIds.add(c.itemId);
    }

    const validRows = db.prepare('SELECT id FROM wardrobe_items').all() as unknown as { id: string }[];
    const validSet = new Set(validRows.map((r) => r.id));
    const finalItemIds = Array.from(mergedIds).filter((id) => validSet.has(id));
    if (finalItemIds.length === 0) {
      return reply.status(400).send({
        ok: false,
        error: { code: 'VALIDATION_ERROR', message: '至少需要包含 1 件有效衣橱单品' }
      });
    }

    const id = randomUUID();
    const ts = nowFn().toISOString();
    db.exec('BEGIN');
    try {
      db.prepare(
        `INSERT INTO ootd_logs (
          id, date, outfit_id, item_ids, weather_condition, temperature_c,
          occasion, mood, photo_url, notes, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id, d.date, d.outfitId ?? null, JSON.stringify(finalItemIds),
        d.weatherCondition ?? null, d.temperatureC ?? null, d.occasion,
        d.mood ?? null, d.photoUrl ?? null, d.notes ?? null, ts
      );

      for (const itemId of finalItemIds) {
        const latestDate = recalculateLastWornAt(db, itemId);
        db.prepare(
          `UPDATE wardrobe_items
           SET wear_count = wear_count + 1, last_worn_at = ?, updated_at = ?
           WHERE id = ?`
        ).run(latestDate, ts, itemId);
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    const created = db.prepare('SELECT * FROM ootd_logs WHERE id = ?').get(id) as unknown as OotdRow;
    return reply.status(201).send({ ok: true, data: hydrateOotd(created) });
  });

  app.put('/api/ootd/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const existing = db.prepare('SELECT * FROM ootd_logs WHERE id = ?').get(id) as unknown as OotdRow | undefined;
    if (!existing) {
      return reply.status(404).send({ ok: false, error: { code: 'NOT_FOUND', message: '穿搭记录不存在' } });
    }
    const updateSchema = ootdCreateSchema.omit({ date: true }).partial();
    const parsed = updateSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({
        ok: false,
        error: { code: 'VALIDATION_ERROR', message: '穿搭更新参数校验失败', details: parsed.error.flatten() }
      });
    }
    const d = parsed.data;
    const oldItemIds = JSON.parse(existing.item_ids) as string[];
    const nextOutfitId = d.outfitId !== undefined ? d.outfitId : existing.outfit_id;
    const mergedIds = new Set<string>(d.itemIds ?? oldItemIds);
    if (nextOutfitId) {
      const outfitRow = db
        .prepare('SELECT canvas_items FROM outfits WHERE id = ?')
        .get(nextOutfitId) as unknown as { canvas_items: string } | undefined;
      if (!outfitRow) {
        return reply.status(400).send({
          ok: false,
          error: { code: 'VALIDATION_ERROR', message: '关联的搭配方案不存在' }
        });
      }
      if (d.outfitId !== undefined) {
        const canvas = JSON.parse(outfitRow.canvas_items) as CanvasItem[];
        for (const c of canvas) mergedIds.add(c.itemId);
      }
    }

    const validRows = db.prepare('SELECT id FROM wardrobe_items').all() as unknown as { id: string }[];
    const validSet = new Set(validRows.map((r) => r.id));
    const finalItemIds = Array.from(mergedIds).filter((itemId) => validSet.has(itemId));
    if (finalItemIds.length === 0) {
      return reply.status(400).send({
        ok: false,
        error: { code: 'VALIDATION_ERROR', message: '至少需要包含 1 件有效衣橱单品' }
      });
    }

    const oldSet = new Set(oldItemIds);
    const newSet = new Set(finalItemIds);
    const removed = oldItemIds.filter((itemId) => !newSet.has(itemId));
    const added = finalItemIds.filter((itemId) => !oldSet.has(itemId));
    const ts = nowFn().toISOString();

    db.exec('BEGIN');
    try {
      db.prepare(
        `UPDATE ootd_logs
         SET outfit_id = ?, item_ids = ?, weather_condition = ?, temperature_c = ?,
             occasion = ?, mood = ?, photo_url = ?, notes = ?
         WHERE id = ?`
      ).run(
        nextOutfitId ?? null,
        JSON.stringify(finalItemIds),
        d.weatherCondition !== undefined ? d.weatherCondition : existing.weather_condition,
        d.temperatureC !== undefined ? d.temperatureC : existing.temperature_c,
        d.occasion ?? existing.occasion,
        d.mood !== undefined ? d.mood : existing.mood,
        d.photoUrl !== undefined ? d.photoUrl : existing.photo_url,
        d.notes !== undefined ? d.notes : existing.notes,
        id
      );

      for (const itemId of removed) {
        const latestDate = recalculateLastWornAt(db, itemId);
        db.prepare(
          `UPDATE wardrobe_items
           SET wear_count = CASE WHEN wear_count > 0 THEN wear_count - 1 ELSE 0 END,
               last_worn_at = ?, updated_at = ?
           WHERE id = ?`
        ).run(latestDate, ts, itemId);
      }
      for (const itemId of added) {
        const latestDate = recalculateLastWornAt(db, itemId);
        db.prepare(
          `UPDATE wardrobe_items
           SET wear_count = wear_count + 1, last_worn_at = ?, updated_at = ?
           WHERE id = ?`
        ).run(latestDate, ts, itemId);
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    const updated = db.prepare('SELECT * FROM ootd_logs WHERE id = ?').get(id) as unknown as OotdRow;
    return reply.send({ ok: true, data: hydrateOotd(updated) });
  });

  app.delete('/api/ootd/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const existing = db.prepare('SELECT * FROM ootd_logs WHERE id = ?').get(id) as unknown as OotdRow | undefined;
    if (!existing) {
      return reply.status(404).send({ ok: false, error: { code: 'NOT_FOUND', message: '穿搭记录不存在' } });
    }
    const itemIds = JSON.parse(existing.item_ids) as string[];
    const ts = nowFn().toISOString();

    db.exec('BEGIN');
    try {
      db.prepare('DELETE FROM ootd_logs WHERE id = ?').run(id);
      for (const itemId of itemIds) {
        const latestDate = recalculateLastWornAt(db, itemId);
        db.prepare(
          `UPDATE wardrobe_items
           SET wear_count = CASE WHEN wear_count > 0 THEN wear_count - 1 ELSE 0 END,
               last_worn_at = ?, updated_at = ?
           WHERE id = ?`
        ).run(latestDate, ts, itemId);
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
    return reply.send({ ok: true, data: { deletedId: id } });
  });
}

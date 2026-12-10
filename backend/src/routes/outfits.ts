import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { outfitCreateSchema, outfitUpdateSchema, type CanvasItem } from '../types.js';

interface OutfitRow {
  id: string;
  name: string;
  occasion: string;
  seasons: string;
  background_color: string;
  show_grid: number;
  canvas_items: string;
  preview_image_url: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

function getExistingItemIds(db: DatabaseSync, ids: string[]): Set<string> {
  if (ids.length === 0) return new Set();
  const rows = db.prepare('SELECT id FROM wardrobe_items').all() as unknown as { id: string }[];
  const all = new Set(rows.map((r) => r.id));
  return new Set(ids.filter((id) => all.has(id)));
}

function hydrateOutfit(db: DatabaseSync, row: OutfitRow) {
  const rawCanvas = JSON.parse(row.canvas_items) as CanvasItem[];
  const existing = getExistingItemIds(db, rawCanvas.map((c) => c.itemId));
  const missingItemIds = Array.from(
    new Set(rawCanvas.filter((c) => !existing.has(c.itemId)).map((c) => c.itemId))
  );
  const canvasItems = rawCanvas.filter((c) => existing.has(c.itemId));
  return {
    id: row.id,
    name: row.name,
    occasion: row.occasion,
    seasons: JSON.parse(row.seasons) as string[],
    backgroundColor: row.background_color,
    showGrid: row.show_grid === 1,
    canvasItems,
    missingItemIds,
    previewImageUrl: row.preview_image_url,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function registerOutfitRoutes(
  app: FastifyInstance,
  db: DatabaseSync,
  nowFn: () => Date
): void {
  app.get('/api/outfits', async (req, reply) => {
    const query = req.query as Record<string, string | undefined>;
    const rows = db.prepare('SELECT * FROM outfits ORDER BY updated_at DESC').all() as unknown as OutfitRow[];
    let outfits = rows.map((r) => hydrateOutfit(db, r));
    if (query.occasion) outfits = outfits.filter((o) => o.occasion === query.occasion);
    if (query.season) outfits = outfits.filter((o) => o.seasons.includes(query.season!));
    if (query.q) {
      const q = query.q.toLowerCase();
      outfits = outfits.filter((o) => o.name.toLowerCase().includes(q));
    }
    return reply.send({ ok: true, data: outfits });
  });

  app.post('/api/outfits', async (req, reply) => {
    const parsed = outfitCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({
        ok: false,
        error: { code: 'VALIDATION_ERROR', message: '搭配方案参数校验失败', details: parsed.error.flatten() }
      });
    }
    const d = parsed.data;
    const requestedIds = Array.from(new Set(d.canvasItems.map((c) => c.itemId)));
    const existing = getExistingItemIds(db, requestedIds);
    const missing = requestedIds.filter((id) => !existing.has(id));
    if (missing.length > 0) {
      return reply.status(400).send({
        ok: false,
        error: { code: 'VALIDATION_ERROR', message: '画布引用了不存在的单品', details: { missingItemIds: missing } }
      });
    }
    const id = randomUUID();
    const ts = nowFn().toISOString();
    db.prepare(
      `INSERT INTO outfits (
        id, name, occasion, seasons, background_color, show_grid,
        canvas_items, preview_image_url, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id, d.name, d.occasion, JSON.stringify(d.seasons), d.backgroundColor,
      d.showGrid ? 1 : 0, JSON.stringify(d.canvasItems),
      d.previewImageUrl ?? null, d.notes ?? null, ts, ts
    );
    const row = db.prepare('SELECT * FROM outfits WHERE id = ?').get(id) as unknown as OutfitRow;
    return reply.status(201).send({ ok: true, data: hydrateOutfit(db, row) });
  });

  app.get('/api/outfits/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const row = db.prepare('SELECT * FROM outfits WHERE id = ?').get(id) as unknown as OutfitRow | undefined;
    if (!row) {
      return reply.status(404).send({ ok: false, error: { code: 'NOT_FOUND', message: '搭配方案不存在' } });
    }
    return reply.send({ ok: true, data: hydrateOutfit(db, row) });
  });

  app.patch('/api/outfits/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const existingRow = db.prepare('SELECT * FROM outfits WHERE id = ?').get(id) as unknown as OutfitRow | undefined;
    if (!existingRow) {
      return reply.status(404).send({ ok: false, error: { code: 'NOT_FOUND', message: '搭配方案不存在' } });
    }
    const parsed = outfitUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({
        ok: false,
        error: { code: 'VALIDATION_ERROR', message: '更新搭配参数校验失败', details: parsed.error.flatten() }
      });
    }
    const d = parsed.data;
    if (d.canvasItems) {
      const reqIds = Array.from(new Set(d.canvasItems.map((c) => c.itemId)));
      const found = getExistingItemIds(db, reqIds);
      if (reqIds.some((x) => !found.has(x))) {
        return reply.status(400).send({
          ok: false,
          error: { code: 'VALIDATION_ERROR', message: '画布引用了不存在的单品' }
        });
      }
    }
    const ts = nowFn().toISOString();
    db.prepare(
      `UPDATE outfits SET
        name = ?, occasion = ?, seasons = ?, background_color = ?, show_grid = ?,
        canvas_items = ?, preview_image_url = ?, notes = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      d.name ?? existingRow.name,
      d.occasion ?? existingRow.occasion,
      d.seasons ? JSON.stringify(d.seasons) : existingRow.seasons,
      d.backgroundColor ?? existingRow.background_color,
      d.showGrid !== undefined ? (d.showGrid ? 1 : 0) : existingRow.show_grid,
      d.canvasItems ? JSON.stringify(d.canvasItems) : existingRow.canvas_items,
      d.previewImageUrl !== undefined ? d.previewImageUrl : existingRow.preview_image_url,
      d.notes !== undefined ? d.notes : existingRow.notes,
      ts,
      id
    );
    const updated = db.prepare('SELECT * FROM outfits WHERE id = ?').get(id) as unknown as OutfitRow;
    return reply.send({ ok: true, data: hydrateOutfit(db, updated) });
  });

  app.delete('/api/outfits/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const info = db.prepare('DELETE FROM outfits WHERE id = ?').run(id);
    if (info.changes === 0) {
      return reply.status(404).send({ ok: false, error: { code: 'NOT_FOUND', message: '搭配方案不存在' } });
    }
    return reply.send({ ok: true, data: { deletedId: id } });
  });
}

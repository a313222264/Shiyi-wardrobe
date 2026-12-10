import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { CATEGORIES, wardrobeCreateSchema, wardrobeUpdateSchema } from '../types.js';
import { hydrateWardrobeItem, type WardrobeRow } from '../utils/wardrobe-calc.js';

export function registerWardrobeRoutes(
  app: FastifyInstance,
  db: DatabaseSync,
  nowFn: () => Date
): void {
  app.get('/api/wardrobe/stats', async (_req, reply) => {
    const rows = db.prepare('SELECT * FROM wardrobe_items ORDER BY created_at DESC').all() as unknown as WardrobeRow[];
    const now = nowFn();
    const items = rows.map((r) => hydrateWardrobeItem(r, now));
    const totalCount = items.length;
    const totalValue = Math.round(items.reduce((acc, i) => acc + i.price, 0) * 100) / 100;
    const averageCpw =
      totalCount === 0
        ? 0
        : Math.round((items.reduce((acc, i) => acc + i.cpw, 0) / totalCount) * 100) / 100;
    const idleItems = items.filter((i) => i.isIdle);

    const byCategory = CATEGORIES.map((cat) => {
      const group = items.filter((i) => i.category === cat);
      const count = group.length;
      const percentage = totalCount === 0 ? 0 : Math.round((count / totalCount) * 10000) / 100;
      const catVal = Math.round(group.reduce((acc, i) => acc + i.price, 0) * 100) / 100;
      return { category: cat, count, percentage, totalValue: catVal };
    }).filter((c) => c.count > 0);

    return reply.send({
      ok: true,
      data: { totalCount, totalValue, averageCpw, idleCount: idleItems.length, idleItems, byCategory }
    });
  });

  app.get('/api/wardrobe', async (req, reply) => {
    const query = req.query as Record<string, string | undefined>;
    const rows = db.prepare('SELECT * FROM wardrobe_items ORDER BY created_at DESC').all() as unknown as WardrobeRow[];
    const now = nowFn();
    let items = rows.map((r) => hydrateWardrobeItem(r, now));

    if (query.category) items = items.filter((i) => i.category === query.category);
    if (query.season) items = items.filter((i) => i.seasons.includes(query.season as never));
    if (query.color) {
      const c = query.color.toLowerCase();
      items = items.filter((i) => i.color.toLowerCase().includes(c));
    }
    if (query.q) {
      const q = query.q.toLowerCase();
      items = items.filter(
        (i) =>
          i.name.toLowerCase().includes(q) ||
          (i.brand?.toLowerCase().includes(q) ?? false) ||
          (i.notes?.toLowerCase().includes(q) ?? false)
      );
    }
    if (query.idleOnly === 'true') items = items.filter((i) => i.isIdle);

    return reply.send({ ok: true, data: items });
  });

  app.post('/api/wardrobe', async (req, reply) => {
    const parsed = wardrobeCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({
        ok: false,
        error: { code: 'VALIDATION_ERROR', message: '单品参数校验失败', details: parsed.error.flatten() }
      });
    }
    const d = parsed.data;
    const id = randomUUID();
    const ts = nowFn().toISOString();
    db.prepare(
      `INSERT INTO wardrobe_items (
        id, name, category, sub_category, color, color_hex, seasons, occasions,
        brand, price, purchased_at, original_image_url, cutout_image_url,
        wear_count, last_worn_at, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?, ?)`
    ).run(
      id, d.name, d.category, d.subCategory ?? null, d.color, d.colorHex ?? null,
      JSON.stringify(d.seasons), JSON.stringify(d.occasions), d.brand ?? null,
      d.price, d.purchasedAt ?? null, d.originalImageUrl, d.cutoutImageUrl ?? null,
      d.notes ?? null, ts, ts
    );
    const row = db.prepare('SELECT * FROM wardrobe_items WHERE id = ?').get(id) as unknown as WardrobeRow;
    return reply.status(201).send({ ok: true, data: hydrateWardrobeItem(row, nowFn()) });
  });

  app.get('/api/wardrobe/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const row = db.prepare('SELECT * FROM wardrobe_items WHERE id = ?').get(id) as unknown as WardrobeRow | undefined;
    if (!row) {
      return reply.status(404).send({ ok: false, error: { code: 'NOT_FOUND', message: '单品不存在' } });
    }
    return reply.send({ ok: true, data: hydrateWardrobeItem(row, nowFn()) });
  });

  app.patch('/api/wardrobe/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const existing = db.prepare('SELECT * FROM wardrobe_items WHERE id = ?').get(id) as unknown as WardrobeRow | undefined;
    if (!existing) {
      return reply.status(404).send({ ok: false, error: { code: 'NOT_FOUND', message: '单品不存在' } });
    }
    const parsed = wardrobeUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({
        ok: false,
        error: { code: 'VALIDATION_ERROR', message: '更新参数校验失败', details: parsed.error.flatten() }
      });
    }
    const d = parsed.data;
    const ts = nowFn().toISOString();
    const nextWearCount = d.wearCount !== undefined ? d.wearCount : existing.wear_count;
    let nextLastWornAt = existing.last_worn_at;
    if (d.wearCount !== undefined) {
      if (d.wearCount === 0) {
        nextLastWornAt = null;
      } else if (!nextLastWornAt) {
        nextLastWornAt = ts.slice(0, 10);
      }
    }
    db.prepare(
      `UPDATE wardrobe_items SET
        name = ?, category = ?, sub_category = ?, color = ?, color_hex = ?,
        seasons = ?, occasions = ?, brand = ?, price = ?, purchased_at = ?,
        original_image_url = ?, cutout_image_url = ?, wear_count = ?, last_worn_at = ?, notes = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      d.name ?? existing.name,
      d.category ?? existing.category,
      d.subCategory !== undefined ? d.subCategory : existing.sub_category,
      d.color ?? existing.color,
      d.colorHex !== undefined ? d.colorHex : existing.color_hex,
      d.seasons ? JSON.stringify(d.seasons) : existing.seasons,
      d.occasions ? JSON.stringify(d.occasions) : existing.occasions,
      d.brand !== undefined ? d.brand : existing.brand,
      d.price !== undefined ? d.price : existing.price,
      d.purchasedAt !== undefined ? d.purchasedAt : existing.purchased_at,
      d.originalImageUrl ?? existing.original_image_url,
      d.cutoutImageUrl !== undefined ? d.cutoutImageUrl : existing.cutout_image_url,
      nextWearCount,
      nextLastWornAt,
      d.notes !== undefined ? d.notes : existing.notes,
      ts,
      id
    );
    const updated = db.prepare('SELECT * FROM wardrobe_items WHERE id = ?').get(id) as unknown as WardrobeRow;
    return reply.send({ ok: true, data: hydrateWardrobeItem(updated, nowFn()) });
  });

  app.delete('/api/wardrobe/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const info = db.prepare('DELETE FROM wardrobe_items WHERE id = ?').run(id);
    if (info.changes === 0) {
      return reply.status(404).send({ ok: false, error: { code: 'NOT_FOUND', message: '单品不存在' } });
    }
    return reply.send({ ok: true, data: { deletedId: id } });
  });
}
